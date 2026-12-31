#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, header};
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use crate::api;
    use crate::invitations;
    use crate::line_ups::testing::{day, gathering_with, instance, invite_and_accept, join};
    use axum::http::StatusCode;

    #[tokio::test]
    async fn request_without_a_session() {
        let instance = instance().await;
        let id = instance.create("Weihnachtsoratorium").await;
        for (method, path) in [
            ("GET", "/api/projects".to_owned()),
            ("GET", format!("/api/projects/{id}")),
            ("GET", format!("/api/projects/{id}/gatherings")),
            ("GET", format!("/api/projects/{id}/line-up")),
            ("POST", format!("/api/projects/{id}/line-up")),
            ("GET", format!("/api/projects/{id}/line-up/1")),
            ("POST", "/api/projects".to_owned()),
            ("PUT", format!("/api/projects/{id}")),
            ("DELETE", format!("/api/projects/{id}")),
        ] {
            let request = Request::builder()
                .method(method)
                .uri(&path)
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(r#"{"name":"Passion"}"#))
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
        let (_, stored) = instance
            .send("GET", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(stored["name"], "Weihnachtsoratorium");
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM planning.projects")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(count, 1);
    }

    #[tokio::test]
    async fn create_change_and_delete_without_mail() {
        let instance = instance().await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": " Weihnachtsoratorium ", "description": "Bach, BWV 248" }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        let id = created["id"].as_i64().unwrap();
        assert_eq!(
            created,
            json!({ "id": id, "name": "Weihnachtsoratorium", "description": "Bach, BWV 248", "firstDay": null, "lastDay": null, "gatheringCount": 0, "past": false })
        );
        let (status, changed) = instance
            .send(
                "PUT",
                &format!("/api/projects/{id}"),
                &json!({ "name": "Passion", "description": "  " }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            changed,
            json!({ "id": id, "name": "Passion", "description": null, "firstDay": null, "lastDay": null, "gatheringCount": 0, "past": false })
        );
        let (status, read) = instance
            .send("GET", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(read, changed);
        let (status, _) = instance
            .send("DELETE", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (status, _) = instance
            .send("GET", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn unknown_project() {
        let instance = instance().await;
        for (method, body) in [
            ("GET", Value::Null),
            ("PUT", json!({ "name": "Passion" })),
            ("DELETE", Value::Null),
        ] {
            let (status, _) = instance.send(method, "/api/projects/999", &body).await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{method}");
        }
        let (status, _) = instance
            .send("GET", "/api/projects/999/gatherings", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        let (status, _) = instance
            .send("GET", "/api/projects/999/line-up", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        let (status, _) = instance
            .send(
                "POST",
                "/api/projects/999/line-up",
                &json!({ "memberIds": [] }),
            )
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn name_taken_in_any_case() {
        let instance = instance().await;
        instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let taken = json!({ "errors": [{ "field": "name", "code": "taken", "conflict": "Weihnachtsoratorium" }] });
        let (status, body) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": "weihnachtsoratorium" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, taken);
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/projects/{passion}"),
                &json!({ "name": "WEIHNACHTSORATORIUM" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, taken);
    }

    #[tokio::test]
    async fn invalid_projects() {
        let instance = instance().await;
        for (project, field, code) in [
            (json!({ "name": "   " }), "name", "required"),
            (
                json!({ "name": format!(" {} ", "x".repeat(101)) }),
                "name",
                "tooLong",
            ),
            (
                json!({ "name": "Passion", "description": "x".repeat(2001) }),
                "description",
                "tooLong",
            ),
            (json!({ "name": "Pas\u{0}sion" }), "name", "invalid"),
            (
                json!({ "name": "Weihnachts\noratorium" }),
                "name",
                "invalid",
            ),
            (
                json!({ "name": "Passion", "description": "a\u{0}b" }),
                "description",
                "invalid",
            ),
            (
                json!({ "name": "Passion", "description": "a\u{7}b" }),
                "description",
                "invalid",
            ),
        ] {
            let (status, body) = instance.send("POST", "/api/projects", &project).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": field, "code": code }] })
            );
        }
        let (_, list) = instance.send("GET", "/api/projects", &Value::Null).await;
        assert_eq!(list, json!([]));
        let (status, created) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": format!(" {} ", "x".repeat(100)), "description": "x".repeat(2000) }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["name"], "x".repeat(100));
    }

    #[tokio::test]
    async fn trimmed_line_break_and_line_breaks_in_the_description() {
        let instance = instance().await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": "Passion\n", "description": "Proben\r\n\tdienstags" }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["name"], "Passion");
        assert_eq!(created["description"], "Proben\r\n\tdienstags");
    }

    #[tokio::test]
    async fn change_with_control_characters_in_the_name() {
        let instance = instance().await;
        let (_, created) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": "Passion", "description": "Bach, BWV 244" }),
            )
            .await;
        let id = created["id"].as_i64().unwrap();
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/projects/{id}"),
                &json!({ "name": "Weihnachts\noratorium", "description": "Bach, BWV 248" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "name", "code": "invalid" }] })
        );
        let (_, stored) = instance
            .send("GET", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(stored, created);
    }

    #[tokio::test]
    async fn gathering_in_two_projects() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[passion, oratorio]),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED, "{created}");
        assert_eq!(created["projectIds"], json!([oratorio, passion]));
        let (status, listed) = instance
            .send(
                "GET",
                &format!("/api/projects/{oratorio}/gatherings"),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(listed["upcoming"][0]["gathering"]["id"], created["id"]);
        assert_eq!(listed["upcoming"][0]["otherProjects"], json!(["Passion"]));
        assert_eq!(listed["pastAndCancelled"], json!([]));
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn gathering_names_its_projects_by_name() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium 2027").await;
        let passion = instance.create("Passion 2028").await;
        let (_, created) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[oratorio, passion]),
            )
            .await;
        let projects = json!([
            { "id": passion, "name": "Passion 2028" },
            { "id": oratorio, "name": "Weihnachtsoratorium 2027" },
        ]);
        assert_eq!(created["projects"], projects);
        assert_eq!(created["projectIds"], json!([oratorio, passion]));
        let (_, read) = instance
            .send(
                "GET",
                &format!("/api/gatherings/{}", created["id"]),
                &Value::Null,
            )
            .await;
        assert_eq!(read["projects"], projects);
        let (_, list) = instance.send("GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(list["upcoming"][0]["gathering"]["projects"], projects);
    }

    /// The names of the projects a gathering or an invitation page names, in its order.
    fn names(projects: &Value) -> Vec<&str> {
        projects
            .as_array()
            .unwrap()
            .iter()
            .map(|project| project["name"].as_str().or(project.as_str()).unwrap())
            .collect()
    }

    #[tokio::test]
    async fn projects_of_a_gathering_stand_by_name_ignoring_case() {
        let instance = instance().await;
        let ids = [
            instance.create("Weihnachtsoratorium").await,
            instance.create("passion").await,
            instance.create("Johannes").await,
        ];
        let order = ["Johannes", "passion", "Weihnachtsoratorium"];
        let (_, created) = instance
            .send("POST", "/api/gatherings", &gathering_with(3, 4, &ids))
            .await;
        assert_eq!(names(&created["projects"]), order);
        let (_, read) = instance
            .send(
                "GET",
                &format!("/api/gatherings/{}", created["id"]),
                &Value::Null,
            )
            .await;
        assert_eq!(names(&read["projects"]), order);
        let (_, list) = instance.send("GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(names(&list["upcoming"][0]["gathering"]["projects"]), order);
        let member = invitations::testing::member(&instance.pool, "Clara", "en").await;
        instance.add(ids[0], &[member]).await;
        let (status, _) = instance
            .send(
                "POST",
                &format!("/api/gatherings/{}/notifications", created["id"]),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        let text: String = sqlx::query_scalar("SELECT text_body FROM delivery.messages")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(
            text.lines().nth(3),
            Some("Part of Johannes, passion, and Weihnachtsoratorium")
        );
        let start = text.find("/invitation#").unwrap() + "/invitation#".len();
        let request = Request::get("/api/invitation")
            .header(
                header::AUTHORIZATION,
                format!("Bearer {}", &text[start..start + 64]),
            )
            .body(Body::empty())
            .unwrap();
        let response = api::router(api::testing::state(instance.pool.clone()))
            .oneshot(request)
            .await
            .unwrap();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let page: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(names(&page["gathering"]["projectNames"]), order);
    }

    #[tokio::test]
    async fn project_deleted_meanwhile() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let (status, body) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[999, project, 999]),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "projectIds", "code": "deleted", "conflict": "999" }] })
        );
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM planning.gatherings")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(count, 0);
    }

    #[tokio::test]
    async fn deleting_keeps_the_gatherings() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        join(&instance.pool, gathering, project).await;
        invite_and_accept(&instance.pool, gathering).await;
        let (status, _) = instance
            .send("DELETE", &format!("/api/projects/{project}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (status, stored) = instance
            .send("GET", &format!("/api/gatherings/{gathering}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(stored["projectIds"], json!([]));
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.responses JOIN participation.invitations ON invitations.id = responses.invitation_id WHERE invitations.gathering_id = $1")
            .bind(gathering)
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(responses, 1);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn span_and_order_of_projects() {
        let instance = instance().await;
        let empty = instance.create("Neu").await;
        let later = instance.create("Passion").await;
        let sooner = instance.create("Weihnachtsoratorium").await;
        let past = instance.create("Sommer").await;
        let pool = &instance.pool;
        for (project, first, last, cancelled) in [
            (sooner, -2, -2, true),
            (sooner, 5, 6, false),
            (sooner, 9, 10, true),
            (later, 12, 13, false),
            (past, -9, -8, false),
        ] {
            let gathering = invitations::testing::gathering(pool, "Probe", first, last).await;
            if cancelled {
                sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
                    .bind(gathering)
                    .execute(pool)
                    .await
                    .unwrap();
            }
            join(pool, gathering, project).await;
        }
        let (status, projects) = instance.send("GET", "/api/projects", &Value::Null).await;
        assert_eq!(status, StatusCode::OK);
        let ids: Vec<i64> = projects
            .as_array()
            .unwrap()
            .iter()
            .map(|project| project["id"].as_i64().unwrap())
            .collect();
        assert_eq!(ids, vec![empty, sooner, later, past]);
        assert_eq!(projects[0]["firstDay"], Value::Null);
        assert_eq!(projects[0]["gatheringCount"], 0);
        assert_eq!(projects[0]["past"], false);
        assert_eq!(projects[1]["firstDay"], day(-2));
        assert_eq!(projects[1]["lastDay"], day(10));
        assert_eq!(projects[1]["gatheringCount"], 3);
        assert_eq!(projects[3]["past"], true);
        let (_, single) = instance
            .send("GET", &format!("/api/projects/{sooner}"), &Value::Null)
            .await;
        assert_eq!(single["activeLineUpCount"], Value::Null);
        let mut listed = projects[1].clone();
        listed.as_object_mut().unwrap().remove("activeLineUpCount");
        assert_eq!(single, listed);
        let (_, listed) = instance
            .send(
                "GET",
                &format!("/api/projects/{sooner}/gatherings"),
                &Value::Null,
            )
            .await;
        let first_days = |key: &str| -> Vec<Value> {
            listed[key]
                .as_array()
                .unwrap()
                .iter()
                .map(|entry| entry["gathering"]["start"]["date"].clone())
                .collect()
        };
        assert_eq!(first_days("upcoming"), vec![json!(day(5))]);
        assert_eq!(
            first_days("pastAndCancelled"),
            vec![json!(day(9)), json!(day(-2))]
        );
        let (status, _) = instance
            .send("GET", "/api/projects/999/gatherings", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn deleting_a_project_leaves_no_row_of_another_context() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 3, 4).await;
        let clara = instance.member("Clara").await;
        for statement in [
            "INSERT INTO participation.line_ups (project_id, member_id) SELECT $1, $2 WHERE $3 > 0",
            "INSERT INTO participation.shortlists (project_id, member_id) SELECT $1, $2 WHERE $3 > 0",
            "INSERT INTO participation.project_links (project_id, member_id, asked) SELECT $1, $2, true WHERE $3 > 0",
            "INSERT INTO participation.asked_declines (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
            "INSERT INTO participation.project_mail_gatherings (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
            "INSERT INTO participation.project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) VALUES ($1, $2, $3, 'old', 'link')",
            "INSERT INTO delivery.messages (recipient, subject, text_body, html_body, reference, member_id) SELECT 'clara@example.org', 's', 't', 'h', 'project/' || $1::bigint, $2 WHERE $3 > 0",
        ] {
            sqlx::query(statement)
                .bind(project)
                .bind(clara)
                .bind(gathering)
                .execute(&instance.pool)
                .await
                .unwrap();
        }
        let path = format!("/api/projects/{project}");
        let (status, _) = instance.send("DELETE", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        for table in [
            "planning.projects",
            "planning.gathering_projects",
            "participation.line_ups",
            "participation.shortlists",
            "participation.project_links",
            "participation.asked_declines",
            "participation.project_mail_gatherings",
            "participation.project_link_old_links",
            "delivery.messages",
        ] {
            let rows: i64 =
                sqlx::query_scalar(sqlx::AssertSqlSafe(format!("SELECT count(*) FROM {table}")))
                    .fetch_one(&instance.pool)
                    .await
                    .unwrap();
            assert_eq!(rows, 0, "{table}");
        }
    }

    #[tokio::test]
    async fn a_read_that_fails_in_the_database_names_one_identifier() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        sqlx::raw_sql("ALTER TABLE planning.projects RENAME COLUMN description TO gone")
            .execute(&instance.pool)
            .await
            .unwrap();
        let path = format!("/api/projects/{project}");
        let ((status, body), records) =
            crate::test_logs::logged_while(instance.send("GET", &path, &Value::Null)).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(body.as_str().unwrap().len(), 16);
        assert_eq!(records.len(), 1, "{records:?}");
        let fields = &records[0]["fields"];
        assert_eq!(fields["use_case"], "read a project");
        assert_eq!(fields["error_id"], body);
        assert!(
            !records[0].to_string().contains("description"),
            "{records:?}"
        );
    }

    #[tokio::test]
    async fn only_a_deletion_stops_a_writer_of_a_reference_to_the_project() {
        use planning_adapters::Tables;
        use planning_application::{ProjectId, ProjectRepository};

        let database = crate::database::testing::fresh_database().await;
        let pool = database.pool();
        let id: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        let reference = "SELECT 1 FROM planning.projects WHERE id = $1 FOR KEY SHARE NOWAIT";

        let mut save = pool.begin().await.unwrap();
        Tables
            .lock_known(&mut *save, &[ProjectId(id)])
            .await
            .unwrap();
        assert!(sqlx::query(reference).bind(id).execute(&pool).await.is_ok());
        save.rollback().await.unwrap();

        let mut rename = pool.begin().await.unwrap();
        Tables
            .load_for_change(&mut *rename, ProjectId(id))
            .await
            .unwrap();
        assert!(sqlx::query(reference).bind(id).execute(&pool).await.is_ok());
        rename.rollback().await.unwrap();

        let mut deletion = pool.begin().await.unwrap();
        Tables
            .load_for_deletion(&mut *deletion, ProjectId(id))
            .await
            .unwrap();
        assert!(
            sqlx::query(reference)
                .bind(id)
                .execute(&pool)
                .await
                .is_err()
        );
    }
}
