#[cfg(test)]
mod integration {
    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{fresh_database, until_requests_wait};
    use crate::invitations;
    use crate::participation::testing::{calendar_file_of, uid_in};
    use axum::body::{Body, to_bytes};
    use axum::http::StatusCode;
    use axum::http::{Request, header};
    use serde_json::{Value, json};
    use time::{Date, Duration};
    use tower::ServiceExt;

    fn today() -> Date {
        api::testing::day(0)
    }

    async fn send(
        pool: &sqlx::PgPool,
        cookie: &str,
        method: &str,
        path: &str,
        body: &Value,
    ) -> (StatusCode, Value) {
        let request = Request::builder()
            .method(method)
            .uri(path)
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::COOKIE, cookie)
            .body(Body::from(body.to_string()))
            .unwrap();
        let response = api::router(api::testing::state(pool.clone()))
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

    fn day(offset: i64) -> String {
        (today() + Duration::days(offset)).to_string()
    }

    fn weekend(first: i64, last: i64) -> Value {
        json!({ "title": "Rehearsal weekend", "places": ["Drübeck Abbey"], "start": { "date": day(first) }, "end": { "date": day(last) } })
    }

    #[tokio::test]
    async fn create_a_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let (status, created) =
            send(&pool, &cookie, "POST", "/api/gatherings", &weekend(10, 12)).await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["cancelled"], false);
        assert_eq!(created["ended"], false);
        assert_eq!(created["description"], Value::Null);
        let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(list["upcoming"][0]["gathering"]["id"], created["id"]);
        assert_eq!(list["past"], json!([]));
    }

    #[tokio::test]
    async fn places_keep_their_order_and_are_trimmed() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let mut body = weekend(10, 12);
        body["places"] = json!([" Düsseldorf ", "Köln"]);
        let (status, created) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["places"], json!(["Düsseldorf", "Köln"]));
    }

    #[tokio::test]
    async fn a_gathering_goes_without_a_place_until_an_organizer_adds_one() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let mut body = weekend(10, 12);
        body["places"] = json!([]);
        let (status, created) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["places"], json!([]));
        let path = format!("/api/gatherings/{}", created["id"]);
        for places in [json!(["Köln"]), json!([])] {
            body["places"] = places.clone();
            let (status, _) = send(&pool, &cookie, "PUT", &path, &body).await;
            assert_eq!(status, StatusCode::OK);
            let (_, stored) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
            assert_eq!(stored["places"], places);
        }
    }

    #[tokio::test]
    async fn marks_of_days_and_places_are_kept_until_a_save_leaves_them_out() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let with_marks = |days: bool, places: bool| {
            let mut body = weekend(10, 12);
            body["daysProbable"] = json!(days);
            body["placesProbable"] = json!(places);
            body
        };
        let marks = |gathering: &Value| {
            (
                gathering["daysProbable"].clone(),
                gathering["placesProbable"].clone(),
            )
        };
        let (status, created) = send(
            &pool,
            &cookie,
            "POST",
            "/api/gatherings",
            &with_marks(true, false),
        )
        .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(marks(&created), (json!(true), json!(false)));
        let path = format!("/api/gatherings/{}", created["id"]);
        for (body, expected) in [
            (with_marks(false, true), (json!(false), json!(true))),
            (weekend(10, 12), (json!(false), json!(false))),
        ] {
            let (status, _) = send(&pool, &cookie, "PUT", &path, &body).await;
            assert_eq!(status, StatusCode::OK);
            let (_, stored) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
            assert_eq!(marks(&stored), expected);
        }
    }

    #[tokio::test]
    async fn refuses_control_characters() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        for (field, value, refused_at) in [
            ("title", json!("Probe\u{0}wochenende"), "title"),
            ("places", json!(["Köln", "Düssel\u{7f}dorf"]), "places"),
            ("description", json!("Ein\u{0}singen"), "description"),
            ("description", json!("Ein\u{1b}singen"), "description"),
        ] {
            let mut body = weekend(10, 12);
            body[field] = value;
            let (status, refused) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                refused,
                json!({ "errors": [{ "field": refused_at, "code": "invalid" }] })
            );
        }
        let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(list["upcoming"], json!([]));
        let (_, created) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(10, 12)).await;
        let path = format!("/api/gatherings/{}", created["id"]);
        let mut change = weekend(10, 12);
        change["title"] = json!("Probe\nKonzert");
        let (status, refused) = send(&pool, &cookie, "PUT", &path, &change).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            refused,
            json!({ "errors": [{ "field": "title", "code": "invalid" }] })
        );
        let (_, kept) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
        assert_eq!(kept["title"], "Rehearsal weekend");
    }

    #[tokio::test]
    async fn keeps_line_breaks_and_tabs_in_the_description() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let mut body = weekend(10, 12);
        body["places"] = json!(["Köln\n"]);
        body["description"] = json!("Ablauf:\r\n\tEinsingen");
        let (status, created) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["places"], json!(["Köln"]));
        assert_eq!(created["description"], "Ablauf:\r\n\tEinsingen");
    }

    #[tokio::test]
    async fn create_with_and_without_a_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let mut body = weekend(7, 9);
        body["responseDeadlineDays"] = json!(7);
        let (status, created) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["responseDeadlineDays"], 7);
        assert_eq!(created["lastDayToAnswer"], day(0));
        assert_eq!(created["deadlinePassed"], false);
        let (_, plain) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(7, 9)).await;
        assert_eq!(plain["responseDeadlineDays"], Value::Null);
        assert_eq!(plain["lastDayToAnswer"], Value::Null);
        assert_eq!(plain["deadlinePassed"], false);
        body = weekend(6, 9);
        body["responseDeadlineDays"] = json!(7);
        let (status, refused) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            refused,
            json!({ "errors": [{ "field": "responseDeadlineDays", "code": "deadlineInPast" }] })
        );
    }

    #[tokio::test]
    async fn change_after_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let id = invitations::testing::gathering(&pool, "Rehearsal weekend", 6, 9).await;
        sqlx::query("UPDATE planning.gatherings SET response_deadline_days = 7 WHERE id = $1")
            .bind(id)
            .execute(&pool)
            .await
            .unwrap();
        let path = format!("/api/gatherings/{id}");
        let (_, stored) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
        assert_eq!(stored["deadlinePassed"], true);
        let mut change = weekend(6, 9);
        change["title"] = json!("Chorwochenende");
        change["responseDeadlineDays"] = json!(7);
        let (status, changed) = send(&pool, &cookie, "PUT", &path, &change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(changed["title"], "Chorwochenende");
        change["responseDeadlineDays"] = json!(8);
        let (status, body) = send(&pool, &cookie, "PUT", &path, &change).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "responseDeadlineDays", "code": "deadlineInPast" }] })
        );
        let (_, kept) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
        assert_eq!(kept["responseDeadlineDays"], 7);
        change["responseDeadlineDays"] = Value::Null;
        let (status, removed) = send(&pool, &cookie, "PUT", &path, &change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(removed["deadlinePassed"], false);
    }

    #[tokio::test]
    async fn existing_gatherings_have_no_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        invitations::testing::gathering(&pool, "Rehearsal weekend", 7, 9).await;
        let days: Option<i32> =
            sqlx::query_scalar("SELECT response_deadline_days FROM planning.gatherings")
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(days, None);
    }

    #[tokio::test]
    async fn last_day_before_first_day() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let (status, body) =
            send(&pool, &cookie, "POST", "/api/gatherings", &weekend(12, 10)).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "end", "code": "beforeFirstDay" }] })
        );
    }

    #[tokio::test]
    async fn new_gathering_starts_in_the_past() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let (status, body) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(-1, 1)).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "start", "code": "firstDayInPast" }] })
        );
        let (status, _) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(0, 0)).await;
        assert_eq!(status, StatusCode::CREATED);
    }

    #[tokio::test]
    async fn gathering_has_ended() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        for (first, last) in [(-3, -1), (-10, -8), (0, 0), (5, 6), (2, 3)] {
            invitations::testing::gathering(&pool, "Rehearsal weekend", first, last).await;
        }
        let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
        let firsts = |key: &str| -> Vec<String> {
            list[key]
                .as_array()
                .unwrap()
                .iter()
                .map(|listed| {
                    listed["gathering"]["start"]["date"]
                        .as_str()
                        .unwrap()
                        .to_owned()
                })
                .collect()
        };
        assert_eq!(firsts("upcoming"), vec![day(0), day(2), day(5)]);
        assert_eq!(firsts("past"), vec![day(-3), day(-10)]);
        assert!(
            list["past"]
                .as_array()
                .unwrap()
                .iter()
                .all(|listed| listed["gathering"]["ended"] == true)
        );
    }

    /// Invites a member per status to the gathering, `None` leaving the invitation without a response.
    async fn invite(pool: &sqlx::PgPool, gathering_id: i64, statuses: &[Option<&str>]) {
        for (index, status) in statuses.iter().enumerate() {
            let member_id =
                invitations::testing::member(pool, &format!("Member{index}"), "de").await;
            let invitation_id: i64 = sqlx::query_scalar(
                "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
            )
            .bind(gathering_id)
            .bind(member_id)
            .fetch_one(pool)
            .await
            .unwrap();
            if let Some(status) = status {
                sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) VALUES ($1, $2, 'member')")
                    .bind(invitation_id)
                    .bind(status)
                    .execute(pool)
                    .await
                    .unwrap();
            }
        }
    }

    #[tokio::test]
    async fn list_counts_responses_like_the_overview() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let counted = invitations::testing::gathering(&pool, "Rehearsal weekend", 10, 12).await;
        let empty = invitations::testing::gathering(&pool, "Sommerfest", 20, 20).await;
        let statuses: Vec<Option<&str>> = [
            vec![Some("accepted"); 5],
            vec![Some("tentative"); 2],
            vec![Some("declined"); 2],
            vec![None; 5],
        ]
        .concat();
        invite(&pool, counted, &statuses).await;
        let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(list["upcoming"][0]["gathering"]["id"], counted);
        assert_eq!(
            list["upcoming"][0]["counts"],
            json!({ "accepted": 5, "tentative": 2, "declined": 2, "pending": 5, "notified": 14 })
        );
        assert_eq!(list["upcoming"][1]["gathering"]["id"], empty);
        assert_eq!(
            list["upcoming"][1]["counts"],
            json!({ "accepted": 0, "tentative": 0, "declined": 0, "pending": 0, "notified": 0 })
        );
        let (_, overview) = send(
            &pool,
            &cookie,
            "GET",
            &format!("/api/gatherings/{counted}/overview"),
            &Value::Null,
        )
        .await;
        for status in ["accepted", "tentative", "declined", "pending"] {
            assert_eq!(
                list["upcoming"][0]["counts"][status],
                overview["totals"][status]
            );
        }
        let (_, single) = send(
            &pool,
            &cookie,
            "GET",
            &format!("/api/gatherings/{counted}"),
            &Value::Null,
        )
        .await;
        assert_eq!(single["id"], counted);
        assert!(single.get("counts").is_none());
    }

    #[tokio::test]
    async fn edit_a_gathering_that_has_not_ended() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let (_, created) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(0, 2)).await;
        let mut change = weekend(1, 2);
        change["description"] = json!("We rehearse the programme for April.");
        let (status, changed) = send(
            &pool,
            &cookie,
            "PUT",
            &format!("/api/gatherings/{}", created["id"]),
            &change,
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(changed["start"]["date"], day(1));
        assert_eq!(
            changed["description"],
            "We rehearse the programme for April."
        );
    }

    #[tokio::test]
    async fn ended_gathering_stays_as_it_was() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let id = invitations::testing::gathering(&pool, "Rehearsal weekend", -3, -1).await;
        let (status, body) = send(
            &pool,
            &cookie,
            "PUT",
            &format!("/api/gatherings/{id}"),
            &weekend(-3, 0),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
        );
        let (status, _) = send(&pool, &cookie, "PUT", "/api/gatherings/999", &weekend(1, 2)).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn unknown_gathering_with_invalid_change() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let (status, _) = send(&pool, &cookie, "PUT", "/api/gatherings/999", &weekend(2, 1)).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn running_gathering_keeps_its_first_day() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let id = invitations::testing::gathering(&pool, "Rehearsal weekend", -2, 2).await;
        let path = format!("/api/gatherings/{id}");
        let (status, changed) = send(&pool, &cookie, "PUT", &path, &weekend(-2, 3)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(changed["end"]["date"], day(3));
        let (status, body) = send(&pool, &cookie, "PUT", &path, &weekend(-1, 3)).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "start", "code": "firstDayInPast" }] })
        );
        let (_, stored) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
        assert_eq!(stored["start"]["date"], day(-2));
        assert_eq!(stored["end"]["date"], day(3));
    }

    async fn version(pool: &sqlx::PgPool) -> (i32, bool) {
        sqlx::query_as("SELECT version, changed_at > created_at FROM planning.gatherings")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn each_change_raises_the_version() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let (_, created) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(10, 12)).await;
        assert_eq!(version(&pool).await, (0, false));
        let path = format!("/api/gatherings/{}", created["id"]);
        send(&pool, &cookie, "PUT", &path, &weekend(10, 13)).await;
        assert_eq!(version(&pool).await, (1, true));
        send(&pool, &cookie, "PUT", &path, &weekend(10, 13)).await;
        assert_eq!(version(&pool).await.0, 2);
    }

    #[tokio::test]
    async fn cancellation_raises_the_version() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let (_, created) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(10, 12)).await;
        let path = format!("/api/gatherings/{}/cancellation", created["id"]);
        let (status, _) = send(&pool, &cookie, "POST", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(version(&pool).await, (1, true));
    }

    #[tokio::test]
    async fn list_names_every_project_in_its_order() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let (_, with_gathering) = send(
            &pool,
            &cookie,
            "POST",
            "/api/projects",
            &json!({ "name": "Passion" }),
        )
        .await;
        let (_, without_gathering) = send(
            &pool,
            &cookie,
            "POST",
            "/api/projects",
            &json!({ "name": "Weihnachtsoratorium" }),
        )
        .await;
        let mut body = weekend(10, 12);
        body["projectIds"] = json!([with_gathering["id"]]);
        let (status, _) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
        assert_eq!(status, StatusCode::CREATED);
        let (status, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(status, StatusCode::OK);
        let (_, projects) = send(&pool, &cookie, "GET", "/api/projects", &Value::Null).await;
        assert_eq!(list["projects"], projects);
        let ids: Vec<&Value> = projects
            .as_array()
            .unwrap()
            .iter()
            .map(|project| &project["id"])
            .collect();
        assert_eq!(ids, vec![&without_gathering["id"], &with_gathering["id"]]);
        assert_eq!(
            list["upcoming"][0]["gathering"]["projectIds"],
            json!([with_gathering["id"]])
        );
    }

    #[tokio::test]
    async fn list_without_a_session() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (status, _) = send(&pool, "", "GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
    }

    /// Stores an invitation of a new member with the given first name to the gathering, notified or not and taken out or not, with the hash of the first name as the secret of its personal link, and returns the ids of the member and the invitation.
    async fn invitation(
        pool: &sqlx::PgPool,
        gathering_id: i64,
        first_name: &str,
        notified: bool,
        taken_out: Option<&str>,
    ) -> (i64, i64) {
        let member_id = invitations::testing::member(pool, first_name, "en").await;
        let invitation_id = sqlx::query_scalar(
            "INSERT INTO participation.invitations (gathering_id, member_id, notified, taken_out, secret_hash) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        )
        .bind(gathering_id)
        .bind(member_id)
        .bind(notified)
        .bind(taken_out)
        .bind(crate::secret::hash(first_name))
        .fetch_one(pool)
        .await
        .unwrap();
        (member_id, invitation_id)
    }

    async fn delete_gathering(pool: &sqlx::PgPool, cookie: &str, id: i64) -> StatusCode {
        send(
            pool,
            cookie,
            "DELETE",
            &format!("/api/gatherings/{id}"),
            &Value::Null,
        )
        .await
        .0
    }

    /// The member, the invitation, the subject and the calendar file of each mail in the outbox, in the order they were queued.
    async fn outbox(
        pool: &sqlx::PgPool,
    ) -> Vec<(Option<i64>, Option<i64>, String, Option<String>)> {
        sqlx::query_as(
            "SELECT member_id, substring(reference FROM '^invitation/(.*)$')::bigint, subject, calendar FROM delivery.messages ORDER BY id",
        )
        .fetch_all(pool)
        .await
        .unwrap()
    }

    async fn count(pool: &sqlx::PgPool, query: &str) -> i64 {
        sqlx::query_scalar(sqlx::AssertSqlSafe(query.to_owned()))
            .fetch_one(pool)
            .await
            .unwrap()
    }

    /// Puts the gathering in a new project, with the member in its line-up and asked there, a stored decline, a record of a project mail and an old link that name the gathering.
    async fn in_a_project(pool: &sqlx::PgPool, gathering_id: i64, member_id: i64) {
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        for query in [
            "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($2, $1)",
            "INSERT INTO participation.line_ups (project_id, member_id) VALUES ($1, $3)",
            "INSERT INTO participation.project_links (project_id, member_id, asked) VALUES ($1, $3, true)",
            "INSERT INTO participation.asked_declines (project_id, gathering_id, member_id) VALUES ($1, $2, $3)",
            "INSERT INTO participation.project_mail_gatherings (project_id, gathering_id, member_id) VALUES ($1, $2, $3)",
            "INSERT INTO participation.project_link_old_links (project_id, gathering_id, member_id, secret_hash, link_hash) VALUES ($1, $2, $3, 'old', 'link')",
        ] {
            sqlx::query(query)
                .bind(project)
                .bind(gathering_id)
                .bind(member_id)
                .execute(pool)
                .await
                .unwrap();
        }
    }

    async fn uid_of(pool: &sqlx::PgPool, id: i64) -> String {
        uid_in(&calendar_file_of(pool, id).await)
    }

    #[tokio::test]
    async fn delete_an_open_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let (anna, anna_invitation) = invitation(&pool, weekend, "Anna", true, None).await;
        let (clara, _) = invitation(&pool, weekend, "Clara", true, None).await;
        let (lena, lena_invitation) = invitation(&pool, weekend, "Lena", false, None).await;
        let (paul, _) = invitation(&pool, weekend, "Paul", true, Some("gathering")).await;
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) VALUES ($1, 'accepted', 'member')")
            .bind(anna_invitation)
            .execute(&pool)
            .await
            .unwrap();
        in_a_project(&pool, weekend, paul).await;
        sqlx::query("INSERT INTO participation.line_ups (project_id, member_id) SELECT id, $1 FROM planning.projects")
            .bind(lena)
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO delivery.messages (recipient, member_id, reference, subject, text_body, html_body) VALUES ('Lena@example.org', $1, 'invitation/' || $2::bigint, 'Invitation', '', '')")
            .bind(lena)
            .bind(lena_invitation)
            .execute(&pool)
            .await
            .unwrap();
        let before = outbox(&pool).await.len();
        let uid = uid_of(&pool, weekend).await;

        assert_eq!(
            delete_gathering(&pool, &cookie, weekend).await,
            StatusCode::NO_CONTENT
        );

        let path = format!("/api/gatherings/{weekend}");
        let (status, _) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        for table in [
            "participation.invitations",
            "participation.responses",
            "planning.gathering_projects",
            "participation.asked_declines",
            "participation.project_mail_gatherings",
            "participation.project_link_old_links",
        ] {
            assert_eq!(
                count(&pool, &format!("SELECT count(*) FROM {table}")).await,
                0,
                "{table}"
            );
        }
        assert_eq!(
            count(&pool, "SELECT count(*) FROM planning.projects").await,
            1,
            "the project stays"
        );
        let span = crate::localization::localizer().date_span(
            "en",
            api::testing::day(10),
            api::testing::day(12),
        );
        let mails = outbox(&pool).await;
        assert_eq!(before, 1, "only the invitation mail of Lena waited");
        let members: Vec<_> = mails
            .iter()
            .map(|(member, invitation, subject, _)| (*member, *invitation, subject.clone()))
            .collect();
        let subject = format!("Cancelled: Probenwochenende, {span}");
        assert_eq!(
            members,
            vec![
                (Some(anna), None, subject.clone()),
                (Some(clara), None, subject)
            ],
            "the waiting invitation mail goes, the notified members get the cancellation, Lena in the line-up alone and the taken out Paul none"
        );
        for (_, _, _, calendar) in &mails {
            let calendar = calendar.as_deref().unwrap();
            for line in ["STATUS:CANCELLED", "SEQUENCE:1", uid.as_str()] {
                assert!(calendar.contains(line), "{line} in {calendar}");
            }
        }
    }

    async fn deliver(pool: &sqlx::PgPool) -> Vec<(Option<i64>, bool)> {
        let delivery = crate::delivery::testing::delivery(crate::delivery::testing::setting_port(
            "ADNT_SMTP_PORT",
        ));
        crate::delivery::deliver_due(pool, &delivery).await.unwrap();
        sqlx::query_as("SELECT member_id, sent_at IS NOT NULL FROM delivery.messages ORDER BY id")
            .fetch_all(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn mail_survives_the_deletion_and_is_sent() {
        use crate::delivery::testing::{mailpit_message, mailpit_raw, setting_port, unique_token};
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let token = unique_token();
        let title = format!("Probe {token}");
        let weekend = invitations::testing::gathering(&pool, &title, 10, 12).await;
        let (anna, _) = invitation(&pool, weekend, "Anna", true, None).await;
        assert_eq!(
            delete_gathering(&pool, &cookie, weekend).await,
            StatusCode::NO_CONTENT
        );
        assert_eq!(deliver(&pool).await, vec![(Some(anna), true)]);

        let message = mailpit_message(&token).await;
        let span = crate::localization::localizer().date_span(
            "en",
            api::testing::day(10),
            api::testing::day(12),
        );
        assert_eq!(message["To"][0]["Address"], "Anna@example.org");
        assert_eq!(message["Subject"], format!("Cancelled: {title}, {span}"));
        let attachment = &message["Attachments"][0];
        assert_eq!(attachment["ContentType"], "text/calendar", "{message}");
        let path = format!(
            "/api/v1/message/{}/part/{}",
            message["ID"].as_str().unwrap(),
            attachment["PartID"].as_str().unwrap()
        );
        let calendar =
            String::from_utf8(mailpit_raw(setting_port("MAILPIT_UI_PORT"), &path).await).unwrap();
        assert!(calendar.contains("STATUS:CANCELLED"), "{calendar}");
    }

    #[tokio::test]
    async fn asked_members_get_the_cancellation_mail() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let (mia, _) = invitation(&pool, weekend, "Mia", true, None).await;
        let clara = invitations::testing::member(&pool, "Clara", "en").await;
        invitations::testing::named_by_project_mail(&pool, weekend, clara).await;
        invitations::testing::named_by_project_mail(&pool, weekend, clara).await;
        invitations::testing::named_by_project_mail(&pool, weekend, mia).await;
        assert_eq!(
            delete_gathering(&pool, &cookie, weekend).await,
            StatusCode::NO_CONTENT
        );
        let mails = outbox(&pool).await;
        assert_eq!(
            mails
                .iter()
                .map(|(member, invitation, ..)| (*member, *invitation))
                .collect::<Vec<_>>(),
            vec![(Some(mia), None), (Some(clara), None)]
        );
        for (_, _, _, calendar) in &mails {
            assert!(calendar.as_deref().unwrap().contains("STATUS:CANCELLED"));
        }
    }

    #[tokio::test]
    async fn cancellation_replaces_only_the_waiting_mail_about_the_invitation() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let (anna, anna_invitation) = invitation(&pool, weekend, "Anna", true, None).await;
        let (ben, ben_invitation) = invitation(&pool, weekend, "Ben", true, None).await;
        let clara = invitations::testing::member(&pool, "Clara", "en").await;
        let project = invitations::testing::named_by_project_mail(&pool, weekend, clara).await;
        let about_anna = format!("invitation/{anna_invitation}");
        let about_ben = format!("invitation/{ben_invitation}");
        let about_project = format!("project/{project}");
        for (member, reference, sent) in [
            (anna, &about_anna, false),
            (anna, &about_anna, false),
            (ben, &about_ben, true),
            (clara, &about_project, false),
        ] {
            sqlx::query("INSERT INTO delivery.messages (member_id, reference, recipient, subject, text_body, html_body, sent_at) SELECT $1, $2, content, content, content, content, CASE WHEN $3 THEN now() END FROM (SELECT CASE WHEN NOT $3 THEN 'waiting' END AS content) AS mail")
                .bind(member)
                .bind(reference)
                .bind(sent)
                .execute(&pool)
                .await
                .unwrap();
        }
        let path = format!("/api/gatherings/{weekend}/cancellation");
        let (status, _) = send(&pool, &cookie, "POST", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let left: Vec<(i64, Option<String>, Option<String>)> = sqlx::query_as(
            "SELECT member_id, reference, split_part(subject, ':', 1) FROM delivery.messages ORDER BY id",
        )
        .fetch_all(&pool)
        .await
        .unwrap();
        let cancelled = || Some("Cancelled".to_owned());
        assert_eq!(
            left,
            vec![
                (ben, Some(about_ben.clone()), None),
                (clara, Some(about_project), Some("waiting".to_owned())),
                (anna, Some(about_anna), cancelled()),
                (ben, Some(about_ben), cancelled()),
                (clara, None, cancelled()),
            ]
        );
    }

    #[tokio::test]
    async fn waiting_cancellation_mail_of_a_cancelled_gathering_stays() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let (anna, anna_invitation) = invitation(&pool, weekend, "Anna", true, None).await;
        let clara = invitations::testing::member(&pool, "Clara", "en").await;
        invitations::testing::named_by_project_mail(&pool, weekend, clara).await;
        let path = format!("/api/gatherings/{weekend}/cancellation");
        let (status, _) = send(&pool, &cookie, "POST", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(
            outbox(&pool)
                .await
                .into_iter()
                .map(|(member, invitation, ..)| (member, invitation))
                .collect::<Vec<_>>(),
            vec![(Some(anna), Some(anna_invitation)), (Some(clara), None)]
        );
        sqlx::query("INSERT INTO delivery.messages (recipient, member_id, reference, subject, text_body, html_body, created_at) VALUES ('Anna@example.org', $1, 'invitation/' || $2::bigint, 'Reminder', '', '', now() - interval '1 hour')")
            .bind(anna)
            .bind(anna_invitation)
            .execute(&pool)
            .await
            .unwrap();
        assert_eq!(
            delete_gathering(&pool, &cookie, weekend).await,
            StatusCode::NO_CONTENT
        );
        let span = crate::localization::localizer().date_span(
            "en",
            api::testing::day(10),
            api::testing::day(12),
        );
        let subject = format!("Cancelled: Probenwochenende, {span}");
        assert_eq!(
            outbox(&pool)
                .await
                .into_iter()
                .map(|(member, invitation, subject, _)| (member, invitation, subject))
                .collect::<Vec<_>>(),
            vec![
                (Some(anna), None, subject.clone()),
                (Some(clara), None, subject)
            ],
            "the waiting reminder goes, both cancellation mails stay and the deletion queues none"
        );
        assert_eq!(
            deliver(&pool).await,
            vec![(Some(anna), true), (Some(clara), true)]
        );
    }

    #[tokio::test]
    async fn waiting_resent_cancellation_mail_stays() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let (anna, anna_invitation) = invitation(&pool, weekend, "Anna", true, None).await;
        for path in [
            format!("/api/gatherings/{weekend}/cancellation"),
            format!("/api/invitations/{anna_invitation}/cancellation-mail"),
        ] {
            invitations::testing::fail_waiting_mails(&pool).await;
            let (status, _) = send(&pool, &cookie, "POST", &path, &Value::Null).await;
            assert_eq!(status, StatusCode::NO_CONTENT, "{path}");
        }
        assert_eq!(
            delete_gathering(&pool, &cookie, weekend).await,
            StatusCode::NO_CONTENT
        );
        let mails: Vec<_> = outbox(&pool)
            .await
            .into_iter()
            .map(|(member, invitation, ..)| (member, invitation))
            .collect();
        assert_eq!(
            mails,
            vec![(Some(anna), None)],
            "the failed mail goes, the resent one stays and the deletion queues none"
        );
        assert_eq!(deliver(&pool).await, vec![(Some(anna), true)]);
    }

    #[tokio::test]
    async fn resent_cancellation_that_waited_for_the_cancellation_stays() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let (anna, anna_invitation) = invitation(&pool, weekend, "Anna", true, None).await;
        let mut cancellation = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(weekend)
            .execute(&mut *cancellation)
            .await
            .unwrap();
        let resend = tokio::spawn({
            let pool = pool.clone();
            let cookie = cookie.clone();
            async move {
                let path = format!("/api/invitations/{anna_invitation}/cancellation-mail");
                send(&pool, &cookie, "POST", &path, &Value::Null).await.0
            }
        });
        until_requests_wait(&pool, 1).await;
        sqlx::query(
            "UPDATE planning.gatherings SET cancelled_at = clock_timestamp() WHERE id = $1",
        )
        .bind(weekend)
        .execute(&mut *cancellation)
        .await
        .unwrap();
        cancellation.commit().await.unwrap();
        assert_eq!(resend.await.unwrap(), StatusCode::NO_CONTENT);
        assert_eq!(
            delete_gathering(&pool, &cookie, weekend).await,
            StatusCode::NO_CONTENT
        );
        assert_eq!(deliver(&pool).await, vec![(Some(anna), true)]);
    }

    #[tokio::test]
    async fn no_mail_for_an_ended_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let past = invitations::testing::gathering(&pool, "Herbstcamp", -10, -8).await;
        invitation(&pool, past, "Anna", true, None).await;
        assert_eq!(
            delete_gathering(&pool, &cookie, past).await,
            StatusCode::NO_CONTENT
        );
        assert_eq!(outbox(&pool).await, vec![]);
        assert_eq!(
            count(&pool, "SELECT count(*) FROM planning.gatherings").await,
            0
        );
    }

    #[tokio::test]
    async fn delete_without_a_session_or_an_unknown_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        assert_eq!(
            delete_gathering(&pool, "", weekend).await,
            StatusCode::UNAUTHORIZED
        );
        assert_eq!(
            count(&pool, "SELECT count(*) FROM planning.gatherings").await,
            1
        );
        assert_eq!(
            delete_gathering(&pool, &cookie, weekend + 1).await,
            StatusCode::NOT_FOUND
        );
        assert_eq!(outbox(&pool).await, vec![]);
    }

    #[tokio::test]
    async fn personal_link_of_a_deleted_gathering_is_invalid() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        invitation(&pool, weekend, "Anna", true, None).await;
        let page = || async {
            let request = Request::get("/api/invitation")
                .header(header::AUTHORIZATION, "Bearer Anna")
                .body(Body::empty())
                .unwrap();
            api::router(api::testing::state(pool.clone()))
                .oneshot(request)
                .await
                .unwrap()
                .status()
        };
        assert_eq!(page().await, StatusCode::OK);
        assert_eq!(
            delete_gathering(&pool, &cookie, weekend).await,
            StatusCode::NO_CONTENT
        );
        assert_eq!(page().await, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn deletion_of_a_member_holds_no_mail_while_it_waits_for_an_invitation() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let (anna, _) = invitation(&pool, weekend, "Anna", true, None).await;
        let path = format!("/api/gatherings/{weekend}/cancellation");
        let (status, _) = send(&pool, &cookie, "POST", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let mut deletion_of_gathering = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM participation.invitations WHERE gathering_id = $1 FOR UPDATE")
            .bind(weekend)
            .execute(&mut *deletion_of_gathering)
            .await
            .unwrap();
        let deletion_of_member = tokio::spawn({
            let pool = pool.clone();
            async move {
                let path = format!("/api/members/{anna}");
                send(&pool, &cookie, "DELETE", &path, &Value::Null).await.0
            }
        });
        until_requests_wait(&pool, 1).await;
        sqlx::query("SELECT 1 FROM delivery.messages WHERE member_id = $1 FOR UPDATE NOWAIT")
            .bind(anna)
            .execute(&mut *deletion_of_gathering)
            .await
            .unwrap();
        deletion_of_gathering.rollback().await.unwrap();
        assert_eq!(deletion_of_member.await.unwrap(), StatusCode::NO_CONTENT);
        assert_eq!(outbox(&pool).await, vec![]);
    }

    #[tokio::test]
    async fn deletion_waits_for_the_lock_of_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let mut holder = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(weekend)
            .execute(&mut *holder)
            .await
            .unwrap();
        let deletion = tokio::spawn({
            let pool = pool.clone();
            let cookie = cookie.clone();
            async move { delete_gathering(&pool, &cookie, weekend).await }
        });
        until_requests_wait(&pool, 1).await;
        assert!(!deletion.is_finished(), "the deletion waits for the lock");
        holder.commit().await.unwrap();
        assert_eq!(deletion.await.unwrap(), StatusCode::NO_CONTENT);
    }

    #[tokio::test]
    async fn change_after_a_deletion() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let id = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        let mut deletion = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(id)
            .execute(&mut *deletion)
            .await
            .unwrap();
        let change = tokio::spawn({
            let pool = pool.clone();
            async move {
                let path = format!("/api/gatherings/{id}");
                send(&pool, &cookie, "PUT", &path, &weekend(10, 13)).await.0
            }
        });
        until_requests_wait(&pool, 1).await;
        assert!(!change.is_finished(), "the change waits for the deletion");
        sqlx::query("DELETE FROM planning.gatherings WHERE id = $1")
            .bind(id)
            .execute(&mut *deletion)
            .await
            .unwrap();
        deletion.commit().await.unwrap();
        assert_eq!(change.await.unwrap(), StatusCode::NOT_FOUND);
    }

    async fn cancel_logged(
        pool: &sqlx::PgPool,
        cookie: &str,
        id: i64,
    ) -> ((StatusCode, Value), Vec<Value>) {
        let path = format!("/api/gatherings/{id}/cancellation");
        crate::test_logs::logged_while(send(pool, cookie, "POST", &path, &Value::Null)).await
    }

    #[tokio::test]
    async fn a_created_gathering_is_logged_once_without_its_title_and_place() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let gathering = weekend(10, 12);
        let ((status, _), records) = crate::test_logs::logged_while(send(
            &pool,
            &cookie,
            "POST",
            "/api/gatherings",
            &gathering,
        ))
        .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "create a gathering");
        assert_eq!(records[0]["fields"]["status"], 201);
        let entry = records[0].to_string();
        assert!(
            !entry.contains("Rehearsal") && !entry.contains("Abbey"),
            "{entry}"
        );
    }

    #[tokio::test]
    async fn a_cancellation_is_logged_once_and_its_mails_not_at_all() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let id = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        for name in ["Anna", "Ben", "Clara"] {
            invitation(&pool, id, name, true, None).await;
        }
        let ((status, _), records) = cancel_logged(&pool, &cookie, id).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(outbox(&pool).await.len(), 3);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "cancel a gathering");
    }

    #[tokio::test]
    async fn a_refused_change_is_logged_with_its_status() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let id = invitations::testing::gathering(&pool, "Herbstcamp", -3, -1).await;
        let path = format!("/api/gatherings/{id}");
        let change = weekend(1, 2);
        let ((status, _), records) =
            crate::test_logs::logged_while(send(&pool, &cookie, "PUT", &path, &change)).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "change a gathering");
        assert_eq!(records[0]["fields"]["status"], 422);
    }

    #[tokio::test]
    async fn a_read_that_fails_inside_the_event_keeps_the_message_of_the_database_out_of_the_log() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let id = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        invitation(&pool, id, "Anna", true, None).await;
        sqlx::raw_sql("CREATE FUNCTION rename_column() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN ALTER TABLE planning.projects RENAME COLUMN name TO gone; RETURN NULL; END $$; CREATE TRIGGER rename_column AFTER UPDATE ON planning.gatherings FOR EACH STATEMENT EXECUTE FUNCTION rename_column();")
            .execute(&pool)
            .await
            .unwrap();
        let ((status, body), records) = cancel_logged(&pool, &cookie, id).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["error_id"], body);
        assert_eq!(records[0]["fields"]["code"], "42703", "{records:?}");
        assert!(
            !records[0].to_string().contains("does not exist"),
            "{records:?}"
        );
        let path = format!("/api/gatherings/{id}");
        let (_, stored) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
        assert_eq!(stored["cancelled"], false);
    }

    #[tokio::test]
    async fn a_cancellation_whose_mails_fail_stores_nothing_and_names_one_identifier() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let id = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
        invitation(&pool, id, "Anna", true, None).await;
        sqlx::raw_sql("CREATE FUNCTION refuse_mail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no mail for Anna'; END $$; CREATE TRIGGER refuse_mail BEFORE INSERT ON delivery.messages FOR EACH ROW EXECUTE FUNCTION refuse_mail();")
            .execute(&pool)
            .await
            .unwrap();
        let ((status, body), records) = cancel_logged(&pool, &cookie, id).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body.as_str().unwrap().len(), 16);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "cancel a gathering");
        assert_eq!(records[0]["fields"]["error_id"], body);
        assert!(!records[0].to_string().contains("Anna"), "{records:?}");
        let path = format!("/api/gatherings/{id}");
        let (_, stored) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
        assert_eq!(stored["cancelled"], false);
        assert_eq!(outbox(&pool).await, vec![]);
    }

    const BERLIN: &str = "Europe/Berlin";
    const LISBON: &str = "Europe/Lisbon";

    fn at(date_time: &str, time_zone: &str) -> Value {
        json!({ "dateTime": date_time, "timeZone": time_zone })
    }

    fn from_to(start: &Value, end: &Value) -> Value {
        json!({ "title": "Rehearsal weekend", "places": ["Drübeck Abbey"], "start": start, "end": end })
    }

    async fn refusals(pool: &sqlx::PgPool, cookie: &str, start: &Value, end: &Value) -> Value {
        let form = from_to(start, end);
        let (status, body) = send(pool, cookie, "POST", "/api/gatherings", &form).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "{start} {end}");
        body["errors"].clone()
    }

    #[tokio::test]
    async fn times_come_back_with_zone_and_offset() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        for (start, end, shown_start, shown_end) in [
            (
                at("2099-03-12T18:00:00", BERLIN),
                at("2099-03-14T15:00:00+01:00", "europe/berlin"),
                at("2099-03-12T18:00:00+01:00", BERLIN),
                at("2099-03-14T15:00:00+01:00", BERLIN),
            ),
            (
                at("2099-07-05T18:00:00", BERLIN),
                at("2099-07-05T17:30:00", LISBON),
                at("2099-07-05T18:00:00+02:00", BERLIN),
                at("2099-07-05T17:30:00+01:00", LISBON),
            ),
            (
                at("2099-03-29T02:30:00", BERLIN),
                at("2099-03-29T15:00:00", BERLIN),
                at("2099-03-29T02:30:00+01:00", BERLIN),
                at("2099-03-29T15:00:00+02:00", BERLIN),
            ),
            (
                at("2099-10-25T02:30:00", BERLIN),
                at("2099-10-25T15:00:00", BERLIN),
                at("2099-10-25T02:30:00+02:00", BERLIN),
                at("2099-10-25T15:00:00+01:00", BERLIN),
            ),
        ] {
            let form = from_to(&start, &end);
            let (status, created) = send(&pool, &cookie, "POST", "/api/gatherings", &form).await;
            assert_eq!(status, StatusCode::CREATED, "{created}");
            assert_eq!(created["start"], shown_start);
            assert_eq!(created["end"], shown_end);
            let path = format!("/api/gatherings/{}", created["id"]);
            let (_, read) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
            assert_eq!(read, created);
            let (status, saved) = send(
                &pool,
                &cookie,
                "PUT",
                &path,
                &from_to(&shown_start, &shown_end),
            )
            .await;
            assert_eq!(status, StatusCode::OK, "{saved}");
            assert_eq!(saved["start"], shown_start);
        }
    }

    #[tokio::test]
    async fn times_are_removed_by_a_change_to_days() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let form = from_to(
            &at("2099-03-12T18:00:00", BERLIN),
            &at("2099-03-14T15:00:00", BERLIN),
        );
        let (_, created) = send(&pool, &cookie, "POST", "/api/gatherings", &form).await;
        let path = format!("/api/gatherings/{}", created["id"]);
        let (start, end) = (
            json!({ "date": "2099-03-12" }),
            json!({ "date": "2099-03-14" }),
        );
        let (status, _) = send(&pool, &cookie, "PUT", &path, &from_to(&start, &end)).await;
        assert_eq!(status, StatusCode::OK);
        let (_, read) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
        assert_eq!(read["start"], start);
        assert_eq!(read["end"], end);
    }

    #[tokio::test]
    async fn refused_start_and_end() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let start = at("2099-03-12T18:00:00", BERLIN);
        let end = at("2099-03-14T15:00:00", BERLIN);
        let day = json!({ "date": "2099-03-14" });
        for (refused, code) in [
            (at("2099-03-12T18:00:00+02:00", BERLIN), "offsetMismatch"),
            (
                at("2099-03-12T18:00:00", "Europe/Wernigerode"),
                "unknownTimeZone",
            ),
            (
                json!({ "dateTime": "2099-03-12T18:00:00+01:00" }),
                "required",
            ),
            (json!({ "timeZone": BERLIN }), "required"),
            (json!({}), "required"),
            (
                json!({ "date": "2099-03-12", "timeZone": BERLIN }),
                "invalid",
            ),
            (
                json!({ "date": "2099-03-12", "dateTime": "2099-03-12T18:00:00", "timeZone": BERLIN }),
                "invalid",
            ),
            (at("2099-03-12T18:00:30+01:00", BERLIN), "invalid"),
            (at("2099-03-12T18:00:00.5", BERLIN), "invalid"),
            (at("2099-03-12T18:00", BERLIN), "invalid"),
            (at("2099-03-12", BERLIN), "invalid"),
        ] {
            assert_eq!(
                refusals(&pool, &cookie, &refused, &end).await,
                json!([{ "field": "start", "code": code }]),
                "{refused}"
            );
        }
        assert_eq!(
            refusals(&pool, &cookie, &start, &day).await,
            json!([{ "field": "end", "code": "timeRequired" }])
        );
        assert_eq!(
            refusals(&pool, &cookie, &day, &end).await,
            json!([{ "field": "start", "code": "timeRequired" }])
        );
        assert_eq!(
            refusals(&pool, &cookie, &start, &at("2099-03-12T17:00:00", LISBON)).await,
            json!([{ "field": "end", "code": "notAfterStart" }])
        );
        assert_eq!(
            refusals(
                &pool,
                &cookie,
                &at("2099-01-02T10:00:00", "Asia/Tokyo"),
                &at("2099-01-01T20:00:00", "Pacific/Honolulu")
            )
            .await,
            json!([{ "field": "end", "code": "beforeFirstDay" }])
        );
        assert_eq!(
            refusals(&pool, &cookie, &json!({}), &json!({})).await,
            json!([{ "field": "start", "code": "required" }, { "field": "end", "code": "required" }])
        );
        let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(list["upcoming"], json!([]));
    }

    #[tokio::test]
    async fn gatherings_of_one_day_come_by_their_start_time_and_without_a_time_first() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let day = json!({ "date": "2099-06-19" });
        for (title, start, end) in [
            (
                "Concert",
                at("2099-06-19T19:00:00", BERLIN),
                at("2099-06-19T21:00:00", BERLIN),
            ),
            (
                "Rehearsal",
                at("2099-06-19T10:00:00", BERLIN),
                at("2099-06-19T13:00:00", BERLIN),
            ),
            ("Picnic", day.clone(), day),
        ] {
            let mut form = from_to(&start, &end);
            form["title"] = json!(title);
            let (status, _) = send(&pool, &cookie, "POST", "/api/gatherings", &form).await;
            assert_eq!(status, StatusCode::CREATED);
        }
        let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
        let titles: Vec<&str> = list["upcoming"]
            .as_array()
            .unwrap()
            .iter()
            .map(|listed| listed["gathering"]["title"].as_str().unwrap())
            .collect();
        assert_eq!(titles, ["Picnic", "Rehearsal", "Concert"]);
    }
}
