use std::time::SystemTime;

use access_application::{MemberId, Session, SessionRepository};
use sqlx::PgConnection;
use time::OffsetDateTime;
use use_case::Failure;

use crate::Tables;

impl SessionRepository<PgConnection> for Tables {
    async fn insert_session(
        &self,
        connection: &mut PgConnection,
        session: &Session,
    ) -> Result<(), Failure> {
        sqlx::query(
            "INSERT INTO access.sessions (member_id, secret_hash, expires_at) VALUES ($1, $2, $3)",
        )
        .bind(session.member().0)
        .bind(session.secret_hash())
        .bind(OffsetDateTime::from(session.ends_at()))
        .execute(connection)
        .await
        .map(|_| ())
        .map_err(Failure::new)
    }

    async fn session_and_role(
        &self,
        connection: &mut PgConnection,
        secret_hash: &[u8],
    ) -> Result<Option<(Session, bool)>, Failure> {
        let row: Option<(i64, OffsetDateTime, bool)> = sqlx::query_as(
            "SELECT member_id, expires_at, EXISTS (SELECT 1 FROM access.organizers WHERE organizers.member_id = sessions.member_id) FROM access.sessions WHERE secret_hash = $1",
        )
        .bind(secret_hash)
        .fetch_optional(connection)
        .await?;
        Ok(row.map(|(member, ends_at, holds_role)| {
            let session = Session::restored(MemberId(member), secret_hash.to_vec(), ends_at.into());
            (session, holds_role)
        }))
    }

    async fn delete_session(
        &self,
        connection: &mut PgConnection,
        secret_hash: &[u8],
    ) -> Result<(), Failure> {
        sqlx::query("DELETE FROM access.sessions WHERE secret_hash = $1")
            .bind(secret_hash)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn delete_sessions_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        sqlx::query("DELETE FROM access.sessions WHERE member_id = $1")
            .bind(member.0)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn delete_ended_sessions(
        &self,
        connection: &mut PgConnection,
        now: SystemTime,
    ) -> Result<u64, Failure> {
        sqlx::query("DELETE FROM access.sessions WHERE id IN (SELECT id FROM access.sessions WHERE expires_at <= $1 FOR UPDATE SKIP LOCKED)")
            .bind(OffsetDateTime::from(now))
            .execute(connection)
            .await
            .map(|done| done.rows_affected())
            .map_err(Failure::new)
    }
}
