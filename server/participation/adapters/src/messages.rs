use delivery_application::{
    MessageQueries, MessageRepository, Progress, Reference, hold_waiting_messages_of_member_in,
    newest_messages_in, release_messages_in, remove_messages_in, withdraw_messages_in,
    withdraw_messages_of_member_in,
};
use participation_application::{
    InvitationId, MailState, MailSubject, MemberId, Messages, NewestMail, ProjectId,
};
use sqlx::PgConnection;
use time::OffsetDateTime;
use use_case::Failure;

use crate::Contexts;

pub fn reference_to(subject: MailSubject) -> Reference {
    Reference(match subject {
        MailSubject::Invitation(id) => format!("invitation/{}", id.0),
        MailSubject::Project(id) => format!("project/{}", id.0),
    })
}

fn subject_of(reference: &Reference) -> Option<MailSubject> {
    let (kind, id) = reference.0.split_once('/')?;
    let id = id.parse().ok()?;
    match kind {
        "invitation" => Some(MailSubject::Invitation(InvitationId(id))),
        "project" => Some(MailSubject::Project(ProjectId(id))),
        _ => None,
    }
}

fn references_to(about: &[MailSubject]) -> Vec<Reference> {
    about.iter().copied().map(reference_to).collect()
}

fn state_of(progress: Progress) -> MailState {
    match progress {
        Progress::Waiting => MailState::Waiting,
        Progress::Sent => MailState::Sent,
        Progress::Failed => MailState::Failed,
    }
}

impl<R, P, Z, D, T> Messages<PgConnection> for Contexts<R, P, Z, D, T>
where
    R: Sync,
    P: Sync,
    Z: Sync,
    D: MessageQueries<PgConnection> + MessageRepository<PgConnection>,
    T: Sync,
{
    async fn hold_waiting(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        hold_waiting_messages_of_member_in(&self.delivery, connection, member).await
    }

    async fn newest(
        &self,
        connection: &mut PgConnection,
        about: &[MailSubject],
    ) -> Result<Vec<NewestMail>, Failure> {
        let found = newest_messages_in(&self.delivery, connection, &references_to(about)).await?;
        Ok(found
            .into_iter()
            .filter_map(|message| {
                Some(NewestMail {
                    about: subject_of(&message.reference)?,
                    member: message.member,
                    state: state_of(message.progress),
                    first_left_queued_at: message.first_finished_queued_at,
                })
            })
            .collect())
    }

    async fn withdraw(
        &self,
        connection: &mut PgConnection,
        about: &[MailSubject],
    ) -> Result<(), Failure> {
        withdraw_messages_in(&self.delivery, connection, &references_to(about)).await
    }

    async fn withdraw_for_member(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
        about: &[MailSubject],
    ) -> Result<(), Failure> {
        let references = references_to(about);
        withdraw_messages_of_member_in(&self.delivery, connection, member, &references).await
    }

    async fn release(
        &self,
        connection: &mut PgConnection,
        about: &[MailSubject],
        queued_since: OffsetDateTime,
    ) -> Result<(), Failure> {
        release_messages_in(
            &self.delivery,
            connection,
            &references_to(about),
            queued_since,
        )
        .await
    }

    async fn remove(
        &self,
        connection: &mut PgConnection,
        about: &[MailSubject],
    ) -> Result<u64, Failure> {
        remove_messages_in(&self.delivery, connection, &references_to(about)).await
    }
}
