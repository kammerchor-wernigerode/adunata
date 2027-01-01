#[cfg(test)]
mod tests {
    use crate::participation::testing::calendar_in;
    use delivery_application::{NewMessage, Reference};
    use participation_application::{
        ChangedParts, Gathering, GatheringId, HeardSchedule, HeardTime, HeardTimes, InvitationId,
        KeptAnswer, Mail, Member, MemberId, NamedProject, Phase, PlannedGathering, ProjectId,
        Revision, Schedule,
    };
    use sqlx::PgConnection;
    use time::macros::{date, datetime, time};
    use time::{Date, Time};

    use crate::api;
    use crate::participation::testing::suppliers;

    const ACCEPTED: Option<KeptAnswer> = Some(KeptAnswer {
        arrives_too_early: false,
        departs_too_late: false,
    });

    struct Change {
        now: PlannedGathering,
        heard: HeardSchedule,
        answer: Option<KeptAnswer>,
        with_button: bool,
        language: &'static str,
    }

    fn weekend(first_day: Date, last_day: Date, start: Time) -> HeardSchedule {
        let at = |time: Time| HeardTime {
            time,
            zone: "Europe/Berlin".to_owned(),
        };
        HeardSchedule {
            first_day,
            last_day,
            times: Some(HeardTimes {
                start: at(start),
                end: at(time!(13:00)),
            }),
            days_probable: false,
            places: vec!["Gemeindehaus Musterstadt".to_owned()],
            places_probable: false,
        }
    }

    fn before() -> HeardSchedule {
        weekend(date!(2027 - 03 - 12), date!(2027 - 03 - 14), time!(18:00))
    }

    fn moved() -> HeardSchedule {
        weekend(date!(2027 - 03 - 19), date!(2027 - 03 - 21), time!(17:00))
    }

    fn places(names: &[&str]) -> Vec<String> {
        names.iter().map(|&name| name.to_owned()).collect()
    }

    fn planned(schedule: &HeardSchedule) -> PlannedGathering {
        let gathering = PlannedGathering {
            gathering: Gathering {
                id: GatheringId(3),
                first_day: schedule.first_day,
                last_day: schedule.last_day,
                cancelled: false,
                phase: Phase::Open,
                projects: vec![],
            },
            times: None,
            days_probable: false,
            title: "Probenwochenende".to_owned(),
            places: vec![],
            places_probable: false,
            description: Some("Bring a stand".to_owned()),
            deadline_days: None,
            last_day_to_answer: None,
            deadline_passed: false,
            projects_by_name: vec![],
            cancelled_at: None,
            revision: Revision {
                created_at: datetime!(2027-01-04 10:00 UTC),
                changed_at: datetime!(2027-01-05 10:00 UTC),
                version: 2,
            },
        };
        gathering.as_heard(schedule, times_of(schedule))
    }

    fn times_of(schedule: &HeardSchedule) -> Option<participation_application::PlannedTimes> {
        Schedule::<PgConnection>::times_of(&suppliers(), schedule).unwrap()
    }

    fn change_to(now: &HeardSchedule) -> Change {
        Change {
            now: planned(now),
            heard: before(),
            answer: ACCEPTED,
            with_button: true,
            language: "en",
        }
    }

    impl Change {
        fn with_last_day_to_answer(mut self, day: Date, passed: bool) -> Self {
            self.now.last_day_to_answer = Some(day);
            self.now.deadline_passed = passed;
            if passed {
                self.now.gathering.phase = Phase::DeadlinePassed;
            }
            self
        }

        fn begun(mut self) -> Self {
            self.now.gathering.phase = Phase::Begun;
            self.without_button()
        }

        fn unanswered(self) -> Self {
            Self {
                answer: None,
                ..self
            }
        }

        fn without_button(self) -> Self {
            Self {
                with_button: false,
                ..self
            }
        }

        fn mail(&self) -> NewMessage {
            let member = Member {
                id: MemberId(7),
                first_name: "Anna".to_owned(),
                last_name: "Muster".to_owned(),
                mail: "anna@example.org".to_owned(),
                language: self.language.to_owned(),
                active: true,
                section: None,
                sheet_music_form: None,
            };
            let changed: ChangedParts = self
                .heard
                .changed_parts(&self.now.schedule())
                .expect("a change mail needs a change");
            let mail = Mail::Change {
                invitation: Some(InvitationId(11)),
                gathering: self.now.clone(),
                earlier: Box::new(self.now.as_heard(&self.heard, times_of(&self.heard))),
                changed,
                answer: self.answer,
                secret: self.with_button.then(|| "abc".to_owned()),
            };
            api::testing::settings().letters().message(&member, &mail)
        }

        fn text(&self) -> String {
            self.mail().text.replace('\u{a0}', " ")
        }
    }

    fn assert_paragraphs(text: &str, paragraphs: &[&str]) {
        let expected = paragraphs.join("\n\n");
        assert!(text.contains(&expected), "{expected}\nis not in\n{text}");
    }

    const LINK: &str = "https://adunata.example.org/invitation#abc";
    const PERSONAL: &str = "This link is personal. Please do not forward this mail, because it works without a password.";
    const ATTACHED: &str = "The attached file adds the gathering to your calendar.";

    #[test]
    fn german_mail_about_new_days_and_places() {
        let mut change = change_to(&HeardSchedule {
            places: places(&["Jugendherberge Musterstadt", "Stadtkirche Musterstadt"]),
            ..moved()
        });
        change.language = "de";
        change.now.projects_by_name = vec![NamedProject {
            id: ProjectId(1),
            name: "Weihnachtsoratorium 2027".to_owned(),
        }];
        let mail = change.mail();
        assert_eq!(
            mail.text.replace('\u{a0}', " "),
            [
                "Jugendherberge Musterstadt und Stadtkirche Musterstadt, März 2027",
                "Geändert: Probenwochenende",
                "Freitag, 19. März, 17:00 bis Sonntag, 21. März 2027, 13:00",
                "Teil des Projekts Weihnachtsoratorium 2027",
                "",
                "Hallo Anna,",
                "",
                "Termin und Ort haben sich geändert.",
                "",
                "Bisher: Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 13:00",
                "Bisher: Gemeindehaus Musterstadt",
                "",
                "Deine Antwort bleibt bestehen. Passt sie nicht mehr, ändere sie.",
                "",
                LINK,
                "",
                "Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort.",
                "",
                "Die angehängte Datei trägt das Treffen in deinen Kalender ein.",
                "",
            ]
            .join("\n")
        );
        assert!(mail.subject.starts_with("Geändert: Probenwochenende, Fr"));
        assert_eq!(mail.preheader, "Termin und Ort geändert.");
        assert_eq!(mail.reference, Some(Reference("invitation/11".to_owned())));
        assert_eq!(
            mail.calendar,
            Some(calendar_in("de", std::slice::from_ref(&change.now)))
        );
    }

    #[test]
    fn earlier_values_are_muted_lines_and_nothing_is_struck_through() {
        let html = change_to(&HeardSchedule {
            places: vec![],
            ..moved()
        })
        .mail()
        .html
        .replace('\u{a0}', " ");
        for value in [
            "Friday, March 12, 18:00 to Sunday, March 14, 2027, 13:00",
            "Gemeindehaus Musterstadt",
        ] {
            let line = delivery_application::muted(&format!("Previously: {value}"), "4px 0 0");
            assert!(html.contains(&line), "{html}");
        }
        assert!(html.contains("border: 1px solid"), "{html}");
        assert!(!html.contains("line-through"), "{html}");
        assert!(html.contains(">Change response</a>"), "{html}");
        assert!(!html.contains("Bring a stand"), "{html}");
    }

    #[test]
    fn only_the_changed_parts_are_named() {
        let place = |names: &[&str]| HeardSchedule {
            places: places(names),
            ..before()
        };
        let no_place = Change {
            heard: place(&[]),
            ..change_to(&before())
        };
        for (change, sentence, earlier, preheader) in [
            (
                change_to(&place(&["Jugendherberge Musterstadt"])),
                "the place has changed.",
                "Previously: Gemeindehaus Musterstadt",
                "New place: Jugendherberge Musterstadt.",
            ),
            (
                change_to(&place(&["Aula", "Dom"])),
                "the place has changed.",
                "Previously: Gemeindehaus Musterstadt",
                "New places: Aula and Dom.",
            ),
            (
                change_to(&place(&[])),
                "the place has changed.",
                "Previously: Gemeindehaus Musterstadt",
                "Place changed.",
            ),
            (
                no_place,
                "the place has changed.",
                "Previously: Place to follow",
                "New place: Gemeindehaus Musterstadt.",
            ),
            (
                change_to(&HeardSchedule {
                    places_probable: true,
                    ..place(&["Hannover", "Celle"])
                }),
                "the place has changed.",
                "Previously: Gemeindehaus Musterstadt",
                "New places: probably Hannover and Celle.",
            ),
            (
                change_to(&moved()),
                "the date has changed.",
                "Previously: Friday, March 12, 18:00 to Sunday, March 14, 2027, 13:00",
                "Date changed.",
            ),
        ] {
            let mail = change.mail();
            let text = change.text();
            assert_paragraphs(&text, &[sentence, earlier, "Your response stays."]);
            assert_eq!(text.matches("Previously:").count(), 1, "{text}");
            assert_eq!(mail.preheader, preheader);
        }
    }

    #[test]
    fn a_cleared_mark_of_the_days_stands_only_in_the_earlier_value() {
        for (language, sentence, earlier, days) in [
            (
                "en",
                "the date has changed.",
                "Previously: probably Friday, March 12 to Sunday, March 14, 2027",
                "Friday, March 12 to Sunday, March 14, 2027",
            ),
            (
                "de",
                "der Termin hat sich geändert.",
                "Bisher: voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027",
                "Freitag, 12. bis Sonntag, 14. März 2027",
            ),
        ] {
            let fixed = HeardSchedule {
                times: None,
                ..before()
            };
            let change = Change {
                heard: HeardSchedule {
                    days_probable: true,
                    ..fixed.clone()
                },
                language,
                ..change_to(&fixed)
            };
            let text = change.text();
            assert_paragraphs(&text, &[sentence, earlier]);
            assert!(text.contains(&format!("\n{days}\n")), "{text}");
            let subject = change.mail().subject.to_lowercase();
            assert!(!subject.contains("probably"), "{subject}");
            assert!(!subject.contains("voraussichtlich"), "{subject}");
        }
    }

    #[test]
    fn a_new_mark_of_the_places_stands_only_in_the_place_line() {
        for (language, place, sentence, earlier, preheader) in [
            (
                "en",
                "March 2027, probably Harz",
                "the place has changed.",
                "Previously: Harz",
                "Place changed.",
            ),
            (
                "de",
                "März 2027, voraussichtlich Harz",
                "der Ort hat sich geändert.",
                "Bisher: Harz",
                "Ort geändert.",
            ),
        ] {
            let fixed = HeardSchedule {
                places: places(&["Harz"]),
                ..before()
            };
            let change = Change {
                heard: fixed.clone(),
                language,
                ..change_to(&HeardSchedule {
                    places_probable: true,
                    ..fixed
                })
            };
            let text = change.text();
            assert!(text.starts_with(&format!("{place}\n")), "{text}");
            assert_paragraphs(&text, &[sentence, earlier]);
            assert_eq!(change.mail().preheader, preheader);
        }
    }

    #[test]
    fn a_member_without_an_answer_is_asked_for_one() {
        let change = change_to(&moved())
            .unanswered()
            .with_last_day_to_answer(date!(2027 - 03 - 12), false);
        assert_paragraphs(
            &change.text(),
            &[
                "We have no answer from you yet. Tell us whether and when you come.",
                "New deadline for responses: by the end of March 12, 2027.",
                LINK,
                PERSONAL,
                "The attached file adds the gathering to your calendar. That does not answer the invitation yet.",
            ],
        );
        assert!(change.mail().html.contains(">Answer now</a>"));
    }

    #[test]
    fn a_deadline_is_new_only_when_the_first_day_moved() {
        let elsewhere = HeardSchedule {
            places: vec![],
            ..before()
        };
        let change = change_to(&elsewhere).with_last_day_to_answer(date!(2027 - 03 - 05), false);
        assert!(!change.text().contains("deadline"), "{}", change.text());
    }

    #[test]
    fn a_passed_deadline_asks_for_no_change_and_points_to_the_people() {
        let elsewhere = HeardSchedule {
            places: vec![],
            ..before()
        };
        let day = date!(2027 - 03 - 05);
        assert_paragraphs(
            &change_to(&elsewhere)
                .with_last_day_to_answer(day, true)
                .text(),
            &[
                "Your response stays.",
                "The deadline for responses passed on March 5, 2027. You can still decline. If you want to change something else, speak with the people who plan the gathering.",
                LINK,
            ],
        );
        assert_paragraphs(
            &change_to(&moved())
                .unanswered()
                .with_last_day_to_answer(day, true)
                .text(),
            &[
                "We have no answer from you yet.",
                "The new deadline for responses passed on March 5, 2027. You can still decline. If you want to come, speak with the people who plan the gathering.",
                LINK,
            ],
        );
    }

    #[test]
    fn an_arrival_or_departure_outside_the_days_stands_right_above_the_button() {
        let outside = |arrives_too_early, departs_too_late| Change {
            answer: Some(KeptAnswer {
                arrives_too_early,
                departs_too_late,
            }),
            ..change_to(&moved()).with_last_day_to_answer(date!(2027 - 03 - 12), false)
        };
        for (change, sentence) in [
            (
                outside(false, true),
                "Your departure lies after the new end. Please check it.",
            ),
            (
                outside(true, false),
                "Your arrival lies before the new start. Please check it.",
            ),
            (
                outside(true, true),
                "Your arrival lies before the new start. Your departure lies after the new end. Please check both.",
            ),
        ] {
            assert_paragraphs(
                &change.text(),
                &[
                    "Your response stays. If it no longer fits, change it.",
                    "New deadline for responses: by the end of March 12, 2027.",
                    sentence,
                    LINK,
                ],
            );
        }
        assert_paragraphs(
            &outside(false, true).without_button().text(),
            &["Your departure lies after the new end.", ATTACHED],
        );
        assert_paragraphs(
            &outside(false, true)
                .with_last_day_to_answer(date!(2027 - 03 - 05), true)
                .text(),
            &["Your departure lies after the new end.", LINK],
        );
        let same_days = Change {
            heard: moved(),
            ..change_to(&HeardSchedule {
                places: vec![],
                ..moved()
            })
        };
        let both = Change {
            answer: outside(true, true).answer,
            ..same_days
        };
        assert_paragraphs(
            &both.text(),
            &[
                "Your arrival lies before the start of the gathering. Your departure lies after the end of the gathering. Please check both.",
            ],
        );
    }

    #[test]
    fn a_mail_without_a_button_names_whom_to_speak_to() {
        let change = || change_to(&moved()).with_last_day_to_answer(date!(2027 - 03 - 12), false);
        for (change, paragraph) in [
            (
                change().without_button(),
                "Your response stays. If you can no longer come, speak with the people who plan the gathering.",
            ),
            (
                change().begun(),
                "The gathering has begun. Your response stays and can no longer be changed. If you can no longer come, speak with the people who plan the gathering.",
            ),
            (
                change().unanswered().without_button(),
                "If you have questions, speak with the people who plan the gathering.",
            ),
        ] {
            assert_paragraphs(
                &change.text(),
                &[
                    "Previously: Friday, March 12, 18:00 to Sunday, March 14, 2027, 13:00",
                    paragraph,
                    ATTACHED,
                ],
            );
            let html = change.mail().html;
            assert!(!html.contains("<a "), "{html}");
            assert!(!html.contains("<hr"), "{html}");
        }
    }

    #[test]
    fn earlier_days_without_times_are_written_as_days() {
        let days = |schedule: HeardSchedule| HeardSchedule {
            times: None,
            ..schedule
        };
        let change = Change {
            heard: days(before()),
            ..change_to(&days(moved()))
        };
        assert_paragraphs(
            &change.text(),
            &["Previously: Friday, March 12 to Sunday, March 14, 2027"],
        );
    }

    #[test]
    fn earlier_times_have_the_offset_of_their_own_day() {
        let winter = weekend(date!(2027 - 03 - 26), date!(2027 - 03 - 27), time!(18:00));
        let summer = weekend(date!(2027 - 03 - 28), date!(2027 - 03 - 29), time!(18:00));
        let offsets = [&winter, &summer].map(|schedule| {
            let times = times_of(schedule).unwrap();
            times.start.offset.whole_hours()
        });
        assert_eq!(offsets, [1, 2]);
    }
}

#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use time::OffsetDateTime;
    use tower::ServiceExt;

    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{FreshDatabase, fresh_database};
    use crate::invitations::testing::{gathering, member, named_by_project_mail, send};
    use crate::localization::localizer;
    use crate::participation::send_due_change_mails;

    struct Instance {
        _database: FreshDatabase,
        pool: PgPool,
        cookie: String,
        weekend: i64,
    }

    async fn instance() -> Instance {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let weekend = gathering(&pool, "Probenwochenende", 20, 22).await;
        Instance {
            _database: database,
            pool,
            cookie,
            weekend,
        }
    }

    impl Instance {
        async fn invited(&self, first_name: &str, notified: bool) -> i64 {
            let member = member(&self.pool, first_name, "en").await;
            sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, notified, secret_hash) VALUES ($1, $2, $3, $4)")
                .bind(self.weekend)
                .bind(member)
                .bind(notified)
                .bind(crate::secret::hash(first_name))
                .execute(&self.pool)
                .await
                .unwrap();
            member
        }

        async fn send(&self, method: &str, path: &str, body: &Value) -> (StatusCode, Value) {
            let state = api::testing::state(self.pool.clone());
            send(state, &self.cookie, method, path, body).await
        }

        async fn save(&self, first: i32, further: Value) -> (StatusCode, Value) {
            let mut body = json!({
                "title": "Probenwochenende", "places": ["Drübeck Abbey"],
                "start": { "date": api::testing::day(first).to_string() },
                "end": { "date": api::testing::day(first + 2).to_string() },
            });
            let fields = body.as_object_mut().unwrap();
            fields.extend(further.as_object().unwrap().clone());
            self.send("PUT", &format!("/api/gatherings/{}", self.weekend), &body)
                .await
        }

        async fn first_day(&self) -> String {
            let path = format!("/api/gatherings/{}", self.weekend);
            let (_, gathering) = self.send("GET", &path, &Value::Null).await;
            gathering["start"]["date"].as_str().unwrap().to_owned()
        }

        async fn compose(&self) {
            sqlx::query("UPDATE participation.waiting_change_mails SET due_at = now()")
                .execute(&self.pool)
                .await
                .unwrap();
            send_due_change_mails(&self.pool, &api::testing::settings()).await;
        }

        async fn outbox(&self) -> Vec<(i64, String, String)> {
            sqlx::query_as(
                "SELECT member_id, subject, text_body FROM delivery.messages ORDER BY id",
            )
            .fetch_all(&self.pool)
            .await
            .unwrap()
        }

        async fn count(&self, table: &'static str) -> i64 {
            sqlx::query_scalar(sqlx::AssertSqlSafe(format!("SELECT count(*) FROM {table}")))
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn page(&self, secret: &str) -> StatusCode {
            let request = Request::get("/api/invitation")
                .header(header::AUTHORIZATION, format!("Bearer {secret}"))
                .body(Body::empty())
                .unwrap();
            api::router(api::testing::state(self.pool.clone()))
                .oneshot(request)
                .await
                .unwrap()
                .status()
        }
    }

    const HEARD: &str = "participation.heard_schedules";
    const WAITING: &str = "participation.waiting_change_mails";

    #[tokio::test]
    async fn an_undecided_change_names_the_members_to_tell_and_stores_nothing() {
        let instance = instance().await;
        for name in ["Anna", "Ben", "Clara"] {
            instance.invited(name, true).await;
        }
        instance.invited("David", false).await;
        let before = instance.first_day().await;
        let (status, body) = instance.save(27, json!({})).await;
        assert_eq!(status, StatusCode::CONFLICT);
        assert_eq!(body, json!({ "count": 3, "replaces": false }));
        assert_eq!(instance.first_day().await, before);
        assert_eq!(instance.count(HEARD).await, 0);

        let (status, _) = instance.save(27, json!({ "title": "x".repeat(201) })).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);

        let (status, _) = instance.save(27, json!({ "notifyMembers": true })).await;
        assert_eq!(status, StatusCode::OK);
        let (status, body) = instance.save(28, json!({})).await;
        assert_eq!(status, StatusCode::CONFLICT);
        assert_eq!(body, json!({ "count": 3, "replaces": true }));

        let (status, _) = instance.save(20, json!({})).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.count(WAITING).await, 0);
    }

    #[tokio::test]
    async fn an_outdated_join_is_refused_before_the_question_about_the_mail() {
        let instance = instance().await;
        instance.invited("Anna", true).await;
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id",
        )
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        let join = json!({ "projectIds": [project], "joinConfirmation": "outdated" });
        let (status, body) = instance.save(27, join).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
    }

    #[tokio::test]
    async fn a_decision_that_counts_on_a_mail_that_left_is_asked_again() {
        let instance = instance().await;
        instance.invited("Anna", true).await;
        instance.save(27, json!({ "notifyMembers": true })).await;
        instance.compose().await;
        let decision = json!({ "notifyMembers": false, "replacesWaitingMail": true });
        let (status, body) = instance.save(28, decision).await;
        assert_eq!(status, StatusCode::CONFLICT);
        assert_eq!(body, json!({ "count": 1, "replaces": false }));
    }

    #[tokio::test]
    async fn a_change_saved_without_a_mail_sends_none_and_a_later_mail_names_the_first_state() {
        let instance = instance().await;
        let anna = instance.invited("Anna", true).await;
        let (status, _) = instance.save(27, json!({ "notifyMembers": false })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.count(WAITING).await, 0);
        instance.save(28, json!({ "notifyMembers": true })).await;
        assert_eq!(instance.outbox().await, []);
        let due_at: OffsetDateTime =
            sqlx::query_scalar("SELECT due_at FROM participation.waiting_change_mails")
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert!(due_at > OffsetDateTime::now_utc() + time::Duration::minutes(4));
        send_due_change_mails(&instance.pool, &api::testing::settings()).await;
        assert_eq!(instance.outbox().await, []);

        instance.compose().await;
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        let (member, subject, text) = &outbox[0];
        assert_eq!(*member, anna);
        assert!(subject.starts_with("Changed: Probenwochenende, "));
        let earlier = localizer().full_date("en", api::testing::day(20), api::testing::day(22));
        assert!(text.contains(&format!("Previously: {earlier}\n")), "{text}");
        assert_eq!(instance.count(HEARD).await, 0);
        assert_eq!(instance.count(WAITING).await, 0);
    }

    #[tokio::test]
    async fn the_old_link_works_until_the_mail_with_the_new_one_is_composed() {
        let instance = instance().await;
        instance.invited("Anna", true).await;
        instance.save(27, json!({ "notifyMembers": true })).await;
        assert_eq!(instance.page("Anna").await, StatusCode::OK);
        instance.compose().await;
        assert_eq!(instance.page("Anna").await, StatusCode::NOT_FOUND);
        let outbox = instance.outbox().await;
        let (_, after) = outbox[0].2.split_once("/invitation#").unwrap();
        let secret = after.lines().next().unwrap();
        assert_eq!(instance.page(secret).await, StatusCode::OK);
    }

    #[tokio::test]
    async fn a_named_member_who_declined_the_gathering_is_not_told() {
        let instance = instance().await;
        let david = member(&instance.pool, "David", "en").await;
        let eva = member(&instance.pool, "Eva", "en").await;
        named_by_project_mail(&instance.pool, instance.weekend, david).await;
        let project = named_by_project_mail(&instance.pool, instance.weekend, eva).await;
        sqlx::query("INSERT INTO participation.asked_declines (project_id, member_id, gathering_id) VALUES ($1, $2, $3)")
            .bind(project)
            .bind(eva)
            .bind(instance.weekend)
            .execute(&instance.pool)
            .await
            .unwrap();
        let projects: Vec<i64> = sqlx::query_scalar("SELECT id FROM planning.projects")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        let further = json!({ "projectIds": projects });
        let (status, body) = instance.save(27, further).await;
        assert_eq!(status, StatusCode::CONFLICT, "{body}");
        assert_eq!(body["count"], 1);
    }

    #[tokio::test]
    async fn a_member_with_an_old_link_is_told_only_while_it_opens_the_project() {
        let instance = instance().await;
        let ben = member(&instance.pool, "Ben", "en").await;
        let project = named_by_project_mail(&instance.pool, instance.weekend, ben).await;
        for statement in [
            "DELETE FROM participation.project_mail_gatherings WHERE project_id = $1",
            "UPDATE participation.project_links SET secret_hash = 'link' WHERE project_id = $1",
            "INSERT INTO participation.project_link_old_links (project_id, gathering_id, member_id, secret_hash, link_hash) SELECT project_id, (SELECT gathering_id FROM planning.gathering_projects), member_id, 'old', 'link' FROM participation.project_links WHERE project_id = $1",
        ] {
            sqlx::query(statement)
                .bind(project)
                .execute(&instance.pool)
                .await
                .unwrap();
        }
        let further = json!({ "projectIds": [project] });
        let (status, body) = instance.save(27, further.clone()).await;
        assert_eq!(status, StatusCode::CONFLICT);
        assert_eq!(body["count"], 1);
        let path = format!("/api/projects/{project}/asked/{ben}");
        let (status, _) = instance.send("DELETE", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (status, _) = instance.save(27, further).await;
        assert_eq!(status, StatusCode::OK);
    }

    #[tokio::test]
    async fn a_member_and_a_gathering_with_something_to_hear_can_be_deleted() {
        let instance = instance().await;
        let anna = instance.invited("Anna", true).await;
        instance.invited("Ben", true).await;
        instance.save(27, json!({ "notifyMembers": true })).await;
        assert_eq!(instance.count(HEARD).await, 2);
        let path = format!("/api/members/{anna}");
        let (status, _) = instance.send("DELETE", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(instance.count(HEARD).await, 1);
        let path = format!("/api/gatherings/{}", instance.weekend);
        let (status, _) = instance.send("DELETE", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(instance.count(HEARD).await, 0);
        assert_eq!(instance.count(WAITING).await, 0);
    }

    #[tokio::test]
    async fn a_cancellation_takes_the_waiting_change_mail_along() {
        let instance = instance().await;
        instance.invited("Anna", true).await;
        instance.save(27, json!({ "notifyMembers": true })).await;
        let path = format!("/api/gatherings/{}/cancellation", instance.weekend);
        let (status, _) = instance.send("POST", &path, &Value::Null).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        instance.compose().await;
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        assert!(outbox[0].1.starts_with("Cancelled: "));
    }

    #[tokio::test]
    async fn the_export_holds_what_the_member_has_yet_to_hear() {
        let instance = instance().await;
        let anna = instance.invited("Anna", true).await;
        let path = format!("/api/members/{anna}/export");
        let (_, export) = instance.send("GET", &path, &Value::Null).await;
        assert_eq!(export["changesToHear"], json!([]));
        instance.save(27, json!({ "notifyMembers": false })).await;
        let (_, export) = instance.send("GET", &path, &Value::Null).await;
        let changes = &export["changesToHear"];
        assert_eq!(changes[0]["gathering"]["title"], "Probenwochenende");
        assert_eq!(
            changes[0]["heard"],
            json!({
                "firstDay": api::testing::day(20).to_string(),
                "lastDay": api::testing::day(22).to_string(),
                "start": null, "end": null, "daysProbable": false, "places": ["Drübeck Abbey"], "placesProbable": false,
            })
        );
    }
}
