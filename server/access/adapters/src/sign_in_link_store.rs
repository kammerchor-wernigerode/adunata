use std::time::SystemTime;

use access_application::{MemberId, SignInLink, SignInLinkRepository};
use sqlx::PgConnection;
use time::OffsetDateTime;
use use_case::Failure;

use crate::Tables;

type Row = (i64, OffsetDateTime, OffsetDateTime, Option<OffsetDateTime>);

impl SignInLinkRepository<PgConnection> for Tables {
    async fn insert_link(
        &self,
        connection: &mut PgConnection,
        link: &SignInLink,
    ) -> Result<(), Failure> {
        sqlx::query(
            "INSERT INTO access.sign_in_links (member_id, secret_hash, created_at, expires_at, used_at) VALUES ($1, $2, $3, $4, $5)",
        )
        .bind(link.member().0)
        .bind(link.secret_hash())
        .bind(OffsetDateTime::from(link.created_at()))
        .bind(OffsetDateTime::from(link.ends_at()))
        .bind(link.used_at().map(OffsetDateTime::from))
        .execute(connection)
        .await
        .map(|_| ())
        .map_err(Failure::new)
    }

    async fn member_of_link(
        &self,
        connection: &mut PgConnection,
        secret_hash: &[u8],
    ) -> Result<Option<MemberId>, Failure> {
        let member: Option<i64> =
            sqlx::query_scalar("SELECT member_id FROM access.sign_in_links WHERE secret_hash = $1")
                .bind(secret_hash)
                .fetch_optional(connection)
                .await?;
        Ok(member.map(MemberId))
    }

    async fn load_link_for_change(
        &self,
        connection: &mut PgConnection,
        secret_hash: &[u8],
    ) -> Result<Option<SignInLink>, Failure> {
        let row: Option<Row> = sqlx::query_as(
            "SELECT member_id, created_at, expires_at, used_at FROM access.sign_in_links WHERE secret_hash = $1 FOR UPDATE",
        )
        .bind(secret_hash)
        .fetch_optional(connection)
        .await?;
        Ok(row.map(|(member, created_at, ends_at, used_at)| {
            SignInLink::restored(
                MemberId(member),
                secret_hash.to_vec(),
                created_at.into(),
                ends_at.into(),
                used_at.map(SystemTime::from),
            )
        }))
    }

    async fn store_link(
        &self,
        connection: &mut PgConnection,
        link: &SignInLink,
    ) -> Result<(), Failure> {
        sqlx::query("UPDATE access.sign_in_links SET used_at = $2 WHERE secret_hash = $1")
            .bind(link.secret_hash())
            .bind(link.used_at().map(OffsetDateTime::from))
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn links_created_after(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
        instant: SystemTime,
    ) -> Result<Vec<SystemTime>, Failure> {
        let created: Vec<OffsetDateTime> = sqlx::query_scalar(
            "SELECT created_at FROM access.sign_in_links WHERE member_id = $1 AND created_at > $2",
        )
        .bind(member.0)
        .bind(OffsetDateTime::from(instant))
        .fetch_all(connection)
        .await?;
        Ok(created.into_iter().map(SystemTime::from).collect())
    }

    async fn lock_ended_links_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
        now: SystemTime,
    ) -> Result<(), Failure> {
        sqlx::query("SELECT 1 FROM access.sign_in_links WHERE member_id = $1 AND used_at IS NULL AND expires_at <= $2 FOR UPDATE")
            .bind(member.0)
            .bind(OffsetDateTime::from(now))
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn count_unused_links_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
        now: SystemTime,
    ) -> Result<usize, Failure> {
        let unused: Vec<i64> = sqlx::query_scalar("SELECT id FROM access.sign_in_links WHERE member_id = $1 AND used_at IS NULL AND expires_at > $2")
            .bind(member.0)
            .bind(OffsetDateTime::from(now))
            .fetch_all(connection)
            .await?;
        Ok(unused.len())
    }

    async fn delete_unused_links_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        sqlx::query("DELETE FROM access.sign_in_links WHERE member_id = $1 AND used_at IS NULL")
            .bind(member.0)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn delete_links_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        sqlx::query("DELETE FROM access.sign_in_links WHERE member_id = $1")
            .bind(member.0)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn delete_used_and_ended_links(
        &self,
        connection: &mut PgConnection,
        now: SystemTime,
    ) -> Result<u64, Failure> {
        sqlx::query(
            "DELETE FROM access.sign_in_links WHERE id IN (SELECT id FROM access.sign_in_links WHERE used_at IS NOT NULL OR expires_at <= $1 FOR UPDATE SKIP LOCKED)",
        )
        .bind(OffsetDateTime::from(now))
        .execute(connection)
        .await
        .map(|done| done.rows_affected())
        .map_err(Failure::new)
    }
}
