#[cfg(test)]
mod integration {
    use axum::http::StatusCode;
    use serde_json::{Value, json};
    use sqlx::PgPool;

    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::fresh_database;
    use crate::invitations::testing::{gathering, member, send};

    async fn read(pool: &PgPool, cookie: &str, path: &str) -> (StatusCode, Value) {
        let state = api::testing::state(pool.clone());
        send(state, cookie, "GET", path, &Value::Null).await
    }

    async fn invite(
        pool: &PgPool,
        gathering_id: i64,
        status: Option<&str>,
        notified: bool,
        taken_out: Option<&str>,
    ) {
        let member_id = member(pool, &crate::secret::generate(), "en").await;
        let invitation_id: i64 = sqlx::query_scalar("INSERT INTO participation.invitations (gathering_id, member_id, notified, taken_out) VALUES ($1, $2, $3, $4) RETURNING id")
            .bind(gathering_id)
            .bind(member_id)
            .bind(notified)
            .bind(taken_out)
            .fetch_one(pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) SELECT $1, $2, 'member' WHERE $2 IS NOT NULL")
            .bind(invitation_id)
            .bind(status)
            .execute(pool)
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn counts_of_one_gathering_match_its_entry_in_the_list() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
        let other = gathering(&pool, "Sommerfest", 20, 20).await;
        invite(&pool, other, Some("accepted"), true, None).await;
        for (status, notified, count) in [
            (Some("accepted"), true, 5),
            (Some("tentative"), true, 2),
            (Some("declined"), true, 2),
            (None, false, 5),
        ] {
            for _ in 0..count {
                invite(&pool, weekend, status, notified, None).await;
            }
        }
        let path = format!("/api/gatherings/{weekend}/counts");
        let (status, counts) = read(&pool, &cookie, &path).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            counts,
            json!({ "accepted": 5, "tentative": 2, "declined": 2, "pending": 5, "notified": 9 })
        );
        let (_, list) = read(&pool, &cookie, "/api/gatherings").await;
        assert_eq!(list["upcoming"][0]["gathering"]["id"], weekend);
        assert_eq!(list["upcoming"][0]["counts"], counts);
    }

    #[tokio::test]
    async fn gathering_with_invited_members_carries_nothing_about_them() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
        for _ in 0..3 {
            invite(&pool, weekend, None, true, None).await;
        }
        let (_, single) = read(&pool, &cookie, &format!("/api/gatherings/{weekend}")).await;
        let (_, list) = read(&pool, &cookie, "/api/gatherings").await;
        assert_eq!(single["id"], weekend);
        assert_eq!(list["upcoming"][0]["gathering"], single);
        for field in ["invited", "invitationCount"] {
            assert!(single.get(field).is_none(), "{field} in {single}");
        }
    }

    #[tokio::test]
    async fn counts_of_a_gathering_without_invitations_are_zero() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
        let path = format!("/api/gatherings/{weekend}/counts");
        assert_eq!(
            read(&pool, &cookie, &path).await,
            (
                StatusCode::OK,
                json!({ "accepted": 0, "tentative": 0, "declined": 0, "pending": 0, "notified": 0 })
            )
        );
    }

    #[tokio::test]
    async fn counts_leave_out_a_member_taken_out() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
        invite(&pool, weekend, Some("accepted"), true, None).await;
        invite(&pool, weekend, None, true, None).await;
        invite(&pool, weekend, None, true, Some("gathering")).await;
        let path = format!("/api/gatherings/{weekend}/counts");
        let (_, counts) = read(&pool, &cookie, &path).await;
        assert_eq!(
            counts,
            json!({ "accepted": 1, "tentative": 0, "declined": 0, "pending": 1, "notified": 2 })
        );
    }

    #[tokio::test]
    async fn counts_of_an_unknown_gathering_or_without_a_session_are_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
        let unknown = format!("/api/gatherings/{}/counts", weekend + 1);
        assert_eq!(
            read(&pool, &cookie, &unknown).await.0,
            StatusCode::NOT_FOUND
        );
        let known = format!("/api/gatherings/{weekend}/counts");
        assert_eq!(read(&pool, "", &known).await.0, StatusCode::UNAUTHORIZED);
    }
}
