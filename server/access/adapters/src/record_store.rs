use access_application::{AccessRecord, MemberId, RecordQueries, RoleRepository, SignInLinkRecord};
use sqlx::PgConnection;
use time::OffsetDateTime;
use use_case::Failure;

use crate::Tables;

impl RecordQueries<PgConnection> for Tables {
    async fn record_of_member(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<AccessRecord, Failure> {
        let holds_role = self.holds_role(connection, member).await?;
        let links: Vec<(OffsetDateTime, OffsetDateTime, Option<OffsetDateTime>)> = sqlx::query_as("SELECT created_at, expires_at, used_at FROM access.sign_in_links WHERE member_id = $1 ORDER BY created_at, id")
            .bind(member.0)
            .fetch_all(&mut *connection)
            .await?;
        let sessions: Vec<OffsetDateTime> = sqlx::query_scalar(
            "SELECT expires_at FROM access.sessions WHERE member_id = $1 ORDER BY expires_at, id",
        )
        .bind(member.0)
        .fetch_all(connection)
        .await?;
        Ok(AccessRecord {
            holds_role,
            sign_in_links: links
                .into_iter()
                .map(|(created_at, ends_at, used_at)| SignInLinkRecord {
                    created_at: created_at.into(),
                    ends_at: ends_at.into(),
                    used_at: used_at.map(Into::into),
                })
                .collect(),
            ends_of_sessions: sessions.into_iter().map(Into::into).collect(),
        })
    }
}
