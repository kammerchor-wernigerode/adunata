use delivery_domain::{MessageId, State};
use time::Duration;
use use_case::{Failure, Transactions};

use crate::{Clock, DeliveryFailure, Mailer, MessageRepository};

#[derive(Clone, Debug)]
pub struct Attempt {
    pub message: MessageId,
    pub number: u32,
    pub outcome: Result<(), DeliveryFailure>,
    pub stored: Result<(), Failure>,
    pub failed_for_good: bool,
}

pub async fn deliver_next_message<T, S, M>(
    transactions: &T,
    store: &S,
    mailer: &M,
    longest_wait: Duration,
) -> Result<Option<Attempt>, Failure>
where
    T: Transactions,
    S: MessageRepository<T::Connection> + Clock<T::Connection>,
    M: Mailer,
{
    let mut transaction = transactions.begin().await?;
    let due_by = store.now(&mut *transaction).await?;
    let Some(mut message) = store.load_next_due(&mut *transaction, due_by).await? else {
        return Ok(None);
    };
    let now = store.now(&mut *transaction).await?;
    let outcome = if message.expire(now) {
        Err(DeliveryFailure::unsendable("expired"))
    } else {
        let State::Waiting { letter, .. } = &message.state else {
            return Ok(None);
        };
        let outcome = mailer.send(&message.identifier(), letter).await;
        match &outcome {
            Ok(()) => message.accepted(now),
            Err(failure) => message.attempt_failed(now, longest_wait, failure.unsendable),
        }
        outcome
    };
    let mut stored = store.store(&mut *transaction, &message).await;
    if stored.is_ok() {
        stored = transactions.commit(transaction).await;
    }
    Ok(Some(Attempt {
        message: message.id,
        number: message.attempts,
        outcome,
        failed_for_good: stored.is_ok() && matches!(message.state, State::Failed(_)),
        stored,
    }))
}

#[cfg(test)]
mod tests {
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, QUEUED_AT};

    fn deliver(ports: &Ports) -> Option<Attempt> {
        run(deliver_next_message(
            ports,
            ports,
            ports,
            Duration::hours(24),
        ))
        .unwrap()
    }

    #[test]
    fn an_accepted_message_is_stored_as_sent() {
        let ports = Ports::default().with_waiting(1, 4, Some("invitation/42"));
        let attempt = deliver(&ports).unwrap();
        assert_eq!((attempt.number, attempt.outcome), (1, Ok(())));
        assert_eq!(
            ports.journal(),
            Journal::of(&["load next due", "store 1 sent invitation/42", "commit"])
        );
    }

    #[test]
    fn a_refused_message_waits_for_its_next_attempt() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .with_unreachable_mail_server();
        let attempt = deliver(&ports).unwrap();
        assert!(!attempt.failed_for_good);
        assert_eq!(
            (attempt.number, attempt.outcome),
            (1, Err(DeliveryFailure::repeatable("connection")))
        );
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load next due",
                "store 1 waiting for 4@example.org -",
                "commit"
            ])
        );
    }

    #[test]
    fn a_message_refused_after_its_longest_wait_fails_for_good() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .after_attempts(2)
            .queued_later(-Duration::hours(24))
            .with_unreachable_mail_server();
        let attempt = deliver(&ports).unwrap();
        assert_eq!((attempt.number, attempt.failed_for_good), (3, true));
        assert_eq!(
            ports.journal(),
            Journal::of(&["load next due", "store 1 failed -", "commit"])
        );
    }

    #[test]
    fn a_message_that_cannot_be_built_fails_at_its_first_attempt() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .with_unsendable_mail();
        let attempt = deliver(&ports).unwrap();
        assert_eq!((attempt.number, attempt.failed_for_good), (1, true));
        assert_eq!(
            ports.journal(),
            Journal::of(&["load next due", "store 1 failed -", "commit"])
        );
    }

    #[test]
    fn an_expired_message_fails_for_good_without_reaching_the_mail_server() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .after_attempts(2)
            .expiring_at(QUEUED_AT);
        let attempt = deliver(&ports).unwrap();
        assert_eq!(ports.calls_of_the_mailer(), 0);
        assert_eq!((attempt.number, attempt.failed_for_good), (2, true));
        assert_eq!(attempt.outcome.unwrap_err().kind, "expired");
        assert_eq!(
            ports.journal(),
            Journal::of(&["load next due", "store 1 failed -", "commit"])
        );
    }

    #[test]
    fn a_message_that_expires_while_it_is_loaded_never_reaches_the_mail_server() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .expiring_at(QUEUED_AT + Duration::SECOND)
            .loading_for(Duration::SECOND);
        let attempt = deliver(&ports).unwrap();
        assert_eq!(ports.calls_of_the_mailer(), 0);
        assert_eq!(attempt.outcome.unwrap_err().kind, "expired");
    }

    #[test]
    fn an_expiry_that_cannot_be_stored_does_not_count_as_failed_for_good() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .expiring_at(QUEUED_AT)
            .failing_at("store 1 failed -");
        let attempt = deliver(&ports).unwrap();
        assert_eq!(ports.calls_of_the_mailer(), 0);
        assert!(attempt.stored.is_err());
        assert!(!attempt.failed_for_good);
    }

    #[test]
    fn a_message_right_before_its_expiry_is_sent() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .expiring_at(QUEUED_AT + Duration::MICROSECOND);
        assert_eq!(deliver(&ports).unwrap().outcome, Ok(()));
        assert_eq!(ports.calls_of_the_mailer(), 1);
    }

    #[test]
    fn a_failure_that_cannot_be_stored_leaves_the_message_waiting() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .with_unsendable_mail()
            .failing_at("store 1 failed -");
        let attempt = deliver(&ports).unwrap();
        assert!(attempt.stored.is_err());
        assert!(!attempt.failed_for_good);
    }

    #[test]
    fn an_attempt_that_cannot_be_stored_still_names_the_failure_of_its_delivery() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .with_unreachable_mail_server()
            .failing_at("store 1 waiting for 4@example.org -");
        let attempt = deliver(&ports).unwrap();
        assert!(attempt.outcome.is_err());
        assert!(attempt.stored.is_err());
        assert_eq!(ports.journal(), Journal::of(&["load next due"]));
    }

    #[test]
    fn a_pass_without_a_due_message_sends_nothing() {
        let ports = Ports::default().with_sent(1, 4, None);
        assert!(deliver(&ports).is_none());
        assert_eq!(ports.journal(), Journal::of(&["load next due"]));
    }
}
