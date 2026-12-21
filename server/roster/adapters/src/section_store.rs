use roster_application::{
    Failure, NameTaken, SectionId, SectionName, SectionRepository, SectionView,
};
use roster_domain::Section;
use sqlx::{Acquire, PgConnection};

use crate::Tables;
use crate::postgres::is_unique_violation;

const ORDER_LOCK: i64 = 0x5EC7_1045;
const ATTEMPTS_WHILE_THE_TAKEN_NAME_VANISHES: usize = 3;

impl SectionRepository<PgConnection> for Tables {
    async fn lock_order(&self, connection: &mut PgConnection) -> Result<(), Failure> {
        sqlx::query("SELECT pg_advisory_xact_lock($1)")
            .bind(ORDER_LOCK)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn ordered(&self, connection: &mut PgConnection) -> Result<Vec<SectionView>, Failure> {
        let rows: Vec<(i64, String)> =
            sqlx::query_as("SELECT id, name FROM roster.sections ORDER BY position")
                .fetch_all(connection)
                .await
                .map_err(Failure::new)?;
        Ok(rows
            .into_iter()
            .map(|(id, name)| SectionView {
                id: SectionId(id),
                name,
            })
            .collect())
    }

    async fn swap_positions(
        &self,
        connection: &mut PgConnection,
        first: SectionId,
        second: SectionId,
    ) -> Result<(), Failure> {
        sqlx::query(
            "UPDATE roster.sections SET position = CASE id WHEN $1 THEN other.position ELSE mine.position END FROM (SELECT position FROM roster.sections WHERE id = $1) AS mine, (SELECT position FROM roster.sections WHERE id = $2) AS other WHERE id IN ($1, $2)",
        )
        .bind(first.0)
        .bind(second.0)
        .execute(connection)
        .await
        .map(|_| ())
        .map_err(Failure::new)
    }

    async fn insert_last(
        &self,
        connection: &mut PgConnection,
        name: &SectionName,
    ) -> Result<Result<Section, NameTaken>, Failure> {
        let outcome = write_name(connection, name, NameWrite::Insert).await?;
        Ok(outcome.map(|id| Section {
            id: SectionId(id.unwrap_or_default()),
            name: name.clone(),
        }))
    }

    async fn rename(
        &self,
        connection: &mut PgConnection,
        section: &Section,
    ) -> Result<Result<bool, NameTaken>, Failure> {
        let outcome = write_name(connection, &section.name, NameWrite::Rename(section.id)).await?;
        Ok(outcome.map(|id| id.is_some()))
    }

    async fn lock_for_deletion(
        &self,
        connection: &mut PgConnection,
        id: SectionId,
    ) -> Result<bool, Failure> {
        sqlx::query("SELECT id FROM roster.sections WHERE id = $1 FOR UPDATE")
            .bind(id.0)
            .fetch_optional(connection)
            .await
            .map(|found| found.is_some())
            .map_err(Failure::new)
    }

    async fn delete(&self, connection: &mut PgConnection, id: SectionId) -> Result<(), Failure> {
        sqlx::query("DELETE FROM roster.sections WHERE id = $1")
            .bind(id.0)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }
}

#[derive(Clone, Copy)]
enum NameWrite {
    Insert,
    Rename(SectionId),
}

#[derive(Debug)]
struct TakenNameKeptVanishing;

impl std::fmt::Display for TakenNameKeptVanishing {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str("the name a section collided with was gone each time it was looked up")
    }
}

impl std::error::Error for TakenNameKeptVanishing {}

async fn write_name(
    connection: &mut PgConnection,
    name: &SectionName,
    write: NameWrite,
) -> Result<Result<Option<i64>, NameTaken>, Failure> {
    for _ in 0..ATTEMPTS_WHILE_THE_TAKEN_NAME_VANISHES {
        let mut savepoint = connection.begin().await.map_err(Failure::new)?;
        let written: Result<Option<i64>, sqlx::Error> = match write {
            NameWrite::Insert => sqlx::query_scalar(
                "INSERT INTO roster.sections (name, position) SELECT $1, coalesce(max(position), 0) + 1 FROM roster.sections RETURNING id",
            )
            .bind(name.as_str())
            .fetch_optional(&mut *savepoint)
            .await,
            NameWrite::Rename(id) => {
                sqlx::query_scalar("UPDATE roster.sections SET name = $2 WHERE id = $1 RETURNING id")
                    .bind(id.0)
                    .bind(name.as_str())
                    .fetch_optional(&mut *savepoint)
                    .await
            }
        };
        match written {
            Ok(id) => {
                savepoint.commit().await.map_err(Failure::new)?;
                return Ok(Ok(id));
            }
            Err(error) if is_unique_violation(&error) => {
                savepoint.rollback().await.map_err(Failure::new)?;
            }
            Err(error) => return Err(Failure::new(error)),
        }
        let stored: Option<String> =
            sqlx::query_scalar("SELECT name FROM roster.sections WHERE lower(name) = lower($1)")
                .bind(name.as_str())
                .fetch_optional(&mut *connection)
                .await
                .map_err(Failure::new)?;
        if let Some(stored) = stored {
            return Ok(Err(NameTaken(stored)));
        }
    }
    Err(Failure::new(TakenNameKeptVanishing))
}
