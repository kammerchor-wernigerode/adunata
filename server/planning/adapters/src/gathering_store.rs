use planning_application::{
    Days, Gathering, GatheringDescription, GatheringDetails, GatheringId, GatheringQueries,
    GatheringRecord, GatheringRepository, NamedProject, NewGathering, Places, ProjectId,
    ResponseDeadline, Revision, Times, Title, ZonedTime,
};
use sqlx::PgConnection;
use time::{Date, OffsetDateTime, Time};
use use_case::Failure;

use crate::Tables;

const SELECT: &str = "SELECT id, title, places, places_probable, description, first_day, last_day, days_probable, start_time, start_zone, end_time, end_zone, response_deadline_days, cancelled_at, created_at, changed_at, version, ARRAY(SELECT projects.id FROM planning.gathering_projects JOIN planning.projects ON projects.id = gathering_projects.project_id WHERE gathering_projects.gathering_id = gatherings.id ORDER BY lower(projects.name), projects.id) AS project_ids, ARRAY(SELECT projects.name FROM planning.gathering_projects JOIN planning.projects ON projects.id = gathering_projects.project_id WHERE gathering_projects.gathering_id = gatherings.id ORDER BY lower(projects.name), projects.id) AS project_names FROM planning.gatherings";

#[derive(sqlx::FromRow)]
struct Row {
    id: i64,
    title: String,
    places: Vec<String>,
    places_probable: bool,
    description: Option<String>,
    first_day: Date,
    last_day: Date,
    days_probable: bool,
    start_time: Option<Time>,
    start_zone: Option<String>,
    end_time: Option<Time>,
    end_zone: Option<String>,
    response_deadline_days: Option<i32>,
    cancelled_at: Option<OffsetDateTime>,
    created_at: OffsetDateTime,
    changed_at: OffsetDateTime,
    version: i32,
    project_ids: Vec<i64>,
    project_names: Vec<String>,
}

fn zoned(time: Option<Time>, zone: Option<String>) -> Option<ZonedTime> {
    let (time, zone) = time.zip(zone)?;
    Some(ZonedTime { time, zone })
}

impl From<Row> for GatheringRecord {
    fn from(row: Row) -> Self {
        let times = zoned(row.start_time, row.start_zone)
            .zip(zoned(row.end_time, row.end_zone))
            .map(|(start, end)| Times { start, end });
        Self {
            id: GatheringId(row.id),
            details: GatheringDetails {
                title: Title::restored(&row.title),
                places: Places::restored(row.places),
                places_probable: row.places_probable,
                description: row
                    .description
                    .as_deref()
                    .map(GatheringDescription::restored),
                days: Days::restored(row.first_day, row.last_day, times),
                days_probable: row.days_probable,
                deadline: row.response_deadline_days.map(ResponseDeadline::restored),
            },
            cancelled_at: row.cancelled_at,
            projects: row
                .project_ids
                .into_iter()
                .zip(row.project_names)
                .map(|(id, name)| NamedProject {
                    id: ProjectId(id),
                    name,
                })
                .collect(),
            revision: Revision {
                created_at: row.created_at,
                changed_at: row.changed_at,
                version: row.version,
            },
        }
    }
}

fn plain(projects: &[ProjectId]) -> Vec<i64> {
    projects.iter().map(|project| project.0).collect()
}

async fn load(
    connection: &mut PgConnection,
    id: GatheringId,
) -> Result<Option<Gathering>, Failure> {
    Ok(Tables.gathering(connection, id).await?.map(|record| {
        let cancelled = record.is_cancelled();
        let projects = record.projects.iter().map(|project| project.id).collect();
        Gathering::restored(record.id, record.details, cancelled, projects)
    }))
}

async fn join(
    connection: &mut PgConnection,
    id: GatheringId,
    projects: &[ProjectId],
) -> Result<(), Failure> {
    sqlx::query("INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING")
        .bind(id.0)
        .bind(plain(projects))
        .execute(connection)
        .await?;
    Ok(())
}

fn bind<'q, O>(
    query: sqlx::query::QueryScalar<'q, sqlx::Postgres, O, sqlx::postgres::PgArguments>,
    details: &'q GatheringDetails,
) -> sqlx::query::QueryScalar<'q, sqlx::Postgres, O, sqlx::postgres::PgArguments> {
    let times = details.days.times();
    query
        .bind(details.title.as_str())
        .bind(details.places.as_slice())
        .bind(
            details
                .description
                .as_ref()
                .map(GatheringDescription::as_str),
        )
        .bind(details.days.first())
        .bind(details.days.last())
        .bind(times.map(|times| times.start.time))
        .bind(times.map(|times| times.start.zone.as_str()))
        .bind(times.map(|times| times.end.time))
        .bind(times.map(|times| times.end.zone.as_str()))
        .bind(details.deadline.map(|deadline| deadline.days()))
        .bind(details.days_probable)
        .bind(details.places_probable)
}

impl GatheringRepository<PgConnection> for Tables {
    async fn insert(
        &self,
        connection: &mut PgConnection,
        gathering: &NewGathering,
    ) -> Result<GatheringId, Failure> {
        let query = sqlx::query_scalar(
            "INSERT INTO planning.gatherings (title, places, description, first_day, last_day, start_time, start_zone, end_time, end_zone, response_deadline_days, days_probable, places_probable) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id",
        );
        let id = GatheringId(
            bind(query, gathering.details())
                .fetch_one(&mut *connection)
                .await?,
        );
        join(connection, id, gathering.projects()).await?;
        Ok(id)
    }

    async fn load_for_change(
        &self,
        connection: &mut PgConnection,
        id: GatheringId,
    ) -> Result<Option<Gathering>, Failure> {
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(id.0)
            .execute(&mut *connection)
            .await?;
        load(connection, id).await
    }

    async fn load_for_change_with_unended_of(
        &self,
        connection: &mut PgConnection,
        id: GatheringId,
        projects: &[ProjectId],
        today: Date,
    ) -> Result<Option<Gathering>, Failure> {
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 OR (id IN (SELECT gathering_id FROM planning.gathering_projects WHERE project_id = ANY($2)) AND last_day >= $3) ORDER BY id FOR UPDATE")
            .bind(id.0)
            .bind(plain(projects))
            .bind(today)
            .execute(&mut *connection)
            .await?;
        load(connection, id).await
    }

    async fn lock_unended_of(
        &self,
        connection: &mut PgConnection,
        projects: &[ProjectId],
        today: Date,
    ) -> Result<Vec<GatheringId>, Failure> {
        let ids: Vec<i64> = sqlx::query_scalar("SELECT id FROM planning.gatherings WHERE id IN (SELECT gathering_id FROM planning.gathering_projects WHERE project_id = ANY($1)) AND last_day >= $2 ORDER BY id FOR UPDATE")
            .bind(plain(projects))
            .bind(today)
            .fetch_all(connection)
            .await?;
        Ok(ids.into_iter().map(GatheringId).collect())
    }

    async fn store(
        &self,
        connection: &mut PgConnection,
        gathering: &Gathering,
    ) -> Result<(), Failure> {
        sqlx::query("DELETE FROM planning.gathering_projects WHERE gathering_id = $1 AND NOT (project_id = ANY($2))")
            .bind(gathering.id().0)
            .bind(plain(gathering.projects()))
            .execute(&mut *connection)
            .await?;
        join(connection, gathering.id(), gathering.projects()).await?;
        let query = sqlx::query_scalar(
            "UPDATE planning.gatherings SET title = $1, places = $2, description = $3, first_day = $4, last_day = $5, start_time = $6, start_zone = $7, end_time = $8, end_zone = $9, response_deadline_days = $10, days_probable = $11, places_probable = $12, version = version + 1, changed_at = statement_timestamp() WHERE id = $13 RETURNING id",
        );
        let _: i64 = bind(query, gathering.details())
            .bind(gathering.id().0)
            .fetch_one(connection)
            .await?;
        Ok(())
    }

    async fn store_cancellation(
        &self,
        connection: &mut PgConnection,
        gathering: &Gathering,
    ) -> Result<(), Failure> {
        let _: i64 = sqlx::query_scalar("UPDATE planning.gatherings SET cancelled_at = statement_timestamp(), version = version + 1, changed_at = statement_timestamp() WHERE id = $1 AND cancelled_at IS NULL RETURNING id")
            .bind(gathering.id().0)
            .fetch_one(connection)
            .await?;
        Ok(())
    }

    async fn delete(&self, connection: &mut PgConnection, id: GatheringId) -> Result<(), Failure> {
        sqlx::query("DELETE FROM planning.gatherings WHERE id = $1")
            .bind(id.0)
            .execute(connection)
            .await?;
        Ok(())
    }
}

impl GatheringQueries<PgConnection> for Tables {
    async fn gathering(
        &self,
        connection: &mut PgConnection,
        id: GatheringId,
    ) -> Result<Option<GatheringRecord>, Failure> {
        let query = format!("{SELECT} WHERE id = $1");
        let row: Option<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(id.0)
            .fetch_optional(connection)
            .await?;
        Ok(row.map(GatheringRecord::from))
    }

    async fn all_gatherings(
        &self,
        connection: &mut PgConnection,
    ) -> Result<Vec<GatheringRecord>, Failure> {
        let query = format!("{SELECT} ORDER BY first_day, start_time NULLS FIRST, id");
        let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .fetch_all(connection)
            .await?;
        Ok(rows.into_iter().map(GatheringRecord::from).collect())
    }

    async fn gatherings_of_project(
        &self,
        connection: &mut PgConnection,
        project: ProjectId,
    ) -> Result<Vec<GatheringRecord>, Failure> {
        let query = format!(
            "{SELECT} WHERE id IN (SELECT gathering_id FROM planning.gathering_projects WHERE project_id = $1) ORDER BY first_day, start_time NULLS FIRST, id"
        );
        let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(project.0)
            .fetch_all(connection)
            .await?;
        Ok(rows.into_iter().map(GatheringRecord::from).collect())
    }

    async fn gatherings_by_id(
        &self,
        connection: &mut PgConnection,
        ids: &[GatheringId],
    ) -> Result<Vec<GatheringRecord>, Failure> {
        let ids: Vec<i64> = ids.iter().map(|id| id.0).collect();
        let query =
            format!("{SELECT} WHERE id = ANY($1) ORDER BY first_day, start_time NULLS FIRST, id");
        let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(ids)
            .fetch_all(connection)
            .await?;
        Ok(rows.into_iter().map(GatheringRecord::from).collect())
    }

    async fn gatherings_ended_before(
        &self,
        connection: &mut PgConnection,
        day: Date,
    ) -> Result<Vec<GatheringId>, Failure> {
        let ids: Vec<i64> = sqlx::query_scalar(
            "SELECT id FROM planning.gatherings WHERE last_day < $1 ORDER BY id",
        )
        .bind(day)
        .fetch_all(connection)
        .await?;
        Ok(ids.into_iter().map(GatheringId).collect())
    }
}
