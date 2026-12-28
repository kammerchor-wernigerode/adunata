use delivery_application::{
    Clock, Letter, MemberId, Message, MessageId, MessageQueries, MessageRecord, MessageRepository,
    NewestMessage, Progress, Reference, State,
};
use sqlx::PgConnection;
use time::OffsetDateTime;
use use_case::Failure;

use crate::Tables;

#[derive(sqlx::FromRow)]
struct Row {
    id: i64,
    reference: Option<String>,
    created_at: OffsetDateTime,
    expires_at: Option<OffsetDateTime>,
    attempts: i32,
    next_attempt_at: OffsetDateTime,
    sent_at: Option<OffsetDateTime>,
    failed_at: Option<OffsetDateTime>,
    recipient: Option<String>,
    recipient_name: Option<String>,
    subject: Option<String>,
    text_body: Option<String>,
    html_body: Option<String>,
    calendar: Option<String>,
}

#[derive(sqlx::FromRow)]
struct RecordRow {
    reference: Option<String>,
    created_at: OffsetDateTime,
    attempts: i32,
    next_attempt_at: OffsetDateTime,
    sent_at: Option<OffsetDateTime>,
    failed_at: Option<OffsetDateTime>,
    expires_at: Option<OffsetDateTime>,
    recipient_name: Option<String>,
    recipient: Option<String>,
    subject: Option<String>,
    calendar: Option<String>,
}

impl From<RecordRow> for MessageRecord {
    fn from(row: RecordRow) -> Self {
        Self {
            progress: progress(row.sent_at.is_some(), row.failed_at.is_some()),
            reference: row.reference.map(Reference),
            queued_at: row.created_at,
            attempts: row.attempts,
            planned_attempt_at: row.next_attempt_at,
            sent_at: row.sent_at,
            failed_at: row.failed_at,
            link_expires_at: row.expires_at,
            recipient_name: row.recipient_name,
            recipient_address: row.recipient,
            subject: row.subject,
            calendar: row.calendar,
        }
    }
}

fn progress(sent: bool, failed: bool) -> Progress {
    match (sent, failed) {
        (true, _) => Progress::Sent,
        (false, true) => Progress::Failed,
        (false, false) => Progress::Waiting,
    }
}

impl TryFrom<Row> for Message {
    type Error = Failure;

    fn try_from(row: Row) -> Result<Self, Failure> {
        let state = match (row.sent_at, row.failed_at) {
            (Some(sent_at), _) => State::Sent(sent_at),
            (None, Some(failed_at)) => State::Failed(failed_at),
            (None, None) => State::Waiting {
                letter: Letter {
                    address: present(row.recipient)?,
                    name: row.recipient_name,
                    subject: present(row.subject)?,
                    text: present(row.text_body)?,
                    html: present(row.html_body)?,
                    calendar: row.calendar,
                },
                next_attempt: row.next_attempt_at,
            },
        };
        Ok(Self {
            id: MessageId(row.id),
            reference: row.reference.map(Reference),
            queued_at: row.created_at,
            expires_at: row.expires_at,
            attempts: u32::try_from(row.attempts)?,
            state,
        })
    }
}

fn present(content: Option<String>) -> Result<String, Failure> {
    content.ok_or_else(|| Failure::new(sqlx::Error::RowNotFound))
}

fn restored(rows: Vec<Row>) -> Result<Vec<Message>, Failure> {
    rows.into_iter().map(Message::try_from).collect()
}

fn names_of(references: &[Reference]) -> Vec<&str> {
    references.iter().map(|known| known.0.as_str()).collect()
}

impl MessageRepository<PgConnection> for Tables {
    async fn insert(
        &self,
        connection: &mut PgConnection,
        recipient: MemberId,
        reference: Option<&Reference>,
        letter: &Letter,
        expires_at: Option<OffsetDateTime>,
    ) -> Result<(), Failure> {
        sqlx::query("INSERT INTO delivery.messages (member_id, reference, recipient, recipient_name, subject, text_body, html_body, calendar, expires_at, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, statement_timestamp())")
            .bind(recipient.0)
            .bind(reference.map(|reference| &reference.0))
            .bind(&letter.address)
            .bind(&letter.name)
            .bind(&letter.subject)
            .bind(&letter.text)
            .bind(&letter.html)
            .bind(&letter.calendar)
            .bind(expires_at)
            .execute(connection)
            .await?;
        Ok(())
    }

    async fn load_next_due(
        &self,
        connection: &mut PgConnection,
        now: OffsetDateTime,
    ) -> Result<Option<Message>, Failure> {
        let row: Option<Row> = sqlx::query_as("SELECT * FROM delivery.messages WHERE sent_at IS NULL AND failed_at IS NULL AND next_attempt_at <= $1 ORDER BY next_attempt_at, id LIMIT 1 FOR UPDATE SKIP LOCKED")
            .bind(now)
            .fetch_optional(connection)
            .await?;
        row.map(Message::try_from).transpose()
    }

    async fn load_waiting_by_reference_for_change(
        &self,
        connection: &mut PgConnection,
        references: &[Reference],
    ) -> Result<Vec<Message>, Failure> {
        let rows: Vec<Row> = sqlx::query_as(
            "SELECT * FROM delivery.messages WHERE reference = ANY($1) AND sent_at IS NULL AND failed_at IS NULL ORDER BY id FOR UPDATE",
        )
        .bind(names_of(references))
        .fetch_all(connection)
        .await?;
        restored(rows)
    }

    async fn load_waiting_of_member_for_change(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<Message>, Failure> {
        let rows: Vec<Row> = sqlx::query_as(
            "SELECT * FROM delivery.messages WHERE member_id = $1 AND sent_at IS NULL AND failed_at IS NULL ORDER BY id FOR UPDATE",
        )
        .bind(member.0)
        .fetch_all(connection)
        .await?;
        restored(rows)
    }

    async fn lock_by_reference(
        &self,
        connection: &mut PgConnection,
        references: &[Reference],
    ) -> Result<Vec<MessageId>, Failure> {
        let ids: Vec<i64> = sqlx::query_scalar(
            "SELECT id FROM delivery.messages WHERE reference = ANY($1) ORDER BY id FOR UPDATE",
        )
        .bind(names_of(references))
        .fetch_all(connection)
        .await?;
        Ok(ids.into_iter().map(MessageId).collect())
    }

    async fn lock_of_member(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<MessageId>, Failure> {
        let ids: Vec<i64> = sqlx::query_scalar(
            "SELECT id FROM delivery.messages WHERE member_id = $1 ORDER BY id FOR UPDATE",
        )
        .bind(member.0)
        .fetch_all(connection)
        .await?;
        Ok(ids.into_iter().map(MessageId).collect())
    }

    async fn store(&self, connection: &mut PgConnection, message: &Message) -> Result<(), Failure> {
        let (letter, next_attempt, sent_at, failed_at) = match &message.state {
            State::Waiting {
                letter,
                next_attempt,
            } => (Some(letter), Some(next_attempt), None, None),
            State::Sent(at) => (None, None, Some(at), None),
            State::Failed(at) => (None, None, None, Some(at)),
        };
        sqlx::query("UPDATE delivery.messages SET reference = $2, attempts = $3, next_attempt_at = COALESCE($4, next_attempt_at), sent_at = $5, failed_at = $6, recipient = $7, recipient_name = $8, subject = $9, text_body = $10, html_body = $11, calendar = $12 WHERE id = $1")
            .bind(message.id.0)
            .bind(message.reference.as_ref().map(|reference| &reference.0))
            .bind(i32::try_from(message.attempts)?)
            .bind(next_attempt)
            .bind(sent_at)
            .bind(failed_at)
            .bind(letter.map(|letter| &letter.address))
            .bind(letter.and_then(|letter| letter.name.as_ref()))
            .bind(letter.map(|letter| &letter.subject))
            .bind(letter.map(|letter| &letter.text))
            .bind(letter.map(|letter| &letter.html))
            .bind(letter.and_then(|letter| letter.calendar.as_ref()))
            .execute(connection)
            .await?;
        Ok(())
    }

    async fn delete(
        &self,
        connection: &mut PgConnection,
        ids: &[MessageId],
    ) -> Result<(), Failure> {
        let ids: Vec<i64> = ids.iter().map(|id| id.0).collect();
        sqlx::query("DELETE FROM delivery.messages WHERE id = ANY($1)")
            .bind(ids)
            .execute(connection)
            .await?;
        Ok(())
    }
}

impl MessageQueries<PgConnection> for Tables {
    async fn newest_messages(
        &self,
        connection: &mut PgConnection,
        references: &[Reference],
    ) -> Result<Vec<NewestMessage>, Failure> {
        let rows: Vec<(String, i64, bool, bool, Option<OffsetDateTime>)> = sqlx::query_as("SELECT DISTINCT ON (reference, member_id) reference, member_id, sent_at IS NOT NULL, failed_at IS NOT NULL, min(created_at) FILTER (WHERE sent_at IS NOT NULL OR failed_at IS NOT NULL) OVER (PARTITION BY reference, member_id) FROM delivery.messages WHERE reference = ANY($1) AND member_id IS NOT NULL ORDER BY reference, member_id, id DESC")
            .bind(names_of(references))
            .fetch_all(connection)
            .await?;
        Ok(rows
            .into_iter()
            .map(
                |(reference, member, sent, failed, first_finished_queued_at)| NewestMessage {
                    reference: Reference(reference),
                    member: MemberId(member),
                    progress: progress(sent, failed),
                    first_finished_queued_at,
                },
            )
            .collect())
    }

    async fn records_of_member(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<MessageRecord>, Failure> {
        let rows: Vec<RecordRow> = sqlx::query_as("SELECT reference, created_at, attempts, next_attempt_at, sent_at, failed_at, expires_at, recipient_name, recipient, subject, calendar FROM delivery.messages WHERE member_id = $1 ORDER BY created_at, id")
            .bind(member.0)
            .fetch_all(connection)
            .await?;
        Ok(rows.into_iter().map(MessageRecord::from).collect())
    }
}

impl Clock<PgConnection> for Tables {
    async fn now(&self, connection: &mut PgConnection) -> Result<OffsetDateTime, Failure> {
        Ok(sqlx::query_scalar("SELECT clock_timestamp()")
            .fetch_one(connection)
            .await?)
    }
}
