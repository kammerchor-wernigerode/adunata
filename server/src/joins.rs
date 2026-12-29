#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};

    use crate::api;
    use crate::database::testing::until_requests_wait;
    use crate::invitations::testing::gathering;
    use crate::line_ups::testing::{
        gathering_with, invite_and_accept, join, not_notified, refused,
    };
    use crate::project_links::testing::{Instance, create, instance, maybe, no, revoke, yes};
    use crate::{invitations, line_ups};

    #[tokio::test]
    async fn join_with_invitations_without_confirmation() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        invite_and_accept(&instance.pool, gathering).await;
        let path = format!("/api/gatherings/{gathering}");
        let (status, body) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[project]))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("changed"));
        let (_, stored) = instance.send("GET", &path, &Value::Null).await;
        assert_eq!(stored["projectIds"], json!([]));
        assert_eq!(
            instance.standing(gathering).await,
            vec![("Clara".to_owned(), true)]
        );
    }

    #[tokio::test]
    async fn join_waits_for_an_invitation_in_progress() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        let member = invitations::testing::member(&instance.pool, "Clara", "de").await;
        let mut inviting = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(gathering)
            .execute(&mut *inviting)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true)",
        )
        .bind(gathering)
        .bind(member)
        .execute(&mut *inviting)
        .await
        .unwrap();
        let joining = tokio::spawn({
            let pool = instance.pool.clone();
            let cookie = instance.cookie.clone();
            async move {
                invitations::testing::send(
                    api::testing::state(pool),
                    &cookie,
                    "PUT",
                    &format!("/api/gatherings/{gathering}"),
                    &gathering_with(3, 4, &[project]),
                )
                .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        inviting.commit().await.unwrap();
        let (status, body) = joining.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("changed"));
    }

    #[tokio::test]
    async fn join_refused_for_cancelled_and_ended() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let cancelled = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{cancelled}"),
                &gathering_with(3, 4, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("cancelled"));
        let ended = invitations::testing::gathering(&instance.pool, "Probe", -3, -1).await;
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{ended}"),
                &gathering_with(-3, -1, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
        );
    }

    #[tokio::test]
    async fn leave_with_invitations() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        join(&instance.pool, gathering, project).await;
        invite_and_accept(&instance.pool, gathering).await;
        let path = format!("/api/gatherings/{gathering}");
        let (status, kept) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[project]))
            .await;
        assert_eq!(status, StatusCode::OK, "{kept}");
        let (status, left) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[]))
            .await;
        assert_eq!(status, StatusCode::OK, "{left}");
        assert_eq!(left["projectIds"], json!([]));
        assert_eq!(
            instance.standing(gathering).await,
            vec![("Clara".to_owned(), true)]
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn new_gathering_draws_from_the_line_up() {
        let instance = line_ups::testing::instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        let erik = instance.member("Erik").await;
        instance.add(oratorio, &[clara, ben, erik]).await;
        instance.add(passion, &[clara]).await;
        instance.set_active(erik, false).await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[oratorio]),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED, "{created}");
        let id = created["id"].as_i64().unwrap();
        assert_eq!(instance.standing(id).await, not_notified(&["Ben", "Clara"]));
        let (_, both) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(5, 6, &[oratorio, passion]),
            )
            .await;
        let both = both["id"].as_i64().unwrap();
        assert_eq!(
            instance.standing(both).await,
            not_notified(&["Ben", "Clara"])
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn existing_gathering_joins_a_project() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        let (status, joined) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{gathering}"),
                &gathering_with(3, 4, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{joined}");
        assert_eq!(instance.standing(gathering).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    fn old_links(check: &Value) -> Vec<(i64, bool)> {
        check["projects"]
            .as_array()
            .unwrap()
            .iter()
            .map(|project| {
                (
                    project["id"].as_i64().unwrap(),
                    project["oldLink"].as_bool().unwrap(),
                )
            })
            .collect()
    }

    #[tokio::test]
    async fn join_with_responses() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let ben = instance.member("Ben").await;
        let tina = instance.member("Tina").await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        for (member, body) in [(ben, yes()), (tina, maybe()), (clara, no("Bin im Urlaub"))] {
            let secret = instance.invitation_link(advent, member).await;
            instance.respond(&secret, &body).await;
        }
        instance.invitation_link(advent, hanna).await;
        let mails = instance.mails().await;
        let check = instance.check(advent, &[project]).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(check.json["invitedCount"], 4);
        assert_eq!(
            check.json["projects"],
            json!([{ "id": project, "name": "Weihnachtsoratorium", "entering": 2, "asked": 2, "declined": 1, "neverAnswered": 1, "fromLineUp": 1, "oldLink": true }])
        );
        assert_eq!(
            check.json["leaving"],
            json!([{ "firstName": "Clara", "lastName": "Tester" }, { "firstName": "Hanna", "lastName": "Tester" }])
        );
        assert_eq!(check.json["confirmation"].as_str().unwrap().len(), 64);
        assert_eq!(instance.standing(advent, lena).await, None);
        assert!(!instance.has_link_row(project, clara).await);

        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(joined.json["projectIds"], json!([project]));
        assert_eq!(instance.line_up(project).await, vec![lena, ben, tina]);
        assert_eq!(
            instance.standing(advent, ben).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(
            instance.standing(advent, tina).await,
            Some((true, true, Some("tentative".to_owned())))
        );
        assert_eq!(instance.standing(advent, clara).await, None);
        assert_eq!(instance.standing(advent, hanna).await, None);
        assert!(instance.asked(project, clara).await);
        assert!(instance.asked(project, hanna).await);
        assert_eq!(
            instance.decline_comment(project, clara, advent).await,
            Some("Bin im Urlaub".to_owned())
        );
        assert_eq!(instance.declines().await, 1);
        assert_eq!(
            instance.standing(advent, lena).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(probe, tina).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, mails);
    }

    #[tokio::test]
    async fn accepted_member_at_the_other_gatherings() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let voice_test = instance.titled_in(project, "Stimmprobe", 12, 13).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                voice_test,
            )
            .await;
        let start = instance.titled_in(project, "Auftakt", -9, -8).await;
        let advent = gathering(&instance.pool, "Adventssingen", 1, 1).await;
        let ben = instance.member("Ben").await;
        let secret = instance.invitation_link(advent, ben).await;
        instance.respond(&secret, &yes()).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 1 WHERE id = $1",
                advent,
            )
            .await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        assert_eq!(instance.standing(voice_test, ben).await, None);
        assert_eq!(instance.standing(start, ben).await, None);
        assert_eq!(
            instance.standing(advent, ben).await,
            Some((true, true, Some("accepted".to_owned())))
        );
    }

    #[tokio::test]
    async fn accepted_member_after_a_mail_of_a_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let ben = instance.member("Ben").await;
        assert_eq!(
            instance.invite(project, &[ben]).await.status,
            StatusCode::CREATED
        );
        let secret = instance.invitation_link(advent, ben).await;
        instance.respond(&secret, &yes()).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(project).await, vec![ben]);
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn members_who_stay_at_a_joining_gathering() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        instance.join(advent, passion).await;
        let emil = instance.member("Emil").await;
        instance.add(oratorio, &[emil]).await;
        let secret = instance.invitation_link(advent, emil).await;
        instance.respond(&secret, &no("Keine Zeit")).await;
        let fritz = instance.member("Fritz").await;
        let greta = instance.member("Greta").await;
        instance.add(passion, &[fritz, greta]).await;
        let secret = instance.invitation_link(advent, greta).await;
        instance.respond(&secret, &yes()).await;
        let dora = instance.member("Dora").await;
        sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, notified, taken_out) VALUES ($1, $2, true, 'gathering')")
            .bind(advent)
            .bind(dora)
            .execute(&instance.pool)
            .await
            .unwrap();
        let check = instance.check(advent, &[passion, oratorio]).await;
        assert_eq!(check.json["invitedCount"], 3);
        assert_eq!(
            check.json["projects"],
            json!([{ "id": oratorio, "name": "Weihnachtsoratorium", "entering": 0, "asked": 0, "declined": 0, "neverAnswered": 0, "fromLineUp": 0, "oldLink": true }])
        );
        assert_eq!(check.json["leaving"], json!([]));
        let joined = instance.join_from_step(advent, &[passion, oratorio]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(advent, emil).await,
            Some((true, true, Some("declined".to_owned())))
        );
        assert_eq!(
            instance.standing(advent, fritz).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(advent, greta).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(instance.line_up(oratorio).await, vec![emil]);
        for member in [emil, fritz, greta, dora] {
            assert!(!instance.has_link_row(oratorio, member).await);
        }
        let taken_out: Option<String> = sqlx::query_scalar(
            "SELECT taken_out FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2",
        )
        .bind(advent)
        .bind(dora)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(taken_out.as_deref(), Some("gathering"));
    }

    #[tokio::test]
    async fn join_of_a_cancelled_or_ended_gathering_with_invitations_is_refused() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        let cancelled = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let secret = instance.invitation_link(cancelled, clara).await;
        instance.respond(&secret, &no("")).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        let ended = gathering(&instance.pool, "Auftakt", -5, -4).await;
        instance.invitation_link(ended, clara).await;
        for (id, field, code) in [
            (cancelled, "projectIds", "cancelled"),
            (ended, "gathering", "ended"),
        ] {
            let refusal = json!({ "errors": [{ "field": field, "code": code }] });
            let check = instance.check(id, &[project]).await;
            assert_eq!(check.status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(check.json, refusal);
            let mut form = instance.form(id, &[project]).await;
            form["joinConfirmation"] = json!("0");
            let saved = instance
                .as_organizer("PUT", &format!("/api/gatherings/{id}"), &form)
                .await;
            assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(saved.json, refusal);
            assert!(instance.standing(id, clara).await.is_some());
        }
        assert!(!instance.has_link_row(project, clara).await);
    }

    #[tokio::test]
    async fn checking_a_join_is_refused() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let without_session = instance
            .request(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/gatherings/{advent}/join-check"))
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(
                        json!({ "projectIds": [project], "firstDay": api::testing::day(5).to_string(), "lastDay": api::testing::day(6).to_string() })
                            .to_string(),
                    ))
                    .unwrap(),
            )
            .await;
        assert_eq!(without_session.status, StatusCode::UNAUTHORIZED);
        let unknown = instance.check(advent + 1000, &[project]).await;
        assert_eq!(unknown.status, StatusCode::NOT_FOUND);
        let deleted = instance.check(advent, &[project, project + 1000]).await;
        assert_eq!(deleted.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            deleted.json,
            json!({ "errors": [{ "field": "projectIds", "code": "deleted", "conflict": (project + 1000).to_string() }] })
        );
    }

    #[tokio::test]
    async fn check_without_a_joining_project_names_nobody_who_leaves() {
        let instance = instance().await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[]).await;
        assert_eq!(check.status, StatusCode::OK);
        assert_eq!(check.json["projects"], json!([]));
        assert_eq!(check.json["leaving"], json!([]));
    }

    #[tokio::test]
    async fn response_changed_after_the_check() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let check = instance.check(advent, &[project]).await;
        instance.respond(&secret, &yes()).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        let stored = instance.stored_projects(advent).await;
        assert_eq!(stored, json!([]));
        assert_eq!(
            instance.standing(advent, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(instance.line_up(project).await, Vec::<i64>::new());
    }

    #[tokio::test]
    async fn member_invited_after_the_form_opened() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let form = instance.form(advent, &[project]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(
            instance.standing(advent, clara).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn unchanged_outcome_saves_form_and_join_together() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["title"] = json!("Adventskonzert");
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(saved.json["title"], "Adventskonzert");
        assert_eq!(saved.json["projectIds"], json!([project]));
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn old_link_opens_the_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("Bin im Urlaub")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK, "{}", page.text);
        assert_eq!(page.json["name"], "Weihnachtsoratorium");
        assert_eq!(page.json["movedGathering"], "Adventssingen");
        assert_eq!(page.json["gatherings"][0]["id"], advent);
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        for (method, path) in [
            ("GET", "/api/invitation"),
            ("PUT", "/api/invitation/response"),
            ("GET", "/api/invitation/calendar"),
        ] {
            let answer = instance.with_secret(method, path, &secret, &yes()).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
    }

    #[tokio::test]
    async fn earlier_link_to_the_project_stays_beside_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        assert_eq!(
            instance.invite(project, &[clara]).await.status,
            StatusCode::CREATED
        );
        let mailed = instance.outbox().await[0].secret();
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let by_mail = instance.page(&mailed).await;
        assert_eq!(by_mail.status, StatusCode::OK);
        assert_eq!(by_mail.json["movedGathering"], Value::Null);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn revoked_links_give_no_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        let revoked_to_gathering = instance.invitation_link(advent, hanna).await;
        instance
            .execute(
                &format!("UPDATE participation.invitations SET secret_hash = NULL WHERE member_id = {hanna} AND gathering_id = $1"),
                advent,
            )
            .await;
        create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert!(instance.asked(project, hanna).await);
        for old in [&revoked_to_gathering, &secret] {
            assert_eq!(instance.page(old).await.status, StatusCode::NOT_FOUND);
            let answer = instance
                .with_secret("GET", "/api/invitation", old, &Value::Null)
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND);
        }
        let hash: Option<Vec<u8>> = sqlx::query_scalar(
            "SELECT secret_hash FROM participation.project_links WHERE project_id = $1 AND member_id = $2",
        )
        .bind(project)
        .bind(clara)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(hash, None);
    }

    #[tokio::test]
    async fn dead_link_of_a_former_member_of_the_line_up_stays_dead() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let earlier = create(&instance.pool, project, clara).await;
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert!(removed.status.is_success());
        assert_eq!(instance.page(&earlier).await.status, StatusCode::NOT_FOUND);
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        assert_eq!(instance.page(&earlier).await.status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn newer_mail_of_the_project_ends_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance
                .standing(advent, clara)
                .await
                .map(|standing| standing.2),
            Some(Some("declined".to_owned()))
        );
        assert_eq!(
            instance
                .standing(probe, clara)
                .await
                .map(|standing| standing.2),
            Some(Some("accepted".to_owned()))
        );
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert!(removed.status.is_success());
        assert_eq!(
            instance.invite(project, &[clara]).await.status,
            StatusCode::CREATED
        );
        let mailed = instance.outbox().await.last().unwrap().secret();
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&mailed).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn revocation_and_end_of_the_project_end_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        let clara_secret = instance.invitation_link(advent, clara).await;
        let hanna_secret = instance.invitation_link(advent, hanna).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        revoke(&instance.pool, project, clara).await;
        assert_eq!(
            instance.page(&clara_secret).await.status,
            StatusCode::NOT_FOUND
        );
        assert_eq!(instance.page(&hanna_secret).await.status, StatusCode::OK);
        for id in [probe, advent] {
            instance
                .execute(
                    "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 3, last_day = CURRENT_DATE - 2 WHERE id = $1",
                    id,
                )
                .await;
        }
        assert_eq!(
            instance.page(&hanna_secret).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn leaving_after_the_join_takes_nothing_back() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let ben_secret = instance.invitation_link(advent, ben).await;
        instance.respond(&ben_secret, &yes()).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let form = instance.form(advent, &[]).await;
        let left = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(left.status, StatusCode::OK, "{}", left.text);
        assert_eq!(left.json["projectIds"], json!([]));
        assert!(instance.standing(advent, ben).await.is_some());
        assert!(instance.standing(advent, lena).await.is_some());
        assert_eq!(instance.standing(advent, clara).await, None);
        assert_eq!(instance.line_up(project).await, vec![lena, ben]);
        assert!(instance.asked(project, clara).await);
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(page.json["movedGathering"], Value::Null);
    }

    #[tokio::test]
    async fn joining_two_projects_in_one_step() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 5, 6).await;
        instance.titled_in(passion, "Passionsprobe", 30, 31).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let lena = instance.member("Lena").await;
        instance.add(passion, &[lena]).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let ben_secret = instance.invitation_link(advent, ben).await;
        instance.respond(&ben_secret, &yes()).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("Bin im Urlaub")).await;
        let joined = instance.join_from_step(advent, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(oratorio).await, vec![ben]);
        assert_eq!(instance.line_up(passion).await, vec![lena, ben]);
        for project in [oratorio, passion] {
            assert!(instance.asked(project, clara).await);
            assert_eq!(
                instance.decline_comment(project, clara, advent).await,
                Some("Bin im Urlaub".to_owned())
            );
        }
        assert!(instance.standing(advent, lena).await.is_some());
        assert_eq!(
            instance.page(&secret).await.json["name"],
            "Weihnachtsoratorium"
        );
        let staying = instance
            .with_secret("GET", "/api/invitation", &ben_secret, &Value::Null)
            .await;
        assert_eq!(staying.status, StatusCode::OK, "{}", staying.text);
        assert_eq!(
            instance.page(&ben_secret).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn old_link_of_two_projects_on_the_same_day_opens_the_first_by_name() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("passion").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.page(&secret).await.json["name"], "passion");
    }

    #[tokio::test]
    async fn check_names_the_project_of_the_old_link() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 5, 6).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let check = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, true), (passion, false)]
        );
    }

    #[tokio::test]
    async fn project_of_the_old_link_counts_only_with_an_asked_member() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &yes()).await;
        let confirmations = |first: i32| {
            let instance = &instance;
            async move {
                let check = instance
                    .check_on(
                        advent,
                        &[oratorio, passion],
                        api::testing::day(first),
                        api::testing::day(first + 1),
                    )
                    .await;
                assert_eq!(check.status, StatusCode::OK, "{}", check.text);
                check.json["confirmation"].clone()
            }
        };
        assert_eq!(confirmations(20).await, confirmations(3).await);
        instance.respond(&secret, &no("")).await;
        assert_ne!(confirmations(20).await, confirmations(3).await);
    }

    #[tokio::test]
    async fn save_after_the_project_of_the_old_link_changed_without_an_asked_member() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let probe = instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &yes()).await;
        let check = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, true), (passion, false)]
        );
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE + 30, last_day = CURRENT_DATE + 31 WHERE id = $1",
                probe,
            )
            .await;
        let moved = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(
            old_links(&moved.json),
            vec![(oratorio, false), (passion, true)]
        );

        let mut form = instance.form(advent, &[oratorio, passion]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(
            instance.stored_projects(advent).await,
            json!([oratorio, passion])
        );
    }

    #[tokio::test]
    async fn check_follows_the_first_day_of_the_form() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let check = instance
            .check_on(
                advent,
                &[oratorio, passion],
                api::testing::day(3),
                api::testing::day(4),
            )
            .await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, false), (passion, true)]
        );
        assert_eq!(
            instance.form(advent, &[]).await["start"]["date"],
            api::testing::day(20).to_string()
        );
    }

    #[tokio::test]
    async fn old_link_follows_a_changed_first_day() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let (moved, last) = (api::testing::day(3), api::testing::day(4));
        let check = instance
            .check_on(advent, &[oratorio, passion], moved, last)
            .await;
        let mut form = instance.form(advent, &[oratorio, passion]).await;
        form["start"] = json!({ "date": moved.to_string() });
        form["end"] = json!({ "date": last.to_string() });
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(instance.page(&secret).await.json["name"], "Passion");
    }

    #[tokio::test]
    async fn member_deactivated_after_the_check() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        assert_eq!(check.json["projects"][0]["fromLineUp"], 2);
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                emil,
            )
            .await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(instance.standing(advent, lena).await, None);
    }

    async fn join_of_a_gathering_that_ends(instance: &Instance, last: i32) -> (bool, Value) {
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 1, 1).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 3 WHERE id = $1",
                advent,
            )
            .await;
        let (first, last) = (api::testing::day(-3), api::testing::day(last));
        let check = instance.check_on(advent, &[project], first, last).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        let mut form = instance.form(advent, &[project]).await;
        form["end"] = json!({ "date": last.to_string() });
        form["joinConfirmation"] = check.json["confirmation"].clone();
        form["notifyMembers"] = json!(false);
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(instance.stored_projects(advent).await, json!([project]));
        let placed = instance.standing(advent, lena).await.is_some();
        (placed, check.json["projects"][0]["fromLineUp"].clone())
    }

    #[tokio::test]
    async fn join_with_a_last_day_before_today() {
        let instance = instance().await;
        let (placed, from_line_up) = join_of_a_gathering_that_ends(&instance, -1).await;
        assert_eq!(from_line_up, 0, "the check counts nobody of the line-up");
        assert!(!placed, "the save places nobody of the line-up");
    }

    #[tokio::test]
    async fn join_with_a_last_day_of_today() {
        let instance = instance().await;
        let (placed, from_line_up) = join_of_a_gathering_that_ends(&instance, 0).await;
        assert_eq!(
            from_line_up, 1,
            "the check counts the member of the line-up"
        );
        assert!(placed, "the save places the member of the line-up");
    }

    #[tokio::test]
    async fn member_deactivated_during_the_save() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        create(&instance.pool, project, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut deactivating = instance.pool.begin().await.unwrap();
        sqlx::query(
            "SELECT 1 FROM participation.project_links WHERE project_id = $1 AND member_id = $2 FOR UPDATE",
        )
        .bind(project)
        .bind(clara)
        .execute(&mut *deactivating)
        .await
        .unwrap();
        let saving = tokio::spawn({
            let pool = instance.pool.clone();
            let cookie = instance.cookie.clone();
            async move {
                crate::invitations::testing::send(
                    api::testing::state(pool),
                    &cookie,
                    "PUT",
                    &format!("/api/gatherings/{advent}"),
                    &form,
                )
                .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("UPDATE roster.members SET active = false WHERE id = $1")
            .bind(emil)
            .execute(&mut *deactivating)
            .await
            .unwrap();
        deactivating.commit().await.unwrap();
        let (status, body) = saving.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(instance.standing(advent, lena).await, None);
    }

    #[tokio::test]
    async fn confirmation_on_a_gathering_without_invited_members() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(joined.json["projectIds"], json!([project]));
        for member in [lena, emil] {
            assert_eq!(
                instance.standing(advent, member).await,
                Some((false, false, None))
            );
        }
    }

    #[tokio::test]
    async fn inactive_members_in_a_join() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let ida = instance.member("Ida").await;
        let jakob = instance.member("Jakob").await;
        let secret = instance.invitation_link(advent, ida).await;
        instance.respond(&secret, &yes()).await;
        instance.invitation_link(advent, jakob).await;
        for member in [ida, jakob] {
            instance
                .execute(
                    "UPDATE roster.members SET active = false WHERE id = $1",
                    member,
                )
                .await;
        }
        let check = instance.check(advent, &[project]).await;
        assert_eq!(
            check.json["projects"],
            json!([{ "id": project, "name": "Weihnachtsoratorium", "entering": 1, "asked": 1, "declined": 0, "neverAnswered": 1, "fromLineUp": 0, "oldLink": true }])
        );
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(project).await, vec![ida]);
        assert_eq!(
            instance.standing(advent, ida).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert!(instance.asked(project, jakob).await);
        assert_eq!(instance.standing(advent, jakob).await, None);
    }

    #[tokio::test]
    async fn member_notified_by_an_earlier_mail_of_the_project() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let concert = instance.titled_in(oratorio, "Konzert", 5, 6).await;
        let emil = instance.member("Emil").await;
        instance.add(oratorio, &[emil]).await;
        let mia = instance.member("Mia").await;
        instance.invite(oratorio, &[mia]).await;
        instance.add(passion, &[mia]).await;
        let check = instance.check(concert, &[oratorio, passion]).await;
        assert_eq!(check.json["projects"][0]["fromLineUp"], 1);
        let joined = instance.join_from_step(concert, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    fn saving(
        instance: &Instance,
        gathering: i64,
        form: Value,
    ) -> tokio::task::JoinHandle<StatusCode> {
        let state = api::testing::state(instance.pool.clone());
        let cookie = instance.cookie.clone();
        tokio::spawn(async move {
            let path = format!("/api/gatherings/{gathering}");
            invitations::testing::send(state, &cookie, "PUT", &path, &form)
                .await
                .0
        })
    }

    #[tokio::test]
    async fn second_save_into_the_same_project_waits_for_the_first() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        instance.add(oratorio, &[clara]).await;
        let first = gathering(&instance.pool, "Probe", 5, 6).await;
        let second = gathering(&instance.pool, "Stimmprobe", 7, 8).await;
        let first_form = instance.form(first, &[passion, oratorio]).await;
        let second_form = instance.form(second, &[passion]).await;
        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM roster.members WHERE id = $1 FOR UPDATE")
            .bind(clara)
            .execute(&mut *holder)
            .await
            .unwrap();
        let first_save = saving(&instance, first, first_form);
        until_requests_wait(&instance.pool, 1).await;
        let second_save = saving(&instance, second, second_form);
        until_requests_wait(&instance.pool, 2).await;
        holder.commit().await.unwrap();
        assert_eq!(first_save.await.unwrap(), StatusCode::OK);
        assert_eq!(second_save.await.unwrap(), StatusCode::OK);
        assert_eq!(
            instance.stored_projects(first).await,
            json!([passion, oratorio])
        );
        assert_eq!(instance.stored_projects(second).await, json!([passion]));
    }

    #[tokio::test]
    async fn cancellation_during_a_join_waits_and_mails_who_still_stands_there() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let ben = instance.member("Ben").await;
        let secret = instance.invitation_link(advent, ben).await;
        instance.respond(&secret, &yes()).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM participation.invitations WHERE gathering_id = $1 FOR UPDATE")
            .bind(advent)
            .execute(&mut *holder)
            .await
            .unwrap();
        let join = saving(&instance, advent, form);
        until_requests_wait(&instance.pool, 1).await;
        let cancellation = format!("/api/gatherings/{advent}/cancellation");
        let (cancelled, ()) = tokio::join!(
            instance.as_organizer("POST", &cancellation, &Value::Null),
            async {
                until_requests_wait(&instance.pool, 2).await;
                holder.commit().await.unwrap();
            }
        );
        assert_eq!(join.await.unwrap(), StatusCode::OK);
        assert_eq!(cancelled.status, StatusCode::NO_CONTENT);
        assert_eq!(instance.line_up(project).await, vec![ben]);
        assert!(instance.asked(project, clara).await);
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM delivery.messages")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(recipients, vec!["Ben@example.org"]);
    }

    #[tokio::test]
    async fn join_holds_no_invitation_while_it_waits_for_a_member_about_to_be_deleted() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut deletion = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM roster.members WHERE id = $1 FOR UPDATE")
            .bind(clara)
            .execute(&mut *deletion)
            .await
            .unwrap();
        let join = saving(&instance, advent, form);
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query(
            "SELECT 1 FROM participation.invitations WHERE member_id = $1 FOR UPDATE NOWAIT",
        )
        .bind(clara)
        .execute(&mut *deletion)
        .await
        .unwrap();
        deletion.rollback().await.unwrap();
        assert_eq!(join.await.unwrap(), StatusCode::OK);
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn move_between_projects_never_holds_its_gathering_while_it_waits_for_an_earlier_one() {
        let instance = instance().await;
        let left = instance.project("Passion").await;
        let joined = instance.project("Weihnachtsoratorium").await;
        let earlier = instance.gathering_in(left, 5, 6).await;
        instance.join(earlier, joined).await;
        let moved = instance.gathering_in(left, 7, 8).await;
        let ben = instance.member("Ben").await;
        let secret = instance.invitation_link(moved, ben).await;
        instance.respond(&secret, &yes()).await;
        let check = instance.check(moved, &[joined]).await;
        let mut form = instance.form(moved, &[joined]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut line_up_of_left = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(earlier)
            .execute(&mut *line_up_of_left)
            .await
            .unwrap();
        let save = saving(&instance, moved, form);
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE NOWAIT")
            .bind(moved)
            .execute(&mut *line_up_of_left)
            .await
            .unwrap();
        line_up_of_left.commit().await.unwrap();
        assert_eq!(save.await.unwrap(), StatusCode::OK);
        assert_eq!(instance.stored_projects(moved).await, json!([joined]));
        assert_eq!(instance.line_up(joined).await, vec![ben]);
    }
}
