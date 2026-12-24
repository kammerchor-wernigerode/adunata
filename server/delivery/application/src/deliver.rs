use delivery_domain::{MessageId, State};
use use_case::{Failure, Transactions};

use crate::{Clock, DeliveryFailure, Mailer, MessageRepository};

#[derive(Clone, Debug)]
pub struct Attempt {
    pub message: MessageId,
    pub number: u32,
    pub outcome: Result<(), DeliveryFailure>,
    pub stored: Result<(), Failure>,
}

pub async fn deliver_next_message<T, S, M>(
    transactions: &T,
    store: &S,
    mailer: &M,
    max_attempts: u32,
) -> Result<Option<Attempt>, Failure>
where
    T: Transactions,
    S: MessageRepository<T::Connection> + Clock<T::Connection>,
    M: Mailer,
{
    let mut transaction = transactions.begin().await?;
    let now = store.now(&mut *transaction).await?;
    let Some(mut message) = store.load_next_due(&mut *transaction, now).await? else {
        return Ok(None);
    };
    let State::Waiting { letter, .. } = &message.state else {
        return Ok(None);
    };
    let outcome = mailer.send(&message.identifier(), letter).await;
    match outcome {
        Ok(()) => message.accepted(now),
        Err(_) => message.attempt_failed(now, max_attempts),
    }
    let mut stored = store.store(&mut *transaction, &message).await;
    if stored.is_ok() {
        stored = transactions.commit(transaction).await;
    }
    Ok(Some(Attempt {
        message: message.id,
        number: message.attempts,
        outcome,
        stored,
    }))
}

#[cfg(test)]
mod tests {
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::Ports;

    fn deliver(ports: &Ports) -> Option<Attempt> {
        run(deliver_next_message(ports, ports, ports, 3)).unwrap()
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
        assert_eq!(
            (attempt.number, attempt.outcome),
            (1, Err(DeliveryFailure("connection".to_owned())))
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
    fn a_message_refused_for_the_last_time_fails_for_good() {
        let ports = Ports::default()
            .with_waiting(1, 4, None)
            .after_attempts(2)
            .with_unreachable_mail_server();
        assert_eq!(deliver(&ports).unwrap().number, 3);
        assert_eq!(
            ports.journal(),
            Journal::of(&["load next due", "store 1 failed -", "commit"])
        );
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
