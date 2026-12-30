use participation_application::{
    Answer, Beds, Car, ChangedBy, GatheringId, Invitation, InvitationId, InvitationQueries,
    InvitationRepository, MemberId, Period, Response, ResponseCounts, ResponseStatus, SecretHash,
    Standing, TakenOut,
};
use sqlx::PgConnection;
use time::{OffsetDateTime, PrimitiveDateTime};
use use_case::Failure;

use crate::deletion::delete_rows;
use crate::{Tables, identifiers};

const SELECT: &str = "SELECT invitations.id, invitations.gathering_id, invitations.member_id, invitations.secret_hash, invitations.notified, invitations.taken_out, responses.status, responses.arrival, responses.departure, responses.beds, responses.bed_count, responses.car, responses.needs_ride, responses.free_seats, responses.comment, responses.changed_by, responses.changed_at FROM participation.invitations LEFT JOIN participation.responses ON responses.invitation_id = invitations.id";

#[derive(Clone, Copy, sqlx::Type)]
#[sqlx(type_name = "text", rename_all = "lowercase")]
enum StoredStatus {
    Accepted,
    Tentative,
    Declined,
}

#[derive(Clone, Copy, sqlx::Type)]
#[sqlx(type_name = "text", rename_all = "lowercase")]
enum StoredBeds {
    Need,
    Offer,
    None,
}

#[derive(Clone, Copy, sqlx::Type)]
#[sqlx(type_name = "text", rename_all = "lowercase")]
enum StoredAuthor {
    Member,
    Organizer,
}

#[derive(Clone, Copy, sqlx::Type)]
#[sqlx(type_name = "text", rename_all = "snake_case")]
pub enum StoredRemoval {
    Gathering,
    LineUp,
}

impl From<StoredRemoval> for TakenOut {
    fn from(stored: StoredRemoval) -> Self {
        match stored {
            StoredRemoval::Gathering => Self::ByHand,
            StoredRemoval::LineUp => Self::WithLineUp,
        }
    }
}

fn removal_text(taken_out: TakenOut) -> &'static str {
    match taken_out {
        TakenOut::ByHand => "gathering",
        TakenOut::WithLineUp => "line_up",
    }
}

#[derive(sqlx::FromRow)]
struct Row {
    id: i64,
    gathering_id: i64,
    member_id: i64,
    secret_hash: Option<Vec<u8>>,
    notified: bool,
    taken_out: Option<StoredRemoval>,
    #[sqlx(flatten)]
    answer: AnswerRow,
}

#[derive(sqlx::FromRow)]
pub struct AnswerRow {
    status: Option<StoredStatus>,
    arrival: Option<PrimitiveDateTime>,
    departure: Option<PrimitiveDateTime>,
    beds: Option<StoredBeds>,
    bed_count: Option<i16>,
    car: Option<bool>,
    needs_ride: Option<bool>,
    free_seats: Option<i16>,
    comment: Option<String>,
    changed_by: Option<StoredAuthor>,
    changed_at: Option<OffsetDateTime>,
}

impl AnswerRow {
    pub fn answer(&self) -> Option<Answer> {
        let status = match self.status? {
            StoredStatus::Accepted => ResponseStatus::Accepted,
            StoredStatus::Tentative => ResponseStatus::Tentative,
            StoredStatus::Declined => ResponseStatus::Declined,
        };
        let count = self.bed_count.unwrap_or_default();
        let beds = self.beds.map(|beds| match beds {
            StoredBeds::Need => Beds::Need(count),
            StoredBeds::Offer => Beds::Offer(count),
            StoredBeds::None => Beds::None,
        });
        let car = self.car.map(|drives| match (drives, self.needs_ride) {
            (true, _) => Car::Drive {
                free_seats: self.free_seats.unwrap_or_default(),
            },
            (false, Some(true)) => Car::Ride,
            (false, _) => Car::None,
        });
        let period = Period {
            arrival: self.arrival,
            departure: self.departure,
        };
        Some(Answer {
            response: Response::restored(status, period, beds, car, self.comment.clone()),
            changed_by: match self.changed_by? {
                StoredAuthor::Member => ChangedBy::Member,
                StoredAuthor::Organizer => ChangedBy::Organizer,
            },
            changed_at: self.changed_at?,
        })
    }
}

impl From<Row> for Invitation {
    fn from(row: Row) -> Self {
        let standing = Standing {
            id: Some(InvitationId(row.id)),
            gathering: GatheringId(row.gathering_id),
            member: MemberId(row.member_id),
            link_active: row.secret_hash.is_some(),
            notified: row.notified,
            taken_out: row.taken_out.map(TakenOut::from),
            answer: row.answer.answer(),
        };
        Self::restored(standing, row.secret_hash.map(SecretHash))
    }
}

async fn invitations_with(
    connection: &mut PgConnection,
    ids: Vec<i64>,
) -> Result<Vec<Invitation>, Failure> {
    let query = format!("{SELECT} WHERE invitations.id = ANY($1) ORDER BY invitations.id");
    let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(ids)
        .fetch_all(connection)
        .await?;
    Ok(rows.into_iter().map(Invitation::from).collect())
}

async fn store_answer(
    connection: &mut PgConnection,
    id: i64,
    answer: &Answer,
) -> Result<(), Failure> {
    let response = &answer.response;
    let period = response.period();
    let (beds, bed_count) = match response.beds() {
        Some(Beds::Need(count)) => (Some(StoredBeds::Need), Some(count)),
        Some(Beds::Offer(count)) => (Some(StoredBeds::Offer), Some(count)),
        Some(Beds::None) => (Some(StoredBeds::None), None),
        None => (None, None),
    };
    let (car, needs_ride, free_seats) = match response.car() {
        Some(Car::Drive { free_seats }) => (Some(true), false, Some(free_seats)),
        Some(Car::Ride) => (Some(false), true, None),
        Some(Car::None) => (Some(false), false, None),
        None => (None, false, None),
    };
    sqlx::query("INSERT INTO participation.responses (invitation_id, status, arrival, departure, beds, bed_count, car, needs_ride, free_seats, comment, changed_by, changed_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) ON CONFLICT (invitation_id) DO UPDATE SET status = $2, arrival = $3, departure = $4, beds = $5, bed_count = $6, car = $7, needs_ride = $8, free_seats = $9, comment = $10, changed_by = $11, changed_at = $12 WHERE responses.changed_at <> $12")
        .bind(id)
        .bind(match response.status() {
            ResponseStatus::Accepted => StoredStatus::Accepted,
            ResponseStatus::Tentative => StoredStatus::Tentative,
            ResponseStatus::Declined => StoredStatus::Declined,
        })
        .bind(period.arrival)
        .bind(period.departure)
        .bind(beds)
        .bind(bed_count)
        .bind(car)
        .bind(needs_ride)
        .bind(free_seats)
        .bind(response.comment())
        .bind(match answer.changed_by {
            ChangedBy::Member => StoredAuthor::Member,
            ChangedBy::Organizer => StoredAuthor::Organizer,
        })
        .bind(answer.changed_at)
        .execute(connection)
        .await?;
    Ok(())
}

impl InvitationRepository<PgConnection> for Tables {
    async fn load_for_change(
        &self,
        connection: &mut PgConnection,
        id: InvitationId,
    ) -> Result<Option<Invitation>, Failure> {
        let held: Vec<i64> =
            sqlx::query_scalar("SELECT id FROM participation.invitations WHERE id = $1 FOR UPDATE")
                .bind(id.0)
                .fetch_all(&mut *connection)
                .await?;
        Ok(invitations_with(connection, held).await?.pop())
    }

    async fn load_for_change_by_link(
        &self,
        connection: &mut PgConnection,
        link: &SecretHash,
    ) -> Result<Option<Invitation>, Failure> {
        let held: Vec<i64> = sqlx::query_scalar(
            "SELECT id FROM participation.invitations WHERE secret_hash = $1 FOR UPDATE",
        )
        .bind(&link.0)
        .fetch_all(&mut *connection)
        .await?;
        Ok(invitations_with(connection, held).await?.pop())
    }

    async fn load_for_change_at(
        &self,
        connection: &mut PgConnection,
        gatherings: &[GatheringId],
        members: &[MemberId],
    ) -> Result<Vec<Invitation>, Failure> {
        let held: Vec<i64> = sqlx::query_scalar("SELECT id FROM participation.invitations WHERE gathering_id = ANY($1) AND member_id = ANY($2) ORDER BY id FOR UPDATE")
            .bind(identifiers::gatherings(gatherings))
            .bind(identifiers::members(members))
            .fetch_all(&mut *connection)
            .await?;
        invitations_with(connection, held).await
    }

    async fn store_invitations(
        &self,
        connection: &mut PgConnection,
        invitations: &[Invitation],
    ) -> Result<Vec<Invitation>, Failure> {
        let gatherings: Vec<i64> = invitations
            .iter()
            .map(|known| known.gathering().0)
            .collect();
        let members: Vec<i64> = invitations.iter().map(|known| known.member().0).collect();
        let links: Vec<Option<Vec<u8>>> = invitations
            .iter()
            .map(|known| known.link().map(|link| link.0.clone()))
            .collect();
        let notified: Vec<bool> = invitations.iter().map(Invitation::is_notified).collect();
        let taken_out: Vec<Option<&str>> = invitations
            .iter()
            .map(|known| known.taken_out().map(removal_text))
            .collect();
        let ids: Vec<(i64, i64, i64)> = sqlx::query_as("INSERT INTO participation.invitations (gathering_id, member_id, secret_hash, notified, taken_out) SELECT * FROM unnest($1::bigint[], $2::bigint[], $3::bytea[], $4::boolean[], $5::text[]) ON CONFLICT (gathering_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, notified = EXCLUDED.notified, taken_out = EXCLUDED.taken_out RETURNING id, gathering_id, member_id")
            .bind(gatherings)
            .bind(members)
            .bind(links)
            .bind(notified)
            .bind(taken_out)
            .fetch_all(&mut *connection)
            .await?;
        let stored: Vec<Invitation> = invitations
            .iter()
            .map(|known| {
                let id = ids.iter().find(|(_, gathering, member)| {
                    (*gathering, *member) == (known.gathering().0, known.member().0)
                });
                let standing = Standing {
                    id: id.map(|(id, _, _)| InvitationId(*id)),
                    ..known.standing()
                };
                Invitation::restored(standing, known.link().cloned())
            })
            .collect();
        let unanswered: Vec<i64> = stored
            .iter()
            .filter(|known| known.answer().is_none())
            .filter_map(|known| known.id().map(|id| id.0))
            .collect();
        sqlx::query("DELETE FROM participation.responses WHERE invitation_id = ANY($1)")
            .bind(unanswered)
            .execute(&mut *connection)
            .await?;
        for invitation in &stored {
            if let (Some(id), Some(answer)) = (invitation.id(), invitation.answer()) {
                store_answer(connection, id.0, answer).await?;
            }
        }
        Ok(stored)
    }

    async fn lock_invitations_at(
        &self,
        connection: &mut PgConnection,
        gatherings: &[GatheringId],
    ) -> Result<Vec<InvitationId>, Failure> {
        let held: Vec<i64> = sqlx::query_scalar("SELECT id FROM participation.invitations WHERE gathering_id = ANY($1) ORDER BY id FOR UPDATE")
            .bind(identifiers::gatherings(gatherings))
            .fetch_all(connection)
            .await?;
        Ok(held.into_iter().map(InvitationId).collect())
    }

    async fn delete_invitations(
        &self,
        connection: &mut PgConnection,
        ids: &[InvitationId],
    ) -> Result<u64, Failure> {
        let statements = [
            "DELETE FROM participation.responses WHERE invitation_id = ANY($1)",
            "DELETE FROM participation.invitations WHERE id = ANY($1)",
        ];
        delete_rows(connection, &statements, &identifiers::invitations(ids)).await
    }

    async fn delete_invitations_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        let held: Vec<i64> = sqlx::query_scalar(
            "SELECT id FROM participation.invitations WHERE member_id = $1 ORDER BY id FOR UPDATE",
        )
        .bind(member.0)
        .fetch_all(&mut *connection)
        .await?;
        let held: Vec<InvitationId> = held.into_iter().map(InvitationId).collect();
        self.delete_invitations(connection, &held).await?;
        Ok(())
    }

    async fn clear_comments_of_responses_at(
        &self,
        connection: &mut PgConnection,
        gatherings: &[GatheringId],
    ) -> Result<u64, Failure> {
        let cleared = sqlx::query("UPDATE participation.responses SET comment = NULL FROM participation.invitations WHERE invitations.id = responses.invitation_id AND responses.comment IS NOT NULL AND invitations.gathering_id = ANY($1)")
            .bind(identifiers::gatherings(gatherings))
            .execute(connection)
            .await?;
        Ok(cleared.rows_affected())
    }
}

#[derive(sqlx::FromRow)]
struct CountsRow {
    gathering_id: i64,
    accepted: i64,
    tentative: i64,
    declined: i64,
    pending: i64,
    notified: i64,
}

impl InvitationQueries<PgConnection> for Tables {
    async fn standing(
        &self,
        connection: &mut PgConnection,
        id: InvitationId,
    ) -> Result<Option<Standing>, Failure> {
        let found = invitations_with(connection, vec![id.0]).await?.pop();
        Ok(found.map(|invitation| invitation.standing()))
    }

    async fn standing_by_link(
        &self,
        connection: &mut PgConnection,
        link: &SecretHash,
    ) -> Result<Option<Standing>, Failure> {
        let query = format!("{SELECT} WHERE invitations.secret_hash = $1");
        let row: Option<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(&link.0)
            .fetch_optional(connection)
            .await?;
        Ok(row.map(|row| Invitation::from(row).standing()))
    }

    async fn standings_at(
        &self,
        connection: &mut PgConnection,
        gatherings: &[GatheringId],
    ) -> Result<Vec<Standing>, Failure> {
        let query =
            format!("{SELECT} WHERE invitations.gathering_id = ANY($1) ORDER BY invitations.id");
        let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(identifiers::gatherings(gatherings))
            .fetch_all(connection)
            .await?;
        Ok(rows
            .into_iter()
            .map(|row| Invitation::from(row).standing())
            .collect())
    }

    async fn standings_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<Standing>, Failure> {
        let query = format!("{SELECT} WHERE invitations.member_id = $1 ORDER BY invitations.id");
        let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(member.0)
            .fetch_all(connection)
            .await?;
        Ok(rows
            .into_iter()
            .map(|row| Invitation::from(row).standing())
            .collect())
    }

    async fn counts_at(
        &self,
        connection: &mut PgConnection,
        gatherings: &[GatheringId],
    ) -> Result<Vec<(GatheringId, ResponseCounts)>, Failure> {
        let rows: Vec<CountsRow> = sqlx::query_as("SELECT invitations.gathering_id, count(*) FILTER (WHERE responses.status = 'accepted') AS accepted, count(*) FILTER (WHERE responses.status = 'tentative') AS tentative, count(*) FILTER (WHERE responses.status = 'declined') AS declined, count(*) FILTER (WHERE responses.invitation_id IS NULL) AS pending, count(*) FILTER (WHERE invitations.notified) AS notified FROM participation.invitations LEFT JOIN participation.responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = ANY($1) AND invitations.taken_out IS NULL GROUP BY invitations.gathering_id")
            .bind(identifiers::gatherings(gatherings))
            .fetch_all(connection)
            .await?;
        Ok(rows
            .into_iter()
            .map(|row| {
                let counts = ResponseCounts {
                    accepted: row.accepted,
                    tentative: row.tentative,
                    declined: row.declined,
                    pending: row.pending,
                    notified: row.notified,
                };
                (GatheringId(row.gathering_id), counts)
            })
            .collect())
    }
}
