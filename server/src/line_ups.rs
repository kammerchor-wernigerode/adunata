#[cfg(test)]
pub mod testing {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tower::ServiceExt;

    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{FreshDatabase, fresh_database};
    use crate::invitations;

    pub struct Instance {
        _database: FreshDatabase,
        pub pool: PgPool,
        pub cookie: String,
    }

    pub async fn instance() -> Instance {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        Instance {
            _database: database,
            pool,
            cookie,
        }
    }

    impl Instance {
        pub async fn send(&self, method: &str, path: &str, body: &Value) -> (StatusCode, Value) {
            let request = Request::builder()
                .method(method)
                .uri(path)
                .header(header::CONTENT_TYPE, "application/json")
                .header(header::COOKIE, &self.cookie)
                .body(Body::from(body.to_string()))
                .unwrap();
            let response = api::router(api::testing::state(self.pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            let status = response.status();
            let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
            (
                status,
                serde_json::from_slice(&bytes).unwrap_or(Value::Null),
            )
        }

        pub async fn create(&self, name: &str) -> i64 {
            let (status, created) = self
                .send("POST", "/api/projects", &json!({ "name": name }))
                .await;
            assert_eq!(status, StatusCode::CREATED, "{created}");
            created["id"].as_i64().unwrap()
        }

        pub async fn mails(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM delivery.messages")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn add(&self, project: i64, members: &[i64]) -> Value {
            let (status, body) = self
                .send(
                    "POST",
                    &format!("/api/projects/{project}/line-up"),
                    &json!({ "memberIds": members }),
                )
                .await;
            assert_eq!(status, StatusCode::CREATED, "{body}");
            body
        }

        pub async fn line_up(&self, project: i64) -> Vec<String> {
            let (status, body) = self
                .send(
                    "GET",
                    &format!("/api/projects/{project}/line-up"),
                    &Value::Null,
                )
                .await;
            assert_eq!(status, StatusCode::OK);
            body.as_array()
                .unwrap()
                .iter()
                .map(|member| member["firstName"].as_str().unwrap().to_owned())
                .collect()
        }

        /// The invited members of a gathering by first name, each with whether they are notified.
        pub async fn standing(&self, gathering: i64) -> Vec<(String, bool)> {
            sqlx::query_as("SELECT members.first_name, invitations.notified FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE gathering_id = $1 ORDER BY members.first_name")
                .bind(gathering)
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }

        pub async fn member(&self, first_name: &str) -> i64 {
            invitations::testing::member(&self.pool, first_name, "de").await
        }

        pub async fn inactive(&self, first_name: &str) -> i64 {
            let id = self.member(first_name).await;
            self.set_active(id, false).await;
            id
        }

        pub async fn set_active(&self, member: i64, active: bool) {
            sqlx::query("UPDATE roster.members SET active = $2 WHERE id = $1")
                .bind(member)
                .bind(active)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        pub async fn gathering_in(&self, project: i64, first: i32, last: i32) -> i64 {
            let gathering = invitations::testing::gathering(&self.pool, "Probe", first, last).await;
            join(&self.pool, gathering, project).await;
            gathering
        }

        /// Places the member at the gathering, not notified, and stores the answer when one is given.
        pub async fn answer(&self, gathering: i64, member: i64, status: Option<&str>) {
            let invitation: i64 = sqlx::query_scalar(
                "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, false) RETURNING id",
            )
            .bind(gathering)
            .bind(member)
            .fetch_one(&self.pool)
            .await
            .unwrap();
            if let Some(status) = status {
                sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) VALUES ($1, $2, 'member')")
                    .bind(invitation)
                    .bind(status)
                    .execute(&self.pool)
                    .await
                    .unwrap();
            }
        }

        /// The counts of each member of the line-up by first name.
        pub async fn counts(&self, project: i64) -> Vec<(String, Value)> {
            let (status, body) = self
                .send(
                    "GET",
                    &format!("/api/projects/{project}/line-up"),
                    &Value::Null,
                )
                .await;
            assert_eq!(status, StatusCode::OK);
            body.as_array()
                .unwrap()
                .iter()
                .map(|member| {
                    (
                        member["firstName"].as_str().unwrap().to_owned(),
                        member["counts"].clone(),
                    )
                })
                .collect()
        }

        pub async fn remove(&self, project: i64, members: &[i64]) -> Value {
            let (status, body) = self
                .send(
                    "POST",
                    &format!("/api/projects/{project}/line-up"),
                    &json!({ "removedMemberIds": members }),
                )
                .await;
            assert_eq!(status, StatusCode::CREATED, "{body}");
            body
        }

        pub async fn respond(&self, gathering: i64, member: i64, status: &str) {
            sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) SELECT id, $3, 'member' FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2")
                .bind(gathering)
                .bind(member)
                .bind(status)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        /// The invitations of a gathering by first name, each with its mark of taking out and its response.
        pub async fn marks(&self, gathering: i64) -> Vec<(String, Option<String>, Option<String>)> {
            sqlx::query_as("SELECT members.first_name, invitations.taken_out, responses.status FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id LEFT JOIN participation.responses ON responses.invitation_id = invitations.id WHERE gathering_id = $1 ORDER BY members.first_name")
                .bind(gathering)
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }

        pub async fn lapsing(&self, project: i64) -> Vec<(String, i64)> {
            let (_, members) = self
                .send(
                    "GET",
                    &format!("/api/projects/{project}/line-up"),
                    &Value::Null,
                )
                .await;
            members
                .as_array()
                .unwrap()
                .iter()
                .map(|member| {
                    (
                        member["firstName"].as_str().unwrap().to_owned(),
                        member["lapsingAcceptances"].as_i64().unwrap(),
                    )
                })
                .collect()
        }

        pub async fn invitation_of(&self, gathering: i64, member: i64) -> i64 {
            sqlx::query_scalar(
                "SELECT id FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2",
            )
            .bind(gathering)
            .bind(member)
            .fetch_one(&self.pool)
            .await
            .unwrap()
        }
    }

    pub fn day(offset: i32) -> String {
        api::testing::day(offset).to_string()
    }

    pub fn gathering_with(first: i32, last: i32, projects: &[i64]) -> Value {
        json!({ "title": "Probe", "places": ["Wernigerode"], "start": { "date": day(first) }, "end": { "date": day(last) }, "projectIds": projects, "notifyMembers": false })
    }

    pub async fn join(pool: &PgPool, gathering: i64, project: i64) {
        sqlx::query(
            "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
        )
        .bind(gathering)
        .bind(project)
        .execute(pool)
        .await
        .unwrap();
    }

    /// Invites a new member to the gathering and stores an acceptance.
    pub async fn invite_and_accept(pool: &PgPool, gathering: i64) {
        let member = invitations::testing::member(pool, "Clara", "de").await;
        let invitation: i64 = sqlx::query_scalar(
            "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
        )
        .bind(gathering)
        .bind(member)
        .fetch_one(pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) VALUES ($1, 'accepted', 'member')")
            .bind(invitation)
            .execute(pool)
            .await
            .unwrap();
    }

    pub fn refused(code: &str) -> Value {
        json!({ "errors": [{ "field": "projectIds", "code": code }] })
    }

    pub fn not_notified(names: &[&str]) -> Vec<(String, bool)> {
        names
            .iter()
            .map(|name| ((*name).to_owned(), false))
            .collect()
    }

    pub fn started(
        instance: &Instance,
        method: &'static str,
        path: String,
        body: Value,
    ) -> tokio::task::JoinHandle<StatusCode> {
        let state = api::testing::state(instance.pool.clone());
        let cookie = instance.cookie.clone();
        tokio::spawn(async move {
            let (status, answer) =
                invitations::testing::send(state, &cookie, method, &path, &body).await;
            assert!(status.is_success(), "{path} {answer}");
            status
        })
    }
}

#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tower::ServiceExt;

    use super::testing::{Instance, day, gathering_with, instance, join, not_notified, started};
    use crate::api;
    use crate::configuration::{Retention, RetentionPeriod};
    use crate::database::testing::until_requests_wait;
    use crate::invitations;
    use crate::participation::testing::{change_line_up_within, expire};

    fn counts(accepted: i64, tentative: i64, declined: i64, pending: i64) -> Value {
        json!({ "accepted": accepted, "tentative": tentative, "declined": declined, "pending": pending, "notified": 0 })
    }

    #[tokio::test]
    async fn line_up_counts_answers_at_open_gatherings_of_the_project() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        instance.add(oratorio, &[ben, clara, dora]).await;
        let upcoming = instance.gathering_in(oratorio, 5, 6).await;
        let running = instance.gathering_in(oratorio, -1, 1).await;
        let past = instance.gathering_in(oratorio, -5, -3).await;
        let cancelled = instance.gathering_in(oratorio, 8, 9).await;
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let elsewhere = instance.gathering_in(passion, 3, 4).await;
        instance.answer(upcoming, clara, Some("accepted")).await;
        instance.answer(running, clara, Some("declined")).await;
        instance.answer(past, clara, Some("accepted")).await;
        instance.answer(cancelled, clara, Some("accepted")).await;
        instance.answer(elsewhere, clara, Some("declined")).await;
        instance.answer(upcoming, ben, None).await;
        instance.answer(running, ben, None).await;
        instance.answer(elsewhere, dora, Some("declined")).await;
        assert_eq!(
            instance.counts(oratorio).await,
            vec![
                ("Ben".to_owned(), counts(0, 0, 0, 2)),
                ("Clara".to_owned(), counts(1, 0, 1, 0)),
                ("Dora".to_owned(), counts(0, 0, 0, 0)),
            ]
        );
    }

    #[tokio::test]
    async fn project_counts_active_members_of_its_line_up() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        instance.add(oratorio, &[ben, clara, dora]).await;
        instance.set_active(dora, false).await;
        instance.gathering_in(oratorio, 5, 6).await;
        instance.gathering_in(oratorio, 7, 8).await;
        let (status, projects) = instance.send("GET", "/api/projects", &Value::Null).await;
        assert_eq!(status, StatusCode::OK);
        let count_of = |id: i64| {
            projects
                .as_array()
                .unwrap()
                .iter()
                .find(|project| project["id"] == id)
                .map(|project| {
                    (
                        project["activeLineUpCount"].clone(),
                        project["gatheringCount"].clone(),
                    )
                })
        };
        assert_eq!(count_of(oratorio), Some((json!(2), json!(2))));
        assert_eq!(count_of(passion), Some((json!(0), json!(0))));
    }

    #[tokio::test]
    async fn line_up_without_gatherings() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        sqlx::query("UPDATE roster.members SET sheet_music_form = 'paper' WHERE id = $1")
            .bind(ben)
            .execute(&instance.pool)
            .await
            .unwrap();
        let added = instance.add(project, &[clara, ben]).await;
        assert_eq!(added, json!({ "count": 0, "removed": 0 }));
        assert_eq!(instance.line_up(project).await, vec!["Ben", "Clara"]);
        let (_, members) = instance
            .send(
                "GET",
                &format!("/api/projects/{project}/line-up"),
                &Value::Null,
            )
            .await;
        assert_eq!(
            members[0],
            json!({ "memberId": ben, "firstName": "Ben", "lastName": "Tester", "sectionId": null, "sheetMusicForm": "paper", "active": true, "counts": { "accepted": 0, "tentative": 0, "declined": 0, "pending": 0, "notified": 0 }, "lapsingAcceptances": 0, "notifiable": false, "remindable": false, "linkActive": false })
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn inactive_unknown_and_present_members_are_skipped() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let dora = instance.inactive("Dora").await;
        let added = instance.add(project, &[clara, dora, 999, clara]).await;
        assert_eq!(added, json!({ "count": 1, "removed": 0 }));
        let again = instance.add(project, &[clara]).await;
        assert_eq!(again, json!({ "count": 0, "removed": 0 }));
        assert_eq!(instance.line_up(project).await, vec!["Clara"]);
    }

    #[tokio::test]
    async fn new_gathering_of_an_inactive_line_up_holds_nobody() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let dora = instance.member("Dora").await;
        instance.add(project, &[dora]).await;
        instance.set_active(dora, false).await;
        let (status, created) = instance
            .send("POST", "/api/gatherings", &gathering_with(5, 6, &[project]))
            .await;
        assert_eq!(status, StatusCode::CREATED, "{created}");
        let gathering = created["id"].as_i64().unwrap();
        let at_gathering = instance
            .send(
                "GET",
                &format!("/api/gatherings/{gathering}/line-up"),
                &Value::Null,
            )
            .await;
        assert_eq!(at_gathering, (StatusCode::OK, json!([])));
        assert_eq!(instance.line_up(project).await, vec!["Dora"]);
    }

    #[tokio::test]
    async fn adding_creates_invitations_at_open_gatherings_only() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let upcoming = instance.gathering_in(project, 5, 6).await;
        let running = instance.gathering_in(project, -1, 1).await;
        let past = instance.gathering_in(project, -5, -3).await;
        let cancelled = instance.gathering_in(project, 8, 9).await;
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        let added = instance.add(project, &[clara, ben]).await;
        assert_eq!(added, json!({ "count": 2, "removed": 0 }));
        assert_eq!(
            instance.standing(upcoming).await,
            not_notified(&["Ben", "Clara"])
        );
        assert_eq!(
            instance.standing(running).await,
            not_notified(&["Ben", "Clara"])
        );
        assert_eq!(instance.standing(past).await, vec![]);
        assert_eq!(instance.standing(cancelled).await, vec![]);
        assert_eq!(instance.mails().await, 0);
        let (_, overview) = instance
            .send(
                "GET",
                &format!("/api/gatherings/{upcoming}/overview"),
                &Value::Null,
            )
            .await;
        assert_eq!(overview["rows"][0]["notified"], false);
        assert_eq!(overview["rows"][0]["active"], true);
        assert_eq!(overview["rows"][0]["status"], "pending");
        assert_eq!(overview["rows"][0]["linkActive"], false);
        let (_, listed) = instance
            .send(
                "GET",
                &format!("/api/projects/{project}/gatherings"),
                &Value::Null,
            )
            .await;
        assert_eq!(
            listed["upcoming"][0]["counts"],
            json!({ "accepted": 0, "tentative": 0, "declined": 0, "pending": 2, "notified": 0 })
        );
    }

    #[tokio::test]
    async fn member_in_two_line_ups_keeps_one_invitation_and_its_response() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let gathering = instance.gathering_in(passion, 5, 6).await;
        join(&instance.pool, gathering, oratorio).await;
        let clara = instance.member("Clara").await;
        let invitation: i64 = sqlx::query_scalar(
            "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
        )
        .bind(gathering)
        .bind(clara)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) VALUES ($1, 'accepted', 'member')")
            .bind(invitation)
            .execute(&instance.pool)
            .await
            .unwrap();
        instance.add(passion, &[clara]).await;
        let added = instance.add(oratorio, &[clara]).await;
        assert_eq!(added, json!({ "count": 0, "removed": 0 }));
        assert_eq!(
            instance.standing(gathering).await,
            vec![("Clara".to_owned(), true)]
        );
        let status: String = sqlx::query_scalar("SELECT status FROM participation.responses")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(status, "accepted");
    }

    #[tokio::test]
    async fn activated_member_stands_at_the_gatherings_missed() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 3, 4).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let (_, mut stored) = instance.send("GET", "/api/members", &Value::Null).await;
        let mut change = stored
            .as_array_mut()
            .unwrap()
            .iter()
            .find(|member| member["id"] == clara)
            .unwrap()
            .clone();
        change["active"] = json!(false);
        let path = format!("/api/members/{clara}");
        let (status, _) = instance.send("PUT", &path, &change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec!["Clara"]);
        assert_eq!(instance.standing(first).await, not_notified(&["Clara"]));
        let (_, created) = instance
            .send("POST", "/api/gatherings", &gathering_with(5, 6, &[project]))
            .await;
        let second = created["id"].as_i64().unwrap();
        assert_eq!(instance.standing(second).await, vec![]);
        change["active"] = json!(true);
        let (status, _) = instance.send("PUT", &path, &change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.standing(second).await, not_notified(&["Clara"]));
        let third = instance.gathering_in(project, 7, 8).await;
        instance.set_active(clara, false).await;
        crate::access::testing::make_organizer(
            &instance.pool,
            "clara@example.org",
            "Clara",
            "Tester",
            "de",
        )
        .await;
        assert_eq!(instance.standing(third).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn deleting_removes_the_line_up_and_keeps_the_invitations() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 3, 4).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let (status, _) = instance
            .send("DELETE", &format!("/api/projects/{project}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let line_ups: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.line_ups")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(line_ups, 0);
        assert_eq!(instance.standing(gathering).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn deletion_of_a_project_holds_no_line_up_while_it_waits_for_a_link() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        crate::project_links::testing::create(&instance.pool, project, clara).await;
        let mut deletion_of_member = instance.pool.begin().await.unwrap();
        sqlx::query("DELETE FROM participation.project_links WHERE member_id = $1")
            .bind(clara)
            .execute(&mut *deletion_of_member)
            .await
            .unwrap();
        let deletion = started(
            &instance,
            "DELETE",
            format!("/api/projects/{project}"),
            Value::Null,
        );
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("SELECT 1 FROM participation.line_ups WHERE member_id = $1 FOR UPDATE NOWAIT")
            .bind(clara)
            .execute(&mut *deletion_of_member)
            .await
            .unwrap();
        deletion_of_member.commit().await.unwrap();
        assert_eq!(deletion.await.unwrap(), StatusCode::NO_CONTENT);
    }

    #[tokio::test]
    async fn failed_deletion_of_a_project_keeps_everything() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[clara]).await;
        crate::project_links::testing::create(&instance.pool, project, ben).await;
        sqlx::query("INSERT INTO delivery.messages (recipient, subject, text_body, html_body, member_id, reference) VALUES ('ben@example.org', 's', 't', 'h', $1, 'project/' || $2::bigint)")
            .bind(ben)
            .bind(project)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::raw_sql("CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''refused''; END'; CREATE TRIGGER refuse BEFORE DELETE ON planning.projects FOR EACH ROW EXECUTE FUNCTION refuse()")
            .execute(&instance.pool)
            .await
            .unwrap();
        let path = format!("/api/projects/{project}");
        let (status, body) = instance.send("DELETE", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body.as_str().unwrap().len(), 16);
        let (status, _) = instance.send("GET", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec!["Clara"]);
        let links: i64 =
            sqlx::query_scalar("SELECT count(*) FROM participation.project_links WHERE asked")
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert_eq!(links, 1);
        assert_eq!(instance.mails().await, 1);
    }

    #[tokio::test]
    async fn organizer_answers_for_a_member_not_notified_yet() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 3, 4).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let invitation: i64 = sqlx::query_scalar("SELECT id FROM participation.invitations")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/invitations/{invitation}/response"),
                &json!({ "status": "declined" }),
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{body}");
        assert_eq!(instance.standing(gathering).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    fn mark(
        name: &str,
        taken_out: Option<&str>,
        status: Option<&str>,
    ) -> (String, Option<String>, Option<String>) {
        (
            name.to_owned(),
            taken_out.map(str::to_owned),
            status.map(str::to_owned),
        )
    }

    async fn shift(pool: &PgPool, gathering: i64, first: i32, last: i32) {
        sqlx::query("UPDATE planning.gatherings SET first_day = $2, last_day = $3 WHERE id = $1")
            .bind(gathering)
            .bind(api::testing::day(first))
            .bind(api::testing::day(last))
            .execute(pool)
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn removal_takes_out_at_every_gathering_that_has_not_ended() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let upcoming = instance.gathering_in(project, 5, 6).await;
        let running = instance.gathering_in(project, 7, 8).await;
        let ended = instance.gathering_in(project, 9, 10).await;
        let cancelled = instance.gathering_in(project, 11, 12).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[clara, ben]).await;
        for gathering in [upcoming, running, ended, cancelled] {
            instance.respond(gathering, clara, "accepted").await;
        }
        shift(&instance.pool, running, -1, 1).await;
        shift(&instance.pool, ended, -5, -3).await;
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let (status, _) = instance
            .send(
                "POST",
                &format!("/api/gatherings/{upcoming}/notifications"),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(
            instance.lapsing(project).await,
            vec![("Ben".to_owned(), 0), ("Clara".to_owned(), 2)]
        );
        let removed = instance.remove(project, &[clara]).await;
        assert_eq!(removed, json!({ "count": 0, "removed": 1 }));
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
        for gathering in [upcoming, running] {
            assert_eq!(
                instance.marks(gathering).await,
                vec![
                    mark("Ben", None, None),
                    mark("Clara", Some("line_up"), None)
                ]
            );
        }
        assert_eq!(
            instance.marks(cancelled).await,
            vec![
                mark("Ben", None, None),
                mark("Clara", Some("line_up"), None)
            ]
        );
        assert_eq!(
            instance.marks(ended).await,
            vec![
                mark("Ben", None, None),
                mark("Clara", None, Some("accepted"))
            ]
        );
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM delivery.messages")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(recipients, vec!["Ben@example.org"]);
    }

    #[tokio::test]
    async fn removal_keeps_the_waiting_cancellation_mail() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        instance.respond(gathering, clara, "accepted").await;
        for path in [
            format!("/api/gatherings/{gathering}/notifications"),
            format!("/api/gatherings/{gathering}/cancellation"),
        ] {
            let (status, _) = instance.send("POST", &path, &Value::Null).await;
            assert!(status.is_success(), "{path}");
        }
        let waiting = || {
            sqlx::query_scalar::<_, String>("SELECT subject FROM delivery.messages WHERE sent_at IS NULL AND failed_at IS NULL ORDER BY id")
                .fetch_all(&instance.pool)
        };
        let before = waiting().await.unwrap();
        assert_eq!(before.len(), 1);
        instance.remove(project, &[clara]).await;
        assert_eq!(waiting().await.unwrap(), before);
        assert_eq!(
            instance.marks(gathering).await,
            vec![mark("Clara", Some("line_up"), None)]
        );
    }

    #[tokio::test]
    async fn removal_keeps_a_gathering_of_a_second_line_up() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let own = instance.gathering_in(oratorio, 5, 6).await;
        let shared = instance.gathering_in(oratorio, 7, 8).await;
        join(&instance.pool, shared, passion).await;
        let clara = instance.member("Clara").await;
        instance.add(oratorio, &[clara]).await;
        instance.add(passion, &[clara]).await;
        instance.respond(own, clara, "tentative").await;
        instance.respond(shared, clara, "accepted").await;
        assert_eq!(
            instance.lapsing(oratorio).await,
            vec![("Clara".to_owned(), 1)]
        );
        instance.remove(oratorio, &[clara]).await;
        assert_eq!(
            instance.marks(own).await,
            vec![mark("Clara", Some("line_up"), None)]
        );
        assert_eq!(
            instance.marks(shared).await,
            vec![mark("Clara", None, Some("accepted"))]
        );
        assert_eq!(instance.line_up(passion).await, vec!["Clara"]);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn joins_and_removals_in_one_save() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        let dora = instance.member("Dora").await;
        instance.add(project, &[clara]).await;
        sqlx::query(
            "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true)",
        )
        .bind(gathering)
        .bind(dora)
        .execute(&instance.pool)
        .await
        .unwrap();
        let (status, body) = instance
            .send(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [ben], "removedMemberIds": [clara, dora, 999] }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(body, json!({ "count": 1, "removed": 1 }));
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
        assert_eq!(
            instance.marks(gathering).await,
            vec![
                mark("Ben", None, None),
                mark("Clara", Some("line_up"), None),
                mark("Dora", None, None)
            ]
        );
        let (status, _) = instance
            .send(
                "POST",
                "/api/projects/999/line-up",
                &json!({ "removedMemberIds": [ben] }),
            )
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
    }

    #[tokio::test]
    async fn member_in_both_lists_stays_as_is() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[clara, ben]).await;
        instance.respond(gathering, ben, "accepted").await;
        let (status, body) = instance
            .send(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [ben], "removedMemberIds": [ben, clara] }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(body, json!({ "count": 0, "removed": 1 }));
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
        assert_eq!(
            instance.marks(gathering).await,
            vec![
                mark("Ben", None, Some("accepted")),
                mark("Clara", Some("line_up"), None)
            ]
        );
    }

    #[tokio::test]
    async fn joining_again_brings_back_all_but_gatherings_taken_off_by_hand() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let voice_test = instance.gathering_in(project, 5, 6).await;
        let rehearsal = instance.gathering_in(project, 7, 8).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        instance
            .send(
                "POST",
                &format!("/api/gatherings/{rehearsal}/notifications"),
                &Value::Null,
            )
            .await;
        let off = instance.invitation_of(voice_test, clara).await;
        let (status, _) = instance
            .send(
                "POST",
                &format!("/api/gatherings/{voice_test}/line-up"),
                &json!({ "takeOff": [off] }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        instance.remove(project, &[clara]).await;
        assert_eq!(
            instance.marks(voice_test).await,
            vec![mark("Clara", Some("gathering"), None)]
        );
        let added = instance.add(project, &[clara]).await;
        assert_eq!(added, json!({ "count": 1, "removed": 0 }));
        assert_eq!(
            instance.marks(voice_test).await,
            vec![mark("Clara", Some("gathering"), None)]
        );
        assert_eq!(
            instance.marks(rehearsal).await,
            vec![mark("Clara", None, None)]
        );
        let (notified, linked): (bool, bool) = sqlx::query_as(
            "SELECT notified, secret_hash IS NOT NULL FROM participation.invitations WHERE gathering_id = $1",
        )
        .bind(rehearsal)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!((notified, linked), (false, false));
    }

    #[tokio::test]
    async fn entry_of_a_member_in_the_line_up() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let voice_test = instance.gathering_in(oratorio, 3, 4).await;
        let rehearsal = instance.gathering_in(oratorio, 5, 6).await;
        let concert = instance.gathering_in(oratorio, 7, 8).await;
        join(&instance.pool, concert, passion).await;
        instance.gathering_in(passion, 9, 9).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(oratorio, &[clara]).await;
        instance.add(passion, &[clara]).await;
        instance.respond(rehearsal, clara, "accepted").await;
        sqlx::query(
            "UPDATE participation.invitations SET taken_out = 'gathering' WHERE gathering_id = $1",
        )
        .bind(voice_test)
        .execute(&instance.pool)
        .await
        .unwrap();
        let (status, entry) = instance
            .send(
                "GET",
                &format!("/api/projects/{oratorio}/line-up/{clara}"),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{entry}");
        assert_eq!(entry["firstName"], "Clara");
        assert_eq!(entry["active"], true);
        let gatherings = entry["gatherings"].as_array().unwrap();
        assert_eq!(gatherings.len(), 3);
        assert_eq!(gatherings[0]["id"], voice_test);
        assert_eq!(gatherings[0]["takenOut"], true);
        assert_eq!(gatherings[1]["id"], rehearsal);
        assert_eq!(gatherings[1]["status"], "accepted");
        assert_eq!(gatherings[1]["takenOut"], false);
        assert_eq!(gatherings[1]["keptBy"], json!([]));
        assert_eq!(
            gatherings[1]["invitationId"],
            instance.invitation_of(rehearsal, clara).await
        );
        assert_eq!(gatherings[2]["status"], "pending");
        assert_eq!(gatherings[2]["notified"], false);
        assert_eq!(gatherings[2]["keptBy"], json!(["Passion"]));
        assert_eq!(gatherings[2]["start"]["date"], day(7));
        assert_eq!(gatherings[2]["ended"], false);
        for path in [
            format!("/api/projects/{oratorio}/line-up/{ben}"),
            format!("/api/projects/999/line-up/{clara}"),
        ] {
            let (status, _) = instance.send("GET", &path, &Value::Null).await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{path}");
        }
    }

    #[tokio::test]
    async fn projects_that_ended_before_a_date_and_hold_members_are_locked() {
        let instance = instance().await;
        let clara = crate::invitations::testing::member(&instance.pool, "Clara", "de").await;
        let mut projects = Vec::new();
        for (name, gatherings, line_up, link, mail) in [
            ("Ended", vec![(-10, false)], true, false, false),
            ("Without gatherings", vec![], true, true, true),
            (
                "Later gathering",
                vec![(-10, false), (5, false)],
                true,
                true,
                true,
            ),
            (
                "Cancelled later gathering",
                vec![(-10, false), (-1, true)],
                true,
                true,
                true,
            ),
            (
                "Ended with only a link",
                vec![(-10, false)],
                false,
                true,
                false,
            ),
            (
                "Ended with only a mail",
                vec![(-10, false)],
                false,
                false,
                true,
            ),
            ("Ended and empty", vec![(-10, false)], false, false, false),
        ] {
            let project = instance.create(name).await;
            for (last, cancelled) in gatherings {
                let gathering =
                    crate::invitations::testing::gathering(&instance.pool, name, last - 1, last)
                        .await;
                sqlx::query("UPDATE planning.gatherings SET cancelled_at = CASE WHEN $2 THEN now() END WHERE id = $1")
                    .bind(gathering)
                    .bind(cancelled)
                    .execute(&instance.pool)
                    .await
                    .unwrap();
                sqlx::query(
                    "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
                )
                .bind(gathering)
                .bind(project)
                .execute(&instance.pool)
                .await
                .unwrap();
            }
            if line_up {
                sqlx::query(
                    "INSERT INTO participation.line_ups (project_id, member_id) VALUES ($1, $2)",
                )
                .bind(project)
                .bind(clara)
                .execute(&instance.pool)
                .await
                .unwrap();
            }
            if link {
                crate::project_links::testing::create(&instance.pool, project, clara).await;
            }
            if mail {
                sqlx::query("INSERT INTO delivery.messages (recipient, subject, text_body, html_body, member_id, reference) VALUES ('clara@example.org', 's', 't', 'h', $1, 'project/' || $2::bigint)")
                    .bind(clara)
                    .bind(project)
                    .execute(&instance.pool)
                    .await
                    .unwrap();
            }
            projects.push(project);
        }
        let retention = Retention {
            comments: RetentionPeriod::Never,
            responses: RetentionPeriod::Days(5),
        };
        expire(&instance.pool, retention, api::testing::day(0))
            .await
            .unwrap();
        let kept: Vec<i64> = sqlx::query_scalar("SELECT project_id FROM participation.line_ups UNION SELECT project_id FROM participation.project_links UNION SELECT substring(reference FROM '^project/(.*)$')::bigint FROM delivery.messages WHERE reference LIKE 'project/%' ORDER BY 1")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(kept, projects[1..4]);
    }

    async fn remover_of_line_up(
        pool: &PgPool,
        project: i64,
        members: &[i64],
    ) -> sqlx::Transaction<'static, sqlx::Postgres> {
        let mut remover = pool.begin().await.unwrap();
        let saved = change_line_up_within(&mut remover, project, &[], members).await;
        assert_eq!(saved.removed, members.len());
        remover
    }

    async fn two_accepted(instance: &Instance, project: i64, gathering: i64) -> (i64, i64) {
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[clara, ben]).await;
        instance.respond(gathering, clara, "accepted").await;
        instance.respond(gathering, ben, "accepted").await;
        (clara, ben)
    }

    fn clara_taken_out_and_ben_accepted() -> Vec<(String, Option<String>, Option<String>)> {
        vec![
            mark("Ben", None, Some("accepted")),
            mark("Clara", Some("line_up"), None),
        ]
    }

    #[tokio::test]
    async fn activation_during_a_removal_leaves_the_member_out() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let answered = instance.gathering_in(project, 5, 6).await;
        let by_hand = instance.gathering_in(project, 7, 8).await;
        let (clara, _) = two_accepted(&instance, project, answered).await;
        let off = instance.invitation_of(by_hand, clara).await;
        let (status, _) = instance
            .send(
                "POST",
                &format!("/api/gatherings/{by_hand}/line-up"),
                &json!({ "takeOff": [off] }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        let (_, members) = instance.send("GET", "/api/members", &Value::Null).await;
        let mut change = members
            .as_array()
            .unwrap()
            .iter()
            .find(|member| member["id"] == clara)
            .unwrap()
            .clone();
        instance.set_active(clara, false).await;
        let missed = instance.gathering_in(project, 9, 10).await;
        let remover = remover_of_line_up(&instance.pool, project, &[clara]).await;
        change["active"] = json!(true);
        let activating = started(&instance, "PUT", format!("/api/members/{clara}"), change);
        until_requests_wait(&instance.pool, 1).await;
        assert!(
            !activating.is_finished(),
            "the activation waits for the removal"
        );
        remover.commit().await.unwrap();
        assert_eq!(activating.await.unwrap(), StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
        assert_eq!(
            instance.marks(answered).await,
            clara_taken_out_and_ben_accepted()
        );
        assert_eq!(
            instance.marks(by_hand).await,
            vec![
                mark("Ben", None, None),
                mark("Clara", Some("gathering"), None)
            ]
        );
        assert_eq!(instance.marks(missed).await, vec![]);
    }

    #[tokio::test]
    async fn join_through_a_link_during_a_removal() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let (clara, _) = two_accepted(&instance, project, gathering).await;
        let dora = instance.member("Dora").await;
        let secret = crate::project_links::testing::create(&instance.pool, project, dora).await;
        let remover = remover_of_line_up(&instance.pool, project, &[clara]).await;
        let joining = tokio::spawn({
            let state = api::testing::state(instance.pool.clone());
            let request = Request::put(format!("/api/project/gatherings/{gathering}/response"))
                .header(header::AUTHORIZATION, format!("Bearer {secret}"))
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(
                    json!({ "status": "accepted", "beds": "none", "car": "none" }).to_string(),
                ))
                .unwrap();
            async move { api::router(state).oneshot(request).await.unwrap().status() }
        });
        until_requests_wait(&instance.pool, 1).await;
        assert!(!joining.is_finished(), "the join waits for the removal");
        remover.commit().await.unwrap();
        assert_eq!(joining.await.unwrap(), StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec!["Ben", "Dora"]);
        assert_eq!(
            instance.marks(gathering).await,
            vec![
                mark("Ben", None, Some("accepted")),
                mark("Clara", Some("line_up"), None),
                mark("Dora", None, Some("accepted"))
            ]
        );
    }

    #[tokio::test]
    async fn gathering_joining_the_project_during_a_removal() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let (clara, _) = two_accepted(&instance, project, gathering).await;
        let joined = invitations::testing::gathering(&instance.pool, "Probe", 7, 8).await;
        let remover = remover_of_line_up(&instance.pool, project, &[clara]).await;
        let saving = started(
            &instance,
            "PUT",
            format!("/api/gatherings/{joined}"),
            gathering_with(7, 8, &[project]),
        );
        until_requests_wait(&instance.pool, 1).await;
        assert!(!saving.is_finished(), "the save waits for the removal");
        remover.commit().await.unwrap();
        assert_eq!(saving.await.unwrap(), StatusCode::OK);
        assert_eq!(instance.standing(joined).await, not_notified(&["Ben"]));
        assert_eq!(
            instance.marks(gathering).await,
            clara_taken_out_and_ben_accepted()
        );
    }

    #[tokio::test]
    async fn removals_from_both_line_ups_of_a_cancelled_gathering() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let cancelled = instance.gathering_in(oratorio, 5, 6).await;
        join(&instance.pool, cancelled, passion).await;
        let (clara, _) = two_accepted(&instance, oratorio, cancelled).await;
        instance.add(passion, &[clara]).await;
        for path in [
            format!("/api/gatherings/{cancelled}/notifications"),
            format!("/api/gatherings/{cancelled}/cancellation"),
        ] {
            let (status, _) = instance.send("POST", &path, &Value::Null).await;
            assert!(status.is_success(), "{path}");
        }
        let waiting = || {
            sqlx::query_as::<_, (String, String)>("SELECT recipient, subject FROM delivery.messages WHERE sent_at IS NULL AND failed_at IS NULL ORDER BY id")
                .fetch_all(&instance.pool)
        };
        let before = waiting().await.unwrap();
        assert_eq!(before.len(), 2);
        let remover = remover_of_line_up(&instance.pool, passion, &[clara]).await;
        let removing = started(
            &instance,
            "POST",
            format!("/api/projects/{oratorio}/line-up"),
            json!({ "removedMemberIds": [clara] }),
        );
        until_requests_wait(&instance.pool, 1).await;
        assert!(
            !removing.is_finished(),
            "the second removal waits for the first"
        );
        remover.commit().await.unwrap();
        assert_eq!(removing.await.unwrap(), StatusCode::CREATED);
        assert_eq!(instance.line_up(oratorio).await, vec!["Ben"]);
        assert_eq!(instance.line_up(passion).await, Vec::<String>::new());
        assert_eq!(
            instance.marks(cancelled).await,
            clara_taken_out_and_ben_accepted()
        );
        assert_eq!(waiting().await.unwrap(), before);
    }
}
