mod integration {
    use axum::body::Body;
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use tokio::task::JoinHandle;

    use crate::api;
    use crate::database::testing::until_requests_wait;
    use crate::invitations;
    use crate::line_ups::testing::gathering_with;
    use crate::project_links::testing::{Answer, Instance, create, instance, no, yes};

    fn path_of(project: i64) -> String {
        format!("/api/projects/{project}/shortlist")
    }

    async fn change(instance: &Instance, project: i64, adding: &[i64], removing: &[i64]) {
        let body = json!({ "memberIds": adding, "removedMemberIds": removing });
        let changed = instance
            .as_organizer("POST", &path_of(project), &body)
            .await;
        assert_eq!(changed.status, StatusCode::NO_CONTENT, "{}", changed.text);
    }

    async fn read(instance: &Instance, project: i64) -> Answer {
        instance
            .as_organizer("GET", &path_of(project), &Value::Null)
            .await
    }

    async fn shortlisted(instance: &Instance, project: i64) -> Vec<String> {
        let listed = read(instance, project).await;
        assert_eq!(listed.status, StatusCode::OK, "{}", listed.text);
        listed
            .json
            .as_array()
            .unwrap()
            .iter()
            .map(|member| member["firstName"].as_str().unwrap().to_owned())
            .collect()
    }

    async fn deactivate(instance: &Instance, member: i64) {
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                member,
            )
            .await;
    }

    async fn cancel(instance: &Instance, gathering: i64) {
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                gathering,
            )
            .await;
    }

    fn started(instance: &Instance, path: String, body: Value) -> JoinHandle<StatusCode> {
        let state = api::testing::state(instance.pool.clone());
        let cookie = instance.cookie.clone();
        tokio::spawn(async move {
            invitations::testing::send(state, &cookie, "POST", &path, &body)
                .await
                .0
        })
    }

    async fn at_the_same_moment(
        instance: &Instance,
        project: i64,
        requests: [(String, Value); 2],
    ) -> Vec<StatusCode> {
        let mut holding = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.projects WHERE id = $1 FOR UPDATE")
            .bind(project)
            .execute(&mut *holding)
            .await
            .unwrap();
        let mut running = Vec::new();
        for (waiting, (path, body)) in (1..).zip(requests) {
            running.push(started(instance, path, body));
            until_requests_wait(&instance.pool, waiting).await;
        }
        holding.commit().await.unwrap();
        let mut statuses = Vec::new();
        for request in running {
            statuses.push(request.await.unwrap());
        }
        statuses
    }

    #[tokio::test]
    async fn the_list_is_sorted_by_last_name_and_marks_inactive_members() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        instance
            .execute(
                "UPDATE roster.members SET last_name = 'Adler' WHERE id = $1",
                mia,
            )
            .await;
        change(&instance, project, &[mia, ben], &[]).await;
        deactivate(&instance, mia).await;
        assert_eq!(
            read(&instance, project).await.json,
            json!([
                { "memberId": mia, "firstName": "Mia", "lastName": "Adler", "sectionId": null, "active": false, "takenOffEverywhere": false },
                { "memberId": ben, "firstName": "Ben", "lastName": "Tester", "sectionId": null, "active": true, "takenOffEverywhere": false },
            ])
        );
        change(&instance, project, &[], &[mia]).await;
        assert_eq!(shortlisted(&instance, project).await, ["Ben"]);
    }

    async fn taken_off_everywhere(instance: &Instance, project: i64) -> Vec<bool> {
        let listed = read(instance, project).await;
        let listed = listed.json.as_array().unwrap().clone();
        listed
            .iter()
            .map(|member| member["takenOffEverywhere"].as_bool().unwrap())
            .collect()
    }

    async fn taken_off(instance: &Instance, gathering: i64, member: i64) {
        instance.invitation_link(gathering, member).await;
        instance.take_out(gathering, member).await;
    }

    #[tokio::test]
    async fn a_member_taken_off_every_upcoming_gathering_is_marked_until_a_new_one() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, -9, -8).await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let concert = instance.gathering_in(project, 8, 9).await;
        let ben = instance.member("Ben").await;
        let mia = instance.member("Mia").await;
        change(&instance, project, &[ben, mia], &[]).await;
        for (gathering, member) in [(probe, mia), (concert, mia), (probe, ben)] {
            taken_off(&instance, gathering, member).await;
        }
        assert_eq!(shortlisted(&instance, project).await, ["Ben", "Mia"]);
        assert_eq!(
            taken_off_everywhere(&instance, project).await,
            [false, true]
        );
        instance.gathering_in(project, 11, 12).await;
        assert_eq!(
            taken_off_everywhere(&instance, project).await,
            [false, false]
        );
    }

    #[tokio::test]
    async fn nobody_is_marked_while_no_gathering_could_be_named() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let mia = instance.member("Mia").await;
        change(&instance, project, &[mia], &[]).await;
        assert_eq!(taken_off_everywhere(&instance, project).await, [false]);
        let probe = instance.gathering_in(project, 5, 6).await;
        taken_off(&instance, probe, mia).await;
        assert_eq!(taken_off_everywhere(&instance, project).await, [true]);
        cancel(&instance, probe).await;
        assert_eq!(taken_off_everywhere(&instance, project).await, [false]);
    }

    #[tokio::test]
    async fn neither_a_missing_session_nor_a_personal_link_opens_the_shortlist() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let mia = instance.member("Mia").await;
        let pia = instance.member("Pia").await;
        change(&instance, project, &[mia], &[]).await;
        let secret = create(&instance.pool, project, pia).await;
        let body = json!({ "removedMemberIds": [mia] });
        for method in ["GET", "POST"] {
            let without_session = Request::builder()
                .method(method)
                .uri(path_of(project))
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(body.to_string()))
                .unwrap();
            let refused = instance.request(without_session).await;
            assert_eq!(refused.status, StatusCode::UNAUTHORIZED, "{method}");
            let refused = instance
                .with_secret(method, &path_of(project), &secret, &body)
                .await;
            assert_eq!(refused.status, StatusCode::UNAUTHORIZED, "{method}");
        }
        assert_eq!(shortlisted(&instance, project).await, ["Mia"]);
    }

    #[tokio::test]
    async fn an_unknown_project_is_not_found() {
        let instance = instance().await;
        let mia = instance.member("Mia").await;
        let body = json!({ "memberIds": [mia] });
        for method in ["GET", "POST"] {
            let answer = instance.as_organizer(method, &path_of(999), &body).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method}");
        }
    }

    #[tokio::test]
    async fn a_shortlisted_member_stands_nowhere_also_at_a_new_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        change(&instance, project, &[mia], &[]).await;
        let created = instance
            .as_organizer("POST", "/api/gatherings", &gathering_with(8, 9, &[project]))
            .await;
        assert_eq!(created.status, StatusCode::CREATED, "{}", created.text);
        for gathering in [probe, created.json["id"].as_i64().unwrap()] {
            assert_eq!(instance.standing(gathering, mia).await, None);
        }
        for list in ["line-up", "asked"] {
            let path = format!("/api/projects/{project}/{list}");
            let listed = instance.as_organizer("GET", &path, &Value::Null).await;
            assert_eq!(listed.json, json!([]), "{list}");
        }
        assert_eq!(instance.mails().await, 0);
        assert_eq!(shortlisted(&instance, project).await, ["Mia"]);
    }

    #[tokio::test]
    async fn a_save_changes_only_the_members_it_names() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let anton = instance.member("Anton").await;
        let pia = instance.member("Pia").await;
        let theo = instance.member("Theo").await;
        change(&instance, project, &[anton], &[]).await;
        change(&instance, project, &[pia], &[]).await;
        change(&instance, project, &[theo], &[anton]).await;
        assert_eq!(shortlisted(&instance, project).await, ["Pia", "Theo"]);
        change(&instance, project, &[pia, anton], &[pia, anton]).await;
        assert_eq!(shortlisted(&instance, project).await, ["Pia", "Theo"]);
    }

    #[tokio::test]
    async fn members_who_cannot_be_shortlisted_are_left_out() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let pia = instance.member("Pia").await;
        let dora = instance.member("Dora").await;
        let mia = instance.member("Mia").await;
        let clara = instance.member("Clara").await;
        deactivate(&instance, dora).await;
        instance.add(project, &[clara]).await;
        instance.invite(project, &[mia]).await;
        change(&instance, project, &[pia, dora, mia, clara, 999], &[]).await;
        assert_eq!(shortlisted(&instance, project).await, ["Pia"]);
        assert!(instance.asked(project, mia).await);
        assert_eq!(instance.line_up(project).await, [clara]);
    }

    #[tokio::test]
    async fn two_organizers_add_the_same_member_at_the_same_moment() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let pia = instance.member("Pia").await;
        let request = || (path_of(project), json!({ "memberIds": [pia] }));
        let statuses = at_the_same_moment(&instance, project, [request(), request()]).await;
        assert_eq!(statuses, [StatusCode::NO_CONTENT; 2]);
        assert_eq!(shortlisted(&instance, project).await, ["Pia"]);
    }

    #[tokio::test]
    async fn an_invitation_at_the_same_moment_wins_in_either_order() {
        for invitation_first in [true, false] {
            let instance = instance().await;
            let project = instance.project("Weihnachtsoratorium").await;
            instance.gathering_in(project, 5, 6).await;
            let mia = instance.member("Mia").await;
            let body = json!({ "memberIds": [mia] });
            let invitation = format!("/api/projects/{project}/invitations");
            let mut requests = [(invitation, body.clone()), (path_of(project), body)];
            if !invitation_first {
                requests.reverse();
            }
            let statuses = at_the_same_moment(&instance, project, requests).await;
            assert!(
                statuses.iter().all(StatusCode::is_success),
                "invitation first: {invitation_first}, {statuses:?}"
            );
            assert!(instance.asked(project, mia).await);
            assert_eq!(shortlisted(&instance, project).await, [""; 0]);
        }
    }

    #[tokio::test]
    async fn an_invitation_ends_the_state_only_for_its_member_and_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        change(&instance, project, &[mia, ben], &[]).await;
        change(&instance, passion, &[mia], &[]).await;
        instance.invite(project, &[mia]).await;
        assert!(instance.asked(project, mia).await);
        assert_eq!(shortlisted(&instance, project).await, ["Ben"]);
        assert_eq!(shortlisted(&instance, passion).await, ["Mia"]);

        let asked = format!("/api/projects/{project}/asked/{mia}");
        let stopped = instance.as_organizer("DELETE", &asked, &Value::Null).await;
        assert_eq!(stopped.status, StatusCode::NO_CONTENT, "{}", stopped.text);
        assert_eq!(shortlisted(&instance, project).await, ["Ben"]);
        change(&instance, project, &[mia], &[]).await;
        assert_eq!(shortlisted(&instance, project).await, ["Ben", "Mia"]);
    }

    #[tokio::test]
    async fn a_member_whom_the_invitation_skips_stays() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        change(&instance, project, &[mia], &[]).await;
        instance.invitation_link(probe, mia).await;
        instance.take_out(probe, mia).await;
        instance.invite(project, &[mia]).await;
        assert_eq!(instance.mails().await, 0);
        assert!(!instance.has_link_row(project, mia).await);
        assert_eq!(shortlisted(&instance, project).await, ["Mia"]);
    }

    #[tokio::test]
    async fn joining_the_line_up_ends_the_state_and_leaving_it_brings_nothing_back() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        change(&instance, project, &[clara], &[]).await;
        instance.add(project, &[clara]).await;
        assert_eq!(shortlisted(&instance, project).await, [""; 0]);
        let removal = json!({ "removedMemberIds": [clara] });
        let path = format!("/api/projects/{project}/line-up");
        instance.as_organizer("POST", &path, &removal).await;
        assert_eq!(shortlisted(&instance, project).await, [""; 0]);
        change(&instance, project, &[clara], &[]).await;
        assert_eq!(shortlisted(&instance, project).await, ["Clara"]);
    }

    #[tokio::test]
    async fn a_joining_gathering_ends_the_state_of_its_invited_members() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = invitations::testing::gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let jakob = instance.member("Jakob").await;
        let mia = instance.member("Mia").await;
        change(&instance, project, &[clara, jakob, mia], &[]).await;
        for (member, answer) in [(clara, Some(no(""))), (jakob, None), (mia, Some(yes()))] {
            let secret = instance.invitation_link(advent, member).await;
            if let Some(answer) = answer {
                instance.respond(&secret, &answer).await;
            }
        }
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert!(instance.asked(project, clara).await);
        assert!(instance.asked(project, jakob).await);
        assert_eq!(instance.line_up(project).await, [mia]);
        assert_eq!(shortlisted(&instance, project).await, [""; 0]);
    }

    #[tokio::test]
    async fn an_answer_that_joins_the_line_up_ends_the_state() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        change(&instance, project, &[mia], &[]).await;
        let secret = create(&instance.pool, project, mia).await;
        let answered = instance.answer(&secret, probe, &yes()).await;
        assert_eq!(answered.status, StatusCode::OK, "{}", answered.text);
        assert_eq!(instance.line_up(project).await, [mia]);
        assert_eq!(shortlisted(&instance, project).await, [""; 0]);
    }

    #[tokio::test]
    async fn a_deleted_member_leaves_every_shortlist() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        change(&instance, project, &[mia, ben], &[]).await;
        change(&instance, passion, &[mia], &[]).await;
        let path = format!("/api/members/{mia}");
        let deleted = instance.as_organizer("DELETE", &path, &Value::Null).await;
        assert_eq!(deleted.status, StatusCode::NO_CONTENT, "{}", deleted.text);
        assert_eq!(shortlisted(&instance, project).await, ["Ben"]);
        assert_eq!(shortlisted(&instance, passion).await, [""; 0]);
    }
}
