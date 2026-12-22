use std::error::Error;
use std::fmt;

use planning_application::{
    GatheringId, NameTaken, Project, ProjectDescription, ProjectDetails, ProjectId, ProjectName,
    ProjectQueries, ProjectRecord, ProjectRepository, ProjectStanding,
};
use sqlx::{Acquire, PgConnection};
use time::{Date, OffsetDateTime};
use use_case::Failure;

use crate::Tables;

const SELECT: &str = "SELECT projects.id, projects.name, projects.description, projects.created_at, min(gatherings.first_day) AS first_day, max(gatherings.last_day) AS last_day, count(gatherings.id) AS gathering_count, min(gatherings.first_day) FILTER (WHERE gatherings.cancelled_at IS NULL AND gatherings.last_day >= $1) AS next_day FROM planning.projects LEFT JOIN planning.gathering_projects ON gathering_projects.project_id = projects.id LEFT JOIN planning.gatherings ON gatherings.id = gathering_projects.gathering_id";
const ATTEMPTS_WHILE_THE_TAKEN_NAME_VANISHES: usize = 3;

#[derive(sqlx::FromRow)]
struct Row {
    id: i64,
    name: String,
    description: Option<String>,
    created_at: OffsetDateTime,
    first_day: Option<Date>,
    last_day: Option<Date>,
    gathering_count: i64,
    next_day: Option<Date>,
}

fn restored(name: &str, description: Option<&str>) -> ProjectDetails {
    ProjectDetails {
        name: ProjectName::restored(name),
        description: description.map(ProjectDescription::restored),
    }
}

impl From<Row> for ProjectRecord {
    fn from(row: Row) -> Self {
        Self {
            details: restored(&row.name, row.description.as_deref()),
            standing: ProjectStanding {
                id: ProjectId(row.id),
                created_at: row.created_at,
                first_day: row.first_day,
                last_day: row.last_day,
                gathering_count: row.gathering_count,
                next_day: row.next_day,
            },
        }
    }
}

async fn load(
    connection: &mut PgConnection,
    statement: &'static str,
    id: ProjectId,
) -> Result<Option<Project>, Failure> {
    let stored: Option<(String, Option<String>)> = sqlx::query_as(statement)
        .bind(id.0)
        .fetch_optional(connection)
        .await?;
    Ok(stored.map(|(name, description)| Project::new(id, restored(&name, description.as_deref()))))
}

impl ProjectRepository<PgConnection> for Tables {
    async fn lock_known(
        &self,
        connection: &mut PgConnection,
        ids: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        known(
            connection,
            "SELECT id FROM planning.projects WHERE id = ANY($1) ORDER BY id FOR NO KEY UPDATE",
            ids,
        )
        .await
    }

    async fn lock_for_line_ups(
        &self,
        connection: &mut PgConnection,
        ids: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        known(
            connection,
            "SELECT id FROM planning.projects WHERE id = ANY($1) ORDER BY id FOR UPDATE",
            ids,
        )
        .await
    }

    async fn lock_of_gathering_against_change(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<Vec<ProjectId>, Failure> {
        let ids: Vec<i64> = sqlx::query_scalar("SELECT id FROM planning.projects WHERE id IN (SELECT project_id FROM planning.gathering_projects WHERE gathering_id = $1) ORDER BY id FOR SHARE")
            .bind(gathering.0)
            .fetch_all(connection)
            .await?;
        Ok(ids.into_iter().map(ProjectId).collect())
    }

    async fn insert(
        &self,
        connection: &mut PgConnection,
        details: &ProjectDetails,
    ) -> Result<Result<ProjectId, NameTaken>, Failure> {
        write(connection, None, details).await
    }

    async fn load_for_change(
        &self,
        connection: &mut PgConnection,
        id: ProjectId,
    ) -> Result<Option<Project>, Failure> {
        load(
            connection,
            "SELECT name, description FROM planning.projects WHERE id = $1 FOR NO KEY UPDATE",
            id,
        )
        .await
    }

    async fn load_for_deletion(
        &self,
        connection: &mut PgConnection,
        id: ProjectId,
    ) -> Result<Option<Project>, Failure> {
        load(
            connection,
            "SELECT name, description FROM planning.projects WHERE id = $1 FOR UPDATE",
            id,
        )
        .await
    }

    async fn store(
        &self,
        connection: &mut PgConnection,
        project: &Project,
    ) -> Result<Result<(), NameTaken>, Failure> {
        let written = write(connection, Some(project.id()), project.details()).await?;
        Ok(written.map(|_| ()))
    }

    async fn delete(&self, connection: &mut PgConnection, id: ProjectId) -> Result<(), Failure> {
        sqlx::query("DELETE FROM planning.projects WHERE id = $1")
            .bind(id.0)
            .execute(connection)
            .await?;
        Ok(())
    }
}

impl ProjectQueries<PgConnection> for Tables {
    async fn project(
        &self,
        connection: &mut PgConnection,
        id: ProjectId,
        today: Date,
    ) -> Result<Option<ProjectRecord>, Failure> {
        let query = format!("{SELECT} WHERE projects.id = $2 GROUP BY projects.id");
        let row: Option<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(today)
            .bind(id.0)
            .fetch_optional(connection)
            .await?;
        Ok(row.map(ProjectRecord::from))
    }

    async fn all_projects(
        &self,
        connection: &mut PgConnection,
        today: Date,
    ) -> Result<Vec<ProjectRecord>, Failure> {
        let query = format!("{SELECT} GROUP BY projects.id");
        let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(today)
            .fetch_all(connection)
            .await?;
        Ok(rows.into_iter().map(ProjectRecord::from).collect())
    }

    async fn projects_by_id(
        &self,
        connection: &mut PgConnection,
        ids: &[ProjectId],
        today: Date,
    ) -> Result<Vec<ProjectRecord>, Failure> {
        let ids: Vec<i64> = ids.iter().map(|id| id.0).collect();
        let query = format!(
            "{SELECT} WHERE projects.id = ANY($2) GROUP BY projects.id ORDER BY lower(projects.name), projects.id"
        );
        let rows: Vec<Row> = sqlx::query_as(sqlx::AssertSqlSafe(query))
            .bind(today)
            .bind(ids)
            .fetch_all(connection)
            .await?;
        Ok(rows.into_iter().map(ProjectRecord::from).collect())
    }

    async fn projects_past_on(
        &self,
        connection: &mut PgConnection,
        day: Date,
    ) -> Result<Vec<ProjectId>, Failure> {
        let ids: Vec<i64> = sqlx::query_scalar("SELECT gathering_projects.project_id FROM planning.gathering_projects JOIN planning.gatherings ON gatherings.id = gathering_projects.gathering_id GROUP BY gathering_projects.project_id HAVING max(gatherings.last_day) < $1 ORDER BY gathering_projects.project_id")
            .bind(day)
            .fetch_all(connection)
            .await?;
        Ok(ids.into_iter().map(ProjectId).collect())
    }

    async fn known_projects(
        &self,
        connection: &mut PgConnection,
        ids: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        known(
            connection,
            "SELECT id FROM planning.projects WHERE id = ANY($1)",
            ids,
        )
        .await
    }
}

async fn known(
    connection: &mut PgConnection,
    query: &'static str,
    ids: &[ProjectId],
) -> Result<Vec<ProjectId>, Failure> {
    let ids: Vec<i64> = ids.iter().map(|id| id.0).collect();
    let found: Vec<i64> = sqlx::query_scalar(query)
        .bind(ids)
        .fetch_all(connection)
        .await?;
    Ok(found.into_iter().map(ProjectId).collect())
}

#[derive(Debug)]
struct TakenNameKeptVanishing;

impl fmt::Display for TakenNameKeptVanishing {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("the name a project collided with was gone each time it was looked up")
    }
}

impl Error for TakenNameKeptVanishing {}

async fn write(
    connection: &mut PgConnection,
    existing: Option<ProjectId>,
    details: &ProjectDetails,
) -> Result<Result<ProjectId, NameTaken>, Failure> {
    let description = details.description.as_ref().map(ProjectDescription::as_str);
    for _ in 0..ATTEMPTS_WHILE_THE_TAKEN_NAME_VANISHES {
        let mut savepoint = connection.begin().await?;
        let query = match existing {
            None => sqlx::query_scalar(
                "INSERT INTO planning.projects (name, description) VALUES ($1, $2) RETURNING id",
            ),
            Some(_) => sqlx::query_scalar(
                "UPDATE planning.projects SET name = $1, description = $2 WHERE id = $3 RETURNING id",
            ),
        }
        .bind(details.name.as_str())
        .bind(description);
        let written = match existing {
            None => query,
            Some(id) => query.bind(id.0),
        }
        .fetch_one(&mut *savepoint)
        .await;
        match written {
            Ok(id) => {
                savepoint.commit().await?;
                return Ok(Ok(ProjectId(id)));
            }
            Err(error) if is_unique_violation(&error) => savepoint.rollback().await?,
            Err(error) => return Err(Failure::new(error)),
        }
        let stored: Option<String> =
            sqlx::query_scalar("SELECT name FROM planning.projects WHERE lower(name) = lower($1)")
                .bind(details.name.as_str())
                .fetch_optional(&mut *connection)
                .await?;
        if let Some(stored) = stored {
            return Ok(Err(NameTaken(stored)));
        }
    }
    Err(Failure::new(TakenNameKeptVanishing))
}

fn is_unique_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .is_some_and(sqlx::error::DatabaseError::is_unique_violation)
}
