use std::collections::BTreeMap;

use participation_application::{
    ChangeRepository, GatheringId, HeardSchedule, HeardTime, HeardTimes, MemberId, StoredChange,
};
use sqlx::PgConnection;
use time::{Date, OffsetDateTime, Time};
use use_case::Failure;

use crate::deletion::delete_rows;
use crate::{Tables, identifiers};

#[derive(sqlx::FromRow)]
pub struct HeardRow {
    gathering_id: i64,
    member_id: i64,
    first_day: Date,
    last_day: Date,
    start_time: Option<Time>,
    start_zone: Option<String>,
    end_time: Option<Time>,
    end_zone: Option<String>,
    days_probable: bool,
    places: Vec<String>,
    places_probable: bool,
    mail_waits: bool,
}

fn heard_time(time: Option<Time>, zone: Option<String>) -> Option<HeardTime> {
    let (time, zone) = time.zip(zone)?;
    Some(HeardTime { time, zone })
}

impl HeardRow {
    fn member(&self) -> MemberId {
        MemberId(self.member_id)
    }
}

impl From<HeardRow> for StoredChange {
    fn from(row: HeardRow) -> Self {
        Self {
            gathering: GatheringId(row.gathering_id),
            mail_waits: row.mail_waits,
            heard: row.into(),
        }
    }
}

impl From<HeardRow> for HeardSchedule {
    fn from(row: HeardRow) -> Self {
        Self {
            first_day: row.first_day,
            last_day: row.last_day,
            times: heard_time(row.start_time, row.start_zone)
                .zip(heard_time(row.end_time, row.end_zone))
                .map(|(start, end)| HeardTimes { start, end }),
            days_probable: row.days_probable,
            places: row.places,
            places_probable: row.places_probable,
        }
    }
}

impl ChangeRepository<PgConnection> for Tables {
    async fn heard_schedules_at(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<BTreeMap<MemberId, HeardSchedule>, Failure> {
        let rows: Vec<HeardRow> = sqlx::query_as("SELECT gathering_id, member_id, first_day, last_day, start_time, start_zone, end_time, end_zone, days_probable, places, places_probable, mail_waits FROM participation.heard_schedules WHERE gathering_id = $1")
            .bind(gathering.0)
            .fetch_all(connection)
            .await?;
        Ok(rows
            .into_iter()
            .map(|row| (row.member(), row.into()))
            .collect())
    }

    async fn keep_heard_schedule(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
        members: &[MemberId],
        heard: &HeardSchedule,
    ) -> Result<(), Failure> {
        let start = heard.times.as_ref().map(|times| &times.start);
        let end = heard.times.as_ref().map(|times| &times.end);
        sqlx::query("INSERT INTO participation.heard_schedules (gathering_id, member_id, first_day, last_day, start_time, start_zone, end_time, end_zone, days_probable, places, places_probable) SELECT $1, unnest($2::bigint[]), $3, $4, $5, $6, $7, $8, $9, $10, $11 ON CONFLICT (gathering_id, member_id) DO NOTHING")
            .bind(gathering.0)
            .bind(identifiers::members(members))
            .bind(heard.first_day)
            .bind(heard.last_day)
            .bind(start.map(|start| start.time))
            .bind(start.map(|start| start.zone.as_str()))
            .bind(end.map(|end| end.time))
            .bind(end.map(|end| end.zone.as_str()))
            .bind(heard.days_probable)
            .bind(&heard.places)
            .bind(heard.places_probable)
            .execute(connection)
            .await?;
        Ok(())
    }

    async fn delete_heard_schedules(
        &self,
        connection: &mut PgConnection,
        told: &[(GatheringId, MemberId)],
    ) -> Result<(), Failure> {
        let (gatherings, members): (Vec<i64>, Vec<i64>) = told
            .iter()
            .map(|(gathering, member)| (gathering.0, member.0))
            .unzip();
        sqlx::query("DELETE FROM participation.heard_schedules WHERE (gathering_id, member_id) IN (SELECT * FROM unnest($1::bigint[], $2::bigint[]))")
            .bind(gatherings)
            .bind(members)
            .execute(connection)
            .await?;
        Ok(())
    }

    async fn delete_heard_schedules_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        for statement in [
            "SELECT 1 FROM participation.heard_schedules WHERE member_id = $1 ORDER BY gathering_id FOR UPDATE",
            "DELETE FROM participation.heard_schedules WHERE member_id = $1",
        ] {
            sqlx::query(statement)
                .bind(member.0)
                .execute(&mut *connection)
                .await?;
        }
        Ok(())
    }

    async fn delete_changes_at(
        &self,
        connection: &mut PgConnection,
        gatherings: &[GatheringId],
    ) -> Result<u64, Failure> {
        let ids = identifiers::gatherings(gatherings);
        let waiting =
            ["DELETE FROM participation.waiting_change_mails WHERE gathering_id = ANY($1)"];
        let heard = ["DELETE FROM participation.heard_schedules WHERE gathering_id = ANY($1)"];
        let waited = delete_rows(connection, &waiting, &ids).await?;
        sqlx::query("SELECT 1 FROM participation.heard_schedules WHERE gathering_id = ANY($1) ORDER BY gathering_id, member_id FOR UPDATE")
            .bind(&ids)
            .execute(&mut *connection)
            .await?;
        Ok(waited + delete_rows(connection, &heard, &ids).await?)
    }

    async fn members_with_waiting_mail(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<Vec<MemberId>, Failure> {
        let found: Vec<i64> = sqlx::query_scalar("SELECT member_id FROM participation.heard_schedules JOIN participation.waiting_change_mails USING (gathering_id) WHERE gathering_id = $1 AND mail_waits")
            .bind(gathering.0)
            .fetch_all(connection)
            .await?;
        Ok(found.into_iter().map(MemberId).collect())
    }

    async fn let_mails_wait(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
        members: &[MemberId],
    ) -> Result<(), Failure> {
        sqlx::query("UPDATE participation.heard_schedules SET mail_waits = true WHERE gathering_id = $1 AND member_id = ANY($2)")
            .bind(gathering.0)
            .bind(identifiers::members(members))
            .execute(connection)
            .await?;
        Ok(())
    }

    async fn plan_change_mails(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
        due_at: OffsetDateTime,
    ) -> Result<(), Failure> {
        sqlx::query("INSERT INTO participation.waiting_change_mails (gathering_id, due_at) VALUES ($1, $2) ON CONFLICT (gathering_id) DO UPDATE SET due_at = $2")
            .bind(gathering.0)
            .bind(due_at)
            .execute(connection)
            .await?;
        Ok(())
    }

    async fn postpone_change_mails(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
        due_at: OffsetDateTime,
    ) -> Result<(), Failure> {
        sqlx::query("UPDATE participation.waiting_change_mails SET due_at = GREATEST(due_at, $2) WHERE gathering_id = $1")
            .bind(gathering.0)
            .bind(due_at)
            .execute(connection)
            .await?;
        Ok(())
    }

    async fn drop_change_mails(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<(), Failure> {
        for statement in [
            "DELETE FROM participation.waiting_change_mails WHERE gathering_id = $1",
            "UPDATE participation.heard_schedules SET mail_waits = false WHERE gathering_id = $1 AND mail_waits",
        ] {
            sqlx::query(statement)
                .bind(gathering.0)
                .execute(&mut *connection)
                .await?;
        }
        Ok(())
    }

    async fn gatherings_with_due_change_mails(
        &self,
        connection: &mut PgConnection,
        now: OffsetDateTime,
    ) -> Result<Vec<GatheringId>, Failure> {
        let due: Vec<i64> = sqlx::query_scalar("SELECT gathering_id FROM participation.waiting_change_mails WHERE due_at <= $1 ORDER BY due_at, gathering_id")
            .bind(now)
            .fetch_all(connection)
            .await?;
        Ok(due.into_iter().map(GatheringId).collect())
    }

    async fn lock_due_change_mails(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
        now: OffsetDateTime,
    ) -> Result<bool, Failure> {
        let held: Option<i64> = sqlx::query_scalar("SELECT gathering_id FROM participation.waiting_change_mails WHERE gathering_id = $1 AND due_at <= $2 FOR UPDATE")
            .bind(gathering.0)
            .bind(now)
            .fetch_optional(connection)
            .await?;
        Ok(held.is_some())
    }
}
