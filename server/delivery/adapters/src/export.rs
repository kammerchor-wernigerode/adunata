use delivery_application::{MessageRecord, Progress};
use serde::Serialize;
use time::OffsetDateTime;
use time::serde::rfc3339;
use utoipa::ToSchema;

#[derive(Clone, Copy, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum ExportedMailState {
    Waiting,
    Sent,
    Failed,
}

/// A mail to the member without its text. Once it is sent or failed, recipient, subject and calendar file are null.
#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedMail {
    state: ExportedMailState,
    /// What the mail is about, `invitation/<id>` or `project/<id>`, `sign-in/<id>` with the id of the member for a sign-in mail, or null for a mail that belongs to none of them, such as some cancellation mails and sign-in mails that an earlier release queued.
    about: Option<String>,
    #[serde(with = "rfc3339")]
    queued_at: OffsetDateTime,
    attempts: i32,
    #[serde(with = "rfc3339")]
    planned_attempt_at: OffsetDateTime,
    #[serde(with = "rfc3339::option")]
    sent_at: Option<OffsetDateTime>,
    #[serde(with = "rfc3339::option")]
    failed_at: Option<OffsetDateTime>,
    #[serde(with = "rfc3339::option")]
    link_expires_at: Option<OffsetDateTime>,
    recipient_name: Option<String>,
    recipient_address: Option<String>,
    subject: Option<String>,
    calendar: Option<String>,
}

impl From<Progress> for ExportedMailState {
    fn from(progress: Progress) -> Self {
        match progress {
            Progress::Waiting => Self::Waiting,
            Progress::Sent => Self::Sent,
            Progress::Failed => Self::Failed,
        }
    }
}

impl From<MessageRecord> for ExportedMail {
    fn from(record: MessageRecord) -> Self {
        Self {
            state: record.progress.into(),
            about: record.reference.map(|reference| reference.0),
            queued_at: record.queued_at,
            attempts: record.attempts,
            planned_attempt_at: record.planned_attempt_at,
            sent_at: record.sent_at,
            failed_at: record.failed_at,
            link_expires_at: record.link_expires_at,
            recipient_name: record.recipient_name,
            recipient_address: record.recipient_address,
            subject: record.subject,
            calendar: record.calendar,
        }
    }
}
