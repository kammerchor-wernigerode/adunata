#[cfg(test)]
mod integration {
    use std::sync::Arc;

    use axum::body::{Body, to_bytes};
    use axum::http::{Request, header};
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use axum::http::StatusCode;
    use roster_adapters::{Database, Tables};
    use roster_application::{Direction, OrganizerProof, SectionId, move_section, move_section_in};
    use sqlx::PgPool;

    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{FreshDatabase, fresh_database, until_requests_wait};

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

    impl Instance {
        async fn send(&self, method: &str, path: &str, body: &Value) -> (StatusCode, Value) {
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

        async fn add(&self, name: &str) -> i64 {
            let (status, added) = self
                .send("POST", "/api/sections", &json!({ "name": name }))
                .await;
            assert_eq!(status, StatusCode::CREATED, "{added}");
            added["id"].as_i64().unwrap()
        }

        async fn choir(&self) -> Vec<i64> {
            let mut ids = Vec::new();
            for name in ["Soprano", "Alto", "Tenor", "Bass"] {
                ids.push(self.add(name).await);
            }
            ids
        }

        async fn member(&self, first_name: &str, section_id: Option<i64>) -> i64 {
            let (status, added) = self
                .send(
                    "POST",
                    "/api/members",
                    &json!({ "firstName": first_name, "lastName": "Bergmann", "mail": format!("{first_name}@example.org"), "language": "de", "sectionId": section_id }),
                )
                .await;
            assert_eq!(status, StatusCode::CREATED, "{added}");
            added["id"].as_i64().unwrap()
        }

        async fn section_of(&self, member: i64) -> Value {
            let (_, members) = self.send("GET", "/api/members", &Value::Null).await;
            members
                .as_array()
                .unwrap()
                .iter()
                .find(|stored| stored["id"] == member)
                .unwrap()["sectionId"]
                .clone()
        }

        async fn row_version(&self, member: i64) -> (String, String) {
            sqlx::query_as("SELECT xmin::text, xmax::text FROM roster.members WHERE id = $1")
                .bind(member)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn change(&self, id: i64, body: &Value) -> (StatusCode, Value) {
            self.send("PUT", &format!("/api/sections/{id}"), body).await
        }

        async fn names(&self) -> Vec<String> {
            let (_, list) = self.send("GET", "/api/sections", &Value::Null).await;
            names(&list)
        }

        async fn shift(&self, id: i64, direction: &str) -> (StatusCode, Value) {
            self.send(
                "POST",
                &format!("/api/sections/{id}/move"),
                &json!({ "direction": direction }),
            )
            .await
        }
    }

    fn names(list: &Value) -> Vec<String> {
        list.as_array()
            .unwrap()
            .iter()
            .map(|section| section["name"].as_str().unwrap().to_owned())
            .collect()
    }

    #[tokio::test]
    async fn request_without_a_session() {
        let instance = instance().await;
        let id = instance.add("Alto").await;
        for (method, path) in [
            ("GET", "/api/sections".to_owned()),
            ("POST", "/api/sections".to_owned()),
            ("PUT", format!("/api/sections/{id}")),
            ("DELETE", format!("/api/sections/{id}")),
            ("POST", format!("/api/sections/{id}/move")),
        ] {
            let request = Request::builder()
                .method(method)
                .uri(&path)
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(r#"{"name":"Bass","direction":"up"}"#))
                .unwrap();
            let response = api::router(api::testing::state(instance.pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            assert_eq!(
                response.status(),
                StatusCode::UNAUTHORIZED,
                "{method} {path}"
            );
        }
        assert_eq!(instance.names().await, ["Alto"]);
    }

    #[tokio::test]
    async fn add_a_section_as_the_last_one() {
        let instance = instance().await;
        for name in ["Soprano", "Tenor", "Bass"] {
            instance.add(name).await;
        }
        instance.add(" Alto ").await;
        assert_eq!(instance.names().await, ["Soprano", "Tenor", "Bass", "Alto"]);
    }

    #[tokio::test]
    async fn rename_a_section() {
        let instance = instance().await;
        let id = instance.add("Alto").await;
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/sections/{id}"),
                &json!({ "name": "Alto 1" }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, json!({ "id": id, "name": "Alto 1" }));
    }

    #[tokio::test]
    async fn add_a_section_with_members() {
        let instance = instance().await;
        let tenor = instance.add("Tenor").await;
        let anna = instance.member("Anna", None).await;
        let ben = instance.member("Ben", Some(tenor)).await;
        let (status, added) = instance
            .send(
                "POST",
                "/api/sections",
                &json!({ "name": "Alto", "memberIds": [anna, ben] }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        for member in [anna, ben] {
            assert_eq!(instance.section_of(member).await, added["id"]);
        }
    }

    #[tokio::test]
    async fn take_members_out() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let (status, _) = instance
            .change(alto, &json!({ "name": "Alto", "removedMemberIds": [anna] }))
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, Value::Null);
    }

    #[tokio::test]
    async fn member_moved_elsewhere_meanwhile_stays_there() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let tenor = instance.add("Tenor").await;
        let anna = instance.member("Anna", Some(tenor)).await;
        let (status, _) = instance
            .change(alto, &json!({ "name": "Alto", "removedMemberIds": [anna] }))
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, json!(tenor));
    }

    #[tokio::test]
    async fn deleted_and_unknown_members_are_skipped() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", None).await;
        let ben = instance.member("Ben", None).await;
        let (status, _) = instance
            .send("DELETE", &format!("/api/members/{ben}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (status, _) = instance
            .change(
                alto,
                &json!({ "name": "Alto", "memberIds": [anna, ben, 999], "removedMemberIds": [998] }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, json!(alto));
    }

    #[tokio::test]
    async fn member_in_both_lists_changes_nothing() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let tenor = instance.add("Tenor").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", Some(tenor)).await;
        let (status, _) = instance
            .change(
                alto,
                &json!({ "name": "Alto", "memberIds": [anna, ben], "removedMemberIds": [anna, ben] }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, json!(alto));
        assert_eq!(instance.section_of(ben).await, json!(tenor));
    }

    #[tokio::test]
    async fn taken_name_stores_no_member() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let tenor = instance.add("Tenor").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", None).await;
        let (status, body) = instance
            .change(tenor, &json!({ "name": "alto", "memberIds": [anna, ben] }))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body["errors"][0]["code"], "taken");
        let (status, _) = instance
            .send(
                "POST",
                "/api/sections",
                &json!({ "name": "ALTO", "memberIds": [ben] }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(instance.section_of(anna).await, json!(alto));
        assert_eq!(instance.section_of(ben).await, Value::Null);
    }

    #[tokio::test]
    async fn rename_without_members_keeps_them() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", None).await;
        let (status, _) = instance.change(alto, &json!({ "name": "Alto 1" })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, json!(alto));
        assert_eq!(instance.section_of(ben).await, Value::Null);
    }

    #[tokio::test]
    async fn rename_without_ticks_leaves_member_rows_untouched() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let before = instance.row_version(anna).await;
        let (status, _) = instance.change(alto, &json!({ "name": "Alto 1" })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.row_version(anna).await, before);
    }

    #[tokio::test]
    async fn member_already_in_the_section_is_not_rewritten() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let (xmin, _) = instance.row_version(anna).await;
        let (status, _) = instance
            .change(alto, &json!({ "name": "Alto", "memberIds": [anna] }))
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.row_version(anna).await.0, xmin);
    }

    #[tokio::test]
    async fn rename_an_unknown_section() {
        let instance = instance().await;
        let (status, _) = instance
            .send("PUT", "/api/sections/999", &json!({ "name": "Alto" }))
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn name_taken_in_any_case() {
        let instance = instance().await;
        instance.add("Alto").await;
        let tenor = instance.add("Tenor").await;
        let taken = json!({ "errors": [{ "field": "name", "code": "taken", "conflict": "Alto" }] });
        let (status, body) = instance
            .send("POST", "/api/sections", &json!({ "name": "alto" }))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, taken);
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/sections/{tenor}"),
                &json!({ "name": "ALTO" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, taken);
    }

    #[tokio::test]
    async fn invalid_names() {
        let instance = instance().await;
        for (name, code) in [("   ".to_owned(), "required"), ("x".repeat(101), "tooLong")] {
            let (status, body) = instance
                .send("POST", "/api/sections", &json!({ "name": name }))
                .await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "name", "code": code }] })
            );
        }
        instance.add(&format!(" {} ", "x".repeat(100))).await;
    }

    #[tokio::test]
    async fn control_characters_in_the_name() {
        let instance = instance().await;
        let invalid = json!({ "errors": [{ "field": "name", "code": "invalid" }] });
        let (status, body) = instance
            .send("POST", "/api/sections", &json!({ "name": "Al\u{0}t" }))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, invalid);
        assert_eq!(instance.names().await, Vec::<String>::new());
        let id = instance.add("Alt").await;
        let (status, body) = instance.change(id, &json!({ "name": "Alt\nTenor" })).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, invalid);
        assert_eq!(instance.names().await, ["Alt"]);
    }

    #[tokio::test]
    async fn trimmed_line_break_and_format_character_are_allowed() {
        let instance = instance().await;
        instance.add("Sopran\n").await;
        instance.add("A\u{200d}lt").await;
        assert_eq!(instance.names().await, ["Sopran", "A\u{200d}lt"]);
    }

    #[tokio::test]
    async fn move_up_and_down() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let (status, list) = instance.shift(ids[2], "up").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(names(&list), ["Soprano", "Tenor", "Alto", "Bass"]);
        let (_, list) = instance.shift(ids[0], "down").await;
        assert_eq!(names(&list), ["Tenor", "Soprano", "Alto", "Bass"]);
        assert_eq!(instance.names().await, names(&list));
    }

    #[tokio::test]
    async fn move_past_either_end() {
        let instance = instance().await;
        let ids = instance.choir().await;
        for (id, direction) in [(ids[0], "up"), (ids[3], "down")] {
            let (status, list) = instance.shift(id, direction).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(names(&list), ["Soprano", "Alto", "Tenor", "Bass"]);
        }
    }

    #[tokio::test]
    async fn move_an_unknown_section() {
        let instance = instance().await;
        let (status, _) = instance.shift(999, "up").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn delete_keeps_the_order() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let (status, _) = instance
            .send("DELETE", &format!("/api/sections/{}", ids[1]), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(instance.names().await, ["Soprano", "Tenor", "Bass"]);
        let (_, list) = instance.shift(ids[2], "up").await;
        assert_eq!(names(&list), ["Tenor", "Soprano", "Bass"]);
        instance.add("Alto").await;
        assert_eq!(instance.names().await, ["Tenor", "Soprano", "Bass", "Alto"]);
    }

    #[tokio::test]
    async fn delete_a_section_with_members() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let (status, anna) = instance
            .send(
                "POST",
                "/api/members",
                &json!({ "firstName": "Anna", "lastName": "Bergmann", "mail": "anna@example.org", "language": "de", "sectionId": alto }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        let gathering =
            crate::invitations::testing::gathering(&instance.pool, "Rehearsal weekend", 10, 12)
                .await;
        sqlx::query("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, '\\x02', true)")
            .bind(gathering)
            .bind(anna["id"].as_i64().unwrap())
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO responses (invitation_id, status, beds, changed_by) SELECT id, 'accepted', 'none', 'member' FROM invitations")
            .execute(&instance.pool)
            .await
            .unwrap();

        let (status, _) = instance
            .send("DELETE", &format!("/api/sections/{alto}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (_, members) = instance.send("GET", "/api/members", &Value::Null).await;
        let stored = members
            .as_array()
            .unwrap()
            .iter()
            .find(|member| member["id"] == anna["id"])
            .unwrap();
        assert_eq!(stored["sectionId"], Value::Null);
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(responses, 1);
    }

    #[tokio::test]
    async fn delete_while_another_section_takes_its_members() {
        let instance = Arc::new(instance().await);
        let tenor = instance.add("Tenor").await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", None).await;
        let ben = instance.member("Ben", Some(tenor)).await;
        let (status, _) = instance
            .change(tenor, &json!({ "name": "Tenor", "memberIds": [anna] }))
            .await;
        assert_eq!(status, StatusCode::OK);

        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT id FROM members WHERE id = $1 FOR NO KEY UPDATE")
            .bind(anna)
            .execute(&mut *holder)
            .await
            .unwrap();
        let save = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .change(alto, &json!({ "name": "Alto", "memberIds": [anna, ben] }))
                    .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        let deletion = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .send("DELETE", &format!("/api/sections/{tenor}"), &Value::Null)
                    .await
            }
        });
        until_requests_wait(&instance.pool, 2).await;
        holder.commit().await.unwrap();

        assert_eq!(save.await.unwrap().0, StatusCode::OK);
        assert_eq!(deletion.await.unwrap().0, StatusCode::NO_CONTENT);
        assert_eq!(instance.names().await, ["Alto"]);
        for member in [anna, ben] {
            assert_eq!(instance.section_of(member).await, json!(alto));
        }
    }

    async fn deletion_waiting_for_a_member(
        instance: &Arc<Instance>,
        section: i64,
        member: i64,
    ) -> (
        sqlx::Transaction<'static, sqlx::Postgres>,
        tokio::task::JoinHandle<(StatusCode, Value)>,
    ) {
        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT id FROM members WHERE id = $1 FOR NO KEY UPDATE")
            .bind(member)
            .execute(&mut *holder)
            .await
            .unwrap();
        let deletion = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .send("DELETE", &format!("/api/sections/{section}"), &Value::Null)
                    .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        (holder, deletion)
    }

    #[tokio::test]
    async fn member_changed_into_a_section_under_deletion_is_refused() {
        let instance = Arc::new(instance().await);
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", None).await;
        let (holder, deletion) = deletion_waiting_for_a_member(&instance, alto, anna).await;
        let change = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .send(
                        "PUT",
                        &format!("/api/members/{ben}"),
                        &json!({ "firstName": "Ben", "lastName": "Bergmann", "mail": "Ben@example.org", "language": "de", "active": true, "organizer": false, "sectionId": alto }),
                    )
                    .await
            }
        });
        until_requests_wait(&instance.pool, 2).await;
        holder.commit().await.unwrap();

        assert_eq!(deletion.await.unwrap().0, StatusCode::NO_CONTENT);
        let (status, refused) = change.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "{refused}");
        assert_eq!(
            refused,
            json!({ "errors": [{ "field": "sectionId", "code": "invalid" }] })
        );
        assert_eq!(instance.section_of(ben).await, Value::Null);
    }

    #[tokio::test]
    async fn save_of_a_section_under_deletion_finds_no_section() {
        let instance = Arc::new(instance().await);
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let (holder, deletion) = deletion_waiting_for_a_member(&instance, alto, anna).await;
        let save = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .change(alto, &json!({ "name": "Alto 1", "memberIds": [anna] }))
                    .await
            }
        });
        until_requests_wait(&instance.pool, 2).await;
        holder.commit().await.unwrap();

        assert_eq!(deletion.await.unwrap().0, StatusCode::NO_CONTENT);
        assert_eq!(save.await.unwrap().0, StatusCode::NOT_FOUND);
        assert_eq!(instance.section_of(anna).await, Value::Null);
    }

    #[tokio::test]
    async fn failed_change_of_members_keeps_name_and_members() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", None).await;
        sqlx::raw_sql(
            "CREATE FUNCTION refuse_leaving() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused'; END $$; CREATE TRIGGER refuse_leaving BEFORE UPDATE ON roster.members FOR EACH ROW WHEN (OLD.section_id IS NOT NULL AND NEW.section_id IS NULL) EXECUTE FUNCTION refuse_leaving();",
        )
        .execute(&instance.pool)
        .await
        .unwrap();

        let (status, _) = instance
            .change(
                alto,
                &json!({ "name": "Alto 1", "memberIds": [ben], "removedMemberIds": [anna] }),
            )
            .await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(instance.names().await, ["Alto"]);
        assert_eq!(instance.section_of(anna).await, json!(alto));
        assert_eq!(instance.section_of(ben).await, Value::Null);
    }

    #[tokio::test]
    async fn delete_an_unknown_section() {
        let instance = instance().await;
        let (status, _) = instance
            .send("DELETE", "/api/sections/999", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn concurrent_moves_leave_distinct_positions() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let moves = [
            (ids[1], Direction::Up),
            (ids[2], Direction::Up),
            (ids[1], Direction::Down),
            (ids[3], Direction::Up),
            (ids[0], Direction::Down),
            (ids[2], Direction::Down),
        ];
        let tasks: Vec<_> = moves
            .into_iter()
            .map(|(id, direction)| {
                let pool = instance.pool.clone();
                tokio::spawn(async move {
                    move_section(
                        &Database::new(pool),
                        &Tables,
                        &OrganizerProof::issued_by_access(),
                        SectionId(id),
                        direction,
                    )
                    .await
                })
            })
            .collect();
        for task in tasks {
            assert!(task.await.unwrap().unwrap().is_some());
        }
        let positions: Vec<i32> = sqlx::query_scalar("SELECT position FROM roster.sections")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        let mut distinct = positions.clone();
        distinct.sort_unstable();
        distinct.dedup();
        assert_eq!(distinct.len(), 4);
        let mut names = instance.names().await;
        names.sort();
        assert_eq!(names, ["Alto", "Bass", "Soprano", "Tenor"]);
    }

    #[tokio::test]
    async fn a_move_inside_the_transaction_of_the_caller_rolls_back_with_it() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let mut transaction = instance.pool.begin().await.unwrap();
        let order = move_section_in(
            &Tables,
            &mut transaction,
            &OrganizerProof::issued_by_access(),
            SectionId(ids[1]),
            Direction::Up,
        )
        .await
        .unwrap()
        .unwrap();
        assert_eq!(order[0].name, "Alto");
        let inside: Vec<String> =
            sqlx::query_scalar("SELECT name FROM roster.sections ORDER BY position")
                .fetch_all(&mut *transaction)
                .await
                .unwrap();
        assert_eq!(inside, ["Alto", "Soprano", "Tenor", "Bass"]);
        transaction.rollback().await.unwrap();
        assert_eq!(instance.names().await, ["Soprano", "Alto", "Tenor", "Bass"]);
    }

    async fn logged_while<F: Future>(future: F) -> (F::Output, Vec<Value>) {
        use tracing::instrument::WithSubscriber;
        crate::test_logs::captured_logs();
        let logs = crate::test_logs::CapturedLogs::default();
        let writer = logs.clone();
        let subscriber = tracing_subscriber::fmt()
            .json()
            .with_writer(move || writer.clone())
            .finish();
        let output = future.with_subscriber(subscriber).await;
        (output, logs.records())
    }

    #[tokio::test]
    async fn a_port_that_fails_in_the_middle_stores_nothing_and_logs_one_identifier() {
        let instance = instance().await;
        let anna = instance.member("Anna", None).await;
        sqlx::raw_sql(
            "CREATE FUNCTION refuse_joining() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Anna Bergmann may not join'; END $$; CREATE TRIGGER refuse_joining BEFORE UPDATE ON roster.members FOR EACH ROW EXECUTE FUNCTION refuse_joining();",
        )
        .execute(&instance.pool)
        .await
        .unwrap();

        let request = Request::builder()
            .method("POST")
            .uri("/api/sections")
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::COOKIE, &instance.cookie)
            .body(Body::from(
                json!({ "name": "Alto", "memberIds": [anna] }).to_string(),
            ))
            .unwrap();
        let (response, records) =
            logged_while(api::router(api::testing::state(instance.pool.clone())).oneshot(request))
                .await;
        let response = response.unwrap();
        assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let body = String::from_utf8(body.to_vec()).unwrap();

        assert_eq!(records.len(), 1, "{records:?}");
        let fields = &records[0]["fields"];
        assert_eq!(fields["use_case"], "add a section");
        assert_eq!(fields["error_id"], json!(body));
        assert_eq!(body.len(), 16);
        let entry = records[0].to_string();
        assert!(
            !entry.contains("Anna") && !entry.contains("Bergmann"),
            "{entry}"
        );
        assert_eq!(instance.names().await, Vec::<String>::new());
        assert_eq!(instance.section_of(anna).await, Value::Null);
    }

    #[tokio::test]
    async fn an_action_of_roster_writes_one_entry_with_its_use_case() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let ((status, _), records) = logged_while(instance.shift(ids[1], "up")).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "move a section");
        assert_eq!(records[0]["fields"]["status"], 200);
    }

    #[tokio::test]
    async fn a_use_case_that_runs_inside_another_action_writes_no_entry() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let mut transaction = instance.pool.begin().await.unwrap();
        let (moved, records) = logged_while(move_section_in(
            &Tables,
            &mut transaction,
            &OrganizerProof::issued_by_access(),
            SectionId(ids[1]),
            Direction::Up,
        ))
        .await;
        assert!(moved.unwrap().is_some());
        assert_eq!(records, Vec::<Value>::new());
    }
}
