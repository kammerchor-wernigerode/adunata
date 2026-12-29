use participation_application::{
    Decline, GatheringId, HeardSchedule, InvitationId, MemberId, ProjectId, RecordQueries,
    StoredInvitation, StoredProjectLink, TakenOut,
};
use sqlx::PgConnection;
use time::OffsetDateTime;
use use_case::Failure;

use crate::Tables;
use crate::change_store::HeardRow;
use crate::invitation_store::{AnswerRow, StoredRemoval};

#[derive(sqlx::FromRow)]
struct InvitationRow {
    id: i64,
    gathering_id: i64,
    created_at: OffsetDateTime,
    notified: bool,
    link_stored: bool,
    taken_out: Option<StoredRemoval>,
    #[sqlx(flatten)]
    answer: AnswerRow,
}

#[derive(sqlx::FromRow)]
struct LinkRow {
    project_id: i64,
    asked: bool,
    link_stored: bool,
    created_at: OffsetDateTime,
    named: Vec<i64>,
    with_old_link: Vec<i64>,
}

#[derive(sqlx::FromRow)]
struct DeclineRow {
    project_id: i64,
    gathering_id: i64,
    comment: Option<String>,
    changed_at: OffsetDateTime,
}

fn stored_invitation(row: &InvitationRow) -> StoredInvitation {
    StoredInvitation {
        id: InvitationId(row.id),
        gathering: GatheringId(row.gathering_id),
        created_at: row.created_at,
        notified: row.notified,
        taken_out: row.taken_out.map(TakenOut::from),
        link_stored: row.link_stored,
        answer: row.answer.answer(),
    }
}

fn stored_project_link(row: LinkRow, declines: &[DeclineRow]) -> StoredProjectLink {
    StoredProjectLink {
        project: ProjectId(row.project_id),
        asked: row.asked,
        link_stored: row.link_stored,
        created_at: row.created_at,
        declines: declines
            .iter()
            .filter(|decline| decline.project_id == row.project_id)
            .map(|decline| Decline {
                gathering: GatheringId(decline.gathering_id),
                comment: decline.comment.clone(),
                changed_at: decline.changed_at,
            })
            .collect(),
        named: row.named.into_iter().map(GatheringId).collect(),
        with_old_link: row.with_old_link.into_iter().map(GatheringId).collect(),
    }
}

impl RecordQueries<PgConnection> for Tables {
    async fn stored_invitations_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<StoredInvitation>, Failure> {
        let rows: Vec<InvitationRow> = sqlx::query_as("SELECT invitations.id, invitations.gathering_id, invitations.created_at, invitations.notified, invitations.secret_hash IS NOT NULL AS link_stored, invitations.taken_out, responses.status, responses.arrival, responses.departure, responses.beds, responses.bed_count, responses.car, responses.needs_ride, responses.free_seats, responses.comment, responses.changed_by, responses.changed_at FROM participation.invitations LEFT JOIN participation.responses ON responses.invitation_id = invitations.id WHERE invitations.member_id = $1")
            .bind(member.0)
            .fetch_all(connection)
            .await?;
        Ok(rows.iter().map(stored_invitation).collect())
    }

    async fn stored_project_links_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<StoredProjectLink>, Failure> {
        let links: Vec<LinkRow> = sqlx::query_as("SELECT project_id, asked, secret_hash IS NOT NULL AS link_stored, created_at, ARRAY(SELECT gathering_id FROM participation.project_mail_gatherings AS named WHERE named.project_id = project_links.project_id AND named.member_id = $1) AS named, ARRAY(SELECT gathering_id FROM participation.project_link_old_links AS old_links WHERE old_links.project_id = project_links.project_id AND old_links.member_id = $1) AS with_old_link FROM participation.project_links WHERE member_id = $1")
            .bind(member.0)
            .fetch_all(&mut *connection)
            .await?;
        let declines: Vec<DeclineRow> = sqlx::query_as("SELECT project_id, gathering_id, comment, changed_at FROM participation.asked_declines WHERE member_id = $1")
            .bind(member.0)
            .fetch_all(connection)
            .await?;
        let stored = links
            .into_iter()
            .map(|link| stored_project_link(link, &declines));
        Ok(stored.collect())
    }

    async fn heard_schedules_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<(GatheringId, HeardSchedule)>, Failure> {
        let rows: Vec<HeardRow> = sqlx::query_as("SELECT gathering_id, member_id, first_day, last_day, start_time, start_zone, end_time, end_zone, places FROM participation.heard_schedules WHERE member_id = $1")
            .bind(member.0)
            .fetch_all(connection)
            .await?;
        Ok(rows
            .into_iter()
            .map(|row| (row.gathering(), row.into()))
            .collect())
    }
}
