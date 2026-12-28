use std::fmt;

use delivery_domain::{Letter, MemberId, Message, MessageId, Reference};
use time::OffsetDateTime;
use use_case::Failure;

pub trait MessageRepository<C>: Sync {
    fn insert(
        &self,
        connection: &mut C,
        recipient: MemberId,
        reference: Option<&Reference>,
        letter: &Letter,
        expires_at: Option<OffsetDateTime>,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn load_next_due(
        &self,
        connection: &mut C,
        now: OffsetDateTime,
    ) -> impl Future<Output = Result<Option<Message>, Failure>> + Send;

    fn load_waiting_by_reference_for_change(
        &self,
        connection: &mut C,
        references: &[Reference],
    ) -> impl Future<Output = Result<Vec<Message>, Failure>> + Send;

    fn load_waiting_of_member_for_change(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<Vec<Message>, Failure>> + Send;

    fn lock_by_reference(
        &self,
        connection: &mut C,
        references: &[Reference],
    ) -> impl Future<Output = Result<Vec<MessageId>, Failure>> + Send;

    fn lock_of_member(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<Vec<MessageId>, Failure>> + Send;

    fn store(
        &self,
        connection: &mut C,
        message: &Message,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete(
        &self,
        connection: &mut C,
        ids: &[MessageId],
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Progress {
    Waiting,
    Sent,
    Failed,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NewestMessage {
    pub reference: Reference,
    pub member: MemberId,
    pub progress: Progress,
    pub first_finished_queued_at: Option<OffsetDateTime>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MessageRecord {
    pub progress: Progress,
    pub reference: Option<Reference>,
    pub queued_at: OffsetDateTime,
    pub attempts: i32,
    pub planned_attempt_at: OffsetDateTime,
    pub sent_at: Option<OffsetDateTime>,
    pub failed_at: Option<OffsetDateTime>,
    pub link_expires_at: Option<OffsetDateTime>,
    pub recipient_name: Option<String>,
    pub recipient_address: Option<String>,
    pub subject: Option<String>,
    pub calendar: Option<String>,
}

pub trait MessageQueries<C>: Sync {
    fn newest_messages(
        &self,
        connection: &mut C,
        references: &[Reference],
    ) -> impl Future<Output = Result<Vec<NewestMessage>, Failure>> + Send;

    fn records_of_member(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<Vec<MessageRecord>, Failure>> + Send;
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DeliveryFailure {
    pub kind: String,
    pub unsendable: bool,
}

impl DeliveryFailure {
    #[must_use]
    pub fn repeatable(kind: &str) -> Self {
        Self {
            kind: kind.to_owned(),
            unsendable: false,
        }
    }

    #[must_use]
    pub fn unsendable(kind: &str) -> Self {
        Self {
            kind: kind.to_owned(),
            unsendable: true,
        }
    }
}

impl fmt::Display for DeliveryFailure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.kind)
    }
}

pub trait Mailer: Sync {
    fn send(
        &self,
        identifier: &str,
        letter: &Letter,
    ) -> impl Future<Output = Result<(), DeliveryFailure>> + Send;
}

pub trait Clock<C>: Sync {
    fn now(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<OffsetDateTime, Failure>> + Send;
}
