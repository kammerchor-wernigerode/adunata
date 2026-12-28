use delivery_domain::{Frame, MemberId, Message, MessageId, NewMessage, Reference};
use time::OffsetDateTime;
use use_case::Failure;

use crate::{MessageQueries, MessageRecord, MessageRepository, NewestMessage};

pub async fn queue_message_in<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    frame: &Frame,
    message: &NewMessage,
) -> Result<(), Failure> {
    let member = message.recipient.member;
    let reference = message.reference.as_ref();
    let letter = frame.letter(message);
    messages
        .insert(connection, member, reference, &letter, message.expires_at)
        .await
}

pub async fn withdraw_messages_in<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    references: &[Reference],
) -> Result<(), Failure> {
    let waiting = messages
        .load_waiting_by_reference_for_change(connection, references)
        .await?;
    let ids: Vec<MessageId> = waiting.iter().map(|message| message.id).collect();
    messages.delete(connection, &ids).await
}

pub async fn withdraw_messages_of_member_in<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    member: MemberId,
    references: &[Reference],
) -> Result<(), Failure> {
    let ids: Vec<MessageId> = messages
        .load_waiting_of_member_for_change(connection, member)
        .await?
        .into_iter()
        .filter(|message| {
            message
                .reference
                .as_ref()
                .is_some_and(|reference| references.contains(reference))
        })
        .map(|message| message.id)
        .collect();
    messages.delete(connection, &ids).await
}

pub async fn release_messages_in<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    references: &[Reference],
    queued_since: OffsetDateTime,
) -> Result<(), Failure> {
    for mut message in messages
        .load_waiting_by_reference_for_change(connection, references)
        .await?
    {
        if message.release(queued_since) {
            messages.store(connection, &message).await?;
        }
    }
    Ok(())
}

pub async fn remove_messages_in<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    references: &[Reference],
) -> Result<(), Failure> {
    let ids = messages.lock_by_reference(connection, references).await?;
    messages.delete(connection, &ids).await
}

pub async fn remove_messages_of_member_in<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    member: MemberId,
) -> Result<(), Failure> {
    let ids = messages.lock_of_member(connection, member).await?;
    messages.delete(connection, &ids).await
}

async fn load_waiting_after_senders<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    member: MemberId,
) -> Result<Vec<Message>, Failure> {
    let _held_until_senders_finished = messages
        .load_waiting_of_member_for_change(connection, member)
        .await?;
    messages
        .load_waiting_of_member_for_change(connection, member)
        .await
}

pub async fn hold_waiting_messages_of_member_in<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    member: MemberId,
) -> Result<(), Failure> {
    load_waiting_after_senders(messages, connection, member)
        .await
        .map(|_| ())
}

pub async fn correct_recipient_in<C: Send, R: MessageRepository<C>>(
    messages: &R,
    connection: &mut C,
    member: MemberId,
    address: &str,
    name: &str,
) -> Result<(), Failure> {
    for mut message in load_waiting_after_senders(messages, connection, member).await? {
        if message.correct_recipient(address, name) {
            messages.store(connection, &message).await?;
        }
    }
    Ok(())
}

pub async fn records_of_member_in<C: Send, Q: MessageQueries<C>>(
    queries: &Q,
    connection: &mut C,
    member: MemberId,
) -> Result<Vec<MessageRecord>, Failure> {
    queries.records_of_member(connection, member).await
}

pub async fn newest_messages_in<C: Send, Q: MessageQueries<C>>(
    messages: &Q,
    connection: &mut C,
    references: &[Reference],
) -> Result<Vec<NewestMessage>, Failure> {
    messages.newest_messages(connection, references).await
}

#[cfg(test)]
mod tests {
    use time::Duration;
    use use_case::Transactions;
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, QUEUED_AT};

    fn invitation() -> Vec<Reference> {
        vec![Reference("invitation/42".to_owned())]
    }

    fn mixed() -> Ports {
        Ports::default()
            .with_waiting(1, 4, Some("invitation/42"))
            .with_sent(2, 4, Some("invitation/42"))
            .with_waiting(3, 5, Some("invitation/43"))
    }

    #[test]
    fn a_withdrawal_leaves_sent_messages_and_other_references() {
        let ports = mixed();
        let mut connection = run(ports.begin()).unwrap();
        run(withdraw_messages_in(
            &ports,
            &mut *connection,
            &invitation(),
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&["lock waiting invitation/42", "delete 1"])
        );
    }

    #[test]
    fn a_withdrawal_for_one_member_leaves_other_members_sent_messages_and_other_references() {
        let ports = Ports::default()
            .with_waiting(1, 4, Some("project/7"))
            .with_sent(2, 4, Some("project/7"))
            .with_waiting(3, 4, Some("project/8"))
            .with_waiting(4, 4, None)
            .with_waiting(5, 5, Some("project/7"))
            .with_waiting(6, 4, Some("project/7"));
        let mut connection = run(ports.begin()).unwrap();
        run(withdraw_messages_of_member_in(
            &ports,
            &mut *connection,
            MemberId(4),
            &[Reference("project/7".to_owned())],
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&["lock waiting messages of 4", "delete 1,6"])
        );
    }

    #[test]
    fn a_removal_takes_sent_messages_too() {
        let ports = mixed();
        let mut connection = run(ports.begin()).unwrap();
        run(remove_messages_in(&ports, &mut *connection, &invitation())).unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&["lock invitation/42", "delete 1,2"])
        );
    }

    #[test]
    fn a_release_leaves_a_message_queued_earlier() {
        let ports = Ports::default()
            .with_waiting(3, 4, Some("invitation/42"))
            .queued_later(Duration::hours(1))
            .with_waiting(2, 4, Some("invitation/42"))
            .queued_later(Duration::hours(1))
            .with_waiting(1, 4, Some("invitation/42"));
        let mut connection = run(ports.begin()).unwrap();
        run(release_messages_in(
            &ports,
            &mut *connection,
            &invitation(),
            QUEUED_AT + Duration::hours(1),
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock waiting invitation/42",
                "store 3 waiting for 4@example.org -",
                "store 2 waiting for 4@example.org -"
            ])
        );
    }

    #[test]
    fn a_correction_leaves_other_members_and_finished_messages() {
        let ports = mixed();
        let mut connection = run(ports.begin()).unwrap();
        run(correct_recipient_in(
            &ports,
            &mut *connection,
            MemberId(4),
            "new@example.org",
            "Anna Berg",
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock waiting messages of 4",
                "lock waiting messages of 4",
                "store 1 waiting for new@example.org invitation/42"
            ])
        );
    }

    #[test]
    fn a_removal_by_member_leaves_other_members() {
        let ports = mixed();
        let mut connection = run(ports.begin()).unwrap();
        run(remove_messages_of_member_in(
            &ports,
            &mut *connection,
            MemberId(4),
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&["lock messages of 4", "delete 1,2"])
        );
    }
}
