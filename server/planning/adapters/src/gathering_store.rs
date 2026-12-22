use planning_application::{
    Days, Gathering, GatheringDescription, GatheringDetails, GatheringId, GatheringQueries,
    GatheringRecord, GatheringRepository, NamedProject, NewGathering, Places, ProjectId,
    ResponseDeadline, Revision, Title,
};
use sqlx::PgConnection;
use time::{Date, OffsetDateTime};
use use_case::Failure;

use crate::Tables;

const SELECT: &str = "SELECT id, title, places, description, first_day, last_day, response_deadline_days, cancelled_at IS NOT NULL AS cancelled, created_at, changed_at, version, ARRAY(SELECT projects.id FROM planning.gathering_projects JOIN planning.projects ON projects.id = gathering_projects.project_id WHERE gathering_projects.gathering_id = gatherings.id ORDER BY lower(projects.name), projects.id) AS project_ids, ARRAY(SELECT projects.name FROM planning.gathering_projects JOIN planning.projects ON projects.id = gathering_projects.project_id WHERE gathering_projects.gathering_id = gatherings.id ORDER BY lower(projects.name), projects.id) AS project_names FROM planning.gatherings";

#[derive(sqlx::FromRow)]
struct Row {
    id: i64,
    title: String,
    places: Vec<String>,
    description: Option<String>,
    first_day: Date,
    last_day: Date,
    response_deadline_days: Option<i32>,
    cancelled: bool,
    created_at: OffsetDateTime,
    changed_at: OffsetDateTime,
    version: i32,
    project_ids: Vec<i64>,
    project_names: Vec<String>,
}

impl From<Row> for GatheringRecord {
    fn from(row: Row) -> Self {
        Self {
            id: GatheringId(row.id),
            details: GatheringDetails {
                title: Title::restored(&row.title),
                places: Places::restored(row.places),
                description: row
                    .description
                    .as_deref()
                    .map(GatheringDescription::restored),
                days: Days::restored(row.first_day, row.last_day),
                deadline: row.response_deadline_days.map(ResponseDeadline::restored),
            },
            cancelled: row.cancelled,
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
        let projects = record.projects.iter().map(|project| project.id).collect();
        Gathering::restored(record.id, record.details, record.cancelled, projects)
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
        .bind(details.deadline.map(|deadline| deadline.days()))
}

impl GatheringRepository<PgConnection> for Tables {
    async fn insert(
        &self,
        connection: &mut PgConnection,
        gathering: &NewGathering,
    ) -> Result<GatheringId, Failure> {
        let query = sqlx::query_scalar(
            "INSERT INTO planning.gatherings (title, places, description, first_day, last_day, response_deadline_days) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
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
            "UPDATE planning.gatherings SET title = $1, places = $2, description = $3, first_day = $4, last_day = $5, response_deadline_days = $6, version = version + 1, changed_at = statement_timestamp() WHERE id = $7 RETURNING id",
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
        let _: i64 = sqlx::query_scalar("UPDATE planning.gatherings SET cancelled_at = now(), version = version + 1, changed_at = statement_timestamp() WHERE id = $1 AND cancelled_at IS NULL RETURNING id")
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
        let query = format!("{SELECT} ORDER BY first_day, id");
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
            "{SELECT} WHERE id IN (SELECT gathering_id FROM planning.gathering_projects WHERE project_id = $1) ORDER BY first_day, id"
        );
        let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(project.0)
            .fetch_all(connection)
            .await?;
        Ok(rows.into_iter().map(GatheringRecord::from).collect())
    }
}
