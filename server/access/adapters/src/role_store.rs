use access_application::{MemberId, OrganizerRole, RoleRepository};
use sqlx::PgConnection;
use use_case::Failure;

use crate::Tables;

impl RoleRepository<PgConnection> for Tables {
    async fn holders(&self, connection: &mut PgConnection) -> Result<Vec<MemberId>, Failure> {
        let holders: Vec<i64> =
            sqlx::query_scalar("SELECT member_id FROM access.organizers ORDER BY member_id")
                .fetch_all(connection)
                .await?;
        Ok(holders.into_iter().map(MemberId).collect())
    }

    async fn lock_holders(&self, connection: &mut PgConnection) -> Result<Vec<MemberId>, Failure> {
        let holders: Vec<i64> = sqlx::query_scalar(
            "SELECT member_id FROM access.organizers ORDER BY member_id FOR UPDATE",
        )
        .fetch_all(connection)
        .await?;
        Ok(holders.into_iter().map(MemberId).collect())
    }

    async fn holds_role(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<bool, Failure> {
        sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM access.organizers WHERE member_id = $1)")
            .bind(member.0)
            .fetch_one(connection)
            .await
            .map_err(Failure::new)
    }

    async fn hold_role(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<bool, Failure> {
        let held: Option<i64> = sqlx::query_scalar(
            "SELECT member_id FROM access.organizers WHERE member_id = $1 FOR NO KEY UPDATE",
        )
        .bind(member.0)
        .fetch_optional(connection)
        .await?;
        Ok(held.is_some())
    }

    async fn store_role(
        &self,
        connection: &mut PgConnection,
        role: &OrganizerRole,
    ) -> Result<(), Failure> {
        sqlx::query("INSERT INTO access.organizers (member_id) VALUES ($1) ON CONFLICT DO NOTHING")
            .bind(role.member().0)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn delete_role(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        sqlx::query("DELETE FROM access.organizers WHERE member_id = $1")
            .bind(member.0)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }
}
