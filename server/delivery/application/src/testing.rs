#![allow(
    clippy::unused_async_trait_impl,
    reason = "mocks implement ports whose futures are ready at once"
)]

use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};

use delivery_domain::{Letter, MemberId, Message, MessageId, Reference, State};
use time::{Duration, OffsetDateTime};
use use_case::testing::{Connection, Journal, Recorder, Transaction};
use use_case::{Failure, Transactions};

use crate::{Clock, DeliveryFailure, Mailer, MessageRepository};

pub const QUEUED_AT: OffsetDateTime = OffsetDateTime::UNIX_EPOCH;

#[derive(Default)]
pub struct Ports {
    recorder: Recorder,
    messages: Vec<(MemberId, Message)>,
    failure: Option<DeliveryFailure>,
    calls_of_the_mailer: AtomicUsize,
    time_to_load: Duration,
    loaded: AtomicBool,
}

impl Ports {
    fn with(mut self, id: i64, member: i64, reference: Option<&str>, state: State) -> Self {
        let message = Message {
            id: MessageId(id),
            reference: reference.map(|text| Reference(text.to_owned())),
            queued_at: QUEUED_AT,
            expires_at: None,
            attempts: 0,
            state,
        };
        self.messages.push((MemberId(member), message));
        self
    }

    pub fn with_waiting(self, id: i64, member: i64, reference: Option<&str>) -> Self {
        let letter = Letter {
            address: format!("{member}@example.org"),
            name: Some("Anna Adler".to_owned()),
            subject: "Subject".to_owned(),
            text: "Text".to_owned(),
            html: "HTML".to_owned(),
            calendar: None,
        };
        let state = State::Waiting {
            letter,
            next_attempt: QUEUED_AT,
        };
        self.with(id, member, reference, state)
    }

    pub fn with_sent(self, id: i64, member: i64, reference: Option<&str>) -> Self {
        self.with(id, member, reference, State::Sent(QUEUED_AT))
    }

    pub fn after_attempts(mut self, attempts: u32) -> Self {
        for (_, message) in &mut self.messages {
            message.attempts = attempts;
        }
        self
    }

    pub fn queued_later(mut self, delay: Duration) -> Self {
        for (_, message) in &mut self.messages {
            message.queued_at += delay;
        }
        self
    }

    pub fn expiring_at(mut self, expiry: OffsetDateTime) -> Self {
        for (_, message) in &mut self.messages {
            message.expires_at = Some(expiry);
        }
        self
    }

    pub fn loading_for(self, time_to_load: Duration) -> Self {
        Self {
            time_to_load,
            ..self
        }
    }

    pub fn calls_of_the_mailer(&self) -> usize {
        self.calls_of_the_mailer.load(Ordering::Relaxed)
    }

    pub fn with_unreachable_mail_server(self) -> Self {
        Self {
            failure: Some(DeliveryFailure::repeatable("connection")),
            ..self
        }
    }

    pub fn with_unsendable_mail(self) -> Self {
        Self {
            failure: Some(DeliveryFailure::unsendable("invalid recipient")),
            ..self
        }
    }

    pub fn failing_at(self, step: &str) -> Self {
        Self {
            recorder: self.recorder.failing_at(step),
            ..self
        }
    }

    pub fn journal(&self) -> Journal {
        self.recorder.journal()
    }

    fn about(&self, references: &[Reference]) -> Vec<Message> {
        self.messages
            .iter()
            .map(|(_, message)| message.clone())
            .filter(|message| {
                message
                    .reference
                    .as_ref()
                    .is_some_and(|reference| references.contains(reference))
            })
            .collect()
    }

    fn of(&self, member: MemberId) -> Vec<Message> {
        self.messages
            .iter()
            .filter(|(recipient, _)| *recipient == member)
            .map(|(_, message)| message.clone())
            .collect()
    }
}

fn names_of(references: &[Reference]) -> String {
    let names: Vec<&str> = references.iter().map(|known| known.0.as_str()).collect();
    names.join(",")
}

fn ids_of(messages: &[Message]) -> Vec<MessageId> {
    messages.iter().map(|message| message.id).collect()
}

impl Transactions for Ports {
    type Connection = Connection;
    type Transaction = Transaction;

    async fn begin(&self) -> Result<Transaction, Failure> {
        Ok(self.recorder.begin())
    }

    async fn commit(&self, mut transaction: Transaction) -> Result<(), Failure> {
        transaction.write("commit".to_owned())
    }
}

impl Clock<Connection> for Ports {
    async fn now(&self, _: &mut Connection) -> Result<OffsetDateTime, Failure> {
        let loaded = self.loaded.load(Ordering::Relaxed);
        Ok(if loaded {
            QUEUED_AT + self.time_to_load
        } else {
            QUEUED_AT
        })
    }
}

impl Mailer for Ports {
    async fn send(&self, _: &str, _: &Letter) -> Result<(), DeliveryFailure> {
        self.calls_of_the_mailer.fetch_add(1, Ordering::Relaxed);
        self.failure.clone().map_or(Ok(()), Err)
    }
}

impl MessageRepository<Connection> for Ports {
    async fn insert(
        &self,
        connection: &mut Connection,
        recipient: MemberId,
        _: Option<&Reference>,
        letter: &Letter,
        _: Option<OffsetDateTime>,
    ) -> Result<(), Failure> {
        connection.write(format!("insert {} for {}", letter.subject, recipient.0))
    }

    async fn load_next_due(
        &self,
        connection: &mut Connection,
        _: OffsetDateTime,
    ) -> Result<Option<Message>, Failure> {
        connection.write("load next due".to_owned())?;
        self.loaded.store(true, Ordering::Relaxed);
        Ok(self
            .messages
            .iter()
            .map(|(_, message)| message.clone())
            .find(Message::is_waiting))
    }

    async fn load_waiting_by_reference_for_change(
        &self,
        connection: &mut Connection,
        references: &[Reference],
    ) -> Result<Vec<Message>, Failure> {
        connection.write(format!("lock waiting {}", names_of(references)))?;
        let mut found = self.about(references);
        found.retain(Message::is_waiting);
        Ok(found)
    }

    async fn load_waiting_of_member_for_change(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<Message>, Failure> {
        connection.write(format!("lock waiting messages of {}", member.0))?;
        let mut found = self.of(member);
        found.retain(Message::is_waiting);
        Ok(found)
    }

    async fn lock_by_reference(
        &self,
        connection: &mut Connection,
        references: &[Reference],
    ) -> Result<Vec<MessageId>, Failure> {
        connection.write(format!("lock {}", names_of(references)))?;
        Ok(ids_of(&self.about(references)))
    }

    async fn lock_of_member(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<MessageId>, Failure> {
        connection.write(format!("lock messages of {}", member.0))?;
        Ok(ids_of(&self.of(member)))
    }

    async fn store(&self, connection: &mut Connection, message: &Message) -> Result<(), Failure> {
        let state = match &message.state {
            State::Waiting { letter, .. } => format!("waiting for {}", letter.address),
            State::Sent(_) => "sent".to_owned(),
            State::Failed(_) => "failed".to_owned(),
        };
        let reference = message.reference.as_ref().map_or("-", |known| &known.0);
        connection.write(format!("store {} {state} {reference}", message.id.0))
    }

    async fn delete(&self, connection: &mut Connection, ids: &[MessageId]) -> Result<(), Failure> {
        let ids: Vec<String> = ids.iter().map(|id| id.0.to_string()).collect();
        connection.write(format!("delete {}", ids.join(",")))
    }
}
