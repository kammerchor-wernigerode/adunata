use axum::extract::FromRequestParts;
use axum::http::StatusCode;
use axum::http::request::Parts;
use sqlx::PgConnection;
use time::{Date, OffsetDateTime};

use crate::api::AppState;
use crate::members::{self, Member};
use crate::secret;

/// A member who opened a project through the link to it. The `responses` module takes it as an argument, so a request fails with status 404 before any handler runs unless its secret in `Authorization: Bearer` matches a link whose member is asked or in the line-up of a project that is not past. Every such case fails alike and reveals no project or member.
pub struct ProjectLink {
    pub project_id: i64,
    pub member: Member,
    /// Whether the member is in the line-up of the project. Otherwise the member is asked.
    pub in_line_up: bool,
    secret_hash: Vec<u8>,
}

impl FromRequestParts<AppState> for ProjectLink {
    type Rejection = StatusCode;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let secret = secret::from_authorization(&parts.headers).ok_or(StatusCode::NOT_FOUND)?;
        let mut connection = state
            .pool
            .acquire()
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        resolve(
            &mut connection,
            secret::hash(secret),
            state.time_zone.today(),
        )
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)
    }
}

impl ProjectLink {
    /// The link as it stands now, or `None` once it stopped working. A caller that holds the lock of the project reads with it the state that the previous holder of the lock committed.
    pub async fn current(
        &self,
        connection: &mut PgConnection,
        today: Date,
    ) -> Result<Option<Self>, sqlx::Error> {
        resolve(connection, self.secret_hash.clone(), today).await
    }
}

#[derive(sqlx::FromRow)]
struct Found {
    project_id: i64,
    member_id: i64,
    asked: bool,
    in_line_up: bool,
    last_day: Option<Date>,
}

async fn resolve(
    connection: &mut PgConnection,
    secret_hash: Vec<u8>,
    today: Date,
) -> Result<Option<ProjectLink>, sqlx::Error> {
    let found: Option<Found> = sqlx::query_as(
        "SELECT project_links.project_id, project_links.member_id, project_links.asked, EXISTS (SELECT 1 FROM line_ups WHERE line_ups.project_id = project_links.project_id AND line_ups.member_id = project_links.member_id) AS in_line_up, (SELECT max(gatherings.last_day) FROM gathering_projects JOIN gatherings ON gatherings.id = gathering_projects.gathering_id WHERE gathering_projects.project_id = project_links.project_id) AS last_day FROM project_links WHERE secret_hash = $1",
    )
    .bind(&secret_hash)
    .fetch_optional(&mut *connection)
    .await?;
    let Some(found) = found.filter(|found| {
        (found.asked || found.in_line_up) && found.last_day.is_none_or(|day| day >= today)
    }) else {
        return Ok(None);
    };
    Ok(members::find(connection, found.member_id)
        .await?
        .map(|member| ProjectLink {
            project_id: found.project_id,
            member,
            in_line_up: found.in_line_up,
            secret_hash,
        }))
}

/// A gathering that an asked member declined, with the comment of the decline.
#[derive(Clone, Debug, PartialEq, Eq, sqlx::FromRow)]
pub struct Decline {
    pub member_id: i64,
    pub gathering_id: i64,
    pub comment: Option<String>,
    pub changed_at: OffsetDateTime,
}

/// The stored declines of a member asked for a project.
pub async fn declines(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
) -> Result<Vec<Decline>, sqlx::Error> {
    sqlx::query_as("SELECT member_id, gathering_id, comment, changed_at FROM asked_declines WHERE project_id = $1 AND member_id = $2")
        .bind(project_id)
        .bind(member_id)
        .fetch_all(connection)
        .await
}

/// Stores the decline of an asked member in place of an earlier one at the same gathering.
pub async fn store_decline(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
    gathering_id: i64,
    comment: Option<&str>,
) -> Result<(), sqlx::Error> {
    sqlx::query("INSERT INTO asked_declines (project_id, member_id, gathering_id, comment) VALUES ($1, $2, $3, $4) ON CONFLICT (project_id, member_id, gathering_id) DO UPDATE SET comment = $4, changed_at = now()")
        .bind(project_id)
        .bind(member_id)
        .bind(gathering_id)
        .bind(comment)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Ends the asked state of the given members in a project and deletes their stored declines. Returns the declines at gatherings of the project that are neither cancelled nor ended on the given date, which become responses. The link of each member keeps working.
pub async fn leave_asked(
    connection: &mut PgConnection,
    project_id: i64,
    member_ids: &[i64],
    today: Date,
) -> Result<Vec<Decline>, sqlx::Error> {
    sqlx::query("UPDATE project_links SET asked = false WHERE project_id = $1 AND member_id = ANY($2) AND asked")
        .bind(project_id)
        .bind(member_ids)
        .execute(&mut *connection)
        .await?;
    sqlx::query_as("WITH gone AS (DELETE FROM asked_declines WHERE project_id = $1 AND member_id = ANY($2) RETURNING member_id, gathering_id, comment, changed_at) SELECT gone.member_id, gone.gathering_id, gone.comment, gone.changed_at FROM gone JOIN gatherings ON gatherings.id = gone.gathering_id JOIN gathering_projects ON gathering_projects.gathering_id = gone.gathering_id AND gathering_projects.project_id = $1 WHERE gatherings.cancelled_at IS NULL AND gatherings.last_day >= $3 ORDER BY gone.member_id, gone.gathering_id")
        .bind(project_id)
        .bind(member_ids)
        .bind(today)
        .fetch_all(connection)
        .await
}

/// Clears the comments of the stored declines at every gathering whose last day lies before the given date.
pub async fn clear_comments_ended_before(
    connection: &mut PgConnection,
    date: Date,
) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE asked_declines SET comment = NULL FROM gatherings WHERE gatherings.id = asked_declines.gathering_id AND asked_declines.comment IS NOT NULL AND gatherings.last_day < $1")
        .bind(date)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Deletes the stored declines at every gathering whose last day lies before the given date. The asked members stay.
pub async fn delete_declines_ended_before(
    connection: &mut PgConnection,
    date: Date,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM asked_declines USING gatherings WHERE gatherings.id = asked_declines.gathering_id AND gatherings.last_day < $1")
        .bind(date)
        .execute(connection)
        .await
        .map(|_| ())
}

#[cfg(test)]
pub mod testing {
    use sqlx::PgPool;

    use crate::secret;

    /// Creates the link of a member to a project and returns its secret. A newer link replaces the older. The member is asked unless the member is in the line-up.
    pub async fn create(pool: &PgPool, project_id: i64, member_id: i64) -> String {
        let secret = secret::generate();
        sqlx::query("INSERT INTO project_links (project_id, member_id, secret_hash, asked) VALUES ($1, $2, $3, NOT EXISTS (SELECT 1 FROM line_ups WHERE project_id = $1 AND member_id = $2)) ON CONFLICT (project_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, asked = EXCLUDED.asked")
            .bind(project_id)
            .bind(member_id)
            .bind(secret::hash(&secret))
            .execute(pool)
            .await
            .unwrap();
        secret
    }

    /// Revokes the link of a member to a project without a mail.
    pub async fn revoke(pool: &PgPool, project_id: i64, member_id: i64) {
        sqlx::query(
            "UPDATE project_links SET secret_hash = NULL WHERE project_id = $1 AND member_id = $2",
        )
        .bind(project_id)
        .bind(member_id)
        .execute(pool)
        .await
        .unwrap();
    }
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tower::ServiceExt;

    use super::testing::{create, revoke};
    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{FreshDatabase, fresh_database};
    use crate::invitations::testing::{gathering, member};
    use crate::secret;

    struct Instance {
        _database: FreshDatabase,
        pool: PgPool,
        cookie: String,
    }

    async fn instance() -> Instance {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        Instance {
            _database: database,
            pool,
            cookie,
        }
    }

    /// Status, body as JSON and body as text of a response.
    struct Answer {
        status: StatusCode,
        json: Value,
        text: String,
    }

    impl Instance {
        async fn request(&self, request: Request<Body>) -> Answer {
            let response = api::router(api::testing::state(self.pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            let status = response.status();
            let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
            let text = String::from_utf8_lossy(&bytes).into_owned();
            Answer {
                status,
                json: serde_json::from_slice(&bytes).unwrap_or(Value::Null),
                text,
            }
        }

        /// Sends a request with a secret in `Authorization: Bearer` and no session.
        async fn with_secret(
            &self,
            method: &str,
            path: &str,
            secret: &str,
            body: &Value,
        ) -> Answer {
            self.request(
                Request::builder()
                    .method(method)
                    .uri(path)
                    .header(header::AUTHORIZATION, format!("Bearer {secret}"))
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(body.to_string()))
                    .unwrap(),
            )
            .await
        }

        /// Sends a request as the signed-in organizer.
        async fn as_organizer(&self, method: &str, path: &str, body: &Value) -> Answer {
            self.request(
                Request::builder()
                    .method(method)
                    .uri(path)
                    .header(header::COOKIE, &self.cookie)
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(body.to_string()))
                    .unwrap(),
            )
            .await
        }

        async fn page(&self, secret: &str) -> Answer {
            self.with_secret("GET", "/api/project", secret, &Value::Null)
                .await
        }

        async fn answer(&self, secret: &str, gathering: i64, body: &Value) -> Answer {
            self.with_secret(
                "PUT",
                &format!("/api/project/gatherings/{gathering}/response"),
                secret,
                body,
            )
            .await
        }

        async fn project(&self, name: &str) -> i64 {
            sqlx::query_scalar("INSERT INTO projects (name) VALUES ($1) RETURNING id")
                .bind(name)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn gathering_in(&self, project: i64, first: i32, last: i32) -> i64 {
            let id = gathering(&self.pool, "Probe", first, last).await;
            self.join(id, project).await;
            id
        }

        async fn join(&self, gathering: i64, project: i64) {
            sqlx::query(
                "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(gathering)
            .bind(project)
            .execute(&self.pool)
            .await
            .unwrap();
        }

        async fn member(&self, first_name: &str) -> i64 {
            member(&self.pool, first_name, "de").await
        }

        async fn add(&self, project: i64, members: &[i64]) {
            let added = self
                .as_organizer(
                    "POST",
                    &format!("/api/projects/{project}/line-up"),
                    &json!({ "memberIds": members }),
                )
                .await;
            assert_eq!(added.status, StatusCode::CREATED, "{}", added.text);
        }

        async fn execute(&self, statement: &str, id: i64) {
            sqlx::query(sqlx::AssertSqlSafe(statement.to_owned()))
                .bind(id)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        async fn mails(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM mail_outbox")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn asked(&self, project: i64, member: i64) -> bool {
            sqlx::query_scalar(
                "SELECT asked FROM project_links WHERE project_id = $1 AND member_id = $2",
            )
            .bind(project)
            .bind(member)
            .fetch_one(&self.pool)
            .await
            .unwrap()
        }

        async fn line_up(&self, project: i64) -> Vec<i64> {
            sqlx::query_scalar(
                "SELECT member_id FROM line_ups WHERE project_id = $1 ORDER BY member_id",
            )
            .bind(project)
            .fetch_all(&self.pool)
            .await
            .unwrap()
        }

        /// The invitation of a member at a gathering with whether it is notified, whether its link is active and its status, if any.
        async fn standing(
            &self,
            gathering: i64,
            member: i64,
        ) -> Option<(bool, bool, Option<String>)> {
            sqlx::query_as("SELECT invitations.notified, invitations.secret_hash IS NOT NULL, responses.status FROM invitations LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = $1 AND invitations.member_id = $2")
                .bind(gathering)
                .bind(member)
                .fetch_optional(&self.pool)
                .await
                .unwrap()
        }

        async fn declines(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM asked_declines")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        /// Gives the invitation of a member at a gathering a link with a known secret and returns it.
        async fn invitation_link(&self, gathering: i64, member: i64) -> String {
            let secret = secret::generate();
            sqlx::query("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, $3, true) ON CONFLICT (gathering_id, member_id) DO UPDATE SET secret_hash = $3, notified = true")
                .bind(gathering)
                .bind(member)
                .bind(secret::hash(&secret))
                .execute(&self.pool)
                .await
                .unwrap();
            secret
        }

        /// Waits until at least the given number of connections to the database of the test wait for a lock.
        async fn wait_for_lock_waits(&self, count: i64) {
            for _ in 0..1000 {
                let waiting: i64 = sqlx::query_scalar("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")
                    .fetch_one(&self.pool)
                    .await
                    .unwrap();
                if waiting >= count {
                    return;
                }
                tokio::time::sleep(std::time::Duration::from_millis(10)).await;
            }
            panic!("fewer than {count} connections waited for a lock");
        }

        async fn set_deadline(&self, gathering: i64, days: i32) {
            sqlx::query("UPDATE gatherings SET response_deadline_days = $2 WHERE id = $1")
                .bind(gathering)
                .bind(days)
                .execute(&self.pool)
                .await
                .unwrap();
        }
    }

    fn yes() -> Value {
        json!({ "status": "accepted", "beds": "none", "car": "none" })
    }

    fn maybe() -> Value {
        json!({ "status": "tentative", "beds": "none", "car": "none" })
    }

    fn no(comment: &str) -> Value {
        json!({ "status": "declined", "comment": comment })
    }

    fn ids(page: &Value) -> Vec<i64> {
        page["gatherings"]
            .as_array()
            .unwrap()
            .iter()
            .map(|gathering| gathering["id"].as_i64().unwrap())
            .collect()
    }

    #[tokio::test]
    async fn only_the_hash_is_stored_and_the_asked_member_stands_nowhere() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(secret.len(), 64);
        assert!(
            secret
                .chars()
                .all(|character| character.is_ascii_hexdigit())
        );
        let stored: Vec<u8> = sqlx::query_scalar("SELECT secret_hash FROM project_links")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(stored, secret::hash(&secret));
        let dump: String =
            sqlx::query_scalar("SELECT row_to_json(project_links)::text FROM project_links")
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert!(!dump.contains(&secret), "{dump}");
        assert!(instance.asked(project, clara).await);
        assert_eq!(instance.standing(first, clara).await, None);
        assert_eq!(instance.standing(second, clara).await, None);
        assert_eq!(instance.line_up(project).await, Vec::<i64>::new());
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn member_of_the_line_up_is_not_asked() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        assert!(!instance.asked(project, ben).await);
        assert_eq!(instance.line_up(project).await, vec![ben]);
        assert_eq!(instance.page(&secret).await.json["inLineUp"], true);
    }

    #[tokio::test]
    async fn newer_link_replaces_the_older() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let older = create(&instance.pool, project, clara).await;
        let newer = create(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&older).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&newer).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn asked_member_sees_every_gathering_and_no_other_member() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let gatherings = [
            instance.gathering_in(project, 9, 10).await,
            instance.gathering_in(project, 5, 6).await,
            instance.gathering_in(project, -6, -5).await,
        ];
        instance.join(gatherings[1], passion).await;
        let ben = instance.member("Benedikt").await;
        instance.add(project, &[ben]).await;
        let benedikt = instance.invitation_link(gatherings[1], ben).await;
        let accepted = instance
            .with_secret("PUT", "/api/invitation/response", &benedikt, &yes())
            .await;
        assert_eq!(accepted.status, StatusCode::OK);
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(
            ids(&page.json),
            vec![gatherings[2], gatherings[1], gatherings[0]]
        );
        assert_eq!(page.json["name"], "Weihnachtsoratorium");
        assert_eq!(page.json["firstName"], "Clara");
        assert_eq!(page.json["inLineUp"], false);
        assert_eq!(
            page.json["gatherings"][1]["otherProjects"],
            json!(["Passion"])
        );
        assert_eq!(page.json["gatherings"][0]["state"], "ended");
        for gathering in page.json["gatherings"].as_array().unwrap() {
            assert_eq!(gathering["attendees"], Value::Null);
        }
        for leak in [
            "Benedikt",
            "Root",
            "count",
            "invited",
            "pending",
            "declined\":",
        ] {
            assert!(!page.text.contains(leak), "{leak} in {}", page.text);
        }
    }

    #[tokio::test]
    async fn member_of_the_line_up_sees_own_gatherings_and_who_comes() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let third = instance.gathering_in(project, 12, 13).await;
        let clara = instance.member("Clara").await;
        let anna = instance.member("Anna").await;
        instance.add(project, &[clara, anna]).await;
        instance
            .execute(
                &format!("DELETE FROM invitations WHERE member_id = {clara} AND gathering_id = $1"),
                third,
            )
            .await;
        let anna_link = instance.invitation_link(first, anna).await;
        let accepted = instance
            .with_secret(
                "PUT",
                "/api/invitation/response",
                &anna_link,
                &json!({ "status": "accepted", "beds": "none", "car": "drive", "freeSeats": 4, "comment": "Bringe Kuchen" }),
            )
            .await;
        assert_eq!(accepted.status, StatusCode::OK);
        let secret = create(&instance.pool, project, clara).await;
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(ids(&page.json), vec![first, second]);
        assert_eq!(page.json["inLineUp"], true);
        let attendees = &page.json["gatherings"][0]["attendees"];
        assert_eq!(
            attendees["coming"],
            json!([{ "name": "Anna Tester", "status": "accepted" }])
        );
        let text = attendees.to_string();
        for leak in ["Kuchen", "drive", "freeSeats", "beds", "arrival", "ride"] {
            assert!(!text.contains(leak), "{leak} in {text}");
        }
        assert_eq!(
            instance.answer(&secret, third, &yes()).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn gathering_taken_out_is_closed_to_the_link_of_the_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let voice_test = instance.gathering_in(project, 5, 6).await;
        let rehearsal = instance.gathering_in(project, 7, 8).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        sqlx::query("UPDATE invitations SET taken_out = 'gathering' WHERE gathering_id = $1")
            .bind(voice_test)
            .execute(&instance.pool)
            .await
            .unwrap();
        let secret = create(&instance.pool, project, clara).await;
        let page = instance.page(&secret).await;
        assert_eq!(ids(&page.json), vec![rehearsal]);
        for path in [
            format!("/api/project/gatherings/{voice_test}/response"),
            format!("/api/project/gatherings/{voice_test}/calendar"),
        ] {
            let method = if path.ends_with("response") {
                "PUT"
            } else {
                "GET"
            };
            let answer = instance.with_secret(method, &path, &secret, &yes()).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{path}");
        }
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn asked_member_who_left_the_line_up_joins_again() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let voice_test = instance.gathering_in(project, 5, 6).await;
        let rehearsal = instance.gathering_in(project, 7, 8).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let invitation: i64 = sqlx::query_scalar(
            "SELECT id FROM invitations WHERE gathering_id = $1 AND member_id = $2",
        )
        .bind(voice_test)
        .bind(clara)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        for (path, body) in [
            (
                format!("/api/gatherings/{voice_test}/line-up"),
                json!({ "takeOff": [invitation] }),
            ),
            (
                format!("/api/projects/{project}/line-up"),
                json!({ "removedMemberIds": [clara] }),
            ),
        ] {
            let answer = instance.as_organizer("POST", &path, &body).await;
            assert!(answer.status.is_success(), "{path}");
        }
        let secret = create(&instance.pool, project, clara).await;
        assert!(instance.asked(project, clara).await);
        assert_eq!(ids(&instance.page(&secret).await.json), vec![rehearsal]);
        let refused = instance.answer(&secret, voice_test, &no("")).await;
        assert_eq!(refused.status, StatusCode::NOT_FOUND);
        sqlx::query(
            "INSERT INTO asked_declines (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
        )
        .bind(project)
        .bind(clara)
        .bind(voice_test)
        .execute(&instance.pool)
        .await
        .unwrap();
        let answered = instance.answer(&secret, rehearsal, &yes()).await;
        assert_eq!(answered.status, StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance.standing(voice_test, clara).await,
            Some((false, false, None))
        );
        let marks: Vec<(i64, Option<String>)> = sqlx::query_as("SELECT gathering_id, taken_out FROM invitations WHERE member_id = $1 ORDER BY gathering_id")
            .bind(clara)
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(
            marks,
            vec![
                (voice_test, Some("gathering".to_owned())),
                (rehearsal, None)
            ]
        );
    }

    #[tokio::test]
    async fn secrets_of_one_kind_fail_on_the_routes_of_the_other() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let gathering_secret = instance.invitation_link(probe, clara).await;
        let project_secret = create(&instance.pool, project, clara).await;
        for (method, path) in [
            ("GET", "/api/invitation".to_owned()),
            ("PUT", "/api/invitation/response".to_owned()),
            ("GET", "/api/invitation/calendar".to_owned()),
        ] {
            let answer = instance
                .with_secret(method, &path, &project_secret, &yes())
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
        for (method, path) in [
            ("GET", "/api/project".to_owned()),
            ("PUT", format!("/api/project/gatherings/{probe}/response")),
            ("GET", format!("/api/project/gatherings/{probe}/calendar")),
        ] {
            let answer = instance
                .with_secret(method, &path, &gathering_secret, &yes())
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
        assert_eq!(
            instance.standing(probe, clara).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn link_expires_after_the_last_day_of_the_last_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        let cancelled = instance.gathering_in(project, -3, 0).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance.gathering_in(project, -9, -8).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 3, last_day = CURRENT_DATE - 2 WHERE id = $1",
                cancelled,
            )
            .await;
        for path in [
            "/api/project".to_owned(),
            format!("/api/project/gatherings/{cancelled}/calendar"),
        ] {
            let answer = instance
                .with_secret("GET", &path, &secret, &Value::Null)
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{path}");
        }
        assert_eq!(
            instance.answer(&secret, cancelled, &no("")).await.status,
            StatusCode::NOT_FOUND
        );
        instance.gathering_in(project, 30, 31).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn revoked_link_and_deleted_project_keep_the_links_to_gatherings() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.mails().await, 0);
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let gathering_secret = instance.invitation_link(probe, ben).await;
        let project_secret = create(&instance.pool, project, ben).await;
        assert_eq!(instance.page(&project_secret).await.status, StatusCode::OK);
        let deleted = instance
            .as_organizer("DELETE", &format!("/api/projects/{project}"), &Value::Null)
            .await;
        assert_eq!(deleted.status, StatusCode::NO_CONTENT);
        assert_eq!(
            instance.page(&project_secret).await.status,
            StatusCode::NOT_FOUND
        );
        let opened = instance
            .with_secret("GET", "/api/invitation", &gathering_secret, &Value::Null)
            .await;
        assert_eq!(opened.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn member_neither_asked_nor_in_the_line_up() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let gathering_secret = instance.invitation_link(probe, ben).await;
        let secret = create(&instance.pool, project, ben).await;
        instance
            .execute("DELETE FROM line_ups WHERE project_id = $1", project)
            .await;
        for (method, path) in [
            ("GET", "/api/project".to_owned()),
            ("PUT", format!("/api/project/gatherings/{probe}/response")),
            ("GET", format!("/api/project/gatherings/{probe}/calendar")),
        ] {
            let answer = instance.with_secret(method, &path, &secret, &yes()).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
        let opened = instance
            .with_secret("GET", "/api/invitation", &gathering_secret, &Value::Null)
            .await;
        assert_eq!(opened.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn deactivated_member_keeps_the_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", clara)
            .await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn calendar_file_of_one_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let declined = instance.gathering_in(project, 9, 10).await;
        let elsewhere = gathering(&instance.pool, "Konzert", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.answer(&secret, declined, &no("")).await.status,
            StatusCode::OK
        );
        let file = instance
            .with_secret(
                "GET",
                &format!("/api/project/gatherings/{probe}/calendar"),
                &secret,
                &Value::Null,
            )
            .await;
        assert_eq!(file.status, StatusCode::OK);
        assert!(file.text.starts_with("BEGIN:VCALENDAR"), "{}", file.text);
        let page = instance.page(&secret).await;
        assert_eq!(page.json["gatherings"][0]["calendar"], true);
        assert_eq!(page.json["gatherings"][1]["calendar"], false);
        for gathering in [declined, elsewhere] {
            let refused = instance
                .with_secret(
                    "GET",
                    &format!("/api/project/gatherings/{gathering}/calendar"),
                    &secret,
                    &Value::Null,
                )
                .await;
            assert_eq!(refused.status, StatusCode::NOT_FOUND);
        }
    }

    #[tokio::test]
    async fn answer_of_a_member_of_the_line_up_is_the_same_response_everywhere() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        assert_eq!(
            instance.standing(probe, clara).await,
            Some((false, false, None))
        );
        let gathering_secret = instance.invitation_link(probe, clara).await;
        instance
            .execute(
                "UPDATE invitations SET notified = false WHERE gathering_id = $1",
                probe,
            )
            .await;
        let secret = create(&instance.pool, project, clara).await;
        let saved = instance.answer(&secret, probe, &yes()).await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(saved.json["status"], "accepted");
        let overview = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{probe}/overview"),
                &Value::Null,
            )
            .await;
        let row = &overview.json["rows"][0];
        assert_eq!(
            (
                row["firstName"].clone(),
                row["status"].clone(),
                row["car"].clone(),
                row["notified"].clone(),
                row["linkActive"].clone()
            ),
            (
                json!("Clara"),
                json!("accepted"),
                json!("none"),
                json!(true),
                json!(true)
            )
        );
        let csv = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{probe}/overview.csv"),
                &Value::Null,
            )
            .await;
        assert!(csv.text.contains("Tester,Clara,,Accepted,"), "{}", csv.text);
        let opened = instance
            .with_secret("GET", "/api/invitation", &gathering_secret, &Value::Null)
            .await;
        assert_eq!(opened.json["response"]["status"], "accepted");
        assert_eq!(opened.json["response"]["car"], "none");
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn declining_every_gathering_keeps_the_member_in_the_line_up() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let secret = create(&instance.pool, project, clara).await;
        for gathering in [first, second] {
            assert_eq!(
                instance.answer(&secret, gathering, &no("")).await.status,
                StatusCode::OK
            );
        }
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(instance.page(&secret).await.json["inLineUp"], true);
    }

    #[tokio::test]
    async fn decline_keeps_the_member_asked() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        let saved = instance
            .answer(&secret, first, &no(" Bin im Urlaub "))
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert!(instance.asked(project, clara).await);
        assert_eq!(instance.standing(first, clara).await, None);
        assert_eq!(instance.standing(second, clara).await, None);
        let page = instance.page(&secret).await;
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        assert_eq!(
            page.json["gatherings"][0]["response"]["comment"],
            "Bin im Urlaub"
        );
        assert_eq!(page.json["gatherings"][1]["response"], Value::Null);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn decline_at_a_gathering_of_two_projects_goes_to_the_invitation() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let shared = instance.gathering_in(passion, 5, 6).await;
        instance.join(shared, oratorio).await;
        let clara = instance.member("Clara").await;
        instance.add(passion, &[clara]).await;
        let secret = create(&instance.pool, oratorio, clara).await;
        assert_eq!(
            instance.answer(&secret, shared, &no("")).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.declines().await, 0);
        assert!(instance.asked(oratorio, clara).await);
        let overview = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{shared}/overview"),
                &Value::Null,
            )
            .await;
        assert_eq!(overview.json["rows"][0]["status"], "declined");
        assert_eq!(overview.json["rows"][0]["notified"], true);
        let page = instance.page(&secret).await;
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
    }

    #[tokio::test]
    async fn answers_after_the_deadline() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        instance.set_deadline(probe, 7).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let asked = create(&instance.pool, project, clara).await;
        let member = create(&instance.pool, project, ben).await;
        let deadline_passed =
            json!({ "errors": [{ "field": "gathering", "code": "deadlinePassed" }] });
        let refused = instance.answer(&asked, probe, &no("")).await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(refused.json, deadline_passed);
        assert_eq!(instance.declines().await, 0);
        let refused = instance.answer(&member, probe, &yes()).await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(refused.json, deadline_passed);
        assert_eq!(
            instance.answer(&member, probe, &no("")).await.status,
            StatusCode::OK
        );
        let invalid = instance
            .answer(
                &member,
                probe,
                &json!({ "status": "declined", "comment": "x".repeat(2001) }),
            )
            .await;
        assert_eq!(
            invalid.json,
            json!({ "errors": [{ "field": "comment", "code": "tooLong" }] })
        );
    }

    #[tokio::test]
    async fn gathering_the_link_does_not_open() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let elsewhere = gathering(&instance.pool, "Konzert", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, elsewhere, &yes()).await.status,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            instance.answer(&secret, 999_999, &yes()).await.status,
            StatusCode::NOT_FOUND
        );
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn no_secret_reaches_the_log() {
        let logs = crate::test_logs::captured_logs();
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert!(
            !logs.text().contains(&secret),
            "no log line may contain the secret"
        );
    }

    #[tokio::test]
    async fn decline_first_then_yes() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let third = instance.gathering_in(project, 12, 13).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, first, &no("Urlaub")).await.status,
            StatusCode::OK
        );
        let joined = instance.answer(&secret, second, &yes()).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert!(!instance.asked(project, clara).await);
        assert_eq!(instance.declines().await, 0);
        assert_eq!(
            instance.standing(first, clara).await,
            Some((true, true, Some("declined".to_owned())))
        );
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(
            instance.standing(third, clara).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, 0);
        let page = instance.page(&secret).await;
        assert_eq!(page.json["inLineUp"], true);
        assert_eq!(page.json["gatherings"][0]["response"]["comment"], "Urlaub");
    }

    #[tokio::test]
    async fn decline_at_a_gathering_cancelled_meanwhile() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, first, &no("")).await.status,
            StatusCode::OK
        );
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                first,
            )
            .await;
        assert_eq!(
            instance.answer(&secret, second, &maybe()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.standing(first, clara).await, None);
        assert_eq!(instance.declines().await, 0);
    }

    #[tokio::test]
    async fn two_cards_at_once() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        let accepted = yes();
        let (one, other) = tokio::join!(
            instance.answer(&secret, first, &accepted),
            instance.answer(&secret, second, &accepted)
        );
        assert_eq!((one.status, other.status), (StatusCode::OK, StatusCode::OK));
        assert_eq!(instance.line_up(project).await, vec![clara]);
        for gathering in [first, second] {
            assert_eq!(
                instance.standing(gathering, clara).await,
                Some((true, true, Some("accepted".to_owned())))
            );
        }
    }

    #[tokio::test]
    async fn yes_at_a_gathering_of_two_projects() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let shared = instance.gathering_in(passion, 5, 6).await;
        instance.join(shared, oratorio).await;
        let clara = instance.member("Clara").await;
        instance.add(passion, &[clara]).await;
        let secret = create(&instance.pool, oratorio, clara).await;
        assert_eq!(
            instance.answer(&secret, shared, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.standing(shared, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(instance.line_up(oratorio).await, vec![clara]);
        assert!(!instance.asked(oratorio, clara).await);
    }

    #[tokio::test]
    async fn inactive_asked_member_stands_only_where_it_answered() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let third = instance.gathering_in(project, 12, 13).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", clara)
            .await;
        assert_eq!(
            instance.answer(&secret, first, &no("")).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.answer(&secret, second, &maybe()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance.standing(first, clara).await,
            Some((true, true, Some("declined".to_owned())))
        );
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, Some("tentative".to_owned())))
        );
        assert_eq!(instance.standing(third, clara).await, None);
        assert_eq!(ids(&instance.page(&secret).await.json), vec![first, second]);
    }

    #[tokio::test]
    async fn asked_member_added_by_hand() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, first, &no("")).await.status,
            StatusCode::OK
        );
        instance.add(project, &[clara]).await;
        assert!(!instance.asked(project, clara).await);
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(page.json["inLineUp"], true);
        assert_eq!(ids(&page.json), vec![first, second]);
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        assert_eq!(page.json["gatherings"][1]["response"], Value::Null);
        assert_eq!(
            instance.standing(second, clara).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn answer_through_the_link_notifies() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        let overview = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{probe}/overview"),
                &Value::Null,
            )
            .await;
        let row = &overview.json["rows"][0];
        assert_eq!(
            (
                row["status"].clone(),
                row["notified"].clone(),
                row["linkActive"].clone()
            ),
            (json!("accepted"), json!(true), json!(true))
        );
        assert_eq!(instance.mails().await, 0);
        let cancelled = instance
            .as_organizer(
                "POST",
                &format!("/api/gatherings/{probe}/cancellation"),
                &Value::Null,
            )
            .await;
        assert_eq!(cancelled.status, StatusCode::NO_CONTENT);
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM mail_outbox")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(recipients, vec!["Clara@example.org"]);
    }

    #[tokio::test]
    async fn answer_waits_for_a_cancellation_in_progress() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        let mut cancelling = instance.pool.begin().await.unwrap();
        crate::gatherings::cancel(&mut cancelling, probe, api::testing::day(0))
            .await
            .unwrap()
            .unwrap();
        let accepted = yes();
        let (answered, ()) = tokio::join!(instance.answer(&secret, probe, &accepted), async {
            instance.wait_for_lock_waits(1).await;
            cancelling.commit().await.unwrap();
        });
        assert_eq!(answered.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            answered.json,
            json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
        );
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
    }

    #[tokio::test]
    async fn decline_of_an_asked_member_waits_for_a_cancellation_in_progress() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        let mut cancelling = instance.pool.begin().await.unwrap();
        crate::gatherings::cancel(&mut cancelling, probe, api::testing::day(0))
            .await
            .unwrap()
            .unwrap();
        let declined = no("");
        let (answered, ()) = tokio::join!(instance.answer(&secret, probe, &declined), async {
            instance.wait_for_lock_waits(1).await;
            cancelling.commit().await.unwrap();
        });
        assert_eq!(
            answered.json,
            json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
        );
        assert_eq!(instance.declines().await, 0);
    }

    #[tokio::test]
    async fn decline_stays_visible_when_another_project_places_the_member() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let shared = instance.gathering_in(oratorio, 5, 6).await;
        instance.join(shared, passion).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, oratorio, clara).await;
        assert_eq!(
            instance.answer(&secret, shared, &no("Urlaub")).await.status,
            StatusCode::OK
        );
        instance.add(passion, &[clara]).await;
        assert_eq!(
            instance.standing(shared, clara).await,
            Some((false, false, None))
        );
        let page = instance.page(&secret).await;
        assert_eq!(page.json["inLineUp"], false);
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        assert_eq!(page.json["gatherings"][0]["response"]["comment"], "Urlaub");
    }

    #[tokio::test]
    async fn cancellation_waits_for_an_answer_in_progress() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        let mut holding = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM invitations WHERE gathering_id = $1 FOR UPDATE")
            .bind(probe)
            .execute(&mut *holding)
            .await
            .unwrap();
        let accepted = yes();
        let cancellation = format!("/api/gatherings/{probe}/cancellation");
        let (answered, cancelled, ()) = tokio::join!(
            instance.answer(&secret, probe, &accepted),
            async {
                instance.wait_for_lock_waits(1).await;
                instance
                    .as_organizer("POST", &cancellation, &Value::Null)
                    .await
            },
            async {
                instance.wait_for_lock_waits(2).await;
                holding.commit().await.unwrap();
            }
        );
        assert_eq!(answered.status, StatusCode::OK, "{}", answered.text);
        assert_eq!(cancelled.status, StatusCode::NO_CONTENT);
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM mail_outbox")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(recipients, vec!["Ben@example.org"]);
    }

    #[tokio::test]
    async fn answer_keeps_a_revoked_link_revoked() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        instance.invitation_link(probe, ben).await;
        instance
            .execute(
                "UPDATE invitations SET secret_hash = NULL, notified = true WHERE gathering_id = $1",
                probe,
            )
            .await;
        let secret = create(&instance.pool, project, ben).await;
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((true, false, Some("accepted".to_owned())))
        );
    }

    #[tokio::test]
    async fn deleting_the_project_removes_asked_members_declines_and_links() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let asked = create(&instance.pool, project, clara).await;
        create(&instance.pool, project, ben).await;
        assert_eq!(
            instance.answer(&asked, first, &no("")).await.status,
            StatusCode::OK
        );
        let deleted = instance
            .as_organizer("DELETE", &format!("/api/projects/{project}"), &Value::Null)
            .await;
        assert_eq!(deleted.status, StatusCode::NO_CONTENT);
        let links: i64 = sqlx::query_scalar("SELECT count(*) FROM project_links")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!((links, instance.declines().await), (0, 0));
        assert_eq!(
            instance.standing(first, ben).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(second, ben).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, 0);
    }
}
