use access_adapters::{ExportedOrganizer, SignedIn, failed};
use axum::Json;
use axum::extract::{Path, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use delivery_adapters::ExportedMail;
use participation_adapters::{ExportedParticipation, Wiring};
use roster_adapters::ExportedMember;
use serde::Serialize;
use use_case::{Failure, Transactions};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::action;

use crate::api::AppState;

/// Everything Adunata stores about one member, without hashes of secrets and without the text of a mail.
#[derive(Serialize, ToSchema)]
struct MemberExport {
    member: ExportedMember,
    #[serde(flatten)]
    participation: ExportedParticipation,
    /// Every stored mail to the member, by the time it was queued.
    mails: Vec<ExportedMail>,
    organizer: ExportedOrganizer,
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new().routes(routes!(export_member))
}

async fn export_of(
    state: &AppState,
    organizer: &access_application::Organizer,
    id: i64,
) -> Result<Option<MemberExport>, Failure> {
    let snapshots = state.snapshots();
    let mut snapshot = snapshots.begin().await?;
    let Some(member) = roster_application::record_of_member_in(
        &roster_adapters::Tables,
        &mut *snapshot,
        &roster_application::OrganizerProof::issued_by_access(),
        roster_application::MemberId(id),
    )
    .await?
    else {
        return Ok(None);
    };
    let participation = participation_application::record_of_member_in(
        &participation_adapters::Tables,
        &state.suppliers(),
        &state.instance(),
        &mut *snapshot,
        &participation_application::OrganizerProof::issued_by_access(),
        participation_application::MemberId(id),
    )
    .await?;
    let mails = delivery_application::records_of_member_in(
        &delivery_adapters::Tables,
        &mut *snapshot,
        delivery_application::MemberId(id),
    )
    .await?;
    let access = access_application::record_of_member_in(
        &access_adapters::Tables,
        &mut *snapshot,
        organizer,
        access_application::MemberId(id),
    )
    .await?;
    snapshots.commit(snapshot).await?;
    Ok(Some(MemberExport {
        member: member.into(),
        participation: participation.into(),
        mails: mails.into_iter().map(ExportedMail::from).collect(),
        organizer: access.into(),
    }))
}

#[utoipa::path(
    get,
    path = "/api/members/{id}/export",
    params(("id" = i64, Path, description = "Id of the member")),
    responses(
        (status = 200, description = "The stored data of the member as JSON file", body = MemberExport),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such member"),
    )
)]
async fn export_member(
    SignedIn(organizer): SignedIn,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    let response = match export_of(&state, &organizer, id).await {
        Ok(Some(export)) => {
            let file = format!("attachment; filename=\"member-{id}.json\"");
            ([(header::CONTENT_DISPOSITION, file)], Json(export)).into_response()
        }
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(failure) => failed(failure),
    };
    action("export the data of a member", response)
}

#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::Request;
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tower::ServiceExt;

    use super::*;
    use crate::access::testing::make_organizer;
    use crate::api;
    use crate::database::testing::until_requests_wait;
    use crate::project_links::testing::{Answer, Instance, instance, no};
    use crate::roster::Receivers;

    const MEMBER: i64 = 1200;

    const ROWS_THAT_FILL_EVERY_COLUMN: &str = include_str!("member_export/every_column.sql");

    async fn store_member_with_every_column(pool: &PgPool) {
        sqlx::raw_sql(ROWS_THAT_FILL_EVERY_COLUMN)
            .execute(pool)
            .await
            .unwrap();
    }

    async fn answer_to_export(instance: &Instance, id: i64) -> Answer {
        let path = format!("/api/members/{id}/export");
        instance.as_organizer("GET", &path, &Value::Null).await
    }

    async fn export(instance: &Instance, id: i64) -> Value {
        let answer = answer_to_export(instance, id).await;
        assert_eq!(answer.status, StatusCode::OK, "{}", answer.text);
        answer.json
    }

    async fn invite(instance: &Instance, gathering: i64, members: &[i64]) {
        let path = format!("/api/gatherings/{gathering}/invitations");
        let invited = instance
            .as_organizer("POST", &path, &json!({ "memberIds": members }))
            .await;
        assert_eq!(invited.status, StatusCode::CREATED, "{}", invited.text);
    }

    fn finished_mail(state: &str, about: &Value, attempts: i32, times: [&str; 3]) -> Value {
        let [queued, planned, finished] = times;
        let at_end = |wanted| {
            if state == wanted {
                json!(finished)
            } else {
                Value::Null
            }
        };
        json!({
            "state": state, "about": about, "queuedAt": queued, "attempts": attempts,
            "plannedAttemptAt": planned, "sentAt": at_end("sent"), "failedAt": at_end("failed"),
            "linkExpiresAt": null, "recipientName": null, "recipientAddress": null,
            "subject": null, "calendar": null,
        })
    }

    #[tokio::test]
    async fn the_file_holds_every_stored_row_of_the_member() {
        let instance = instance().await;
        store_member_with_every_column(&instance.pool).await;
        let rehearsal = json!({ "id": 300, "title": "Rehearsal weekend", "firstDay": "2027-03-14", "lastDay": "2027-03-16" });
        let concert = json!({ "id": 301, "title": "Concert", "firstDay": "2020-05-01", "lastDay": "2020-05-02" });
        let mut sign_in_mail = finished_mail(
            "sent",
            &json!("sign-in/1200"),
            1,
            [
                "2027-01-01T08:00:00Z",
                "2027-01-01T08:00:00Z",
                "2027-01-01T08:00:10Z",
            ],
        );
        sign_in_mail["linkExpiresAt"] = json!("2027-01-01T08:15:00Z");

        let expected = json!({
            "member": {
                "id": MEMBER, "firstName": "Anna", "lastName": "Bergmann", "mail": "anna@example.org",
                "language": "de", "active": true, "section": { "id": 100, "name": "Alto" },
                "sheetMusicForm": "digital",
                "createdAt": "2026-01-05T09:00:00Z",
            },
            "invitations": [
                {
                    "id": 501, "gathering": concert, "createdAt": "2020-03-01T10:00:00Z",
                    "notified": false, "takenOut": "lineUp", "linkStored": false,
                    "response": {
                        "status": "accepted", "arrival": null, "departure": null, "beds": "none",
                        "bedCount": null, "car": "ride", "freeSeats": null, "comment": null,
                        "changedAt": "2020-03-02T10:00:00Z", "changedBy": "organizer",
                    },
                },
                {
                    "id": 500, "gathering": rehearsal, "createdAt": "2027-02-01T10:00:00Z",
                    "notified": true, "takenOut": null, "linkStored": true,
                    "response": {
                        "status": "accepted", "arrival": "2027-03-14T18:00", "departure": "2027-03-16T15:00",
                        "beds": "need", "bedCount": 2, "car": "drive", "freeSeats": 3,
                        "comment": "Late on Friday", "changedAt": "2027-02-20T08:30:00Z",
                        "changedBy": "member",
                    },
                },
            ],
            "projects": [
                {
                    "project": { "id": 400, "name": "Passion" },
                    "shortlisted": false,
                    "inLineUp": false,
                    "link": {
                        "asked": true, "linkStored": true, "createdAt": "2027-01-10T10:00:00Z",
                        "declines": [{ "gathering": rehearsal, "comment": "On holiday", "changedAt": "2027-01-11T10:00:00Z" }],
                        "gatheringsNamedInMail": [rehearsal],
                        "gatheringsWithOldLink": [concert],
                    },
                },
                { "project": { "id": 401, "name": "Requiem" }, "shortlisted": false, "inLineUp": true, "link": null },
                { "project": { "id": 402, "name": "Vespers" }, "shortlisted": true, "inLineUp": false, "link": null },
            ],
            "changesToHear": [{
                "gathering": rehearsal,
                "heard": {
                    "firstDay": "2027-03-07", "lastDay": "2027-03-09",
                    "start": { "time": "18:00", "timeZone": "Europe/Berlin" },
                    "end": { "time": "13:00", "timeZone": "Europe/Lisbon" },
                    "daysProbable": true,
                    "places": ["Community hall"],
                    "placesProbable": true,
                },
                "mailWaits": true,
            }],
            "mails": [
                sign_in_mail,
                finished_mail("sent", &json!("project/400"), 2, ["2027-01-10T10:00:00Z", "2027-01-10T10:01:00Z", "2027-01-10T10:01:05Z"]),
                finished_mail("failed", &json!("invitation/501"), 9, ["2027-01-11T10:00:00Z", "2027-01-12T10:00:00Z", "2027-01-12T10:00:05Z"]),
                {
                    "state": "waiting", "about": "invitation/500", "queuedAt": "2027-02-01T10:00:00Z",
                    "attempts": 0, "plannedAttemptAt": "2027-02-01T10:00:00Z", "sentAt": null,
                    "failedAt": null, "linkExpiresAt": null, "recipientName": "Anna Bergmann",
                    "recipientAddress": "anna@example.org", "subject": "Invitation",
                    "calendar": "BEGIN:VCALENDAR",
                },
            ],
            "organizer": {
                "role": true,
                "signInLinks": [{ "createdAt": "2027-01-01T08:00:00Z", "expiresAt": "2027-01-01T08:15:00Z", "usedAt": "2027-01-01T08:05:00Z" }],
                "sessions": [{ "expiresAt": "2027-01-15T08:05:00Z" }],
            },
        });
        assert_eq!(export(&instance, MEMBER).await, expected);
    }

    #[tokio::test]
    async fn the_answer_is_a_json_file_named_after_the_id() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let request = Request::get(format!("/api/members/{anna}/export"))
            .header(header::COOKIE, &instance.cookie)
            .body(Body::empty())
            .unwrap();
        let response = api::router(api::testing::state(instance.pool.clone()))
            .oneshot(request)
            .await
            .unwrap();
        assert_eq!(response.headers()[header::CONTENT_TYPE], "application/json");
        assert_eq!(
            response.headers()[header::CONTENT_DISPOSITION],
            format!("attachment; filename=\"member-{anna}.json\"")
        );
    }

    #[tokio::test]
    async fn a_member_without_further_data_has_empty_lists_and_no_section() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let file = export(&instance, anna).await;
        assert_eq!(file["member"].get("section"), Some(&Value::Null));
        assert_eq!(file["member"].get("sheetMusicForm"), Some(&Value::Null));
        for list in ["invitations", "projects", "mails"] {
            assert_eq!(file[list], json!([]), "{list}");
        }
        assert_eq!(
            file["organizer"],
            json!({ "role": false, "signInLinks": [], "sessions": [] })
        );
    }

    #[tokio::test]
    async fn a_sign_in_mail_names_its_member_unless_an_earlier_release_queued_it() {
        let instance = instance().await;
        let ada = make_organizer(&instance.pool, "ada@example.org", "Ada", "Tester", "de").await;
        let path = "/api/sign-in-requests";
        let mail = json!({ "mail": "ada@example.org" });
        let requested = instance.as_organizer("POST", path, &mail).await;
        assert_eq!(requested.status, StatusCode::ACCEPTED, "{}", requested.text);
        let file = export(&instance, ada).await;
        assert_eq!(file["mails"][0]["about"], format!("sign-in/{ada}"));

        sqlx::query("UPDATE delivery.messages SET reference = NULL")
            .execute(&instance.pool)
            .await
            .unwrap();
        let file = export(&instance, ada).await;
        assert_eq!(file["mails"][0].get("about"), Some(&Value::Null));
        assert!(file["mails"][0]["linkExpiresAt"].is_string());
    }

    #[tokio::test]
    async fn an_inactive_member_is_exported_with_the_past() {
        let instance = instance().await;
        store_member_with_every_column(&instance.pool).await;
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                MEMBER,
            )
            .await;
        let file = export(&instance, MEMBER).await;
        assert_eq!(file["member"]["active"], false);
        assert_eq!(file["invitations"][0]["gathering"]["title"], "Concert");
        assert_eq!(file["invitations"][0]["response"]["status"], "accepted");
    }

    #[tokio::test]
    async fn an_unknown_member_has_no_file() {
        let instance = instance().await;
        let answer = answer_to_export(&instance, 9999).await;
        assert_eq!(answer.status, StatusCode::NOT_FOUND);
        assert_eq!(answer.text, "");
    }

    #[tokio::test]
    async fn neither_a_missing_session_nor_a_personal_link_opens_the_export() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let project = instance.project("Passion").await;
        let gathering = instance.gathering_in(project, 10, 12).await;
        let to_gathering = instance.invitation_link(gathering, anna).await;
        let to_project = crate::project_links::testing::create(&instance.pool, project, anna).await;
        for (page, secret) in [
            ("/api/invitation", &to_gathering),
            ("/api/project", &to_project),
        ] {
            let opened = instance
                .with_secret("GET", page, secret, &Value::Null)
                .await;
            assert_eq!(opened.status, StatusCode::OK, "{page}");
        }

        let path = format!("/api/members/{anna}/export");
        let without = Request::get(&path).body(Body::empty()).unwrap();
        let refused = [
            instance.request(without).await,
            instance
                .with_secret("GET", &path, &to_gathering, &Value::Null)
                .await,
            instance
                .with_secret("GET", &path, &to_project, &Value::Null)
                .await,
        ];
        for answer in refused {
            assert_eq!(answer.status, StatusCode::UNAUTHORIZED);
            assert_eq!(answer.text, "");
        }
    }

    #[tokio::test]
    async fn data_of_another_member_stays_out() {
        let instance = instance().await;
        let (anna, ben) = (instance.member("Anna").await, instance.member("Ben").await);
        let project = instance.project("Passion").await;
        let shared = instance.gathering_in(project, 10, 12).await;
        instance.add(project, &[anna, ben]).await;
        for (member, comment) in [(anna, "I bring cake"), (ben, "I bring tea")] {
            let secret = instance.invitation_link(shared, member).await;
            instance.respond(&secret, &no(comment)).await;
        }
        let other = crate::invitations::testing::gathering(&instance.pool, "Concert", 20, 21).await;
        invite(&instance, other, &[anna, ben]).await;

        let file = export(&instance, anna).await;
        assert_eq!(
            file["invitations"][0]["response"]["comment"],
            "I bring cake"
        );
        assert_eq!(file["projects"][0]["inLineUp"], true);
        assert_eq!(file["mails"][0]["state"], "waiting");
        let text = file.to_string();
        for of_ben in ["Ben", "ben@example.org", "I bring tea"] {
            assert!(!text.contains(of_ben), "{of_ben} is in {text}");
        }
    }

    #[tokio::test]
    async fn a_member_who_is_asked_no_longer_keeps_the_record_of_the_project() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let project = instance.project("Passion").await;
        let gathering = instance.gathering_in(project, 10, 12).await;
        instance.invite(project, &[anna]).await;
        let secret = instance.outbox().await[0].secret();
        let declined = instance.answer(&secret, gathering, &no("On holiday")).await;
        assert_eq!(declined.status, StatusCode::OK, "{}", declined.text);

        let asked = &export(&instance, anna).await["projects"][0];
        assert_eq!(asked["inLineUp"], false);
        assert_eq!(asked["link"]["asked"], true);
        assert_eq!(asked["link"]["linkStored"], true);
        assert_eq!(asked["link"]["declines"][0]["comment"], "On holiday");
        assert_eq!(asked["link"]["gatheringsNamedInMail"][0]["id"], gathering);

        let path = format!("/api/projects/{project}/asked/{anna}");
        let stopped = instance.as_organizer("DELETE", &path, &Value::Null).await;
        assert_eq!(stopped.status, StatusCode::NO_CONTENT, "{}", stopped.text);
        let kept = &export(&instance, anna).await["projects"][0];
        assert_eq!(kept["inLineUp"], false);
        assert_eq!(kept["link"]["asked"], false);
        assert_eq!(kept["link"]["linkStored"], false);
        assert_eq!(kept["link"]["createdAt"], asked["link"]["createdAt"]);
    }

    #[tokio::test]
    async fn a_member_removed_from_the_line_up_keeps_the_record_of_the_project() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 10, 12).await;
        instance.add(project, &[anna]).await;
        crate::project_links::testing::create(&instance.pool, project, anna).await;

        let path = format!("/api/projects/{project}/line-up");
        let removal = json!({ "removedMemberIds": [anna] });
        let removed = instance.as_organizer("POST", &path, &removal).await;
        assert_eq!(removed.status, StatusCode::CREATED, "{}", removed.text);
        let kept = &export(&instance, anna).await["projects"][0];
        assert_eq!(kept["inLineUp"], false);
        assert_eq!(kept["link"]["linkStored"], false);
    }

    #[tokio::test]
    async fn an_invitation_without_a_mail_is_exported_also_after_the_member_was_taken_out() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let project = instance.project("Passion").await;
        let gathering = instance.gathering_in(project, 10, 12).await;
        instance.add(project, &[anna]).await;
        let invited = &export(&instance, anna).await["invitations"][0];
        assert_eq!(invited["notified"], false);
        assert_eq!(invited["linkStored"], false);
        assert_eq!(invited.get("response"), Some(&Value::Null));
        assert_eq!(invited.get("takenOut"), Some(&Value::Null));

        for (path, change) in [
            (
                format!("/api/gatherings/{gathering}/line-up"),
                json!({ "takeOff": [invited["id"]] }),
            ),
            (
                format!("/api/projects/{project}/line-up"),
                json!({ "removedMemberIds": [anna] }),
            ),
        ] {
            let changed = instance.as_organizer("POST", &path, &change).await;
            assert!(changed.status.is_success(), "{path}: {}", changed.text);
        }
        let taken_out = &export(&instance, anna).await["invitations"][0];
        assert_eq!(taken_out["id"], invited["id"]);
        assert_eq!(taken_out["takenOut"], "gathering");
    }

    async fn notations_of_stored_hashes(pool: &PgPool) -> Vec<String> {
        let hashes: Vec<Vec<u8>> = sqlx::query_scalar("SELECT secret_hash FROM participation.invitations WHERE secret_hash IS NOT NULL UNION ALL SELECT secret_hash FROM participation.project_links WHERE secret_hash IS NOT NULL UNION ALL SELECT secret_hash FROM access.sign_in_links UNION ALL SELECT secret_hash FROM access.sessions")
            .fetch_all(pool)
            .await
            .unwrap();
        assert_eq!(hashes.len(), 4);
        let mut notations = Vec::new();
        for hash in hashes {
            let (hex, base64): (String, String) =
                sqlx::query_as("SELECT encode($1, 'hex'), rtrim(encode($1, 'base64'), '=')")
                    .bind(&hash)
                    .fetch_one(pool)
                    .await
                    .unwrap();
            notations.push(hex.to_uppercase());
            notations.push(hex);
            notations.push(base64.replace('+', "-").replace('/', "_"));
            notations.push(base64);
            notations.push(json!(hash).to_string());
        }
        notations
    }

    #[tokio::test]
    async fn neither_a_secret_nor_a_hash_nor_the_content_of_a_waiting_mail_leaves() {
        let instance = instance().await;
        let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM access.organizers")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 10, 12).await;
        instance.invite(project, &[organizer]).await;
        let concert =
            crate::invitations::testing::gathering(&instance.pool, "Concert", 20, 21).await;
        invite(&instance, concert, &[organizer]).await;
        let sign_in = json!({ "mail": "root@example.org" });
        instance
            .as_organizer("POST", "/api/sign-in-requests", &sign_in)
            .await;
        instance
            .execute("UPDATE delivery.messages SET text_body = text_body || ' last words in plain text', html_body = html_body || ' last words in HTML' WHERE member_id = $1", organizer)
            .await;
        let secrets: Vec<String> = instance
            .outbox()
            .await
            .iter()
            .map(|mail| {
                let (_, link) = mail.text_body.split_once('#').unwrap();
                link[..64].to_owned()
            })
            .collect();
        assert_eq!(secrets.len(), 3);

        let file = export(&instance, organizer).await;
        let mails = file["mails"].as_array().unwrap();
        assert_eq!(mails.len(), 3);
        assert!(mails.iter().all(|mail| mail["state"] == "waiting"));
        let text = answer_to_export(&instance, organizer).await.text;
        let hashes = notations_of_stored_hashes(&instance.pool).await;
        for secret in secrets.iter().chain(&hashes) {
            assert!(!text.contains(secret), "{secret} is in {text}");
        }
        assert!(!text.contains("last words"), "{text}");
    }

    #[tokio::test]
    async fn a_deletion_during_the_export_leaves_the_file_whole() {
        let instance = instance().await;
        store_member_with_every_column(&instance.pool).await;
        let mut deletion = instance.pool.begin().await.unwrap();
        sqlx::query("LOCK TABLE participation.invitations IN ACCESS EXCLUSIVE MODE")
            .execute(&mut *deletion)
            .await
            .unwrap();
        let (file, ()) = tokio::join!(export(&instance, MEMBER), async {
            until_requests_wait(&instance.pool, 1).await;
            roster_application::delete_member_in(
                &roster_adapters::Tables,
                &Receivers::new(api::testing::settings()),
                &mut *deletion,
                &roster_application::OrganizerProof::issued_by_access(),
                roster_application::MemberId(MEMBER),
            )
            .await
            .unwrap()
            .unwrap();
            deletion.commit().await.unwrap();
        });
        assert_eq!(file["invitations"].as_array().unwrap().len(), 2);
        assert_eq!(file["projects"].as_array().unwrap().len(), 3);
        assert_eq!(file["mails"].as_array().unwrap().len(), 4);
        assert_eq!(file["organizer"]["role"], true);
        for list in ["signInLinks", "sessions"] {
            let kept = file["organizer"][list].as_array().unwrap();
            assert_eq!(kept.len(), 1, "{list}");
        }
        assert_eq!(
            answer_to_export(&instance, MEMBER).await.status,
            StatusCode::NOT_FOUND
        );
    }

    mod own_schema {
        use std::collections::BTreeSet;

        use super::*;

        const EXPORTED: [(&str, &str); 62] = [
            ("roster.members.id", "/member/id"),
            ("roster.members.first_name", "/member/firstName"),
            ("roster.members.last_name", "/member/lastName"),
            ("roster.members.mail", "/member/mail"),
            ("roster.members.language", "/member/language"),
            ("roster.members.active", "/member/active"),
            ("roster.members.created_at", "/member/createdAt"),
            ("roster.members.section_id", "/member/section/id"),
            ("roster.members.sheet_music_form", "/member/sheetMusicForm"),
            ("participation.invitations.id", "/invitations/1/id"),
            (
                "participation.invitations.gathering_id",
                "/invitations/1/gathering/id",
            ),
            (
                "participation.invitations.created_at",
                "/invitations/1/createdAt",
            ),
            (
                "participation.invitations.notified",
                "/invitations/1/notified",
            ),
            (
                "participation.invitations.taken_out",
                "/invitations/0/takenOut",
            ),
            (
                "participation.responses.status",
                "/invitations/1/response/status",
            ),
            (
                "participation.responses.arrival",
                "/invitations/1/response/arrival",
            ),
            (
                "participation.responses.departure",
                "/invitations/1/response/departure",
            ),
            (
                "participation.responses.beds",
                "/invitations/1/response/beds",
            ),
            (
                "participation.responses.bed_count",
                "/invitations/1/response/bedCount",
            ),
            ("participation.responses.car", "/invitations/1/response/car"),
            (
                "participation.responses.free_seats",
                "/invitations/1/response/freeSeats",
            ),
            (
                "participation.responses.needs_ride",
                "/invitations/0/response/car",
            ),
            (
                "participation.responses.comment",
                "/invitations/1/response/comment",
            ),
            (
                "participation.responses.changed_by",
                "/invitations/1/response/changedBy",
            ),
            (
                "participation.responses.changed_at",
                "/invitations/1/response/changedAt",
            ),
            (
                "participation.line_ups.project_id",
                "/projects/1/project/id",
            ),
            (
                "participation.shortlists.project_id",
                "/projects/2/project/id",
            ),
            (
                "participation.project_links.project_id",
                "/projects/0/project/id",
            ),
            (
                "participation.project_links.asked",
                "/projects/0/link/asked",
            ),
            (
                "participation.project_links.created_at",
                "/projects/0/link/createdAt",
            ),
            (
                "participation.asked_declines.gathering_id",
                "/projects/0/link/declines/0/gathering/id",
            ),
            (
                "participation.asked_declines.comment",
                "/projects/0/link/declines/0/comment",
            ),
            (
                "participation.asked_declines.changed_at",
                "/projects/0/link/declines/0/changedAt",
            ),
            (
                "participation.project_mail_gatherings.gathering_id",
                "/projects/0/link/gatheringsNamedInMail/0/id",
            ),
            (
                "participation.project_link_old_links.gathering_id",
                "/projects/0/link/gatheringsWithOldLink/0/id",
            ),
            ("access.organizers.member_id", "/organizer/role"),
            (
                "access.sign_in_links.created_at",
                "/organizer/signInLinks/0/createdAt",
            ),
            (
                "access.sign_in_links.expires_at",
                "/organizer/signInLinks/0/expiresAt",
            ),
            (
                "access.sign_in_links.used_at",
                "/organizer/signInLinks/0/usedAt",
            ),
            (
                "access.sessions.expires_at",
                "/organizer/sessions/0/expiresAt",
            ),
            ("delivery.messages.reference", "/mails/3/about"),
            ("delivery.messages.recipient", "/mails/3/recipientAddress"),
            ("delivery.messages.recipient_name", "/mails/3/recipientName"),
            ("delivery.messages.subject", "/mails/3/subject"),
            ("delivery.messages.calendar", "/mails/3/calendar"),
            ("delivery.messages.attempts", "/mails/3/attempts"),
            (
                "delivery.messages.next_attempt_at",
                "/mails/3/plannedAttemptAt",
            ),
            ("delivery.messages.created_at", "/mails/3/queuedAt"),
            ("delivery.messages.expires_at", "/mails/0/linkExpiresAt"),
            ("delivery.messages.sent_at", "/mails/0/sentAt"),
            ("delivery.messages.failed_at", "/mails/2/failedAt"),
            (
                "participation.heard_schedules.gathering_id",
                "/changesToHear/0/gathering/id",
            ),
            (
                "participation.heard_schedules.first_day",
                "/changesToHear/0/heard/firstDay",
            ),
            (
                "participation.heard_schedules.last_day",
                "/changesToHear/0/heard/lastDay",
            ),
            (
                "participation.heard_schedules.start_time",
                "/changesToHear/0/heard/start/time",
            ),
            (
                "participation.heard_schedules.start_zone",
                "/changesToHear/0/heard/start/timeZone",
            ),
            (
                "participation.heard_schedules.end_time",
                "/changesToHear/0/heard/end/time",
            ),
            (
                "participation.heard_schedules.end_zone",
                "/changesToHear/0/heard/end/timeZone",
            ),
            (
                "participation.heard_schedules.days_probable",
                "/changesToHear/0/heard/daysProbable",
            ),
            (
                "participation.heard_schedules.places",
                "/changesToHear/0/heard/places/0",
            ),
            (
                "participation.heard_schedules.places_probable",
                "/changesToHear/0/heard/placesProbable",
            ),
            (
                "participation.heard_schedules.mail_waits",
                "/changesToHear/0/mailWaits",
            ),
        ];

        const LEFT_OUT: [&str; 27] = [
            "participation.invitations.member_id",
            "participation.invitations.secret_hash",
            "participation.responses.invitation_id",
            "participation.line_ups.member_id",
            "participation.shortlists.member_id",
            "participation.project_links.member_id",
            "participation.project_links.secret_hash",
            "participation.asked_declines.project_id",
            "participation.asked_declines.member_id",
            "participation.project_mail_gatherings.project_id",
            "participation.project_mail_gatherings.member_id",
            "participation.project_mail_gatherings.in_newest_mail",
            "participation.project_link_old_links.project_id",
            "participation.project_link_old_links.member_id",
            "participation.project_link_old_links.secret_hash",
            "participation.project_link_old_links.link_hash",
            "participation.heard_schedules.member_id",
            "access.sign_in_links.id",
            "access.sign_in_links.member_id",
            "access.sign_in_links.secret_hash",
            "access.sessions.id",
            "access.sessions.member_id",
            "access.sessions.secret_hash",
            "delivery.messages.id",
            "delivery.messages.member_id",
            "delivery.messages.text_body",
            "delivery.messages.html_body",
        ];

        const COLUMNS_ABOUT_A_MEMBER: &str = "WITH RECURSIVE about(relation) AS (SELECT 'roster.members'::regclass::oid UNION SELECT conrelid FROM pg_constraint JOIN about ON confrelid = relation WHERE contype = 'f') SELECT nspname || '.' || relname || '.' || attname FROM about JOIN pg_class ON pg_class.oid = relation JOIN pg_namespace ON pg_namespace.oid = relnamespace JOIN pg_attribute ON attrelid = relation WHERE attnum > 0 AND NOT attisdropped";

        #[tokio::test]
        async fn every_column_about_a_member_is_in_the_file_or_left_out_on_purpose() {
            let instance = instance().await;
            store_member_with_every_column(&instance.pool).await;
            let stored: Vec<String> = sqlx::query_scalar(COLUMNS_ABOUT_A_MEMBER)
                .fetch_all(&instance.pool)
                .await
                .unwrap();
            let decided = EXPORTED.iter().map(|(column, _)| *column).chain(LEFT_OUT);
            assert_eq!(
                stored
                    .iter()
                    .map(String::as_str)
                    .collect::<BTreeSet<&str>>(),
                decided.collect::<BTreeSet<&str>>()
            );

            let file = export(&instance, MEMBER).await;
            for (column, place) in EXPORTED {
                let value = file.pointer(place).unwrap_or(&Value::Null);
                assert!(!value.is_null(), "{column} has no value at {place}");
            }
        }
    }
}
