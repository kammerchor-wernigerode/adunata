#[cfg(test)]
pub mod testing {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use serde_json::Value;
    use sqlx::PgPool;
    use tower::ServiceExt;

    use crate::api::{self, AppState};

    pub async fn store_mails_about(pool: &PgPool, invitation_id: i64) {
        for statement in [
            "INSERT INTO delivery.messages (reference, recipient, subject, text_body, html_body) VALUES ('invitation/' || $1::bigint, 'anna@example.org', 's', 't', 'h')",
            "INSERT INTO delivery.messages (reference, sent_at) VALUES ('invitation/' || $1::bigint, now())",
            "INSERT INTO delivery.messages (reference, failed_at) VALUES ('invitation/' || $1::bigint, now())",
        ] {
            sqlx::query(statement)
                .bind(invitation_id)
                .execute(pool)
                .await
                .unwrap();
        }
    }

    pub async fn fail_waiting_mails(pool: &PgPool) {
        sqlx::query("UPDATE delivery.messages SET failed_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL WHERE sent_at IS NULL AND failed_at IS NULL")
            .execute(pool)
            .await
            .unwrap();
    }

    pub async fn invitations_with_mails(pool: &PgPool) -> Vec<(i64, i64)> {
        sqlx::query_as("SELECT substring(reference FROM '^invitation/(.*)$')::bigint, count(*) FROM delivery.messages GROUP BY 1 ORDER BY 1")
            .fetch_all(pool)
            .await
            .unwrap()
    }

    pub async fn send(
        state: AppState,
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
        let response = api::router(state).oneshot(request).await.unwrap();
        let status = response.status();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (
            status,
            serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        )
    }

    pub async fn member(pool: &PgPool, first_name: &str, language: &str) -> i64 {
        sqlx::query_scalar(
            "INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ($1, 'Tester', $1 || '@example.org', $2) RETURNING id",
        )
        .bind(first_name)
        .bind(language)
        .fetch_one(pool)
        .await
        .unwrap()
    }

    pub async fn named_by_project_mail(pool: &PgPool, gathering_id: i64, member_id: i64) -> i64 {
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES (gen_random_uuid()::text) RETURNING id",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        for query in [
            "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($2, $1)",
            "INSERT INTO participation.project_links (project_id, member_id, asked) VALUES ($1, $3, true)",
            "INSERT INTO participation.project_mail_gatherings (project_id, gathering_id, member_id) VALUES ($1, $2, $3)",
        ] {
            sqlx::query(query)
                .bind(project)
                .bind(gathering_id)
                .bind(member_id)
                .execute(pool)
                .await
                .unwrap();
        }
        project
    }

    /// Stores a gathering whose days lie the given number of days from today and returns the id.
    pub async fn gathering(pool: &PgPool, title: &str, first: i32, last: i32) -> i64 {
        sqlx::query_scalar(
            "INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ($1, ARRAY['Drübeck Abbey'], $2, $3) RETURNING id",
        )
        .bind(title)
        .bind(api::testing::day(first))
        .bind(api::testing::day(last))
        .fetch_one(pool)
        .await
        .unwrap()
    }
}

#[cfg(test)]
mod tests {
    use crate::participation::testing::calendar_in;
    use axum::http::StatusCode;
    use delivery_application::{NewMessage, Reference};
    use participation_application::{
        Gathering, GatheringId, InvitationId, InvitationMailKind as MailKind, Mail, Member,
        MemberId, NamedProject, Phase, PlannedGathering, PlannedTime, PlannedTimes, ProjectId,
        Revision,
    };
    use time::macros::time;
    use time::{Date, Time, UtcOffset};

    use super::testing;
    use crate::api;
    use crate::configuration::LegalLinks;
    use crate::participation::Settings;
    use crate::{delivery, localization};

    const LINK: &str = "https://adunata.example.org/invitation#abc";

    fn links(legal: &LegalLinks) -> Settings {
        Settings {
            legal_links: legal.clone(),
            ..api::testing::settings()
        }
    }

    fn named() -> Settings {
        Settings {
            ensemble_name: Some("Vocal Ensemble Lindenhall".to_owned()),
            ..api::testing::settings()
        }
    }

    fn invitation_mail(
        member: &Member,
        gathering: &PlannedGathering,
        settings: &Settings,
        kind: MailKind,
    ) -> NewMessage {
        let mail = Mail::Invitation {
            kind,
            invitation: InvitationId(11),
            gathering: gathering.clone(),
            secret: "abc".to_owned(),
        };
        settings.letters().message(member, &mail)
    }

    fn cancellation_mail(
        member: &Member,
        gathering: &PlannedGathering,
        settings: &Settings,
    ) -> NewMessage {
        let mail = Mail::Cancellation {
            invitation: Some(InvitationId(11)),
            gathering: gathering.clone(),
        };
        settings.letters().message(member, &mail)
    }

    fn calendar_of(gathering: &PlannedGathering) -> String {
        calendar_in("de", std::slice::from_ref(gathering))
    }

    #[test]
    fn reminder_with_the_name_of_the_ensemble() {
        let (member, gathering) = sample();
        let mail = invitation_mail(&member, &gathering, &named(), MailKind::Reminder);
        assert!(
            mail.html
                .contains("Antworte über den Button. Eine Antwort auf diese Mail kommt nicht an."),
            "{}",
            mail.html
        );
        assert!(
            mail.text
                .contains("Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an."),
            "{}",
            mail.text
        );
        assert!(!mail.html.contains("Adunata") && !mail.text.contains("Adunata"));
    }

    #[test]
    fn reminder_with_a_contact_mail_address() {
        let (mut member, gathering) = sample();
        for (language, by_button, by_link, sentence) in [
            (
                "de",
                "Antworte über den Button.</p>",
                "Antworte über den Link.\n\n",
                "Eine Antwort auf diese Mail",
            ),
            (
                "en",
                "Answer with the button.</p>",
                "Answer through the link.\n\n",
                "A reply to this mail",
            ),
        ] {
            language.clone_into(&mut member.language);
            for settings in [api::testing::settings(), named()] {
                let settings = Settings {
                    contact_mail: Some("orga@example.org".parse().unwrap()),
                    ..settings
                };
                let mail = invitation_mail(&member, &gathering, &settings, MailKind::Reminder);
                assert!(mail.html.contains(by_button), "{}", mail.html);
                assert!(mail.text.contains(by_link), "{}", mail.text);
                assert!(!mail.html.contains(sentence), "{}", mail.html);
                assert!(!mail.text.contains(sentence), "{}", mail.text);
            }
        }
    }

    #[test]
    fn invitation_subject_with_the_name_of_the_ensemble() {
        let (member, gathering) = sample();
        let without = invitation(&member, &gathering, MailKind::Invitation);
        let with = invitation_mail(&member, &gathering, &named(), MailKind::Invitation);
        assert_eq!(with.subject, without.subject);
    }

    #[test]
    fn preheader_of_each_invitation_and_the_cancellation() {
        let (mut member, gathering) = sample();
        let deadline_passed = with_deadline(gathering.clone(), true);
        let mut begun = gathering.clone();
        begun.gathering.phase = Phase::Begun;
        let mut begun_after_deadline = deadline_passed.clone();
        begun_after_deadline.gathering.phase = Phase::Begun;
        let mut passed_without_deadline = with_deadline(gathering.clone(), true);
        passed_without_deadline.last_day_to_answer = None;
        let open_with_deadline = with_deadline(gathering.clone(), false);
        for (language, texts) in [
            (
                "en",
                [
                    "Tell us whether and when you come.",
                    "The deadline has passed. You can still decline.",
                    "The gathering has begun. Responses are closed.",
                    "We have no answer from you yet.",
                    "The gathering does not take place. There is nothing more for you to do.",
                ],
            ),
            (
                "de",
                [
                    "Sag uns, ob und wann du kommst.",
                    "Die Frist ist abgelaufen. Absagen kannst du noch.",
                    "Das Treffen hat begonnen. Antworten geht nicht mehr.",
                    "Von dir ist noch keine Antwort eingegangen.",
                    "Das Treffen findet nicht statt. Du musst nichts weiter tun.",
                ],
            ),
        ] {
            member.language = language.to_owned();
            let mails = [
                (
                    invitation(&member, &gathering, MailKind::Invitation),
                    texts[0],
                    1,
                ),
                (
                    invitation(&member, &deadline_passed, MailKind::Invitation),
                    texts[1],
                    0,
                ),
                (
                    invitation(&member, &begun, MailKind::Invitation),
                    texts[2],
                    0,
                ),
                (
                    invitation(&member, &begun_after_deadline, MailKind::Invitation),
                    texts[2],
                    0,
                ),
                (
                    invitation(&member, &passed_without_deadline, MailKind::Invitation),
                    texts[0],
                    1,
                ),
                (
                    invitation(&member, &open_with_deadline, MailKind::Invitation),
                    texts[0],
                    1,
                ),
                (
                    invitation(&member, &open_with_deadline, MailKind::Reminder),
                    texts[3],
                    1,
                ),
                (
                    invitation(&member, &gathering, MailKind::Reminder),
                    texts[3],
                    1,
                ),
                (
                    cancellation_mail(&member, &gathering, &api::testing::settings()),
                    texts[4],
                    0,
                ),
            ];
            for (case, (mail, text, body_repeats_preheader)) in mails.into_iter().enumerate() {
                assert_preheader(
                    &mail,
                    text,
                    body_repeats_preheader,
                    &format!("case {case} in {language}"),
                );
            }
        }
    }

    fn assert_preheader(mail: &NewMessage, text: &str, body_repeats_preheader: usize, case: &str) {
        assert_eq!(mail.preheader, text, "{case}");
        assert_ne!(mail.preheader, mail.subject, "{case}");
        for (part, preheader) in [
            (
                &mail.html,
                delivery_application::escape_html(&mail.preheader),
            ),
            (&mail.text, mail.preheader.clone()),
        ] {
            assert_eq!(
                part.to_lowercase()
                    .matches(&preheader.to_lowercase())
                    .count(),
                body_repeats_preheader,
                "{case}: {part}"
            );
        }
    }

    fn invitation(member: &Member, gathering: &PlannedGathering, kind: MailKind) -> NewMessage {
        invitation_mail(member, gathering, &api::testing::settings(), kind)
    }

    fn lasting(mut gathering: PlannedGathering, first: Date, last: Date) -> PlannedGathering {
        gathering.gathering.first_day = first;
        gathering.gathering.last_day = last;
        gathering
    }

    fn strip_of(html: &str) -> &str {
        let start = html.find("<table").unwrap();
        let end = html.find("</table>").unwrap();
        &html[start..end]
    }

    #[test]
    fn cancellation_mail_in_german() {
        let (member, gathering) = sample();
        let mail = cancellation_mail(&member, &gathering, &api::testing::settings());
        assert_eq!(
            mail.subject,
            "Abgesagt: Rehearsal weekend, 12.–14. März 2027"
        );
        assert!(mail.text.contains("Hallo Clara"), "{}", mail.text);
        let place = "Drübeck Abbey, März 2027";
        assert!(
            mail.text.starts_with(&format!("{place}\n")),
            "{}",
            mail.text
        );
        assert!(
            mail.html.contains(&format!(">{place}</p>")),
            "{}",
            mail.html
        );
        let sentence =
            "Rehearsal weekend, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun.";
        assert!(mail.text.contains(sentence), "{}", mail.text);
        assert!(mail.html.contains(sentence), "{}", mail.html);
    }

    #[test]
    fn cancellation_mail_ends_with_the_legal_links() {
        let (member, gathering) = sample();
        let legal = LegalLinks {
            privacy: Some("https://ensemble.example.org/privacy".to_owned()),
            imprint: Some("https://ensemble.example.org/imprint".to_owned()),
        };
        let mail = cancellation_mail(&member, &gathering, &links(&legal));
        let (footer_text, footer_html) = delivery_application::legal_footer(&[
            (
                "Datenschutzerklärung".to_owned(),
                "https://ensemble.example.org/privacy".to_owned(),
            ),
            (
                "Impressum".to_owned(),
                "https://ensemble.example.org/imprint".to_owned(),
            ),
        ]);
        assert!(
            mail.text
                .ends_with(&format!("als abgesagt.\n{footer_text}")),
            "{}",
            mail.text
        );
        assert!(
            mail.html
                .ends_with(&format!("als abgesagt.</p>{footer_html}")),
            "{}",
            mail.html
        );
    }

    #[test]
    fn cancellation_mail_has_no_footer_without_legal_links() {
        let (member, gathering) = sample();
        let mail = cancellation_mail(&member, &gathering, &api::testing::settings());
        assert!(!mail.text.contains("\n--\n"), "{}", mail.text);
        assert!(!mail.html.contains("<hr>"), "{}", mail.html);
    }

    #[test]
    fn content_of_the_cancellation_mail() {
        let (member, gathering) = sample();
        let mail = cancellation_mail(&member, &gathering, &api::testing::settings());
        assert!(
            mail.html
                .contains("font-style: italic;\">Drübeck Abbey, März 2027</p>"),
            "{}",
            mail.html
        );
        assert!(mail.html.contains(">Abgesagt: Rehearsal weekend</h1>"));
        assert!(
            mail.html
                .contains(">Freitag, 12. bis Sonntag, 14. März 2027</p>")
        );
        let strip = strip_of(&mail.html);
        assert!(strip.contains("border: 1px dashed"), "{strip}");
        for weekday in ["Fr", "Sa", "So"] {
            assert!(
                strip.contains(&format!(
                    "<span style=\"white-space: nowrap; text-decoration: line-through;\">{weekday}</span>"
                )),
                "{strip}"
            );
        }
        for number in ["12.", "13.", "14."] {
            assert!(
                strip.contains(&format!("text-decoration: line-through;\">{number}</span>")),
                "{strip}"
            );
        }
        assert!(mail.text.starts_with(
            "Drübeck Abbey, März 2027\nAbgesagt: Rehearsal weekend\nFreitag, 12. bis Sonntag, 14. März 2027\n"
        ));
    }

    #[test]
    fn no_button_in_the_cancellation() {
        let (member, gathering) = sample();
        let mail = cancellation_mail(&member, &gathering, &api::testing::settings());
        assert!(!mail.html.contains("<a "), "{}", mail.html);
        assert!(!mail.html.contains("button"), "{}", mail.html);
    }

    #[test]
    fn calendar_sentence_after_the_description() {
        let (mut member, gathering) = sample();
        for (language, sentence) in [
            (
                "de",
                "Die angehängte Datei trägt das Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet.",
            ),
            (
                "en",
                "The attached file adds the gathering to your calendar. That does not answer the invitation yet.",
            ),
        ] {
            member.language = language.to_owned();
            for kind in [MailKind::Invitation, MailKind::Reminder] {
                let mail = invitation(&member, &gathering, kind);
                assert!(
                    mail.text.contains(&format!("for April.\n\n{sentence}\n")),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(
                        "for April.</p><p class=\"muted\" style=\"margin: 0; color: #55646d; font-size: 14px; line-height: 20px;\">{sentence}</p>"
                    )),
                    "{}",
                    mail.html
                );
                assert_eq!(mail.calendar, Some(calendar_of(&gathering)));
            }
        }
    }

    #[test]
    fn short_calendar_sentence_once_the_gathering_has_begun() {
        let (mut member, mut gathering) = sample();
        gathering.gathering.phase = Phase::Begun;
        for (language, sentence, dropped) in [
            (
                "de",
                "Die angehängte Datei trägt das Treffen in deinen Kalender ein.",
                "Damit hast du noch nicht geantwortet.",
            ),
            (
                "en",
                "The attached file adds the gathering to your calendar.",
                "That does not answer the invitation yet.",
            ),
        ] {
            member.language = language.to_owned();
            let mail = invitation(&member, &gathering, MailKind::Invitation);
            assert!(
                mail.text.contains(&format!("for April.\n\n{sentence}\n")),
                "{}",
                mail.text
            );
            assert!(
                mail.html.contains(&format!(
                    "for April.</p><p class=\"muted\" style=\"margin: 0; color: #55646d; font-size: 14px; line-height: 20px;\">{sentence}</p>"
                )),
                "{}",
                mail.html
            );
            assert!(!mail.text.contains(dropped), "{}", mail.text);
            assert!(!mail.html.contains(dropped), "{}", mail.html);
        }
    }

    #[test]
    fn calendar_sentence_after_the_cancellation() {
        let (mut member, gathering) = sample();
        for (language, sentence) in [
            (
                "de",
                "Die angehängte Datei markiert den Eintrag in deinem Kalender als abgesagt.",
            ),
            (
                "en",
                "The attached file marks the entry in your calendar as cancelled.",
            ),
        ] {
            member.language = language.to_owned();
            let mail = cancellation_mail(&member, &gathering, &api::testing::settings());
            assert!(
                mail.text.ends_with(&format!("\n\n{sentence}\n")),
                "{}",
                mail.text
            );
            assert!(
                mail.html.ends_with(&format!("{sentence}</p>")),
                "{}",
                mail.html
            );
            assert!(!mail.text.contains("answer") && !mail.text.contains("beantwortet"));
            assert!(!mail.text.contains("antworte"), "{}", mail.text);
            assert_eq!(mail.calendar, Some(calendar_of(&gathering)));
        }
    }

    fn sample() -> (Member, PlannedGathering) {
        let member = Member {
            id: MemberId(7),
            first_name: "Clara".to_owned(),
            last_name: "Schumann".to_owned(),
            mail: "clara@example.org".to_owned(),
            language: "de".to_owned(),
            active: true,
            section: None,
            sheet_music_form: None,
        };
        let gathering = PlannedGathering {
            times: None,
            days_probable: false,
            places_probable: false,
            gathering: Gathering {
                id: GatheringId(3),
                first_day: time::macros::date!(2027 - 03 - 12),
                last_day: time::macros::date!(2027 - 03 - 14),
                cancelled: false,
                phase: Phase::Open,
                projects: vec![],
            },
            title: "Rehearsal weekend".to_owned(),
            places: vec!["Drübeck Abbey".to_owned()],
            description: Some("We rehearse the programme\nfor April.".to_owned()),
            deadline_days: None,
            last_day_to_answer: None,
            deadline_passed: false,
            projects_by_name: vec![],
            cancelled_at: None,
            revision: Revision {
                created_at: time::macros::datetime!(2027-01-04 10:00 UTC),
                changed_at: time::macros::datetime!(2027-01-04 10:00 UTC),
                version: 0,
            },
        };
        (member, gathering)
    }

    #[test]
    fn mail_content() {
        let (member, gathering) = sample();
        let legal = LegalLinks {
            privacy: Some("https://ensemble.example.org/privacy".to_owned()),
            imprint: Some("https://ensemble.example.org/imprint".to_owned()),
        };
        let mail = invitation_mail(&member, &gathering, &links(&legal), MailKind::Invitation);
        assert_eq!(
            mail.subject,
            "Einladung: Rehearsal weekend, 12.–14. März 2027"
        );
        for expected in [
            "Hallo Clara",
            "Rehearsal weekend",
            "Drübeck Abbey",
            "12. bis Sonntag, 14. März 2027",
            LINK,
            "Datenschutzerklärung: https://ensemble.example.org/privacy",
            "Impressum: https://ensemble.example.org/imprint",
        ] {
            assert!(
                mail.text.contains(expected),
                "text lacks {expected}: {}",
                mail.text
            );
        }
        assert!(mail.html.contains(&format!("href=\"{LINK}\"")));
        assert!(
            mail.html
                .contains("href=\"https://ensemble.example.org/imprint\"")
        );
        assert!(mail.text.ends_with(
            "\n\n--\nDatenschutzerklärung: https://ensemble.example.org/privacy\nImpressum: https://ensemble.example.org/imprint\n"
        ), "{}", mail.text);
        assert_eq!(mail.recipient.member.0, 7);
        assert_eq!(mail.reference, Some(Reference("invitation/11".to_owned())));
    }

    fn times_in(start_zone: &str, end_zone: &str, start: Time, end: Time) -> PlannedTimes {
        let planned = |time: Time, zone: &str| PlannedTime {
            time,
            zone: zone.to_owned(),
            offset: UtcOffset::UTC,
            rules: vec![],
        };
        PlannedTimes {
            start: planned(start, start_zone),
            end: planned(end, end_zone),
        }
    }

    fn with_plain_spaces(text: &str) -> String {
        text.replace('\u{a0}', " ")
    }

    fn assert_times(mail: &NewMessage, subject: &str, line: &str) {
        assert_eq!(with_plain_spaces(&mail.subject), subject);
        let (text, html) = (with_plain_spaces(&mail.text), with_plain_spaces(&mail.html));
        assert!(text.contains(&format!("\n{line}\n")), "{text}");
        assert!(html.contains(&format!(">{line}</p>")), "{html}");
    }

    #[test]
    fn mails_name_the_times_in_subject_and_head() {
        let (mut member, mut gathering) = sample();
        gathering.times = Some(times_in(
            "Europe/Berlin",
            "Europe/Berlin",
            time!(18:00),
            time!(15:00),
        ));
        for (language, prefixes, short, full) in [
            (
                "de",
                ["Einladung", "Erinnerung", "Abgesagt"],
                "Fr., 12. März, 18:00 – So., 14. März 2027, 15:00",
                "Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 15:00",
            ),
            (
                "en",
                ["Invitation", "Reminder", "Cancelled"],
                "Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00",
                "Friday, March 12, 18:00 to Sunday, March 14, 2027, 15:00",
            ),
        ] {
            member.language = language.to_owned();
            for ((mail, _), prefix) in mails_about(&member, &gathering).iter().zip(prefixes) {
                let subject = format!("{prefix}: Rehearsal weekend, {short}");
                assert_times(mail, &subject, full);
                assert!(strip_of(&mail.html).contains(">12"), "{}", mail.html);
                assert!(!strip_of(&mail.html).contains("18:00"), "{}", mail.html);
            }
        }
    }

    #[test]
    fn mails_name_one_other_time_zone_once_and_two_zones_each() {
        let (mut member, mut gathering) = sample();
        member.language = "en".to_owned();
        gathering.title = "Concert tour".to_owned();
        gathering.gathering.first_day = time::macros::date!(2027 - 07 - 05);
        gathering.gathering.last_day = time::macros::date!(2027 - 07 - 18);
        gathering.times = Some(times_in(
            "Europe/Helsinki",
            "Europe/Helsinki",
            time!(18:00),
            time!(14:00),
        ));
        let [_, _, (cancellation, _)] = mails_about(&member, &gathering);
        assert_times(
            &cancellation,
            "Cancelled: Concert tour, Mon, July 5, 18:00 – Sun, July 18, 2027, 14:00 (both Helsinki time)",
            "Monday, July 5, 18:00 to Sunday, July 18, 2027, 14:00 (both Helsinki time)",
        );
        gathering.times = Some(times_in(
            "Europe/Berlin",
            "Europe/Helsinki",
            time!(18:00),
            time!(14:00),
        ));
        let [(invitation, _), _, _] = mails_about(&member, &gathering);
        assert_times(
            &invitation,
            "Invitation: Concert tour, Mon, July 5, 18:00 (Berlin time) – Sun, July 18, 2027, 14:00 (Helsinki time)",
            "Monday, July 5, 18:00 (Berlin time) to Sunday, July 18, 2027, 14:00 (Helsinki time)",
        );
    }

    #[test]
    fn marks_stand_in_subject_place_and_full_date_of_every_mail() {
        let (mut member, mut gathering) = sample();
        gathering.title = "Probenwochenende".to_owned();
        gathering.places = vec!["Harz".to_owned()];
        gathering.days_probable = true;
        gathering.places_probable = true;
        for (language, prefixes, days, place, full, sentence) in [
            (
                "en",
                ["Invitation", "Reminder", "Cancelled"],
                "probably March 12–14, 2027",
                "March 2027, probably Harz",
                "Probably Friday, March 12 to Sunday, March 14, 2027",
                "Probenwochenende, probably March 12–14, 2027, does not take place. There is nothing more for you to do.",
            ),
            (
                "de",
                ["Einladung", "Erinnerung", "Abgesagt"],
                "voraussichtlich 12.–14. März 2027",
                "März 2027, voraussichtlich Harz",
                "Voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027",
                "Probenwochenende, voraussichtlich 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun.",
            ),
        ] {
            member.language = language.to_owned();
            let mails = mails_about(&member, &gathering);
            for ((mail, _), prefix) in mails.iter().zip(prefixes) {
                assert_times(mail, &format!("{prefix}: Probenwochenende, {days}"), full);
                assert!(
                    mail.text.starts_with(&format!("{place}\n")),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(">{place}</p>")),
                    "{}",
                    mail.html
                );
            }
            let cancellation = &mails[2].0;
            assert!(
                with_plain_spaces(&cancellation.text).contains(sentence),
                "{}",
                cancellation.text
            );
        }
    }

    #[test]
    fn reminder_names_marked_days_with_their_times() {
        let (mut member, mut gathering) = sample();
        gathering.title = "Stimmprobe".to_owned();
        gathering.gathering.first_day = time::macros::date!(2027 - 06 - 19);
        gathering.gathering.last_day = time::macros::date!(2027 - 06 - 19);
        gathering.times = Some(times_in(
            "Europe/Berlin",
            "Europe/Berlin",
            time!(10:00),
            time!(17:00),
        ));
        gathering.days_probable = true;
        for (language, subject) in [
            (
                "en",
                "Reminder: Stimmprobe, probably Sat, June 19, 2027, 10:00–\u{2060}17:00",
            ),
            (
                "de",
                "Erinnerung: Stimmprobe, voraussichtlich Sa., 19. Juni 2027, 10:00–\u{2060}17:00",
            ),
        ] {
            member.language = language.to_owned();
            let [_, (reminder, _), _] = mails_about(&member, &gathering);
            assert_eq!(with_plain_spaces(&reminder.subject), subject);
        }
    }

    #[test]
    fn sentence_of_the_cancellation_names_the_times() {
        let (mut member, mut gathering) = sample();
        gathering.title = "Sectional rehearsal".to_owned();
        gathering.places = vec!["Springfield".to_owned()];
        gathering.gathering.first_day = time::macros::date!(2027 - 06 - 19);
        gathering.gathering.last_day = time::macros::date!(2027 - 06 - 19);
        gathering.times = Some(times_in(
            "Europe/Berlin",
            "Europe/Berlin",
            time!(10:00),
            time!(17:00),
        ));
        for (language, sentence) in [
            (
                "en",
                "Sectional rehearsal in Springfield, Sat, June 19, 2027, 10:00–\u{2060}17:00, does not take place. There is nothing more for you to do.",
            ),
            (
                "de",
                "Sectional rehearsal, Sa., 19. Juni 2027, 10:00–\u{2060}17:00, findet nicht statt. Du musst nichts weiter tun.",
            ),
        ] {
            member.language = language.to_owned();
            let mail = cancellation_mail(&member, &gathering, &api::testing::settings());
            assert!(
                with_plain_spaces(&mail.text).contains(sentence),
                "{}",
                mail.text
            );
            assert!(
                with_plain_spaces(&mail.html).contains(sentence),
                "{}",
                mail.html
            );
        }
    }

    #[test]
    fn head_and_button_of_the_html_part() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        let place = html.find(">Drübeck Abbey, März 2027</p>").unwrap();
        let heading = html.find(">Rehearsal weekend</h1>").unwrap();
        let strip = html.find("<table").unwrap();
        let date = html
            .find(">Freitag, 12. bis Sonntag, 14. März 2027</p>")
            .unwrap();
        let button = html
            .find(&format!("<a class=\"button\" href=\"{LINK}\""))
            .unwrap();
        assert!(place < heading && heading < strip && strip < date && date < button);
        assert!(html[..place].contains("font-style: italic;"));
        assert!(html[button..].contains(">Jetzt antworten</a>"));
        let strip = strip_of(&html);
        for (weekday, number) in [("Fr", "12."), ("Sa", "13."), ("So", "14.")] {
            assert!(
                strip.contains(&format!("nowrap;\">{weekday}</span><br><span"))
                    && strip.contains(&format!(">{number}</span>")),
                "{strip}"
            );
        }
    }

    /// The gathering of the scenarios about projects, lying in the given projects in that order, and the member Mehmet in the given language.
    fn in_projects(names: &[&str], language: &str) -> (Member, PlannedGathering) {
        let (mut member, mut gathering) = sample();
        member.first_name = "Mehmet".to_owned();
        member.language = language.to_owned();
        gathering.title = "Probenwochenende Frühjahr".to_owned();
        gathering.places = vec!["Kloster Drübeck".to_owned()];
        gathering.projects_by_name = (1..)
            .zip(names)
            .map(|(id, name)| NamedProject {
                id: ProjectId(id),
                name: (*name).to_owned(),
            })
            .collect();
        (member, gathering)
    }

    /// The invitation, the reminder and the cancellation of a gathering, each with its heading.
    fn mails_about(member: &Member, gathering: &PlannedGathering) -> [(NewMessage, String); 3] {
        let cancelled = if member.language == "de" {
            "Abgesagt"
        } else {
            "Cancelled"
        };
        [
            (
                invitation(member, gathering, MailKind::Invitation),
                gathering.title.clone(),
            ),
            (
                invitation(member, gathering, MailKind::Reminder),
                gathering.title.clone(),
            ),
            (
                cancellation_mail(member, gathering, &api::testing::settings()),
                format!("{cancelled}: {}", gathering.title),
            ),
        ]
    }

    #[test]
    fn head_of_each_mail_about_a_gathering_in_a_project() {
        for (language, place, date, line, greeting) in [
            (
                "en",
                "Kloster Drübeck, March 2027",
                "Friday, March 12 to Sunday, March 14, 2027",
                "Part of Weihnachtsoratorium 2027",
                "Hello Mehmet,",
            ),
            (
                "de",
                "Kloster Drübeck, März 2027",
                "Freitag, 12. bis Sonntag, 14. März 2027",
                "Teil des Projekts Weihnachtsoratorium 2027",
                "Hallo Mehmet,",
            ),
        ] {
            let (member, gathering) = in_projects(&["Weihnachtsoratorium 2027"], language);
            for (mail, heading) in mails_about(&member, &gathering) {
                assert!(
                    mail.text.starts_with(&format!(
                        "{place}\n{heading}\n{date}\n{line}\n\n{greeting}\n"
                    )),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(
                        ">{date}</p><p class=\"muted\" style=\"margin: 4px 0 0; color: #55646d; font-size: 14px; line-height: 20px;\">{line}</p><p style=\"margin: 20px 0 12px;\">{greeting}</p>"
                    )),
                    "{}",
                    mail.html
                );
                assert!(!mail.html.contains("/projects"), "{}", mail.html);
                assert!(!mail.text.contains("/projects"), "{}", mail.text);
            }
        }
    }

    #[test]
    fn head_of_a_gathering_in_two_projects() {
        let long = ["A".repeat(100), "B".repeat(100)];
        for (language, and, part_of) in
            [("en", "and", "Part of"), ("de", "und", "Teil der Projekte")]
        {
            let (member, gathering) = in_projects(&[&long[0], &long[1]], language);
            let line = format!("{part_of} {} {and} {}", long[0], long[1]);
            for (mail, _) in mails_about(&member, &gathering) {
                assert_eq!(
                    mail.text.lines().nth(3),
                    Some(line.as_str()),
                    "{}",
                    mail.text
                );
                assert!(mail.html.contains(&format!(">{line}</p>")), "{}", mail.html);
            }
            let (member, gathering) =
                in_projects(&["Passion 2028", "Weihnachtsoratorium 2027"], language);
            let mail = invitation(&member, &gathering, MailKind::Invitation);
            assert_eq!(
                mail.text.lines().nth(3),
                Some(format!("{part_of} Passion 2028 {and} Weihnachtsoratorium 2027").as_str())
            );
        }
    }

    #[test]
    fn project_name_with_markup_in_the_head() {
        let (member, gathering) = in_projects(&["<b>Passion</b>"], "en");
        for (mail, _) in mails_about(&member, &gathering) {
            assert!(
                mail.html
                    .contains(">Part of &lt;b&gt;Passion&lt;/b&gt;</p>"),
                "{}",
                mail.html
            );
            assert!(!mail.html.contains("<b>"), "{}", mail.html);
            assert_eq!(mail.text.lines().nth(3), Some("Part of <b>Passion</b>"));
        }
    }

    #[test]
    fn head_of_a_gathering_without_a_project() {
        for (language, date, greeting) in [
            (
                "en",
                "Friday, March 12 to Sunday, March 14, 2027",
                "Hello Mehmet,",
            ),
            (
                "de",
                "Freitag, 12. bis Sonntag, 14. März 2027",
                "Hallo Mehmet,",
            ),
        ] {
            let (member, gathering) = in_projects(&[], language);
            for (mail, _) in mails_about(&member, &gathering) {
                for part in [&mail.text, &mail.html] {
                    assert!(
                        !part.contains("Part of") && !part.contains("Teil de"),
                        "{part}"
                    );
                }
                assert!(
                    mail.text.contains(&format!("\n{date}\n\n{greeting}\n")),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(
                        ">{date}</p><p style=\"margin: 20px 0 12px;\">{greeting}</p>"
                    )),
                    "{}",
                    mail.html
                );
            }
        }
    }

    #[test]
    fn projects_change_neither_subject_nor_preheader_nor_calendar_file() {
        let (member, without) = in_projects(&[], "en");
        let (_, with) = in_projects(&["Weihnachtsoratorium 2027"], "en");
        for ((mail, _), (plain, _)) in mails_about(&member, &with)
            .into_iter()
            .zip(mails_about(&member, &without))
        {
            assert_eq!(mail.subject, plain.subject);
            assert_eq!(mail.preheader, plain.preheader);
        }
        assert_eq!(calendar_of(&with), calendar_of(&without));
    }

    #[test]
    fn order_of_the_invitation() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        let positions: Vec<usize> = [
            ">Hallo Clara,</p>",
            ">sag uns, ob und wann du kommst.</p>",
            ">Jetzt antworten</a>",
            ">Dieser Link ist persönlich.",
            "<hr",
            ">We rehearse the programme<br>for April.</p>",
            ">Die angehängte Datei",
        ]
        .iter()
        .map(|part| html.find(part).unwrap_or_else(|| panic!("{part}: {html}")))
        .collect();
        assert!(positions.is_sorted(), "{html}");
    }

    #[test]
    fn note_about_the_link() {
        let (member, gathering) = sample();
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        let note = "Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort.";
        assert!(mail.text.contains(note), "{}", mail.text);
        assert!(
            mail.html.contains(&format!("class=\"muted\" style=\"margin: 16px 0 0; color: #55646d; font-size: 14px; line-height: 20px;\">{note}</p>")),
            "{}",
            mail.html
        );
    }

    #[test]
    fn plain_text_part() {
        let (member, gathering) = sample();
        let text = invitation(&member, &gathering, MailKind::Invitation).text;
        assert!(
            text.starts_with("Drübeck Abbey, März 2027\nRehearsal weekend\nFreitag, 12. bis Sonntag, 14. März 2027\n\nHallo Clara,\n\nsag uns, ob und wann du kommst.\n\n"),
            "{text}"
        );
        assert!(text.contains(&format!("\n{LINK}\n")), "{text}");
    }

    #[test]
    fn two_places_in_the_head() {
        let (member, mut gathering) = sample();
        gathering.places = vec!["Köln".to_owned(), "Düsseldorf".to_owned()];
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        assert!(
            mail.text.starts_with("Köln und Düsseldorf, März 2027\n"),
            "{}",
            mail.text
        );
        assert!(
            mail.html
                .contains("font-style: italic;\">Köln und Düsseldorf, März 2027</p>"),
            "{}",
            mail.html
        );
        let cancellation = cancellation_mail(&member, &gathering, &api::testing::settings());
        let sentence =
            "Rehearsal weekend, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun.";
        assert!(
            cancellation
                .text
                .starts_with("Köln und Düsseldorf, März 2027\n"),
            "{}",
            cancellation.text
        );
        assert!(
            cancellation
                .html
                .contains(">Köln und Düsseldorf, März 2027</p>"),
            "{}",
            cancellation.html
        );
        assert!(
            cancellation.text.contains(sentence),
            "{}",
            cancellation.text
        );
        assert!(
            cancellation.html.contains(sentence),
            "{}",
            cancellation.html
        );
    }

    #[test]
    fn mails_say_that_the_place_follows() {
        let (mut member, mut gathering) = sample();
        gathering.title = "Probenwochenende".to_owned();
        gathering.places = vec![];
        for (language, place, sentence) in [
            (
                "en",
                "Place to follow, March 2027",
                "Probenwochenende, March 12–14, 2027, does not take place. There is nothing more for you to do.",
            ),
            (
                "de",
                "Ort folgt, März 2027",
                "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun.",
            ),
        ] {
            member.language = language.to_owned();
            let mails = mails_about(&member, &gathering);
            for (mail, _) in &mails {
                assert!(
                    mail.text.starts_with(&format!("{place}\n")),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(">{place}</p>")),
                    "{}",
                    mail.html
                );
            }
            let [_, _, (cancellation, _)] = mails;
            assert!(
                cancellation.text.contains(&format!("\n{sentence}\n")),
                "{}",
                cancellation.text
            );
            assert!(
                cancellation.html.contains(&format!(">{sentence}</p>")),
                "{}",
                cancellation.html
            );
        }
    }

    #[test]
    fn without_a_description() {
        let (member, mut gathering) = sample();
        gathering.description = None;
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        assert!(
            html.contains("<hr style=\"margin: 24px 0 16px;\"><p class=\"muted\" style=\"margin: 0; color: #55646d; font-size: 14px; line-height: 20px;\">Die angehängte Datei"),
            "{html}"
        );
    }

    #[test]
    fn entered_values_in_the_head() {
        let (member, mut gathering) = sample();
        gathering.title = "<b>Rehearsal</b>".to_owned();
        gathering.places = vec!["<i>Hall</i>".to_owned()];
        for mail in [
            invitation(&member, &gathering, MailKind::Invitation),
            invitation(&member, &gathering, MailKind::Reminder),
            cancellation_mail(&member, &gathering, &api::testing::settings()),
        ] {
            assert!(
                mail.html.contains("&lt;b&gt;Rehearsal&lt;/b&gt;</h1>"),
                "{}",
                mail.html
            );
            assert!(
                mail.html
                    .contains(">&lt;i&gt;Hall&lt;/i&gt;, März 2027</p>"),
                "{}",
                mail.html
            );
            assert!(!mail.html.contains("<b>"), "{}", mail.html);
            assert!(!mail.html.contains("<i>"), "{}", mail.html);
        }
    }

    #[test]
    fn strip_of_one_day() {
        let (member, gathering) = sample();
        let day = time::macros::date!(2027 - 03 - 12);
        let html = invitation(&member, &lasting(gathering, day, day), MailKind::Invitation).html;
        let strip = strip_of(&html);
        assert_eq!(strip.matches("<td width=\"100%\"").count(), 1, "{strip}");
        assert!(html.contains(">Freitag, 12. März 2027</p>"), "{html}");
    }

    #[test]
    fn strip_of_three_and_seven_days() {
        let (member, gathering) = sample();
        let first = time::macros::date!(2027 - 03 - 08);
        for (last, cells, width) in [
            (time::macros::date!(2027 - 03 - 10), 3, 33),
            (time::macros::date!(2027 - 03 - 14), 7, 14),
        ] {
            let html = invitation(
                &member,
                &lasting(gathering.clone(), first, last),
                MailKind::Invitation,
            )
            .html;
            let strip = strip_of(&html);
            assert_eq!(
                strip.matches(&format!("<td width=\"{width}%\"")).count(),
                cells,
                "{strip}"
            );
            assert_eq!(strip.matches("<td").count(), cells, "{strip}");
            assert_eq!(
                strip.matches("white-space: nowrap;").count(),
                2 * cells,
                "{strip}"
            );
        }
    }

    #[test]
    fn strip_of_fourteen_days() {
        let (member, gathering) = sample();
        let gathering = lasting(
            gathering,
            time::macros::date!(2027 - 07 - 05),
            time::macros::date!(2027 - 07 - 18),
        );
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        let strip = strip_of(&html);
        assert_eq!(strip.matches("<td width=\"33%\"").count(), 3, "{strip}");
        assert_eq!(strip.matches("<td").count(), 3, "{strip}");
        for part in [
            "nowrap;\">Mo</span><br>",
            ">5.</span>",
            ">14 Tage</span>",
            "nowrap;\">So</span><br>",
            ">18.</span>",
        ] {
            assert!(strip.contains(part), "{part}: {strip}");
        }
        assert!(
            html.contains(">Montag, 5. bis Sonntag, 18. Juli 2027</p>"),
            "{html}"
        );
    }

    #[test]
    fn screen_reader_skips_the_strip() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        assert!(
            strip_of(&html).starts_with("<table role=\"presentation\" aria-hidden=\"true\""),
            "{html}"
        );
        assert_eq!(
            html.matches("Freitag, 12. bis Sonntag, 14. März 2027")
                .count(),
            1
        );
    }

    #[test]
    fn weight_of_the_heading_and_the_numbers() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        assert_eq!(
            html.matches("font-weight: 700;").count(),
            4,
            "heading and three numbers: {html}"
        );
        assert!(html.contains("font-family: Georgia, 'Times New Roman', serif; font-size: 26px; line-height: 1.2; font-weight: 700;"));
        assert!(!html.contains("font-weight: 800") && !html.contains("font-weight: bold"));
    }

    #[test]
    fn reminder_subjects() {
        let (mut member, gathering) = sample();
        let mail = invitation(&member, &gathering, MailKind::Reminder);
        assert_eq!(
            mail.subject,
            "Erinnerung: Rehearsal weekend, 12.–14. März 2027"
        );
        member.language = "en".to_owned();
        let mail = invitation(&member, &gathering, MailKind::Reminder);
        assert!(
            mail.subject.starts_with("Reminder: Rehearsal weekend, "),
            "{}",
            mail.subject
        );
    }

    #[test]
    fn reminder_content() {
        let (member, gathering) = sample();
        let legal = LegalLinks {
            privacy: Some("https://ensemble.example.org/privacy".to_owned()),
            imprint: Some("https://ensemble.example.org/imprint".to_owned()),
        };
        let mail = invitation_mail(&member, &gathering, &links(&legal), MailKind::Reminder);
        for expected in [
            "noch keine Antwort",
            "Rehearsal weekend",
            "Drübeck Abbey",
            "12. bis Sonntag, 14. März 2027",
            LINK,
            "Datenschutzerklärung: https://ensemble.example.org/privacy",
            "Impressum: https://ensemble.example.org/imprint",
        ] {
            assert!(
                mail.text.contains(expected),
                "text lacks {expected}: {}",
                mail.text
            );
        }
        assert!(mail.html.contains(&format!("href=\"{LINK}\"")));
        assert!(mail.html.contains(">Jetzt antworten</a>"), "{}", mail.html);
    }

    #[test]
    fn reply_by_mail() {
        let (member, gathering) = sample();
        let mail = invitation(&member, &gathering, MailKind::Reminder);
        assert!(
            mail.html
                .contains("Antworte über den Button. Eine Antwort auf diese Mail kommt nicht an."),
            "{}",
            mail.html
        );
        assert!(
            mail.text.contains(&format!(
                "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.\n\n{LINK}\n"
            )),
            "{}",
            mail.text
        );
        let mut english = member.clone();
        english.language = "en".to_owned();
        let english = invitation(&english, &gathering, MailKind::Reminder);
        assert!(
            english
                .html
                .contains("Answer with the button. A reply to this mail does not arrive."),
            "{}",
            english.html
        );
        assert!(
            english
                .text
                .contains("Answer through the link. A reply to this mail does not arrive.\n"),
            "{}",
            english.text
        );
        for mail in [&mail, &english] {
            for part in [&mail.subject, &mail.html, &mail.text] {
                assert!(!part.contains("Adunata"), "{part}");
            }
        }
        let invitation = invitation(&member, &gathering, MailKind::Invitation);
        assert!(
            !invitation.text.contains("Antworte über"),
            "{}",
            invitation.text
        );
    }

    #[test]
    fn reminder_without_a_deadline() {
        let (member, gathering) = sample();
        let mail = invitation(&member, &gathering, MailKind::Reminder);
        assert!(
            mail.text
                .contains("Hallo Clara,\n\nvon dir ist noch keine Antwort eingegangen.\n"),
            "{}",
            mail.text
        );
    }

    fn with_deadline(mut gathering: PlannedGathering, passed: bool) -> PlannedGathering {
        gathering.deadline_days = Some(6);
        gathering.last_day_to_answer = Some(time::macros::date!(2027 - 03 - 06));
        gathering.deadline_passed = passed;
        gathering
    }

    #[test]
    fn invitation_with_a_deadline() {
        let (member, gathering) = sample();
        let mail = invitation(
            &member,
            &with_deadline(gathering, false),
            MailKind::Invitation,
        );
        let sentence =
            "sag uns, ob und wann du kommst. Bitte antworte bis einschließlich 6. März 2027.";
        assert!(mail.text.contains(sentence), "{}", mail.text);
        assert!(mail.html.contains(sentence), "{}", mail.html);
        assert!(!mail.text.contains("bis zum") && !mail.html.contains("bis zum"));
    }

    #[test]
    fn reminder_with_a_deadline() {
        let (mut member, gathering) = sample();
        let mail = invitation(
            &member,
            &with_deadline(gathering.clone(), false),
            MailKind::Reminder,
        );
        assert!(
            mail.text.contains("bitte antworte bis einschließlich 6. März 2027. Von dir ist noch keine Antwort eingegangen."),
            "{}",
            mail.text
        );
        member.language = "en".to_owned();
        let mail = invitation(
            &member,
            &with_deadline(gathering, false),
            MailKind::Reminder,
        );
        assert!(
            mail.text.contains(
                "please answer by the end of March 6, 2027. We have no answer from you yet."
            ),
            "{}",
            mail.text
        );
    }

    #[test]
    fn invitation_after_the_deadline() {
        let (mut member, gathering) = sample();
        member.language = "en".to_owned();
        let mail = invitation(
            &member,
            &with_deadline(gathering.clone(), true),
            MailKind::Invitation,
        );
        assert!(
            mail.text
                .contains("Hello Clara,\n\nthe deadline for responses passed on March 6, 2027. You can still decline through your personal link."),
            "{}",
            mail.text
        );
        assert!(mail.html.contains(">Answer now</a>"), "{}", mail.html);
        member.language = "de".to_owned();
        let mail = invitation(
            &member,
            &with_deadline(gathering, true),
            MailKind::Invitation,
        );
        assert!(
            !mail.text.contains("ob und wann du kommst"),
            "{}",
            mail.text
        );
        assert!(mail.html.contains(">Jetzt antworten</a>"), "{}", mail.html);
    }

    #[test]
    fn invitation_without_a_deadline() {
        let (mut member, gathering) = sample();
        member.language = "en".to_owned();
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        assert!(!mail.text.contains("March 6"), "{}", mail.text);
        assert!(!mail.text.contains("deadline"), "{}", mail.text);
        assert!(!mail.text.contains("by the end of"), "{}", mail.text);
    }

    #[test]
    fn button_once_the_gathering_has_begun() {
        let (mut member, mut gathering) = sample();
        gathering.gathering.phase = Phase::Begun;
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        assert!(
            mail.html
                .contains(&delivery_application::button(LINK, "Treffen ansehen")),
            "{}",
            mail.html
        );
        assert!(!mail.html.contains("Jetzt antworten"), "{}", mail.html);
        member.language = "en".to_owned();
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        assert!(
            mail.html
                .contains(&delivery_application::button(LINK, "View gathering")),
            "{}",
            mail.html
        );
        assert!(!mail.html.contains("Answer now"), "{}", mail.html);
    }

    #[test]
    fn begun_gathering_without_a_deadline() {
        let (member, mut gathering) = sample();
        gathering.gathering.phase = Phase::Begun;
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        let sentence = "das Treffen hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Treffen planen.";
        for part in [&mail.text, &mail.html] {
            assert!(part.contains(sentence), "{part}");
            assert!(!part.contains("ob und wann du kommst"), "{part}");
        }
    }

    #[test]
    fn begun_gathering_with_a_passed_deadline() {
        let (mut member, gathering) = sample();
        member.language = "en".to_owned();
        let mut gathering = with_deadline(gathering, true);
        gathering.gathering.phase = Phase::Begun;
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        let sentence = "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering.";
        for part in [&mail.text, &mail.html] {
            assert!(part.contains(sentence), "{part}");
            assert!(!part.contains("March 6"), "{part}");
            assert!(!part.contains("deadline"), "{part}");
            assert!(!part.contains("decline"), "{part}");
        }
    }

    #[test]
    fn links_keep_their_secret_in_the_fragment() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        assert!(!html.contains("src="), "{html}");
        assert!(!html.contains("url("), "{html}");
        assert_eq!(html.matches("href=").count(), 1, "{html}");
    }

    mod integration {
        use super::testing::{gathering, member, named_by_project_mail, send};
        use super::*;
        use crate::access::testing::signed_in_organizer;
        use crate::api;
        use crate::configuration::{Retention, RetentionPeriod};
        use crate::database::testing::{fresh_database, until_requests_wait};
        use crate::participation::testing::{calendar_file_of, expire, invite_within};
        use crate::project_links::testing::{Instance, instance};
        use axum::body::Body;
        use axum::http::{Request, header};
        use serde_json::{Value, json};
        use sqlx::{PgPool, Postgres, Transaction};
        use std::pin::pin;
        use tower::ServiceExt;

        async fn invitations(pool: &PgPool, gathering_id: i64) -> Vec<String> {
            sqlx::query_scalar(
                    "SELECT members.first_name FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE gathering_id = $1 ORDER BY members.first_name",
                )
                .bind(gathering_id)
                .fetch_all(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn invitation_and_cancellation_carry_the_name_of_the_ensemble() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Probe", 3, 4).await;
            let requests = [
                ("invitations", everyone(&pool).await),
                ("cancellation", Value::Null),
            ];
            let mut mails: Vec<(String, String)> = Vec::new();
            for (action, body) in requests {
                crate::settings::testing::set(
                    &pool,
                    "ensemble.name",
                    Some("Vocal Ensemble Lindenhall"),
                )
                .await;
                let state = api::testing::state(pool.clone());
                let path = format!("/api/gatherings/{weekend}/{action}");
                let (status, _) = send(state, &cookie, "POST", &path, &body).await;
                assert!(status.is_success(), "{action}: {status}");
                let waiting: Vec<(String, String)> =
                    sqlx::query_as("SELECT text_body, html_body FROM delivery.messages")
                        .fetch_all(&pool)
                        .await
                        .unwrap();
                mails.extend(waiting);
            }
            assert_eq!(mails.len(), 2);
            let expiring: i64 = sqlx::query_scalar(
                "SELECT count(*) FROM delivery.messages WHERE expires_at IS NOT NULL",
            )
            .fetch_one(&pool)
            .await
            .unwrap();
            assert_eq!(expiring, 0, "only a sign-in mail expires");
            for (text, html) in mails {
                assert!(text.starts_with("Vocal Ensemble Lindenhall\n\n"), "{text}");
                assert!(html.contains(">Vocal Ensemble Lindenhall</p>"), "{html}");
            }
        }

        #[tokio::test]
        async fn deleted_invitations_take_every_mail_about_them_along() {
            let database = fresh_database().await;
            let pool = database.pool();
            let weekend = gathering(&pool, "Probe", 3, 4).await;
            let ended = gathering(&pool, "Probe", -10, -9).await;
            let mut ids = Vec::new();
            for (first_name, gathering) in [("Clara", ended), ("Ben", weekend)] {
                let member = member(&pool, first_name, "de").await;
                let id: i64 = sqlx::query_scalar("INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id")
                    .bind(gathering)
                    .bind(member)
                    .fetch_one(&pool)
                    .await
                    .unwrap();
                testing::store_mails_about(&pool, id).await;
                ids.push(id);
            }
            let retention = Retention {
                comments: RetentionPeriod::Never,
                responses: RetentionPeriod::Days(1),
            };
            expire(&pool, retention, api::testing::day(0))
                .await
                .unwrap();
            assert_eq!(testing::invitations_with_mails(&pool).await, [(ids[1], 3)]);
            assert_eq!(invitations(&pool, weekend).await, ["Ben"]);
        }

        async fn mails(pool: &PgPool) -> i64 {
            sqlx::query_scalar(
                "SELECT count(*) FROM delivery.messages WHERE reference LIKE 'invitation/%'",
            )
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn invite(
            pool: &PgPool,
            cookie: &str,
            gathering_id: i64,
            body: Value,
        ) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/invitations"),
                &body,
            )
            .await
        }

        async fn everyone(pool: &PgPool) -> Value {
            let ids: Vec<i64> = sqlx::query_scalar("SELECT id FROM roster.members ORDER BY id")
                .fetch_all(pool)
                .await
                .unwrap();
            json!({ "memberIds": ids })
        }

        #[tokio::test]
        async fn invitation_without_members_is_refused_and_reaches_nobody() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            for body in [json!({}), json!({ "memberIds": [] })] {
                for gathering in [weekend, weekend + 1] {
                    let (status, refusal) = invite(&pool, &cookie, gathering, body.clone()).await;
                    assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "{body}");
                    assert_eq!(
                        refusal,
                        json!({ "errors": [{ "field": "memberIds", "code": "required" }] })
                    );
                }
            }
            let (status, _) = invite(&pool, "", weekend, json!({})).await;
            assert_eq!(status, StatusCode::UNAUTHORIZED);
            assert_eq!(invitations(&pool, weekend).await, Vec::<String>::new());
            assert_eq!(mails(&pool).await, 0);
        }

        #[tokio::test]
        async fn invite_everyone() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            member(&pool, "Johannes", "en").await;
            sqlx::query("INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Robert', 'Tester', 'robert@example.org', 'de', false)")
                    .execute(&pool)
                    .await
                    .unwrap();
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let (status, body) = invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 3 }));
            assert_eq!(
                invitations(&pool, weekend).await,
                vec!["Clara", "Johannes", "Root"]
            );
            assert_eq!(mails(&pool).await, 3);
        }

        #[tokio::test]
        async fn invitation_succeeds_while_the_mail_server_is_down() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let (status, _) = invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            assert_eq!(status, StatusCode::CREATED);
            let unreachable = delivery::testing::delivery(1);
            delivery::deliver_due(&pool, &unreachable).await.unwrap();
            let waiting: i64 = sqlx::query_scalar("SELECT count(*) FROM delivery.messages WHERE sent_at IS NULL AND failed_at IS NULL AND recipient IS NOT NULL")
                    .fetch_one(&pool)
                    .await
                    .unwrap();
            assert_eq!(
                waiting, 2,
                "the mail waits in the outbox until the server is reachable again"
            );
            assert_eq!(invitations(&pool, weekend).await, vec!["Clara", "Root"]);
        }

        #[tokio::test]
        async fn invite_a_subset() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            member(&pool, "Robert", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let (status, body) = invite(
                &pool,
                &cookie,
                weekend,
                json!({ "memberIds": [clara, johannes] }),
            )
            .await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 2 }));
            assert_eq!(invitations(&pool, weekend).await, vec!["Clara", "Johannes"]);
            assert_eq!(mails(&pool).await, 2);
        }

        #[tokio::test]
        async fn member_added_later() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            member(&pool, "Johannes", "en").await;
            let (_, body) = invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(
                invitations(&pool, weekend).await,
                vec!["Clara", "Johannes", "Root"]
            );
            assert_eq!(mails(&pool).await, 3);
        }

        async fn invitation_secret(pool: &PgPool) -> String {
            let text: String = sqlx::query_scalar("SELECT text_body FROM delivery.messages WHERE reference LIKE 'invitation/%' ORDER BY id DESC LIMIT 1")
                    .fetch_one(pool)
                    .await
                    .unwrap();
            let start = text.find("/invitation#").unwrap() + "/invitation#".len();
            text[start..start + 64].to_owned()
        }

        async fn opens(pool: &PgPool, secret: &str) -> bool {
            let request = Request::get("/api/invitation")
                .header(header::AUTHORIZATION, format!("Bearer {secret}"))
                .body(Body::empty())
                .unwrap();
            let response = api::router(api::testing::state(pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            response.status() == StatusCode::OK
        }

        async fn one_invitation(pool: &PgPool, cookie: &str) -> (i64, Value) {
            let clara = member(pool, "Clara", "de").await;
            let weekend = gathering(pool, "Rehearsal weekend", 10, 12).await;
            invite(pool, cookie, weekend, json!({ "memberIds": [clara] })).await;
            let (_, list) = send(
                api::testing::state(pool.clone()),
                cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            (weekend, list[0].clone())
        }

        async fn resend_invitation(pool: &PgPool, cookie: &str, invitation: &Value) -> StatusCode {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/invitations/{}/resend", invitation["id"]),
                &Value::Null,
            )
            .await
            .0
        }

        async fn progress(pool: &PgPool) -> Vec<(i64, &'static str)> {
            let messages: Vec<(i64, bool, bool)> = sqlx::query_as(
                "SELECT id, sent_at IS NOT NULL, failed_at IS NOT NULL FROM delivery.messages ORDER BY id",
            )
            .fetch_all(pool)
            .await
            .unwrap();
            messages
                .into_iter()
                .map(|message| match message {
                    (id, true, _) => (id, "sent"),
                    (id, _, true) => (id, "failed"),
                    (id, ..) => (id, "waiting"),
                })
                .collect()
        }

        const DELIVERED: &str = "UPDATE delivery.messages SET sent_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL";
        const FAILED_FOR_GOOD: &str = "UPDATE delivery.messages SET failed_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL WHERE sent_at IS NULL";
        const KEPT_WAITING: &str = "UPDATE delivery.messages SET attempts = attempts + 1, next_attempt_at = now() + interval '1 minute'";

        async fn progress_after_a_resend_during_a_delivery(
            outcome: &'static str,
        ) -> Vec<(i64, &'static str)> {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, invitation) = one_invitation(&pool, &cookie).await;
            let mut delivery = pool.begin().await.unwrap();
            sqlx::query("SELECT id FROM delivery.messages FOR UPDATE")
                .execute(&mut *delivery)
                .await
                .unwrap();
            let resending = tokio::spawn({
                let pool = pool.clone();
                async move { resend_invitation(&pool, &cookie, &invitation).await }
            });
            until_requests_wait(&pool, 1).await;
            sqlx::query(outcome).execute(&mut *delivery).await.unwrap();
            delivery.commit().await.unwrap();
            assert_eq!(resending.await.unwrap(), StatusCode::NO_CONTENT);
            progress(&pool).await
        }

        #[tokio::test]
        async fn resend_during_a_delivery_that_succeeds_keeps_the_sent_mail() {
            assert_eq!(
                progress_after_a_resend_during_a_delivery(DELIVERED).await,
                vec![(1, "sent"), (2, "waiting")]
            );
        }

        #[tokio::test]
        async fn resend_during_a_delivery_that_fails_withdraws_the_mail() {
            assert_eq!(
                progress_after_a_resend_during_a_delivery(KEPT_WAITING).await,
                vec![(2, "waiting")]
            );
        }

        struct WaitingMails {
            instance: Instance,
            anna: i64,
            ben: i64,
            weekend: i64,
            project: i64,
        }

        async fn waiting_mails_to_anna_and_ben() -> WaitingMails {
            let instance = instance().await;
            let anna = instance.member("Anna").await;
            let ben = instance.member("Ben").await;
            let both = json!({ "memberIds": [anna, ben] });
            let weekend = gathering(&instance.pool, "Rehearsal weekend", 10, 12).await;
            invite(&instance.pool, &instance.cookie, weekend, both).await;
            let project = instance.project("Passion").await;
            instance.gathering_in(project, 5, 6).await;
            instance.invite(project, &[anna, ben]).await;
            WaitingMails {
                instance,
                anna,
                ben,
                weekend,
                project,
            }
        }

        async fn delivery_to(pool: &PgPool, member: i64) -> Transaction<'static, Postgres> {
            let mut delivery = pool.begin().await.unwrap();
            sqlx::query("SELECT id FROM delivery.messages WHERE member_id = $1 FOR UPDATE")
                .bind(member)
                .execute(&mut *delivery)
                .await
                .unwrap();
            delivery
        }

        async fn addresses_of_mails_to(pool: &PgPool, member: i64) -> Vec<String> {
            sqlx::query_scalar(
                "SELECT recipient FROM delivery.messages WHERE member_id = $1 ORDER BY id",
            )
            .bind(member)
            .fetch_all(pool)
            .await
            .unwrap()
        }

        #[tokio::test]
        async fn address_changed_while_a_sender_waits_for_a_delivery_reaches_the_new_mail() {
            for action in ["reminder", "cancellation", "mail of a project"] {
                let WaitingMails {
                    instance,
                    anna,
                    ben,
                    weekend,
                    project,
                } = waiting_mails_to_anna_and_ben().await;
                let (path, body) = match action {
                    "reminder" => (format!("/api/gatherings/{weekend}/reminders"), Value::Null),
                    "cancellation" => (
                        format!("/api/gatherings/{weekend}/cancellation"),
                        Value::Null,
                    ),
                    _ => (
                        format!("/api/projects/{project}/invitations"),
                        json!({ "memberIds": [anna, ben] }),
                    ),
                };
                let delivery = delivery_to(&instance.pool, anna).await;
                let (sent, ()) = tokio::join!(instance.as_organizer("POST", &path, &body), async {
                    until_requests_wait(&instance.pool, 1).await;
                    let address = json!("new@example.org");
                    tokio::join!(instance.change_member(ben, "mail", address), async {
                        until_requests_wait(&instance.pool, 2).await;
                        delivery.commit().await.unwrap();
                    });
                });
                assert!(sent.status.is_success(), "{action}: {}", sent.status);
                assert_eq!(
                    addresses_of_mails_to(&instance.pool, ben).await,
                    vec!["new@example.org"; 2],
                    "{action}"
                );
            }
        }

        #[tokio::test]
        async fn change_of_an_address_that_waits_for_a_sender_corrects_the_new_mail() {
            let WaitingMails {
                instance,
                anna,
                ben,
                weekend,
                ..
            } = waiting_mails_to_anna_and_ben().await;
            let delivery = delivery_to(&instance.pool, ben).await;
            let ((status, _), ()) =
                tokio::join!(remind(&instance.pool, &instance.cookie, weekend), async {
                    until_requests_wait(&instance.pool, 1).await;
                    let address = json!("new@example.org");
                    tokio::join!(instance.change_member(anna, "mail", address), async {
                        until_requests_wait(&instance.pool, 2).await;
                        delivery.commit().await.unwrap();
                    });
                });
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(
                addresses_of_mails_to(&instance.pool, anna).await,
                vec!["new@example.org"; 2]
            );
        }

        #[tokio::test]
        async fn first_invitation_waits_for_no_delivery_of_another_mail() {
            let WaitingMails { instance, anna, .. } = waiting_mails_to_anna_and_ben().await;
            let concert = gathering(&instance.pool, "Concert", 20, 21).await;
            let _delivery = delivery_to(&instance.pool, anna).await;
            let anna = json!({ "memberIds": [anna] });
            let (status, _) = tokio::time::timeout(
                std::time::Duration::from_secs(10),
                invite(&instance.pool, &instance.cookie, concert, anna),
            )
            .await
            .expect("the invitation must not wait for the delivery");
            assert_eq!(status, StatusCode::CREATED);
        }

        #[tokio::test]
        async fn reminder_replaces_the_waiting_invitation_mail() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, _) = one_invitation(&pool, &cookie).await;
            remind(&pool, &cookie, weekend).await;
            assert_eq!(reminded(&pool).await, vec!["Clara@example.org"]);
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn resend_keeps_sent_and_failed_mail() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, invitation) = one_invitation(&pool, &cookie).await;
            for outcome in [DELIVERED, FAILED_FOR_GOOD] {
                sqlx::query(outcome).execute(&pool).await.unwrap();
                resend_invitation(&pool, &cookie, &invitation).await;
            }
            assert_eq!(
                progress(&pool).await,
                vec![(1, "sent"), (2, "failed"), (3, "waiting")]
            );
        }

        #[tokio::test]
        async fn resend_keeps_waiting_mail_about_anything_else() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, invitation) = one_invitation(&pool, &cookie).await;
            let concert = gathering(&pool, "Concert", 20, 21).await;
            let clara = json!({ "memberIds": [invitation["memberId"]] });
            invite(&pool, &cookie, concert, clara).await;
            for reference in [Some("project/1"), None] {
                sqlx::query("INSERT INTO delivery.messages (member_id, reference, recipient, subject, text_body, html_body) VALUES ($1, $2, 'Clara@example.org', '', '', '')")
                    .bind(invitation["memberId"].as_i64().unwrap())
                    .bind(reference)
                    .execute(&pool)
                    .await
                    .unwrap();
            }
            resend_invitation(&pool, &cookie, &invitation).await;
            assert_eq!(
                progress(&pool).await,
                vec![
                    (2, "waiting"),
                    (3, "waiting"),
                    (4, "waiting"),
                    (5, "waiting")
                ]
            );
        }

        #[tokio::test]
        async fn resend_that_fails_keeps_the_waiting_mail() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, invitation) = one_invitation(&pool, &cookie).await;
            sqlx::raw_sql("CREATE FUNCTION refuse_mail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no mail'; END $$; CREATE TRIGGER refuse_mail BEFORE INSERT ON delivery.messages FOR EACH ROW EXECUTE FUNCTION refuse_mail();")
                .execute(&pool)
                .await
                .unwrap();
            let status = resend_invitation(&pool, &cookie, &invitation).await;
            assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
            assert_eq!(progress(&pool).await, vec![(1, "waiting")]);
            let secret = invitation_secret(&pool).await;
            assert!(opens(&pool, &secret).await);
        }

        #[tokio::test]
        async fn resend() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, invitation) = one_invitation(&pool, &cookie).await;
            assert_eq!(invitation["firstName"], "Clara");
            assert_eq!(invitation["linkActive"], true);
            assert_eq!(invitation["mail"], "waiting");
            let old = invitation_secret(&pool).await;
            for _ in 0..2 {
                let status = resend_invitation(&pool, &cookie, &invitation).await;
                assert_eq!(status, StatusCode::NO_CONTENT);
            }
            let new = invitation_secret(&pool).await;
            assert_ne!(old, new);
            assert_eq!(mails(&pool).await, 1);
            assert!(opens(&pool, &new).await);
        }

        async fn texts_in_outbox(pool: &PgPool) -> Vec<String> {
            sqlx::query_scalar("SELECT text_body FROM delivery.messages ORDER BY id")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn mail_keeps_the_names_it_was_stored_with() {
            for (method, body, resent) in [
                (
                    "PUT",
                    json!({ "name": "Passion 2029" }),
                    Some("Teil des Projekts Passion 2029"),
                ),
                ("DELETE", Value::Null, None),
            ] {
                let database = fresh_database().await;
                let pool = database.pool();
                let (_, cookie) = signed_in_organizer(&pool).await;
                let state = || api::testing::state(pool.clone());
                let (_, project) = send(
                    state(),
                    &cookie,
                    "POST",
                    "/api/projects",
                    &json!({ "name": "Passion 2028" }),
                )
                .await;
                let clara = member(&pool, "Clara", "de").await;
                let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
                sqlx::query(
                    "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
                )
                .bind(weekend)
                .bind(project["id"].as_i64().unwrap())
                .execute(&pool)
                .await
                .unwrap();
                line_up(&pool, &cookie, project["id"].as_i64().unwrap(), &[clara]).await;
                notify(&pool, &cookie, weekend).await;
                let stored = texts_in_outbox(&pool).await;
                assert_eq!(stored.len(), 1);
                assert_eq!(
                    stored[0].lines().nth(3),
                    Some("Teil des Projekts Passion 2028")
                );
                let (status, _) = send(
                    state(),
                    &cookie,
                    method,
                    &format!("/api/projects/{}", project["id"]),
                    &body,
                )
                .await;
                assert!(status.is_success(), "{method}");
                assert_eq!(texts_in_outbox(&pool).await, stored, "{method}");
                let (_, list) = send(
                    state(),
                    &cookie,
                    "GET",
                    &format!("/api/gatherings/{weekend}/invitations"),
                    &Value::Null,
                )
                .await;
                send(
                    state(),
                    &cookie,
                    "POST",
                    &format!("/api/invitations/{}/resend", list[0]["id"]),
                    &Value::Null,
                )
                .await;
                let texts = texts_in_outbox(&pool).await;
                assert_eq!(texts.len(), 1, "{method}");
                match resent {
                    Some(line) => assert_eq!(texts[0].lines().nth(3), Some(line)),
                    None => assert!(!texts[0].contains("Teil de"), "{}", texts[0]),
                }
            }
        }

        #[tokio::test]
        async fn old_link_after_resend() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, invitation) = one_invitation(&pool, &cookie).await;
            let old = invitation_secret(&pool).await;
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", invitation["id"]),
                &Value::Null,
            )
            .await;
            assert!(!opens(&pool, &old).await);
        }

        #[tokio::test]
        async fn revoke_without_resend() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            let secret = invitation_secret(&pool).await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/revocation", invitation["id"]),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert!(!opens(&pool, &secret).await);
            assert_eq!(mails(&pool).await, 1);
            let (_, list) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            assert_eq!(list[0]["linkActive"], false);
        }

        #[tokio::test]
        async fn no_resend_after_the_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            sqlx::query(
                "UPDATE planning.gatherings SET first_day = $2, last_day = $3 WHERE id = $1",
            )
            .bind(weekend)
            .bind(api::testing::day(-3))
            .bind(api::testing::day(-1))
            .execute(&pool)
            .await
            .unwrap();
            let (status, body) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", invitation["id"]),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
            );
            assert_eq!(mails(&pool).await, 1);
        }

        async fn expected_calendar(pool: &PgPool, gathering_id: i64) -> String {
            calendar_file_of(pool, gathering_id).await
        }

        async fn newest_calendar(pool: &PgPool, recipient: &str) -> String {
            sqlx::query_scalar(
                "SELECT calendar FROM delivery.messages WHERE recipient = $1 ORDER BY id DESC LIMIT 1",
            )
            .bind(recipient)
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn change_twice(pool: &PgPool, gathering_id: i64) {
            for _ in 0..2 {
                sqlx::query(
                    "UPDATE planning.gatherings SET version = version + 1, changed_at = now() WHERE id = $1",
                )
                .bind(gathering_id)
                .execute(pool)
                .await
                .unwrap();
            }
        }

        #[tokio::test]
        async fn invitation_carries_the_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            change_twice(&pool, weekend).await;
            invite(&pool, &cookie, weekend, json!({ "memberIds": [clara] })).await;
            let attached = newest_calendar(&pool, "Clara@example.org").await;
            assert_eq!(attached, expected_calendar(&pool, weekend).await);
            for line in ["SEQUENCE:2", "STATUS:CONFIRMED"] {
                assert!(attached.contains(line), "{attached}");
            }
            for name in ["METHOD", "ORGANIZER", "ATTENDEE"] {
                assert!(!attached.contains(name), "{attached}");
            }
        }

        #[tokio::test]
        async fn reminder_and_resend_carry_the_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            change_twice(&pool, weekend).await;
            remind(&pool, &cookie, weekend).await;
            let expected = expected_calendar(&pool, weekend).await;
            assert!(expected.contains("SEQUENCE:2"), "{expected}");
            assert_eq!(reminded(&pool).await, vec!["Clara@example.org"]);
            assert_eq!(newest_calendar(&pool, "Clara@example.org").await, expected);
            change_twice(&pool, weekend).await;
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", invitation["id"]),
                &Value::Null,
            )
            .await;
            let expected = expected_calendar(&pool, weekend).await;
            assert!(expected.contains("SEQUENCE:4"), "{expected}");
            assert_eq!(newest_calendar(&pool, "Clara@example.org").await, expected);
        }

        #[tokio::test]
        async fn cancellation_carries_the_cancelled_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, _) = one_invitation(&pool, &cookie).await;
            let invited = newest_calendar(&pool, "Clara@example.org").await;
            assert!(invited.contains("SEQUENCE:0"), "{invited}");
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            let cancelled = newest_calendar(&pool, "Clara@example.org").await;
            assert_eq!(cancelled, expected_calendar(&pool, weekend).await);
            for line in ["STATUS:CANCELLED", "SEQUENCE:1"] {
                assert!(cancelled.contains(line), "{cancelled}");
            }
            let uid = |file: &str| {
                file.lines()
                    .find(|line| line.starts_with("UID:"))
                    .map(str::to_owned)
            };
            assert_eq!(uid(&cancelled), uid(&invited));
        }

        #[tokio::test]
        async fn cancel_with_mail_to_every_invited_member() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            let span = localization::localizer().date_span(
                "en",
                api::testing::day(10),
                api::testing::day(12),
            );
            let subject = format!("Cancelled: Rehearsal weekend, {span}");
            let cancellations: Vec<(String, String)> = sqlx::query_as(
                    "SELECT recipient, subject FROM delivery.messages WHERE subject NOT LIKE 'Invitation%' AND subject NOT LIKE 'Einladung%' ORDER BY recipient",
                )
                .fetch_all(&pool)
                .await
                .unwrap();
            assert_eq!(
                cancellations,
                vec![
                    ("Johannes@example.org".to_owned(), subject.clone()),
                    ("root@example.org".to_owned(), subject),
                ]
            );
            let (status, body) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
            );
        }

        #[tokio::test]
        async fn cancellation_waits_for_an_invitation_in_progress() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let state = api::testing::state(pool.clone());

            let mut transaction = pool.begin().await.unwrap();
            assert_eq!(invite_within(&mut transaction, weekend, &[clara]).await, 1);
            let cancellation = tokio::spawn({
                let state = state.clone();
                let path = format!("/api/gatherings/{weekend}/cancellation");
                async move { send(state, &cookie, "POST", &path, &Value::Null).await.0 }
            });
            until_requests_wait(&pool, 1).await;
            transaction.commit().await.unwrap();
            assert_eq!(cancellation.await.unwrap(), StatusCode::NO_CONTENT);

            let cancellation_mails: i64 = sqlx::query_scalar(
                "SELECT count(*) FROM delivery.messages WHERE subject LIKE 'Abgesagt%'",
            )
            .fetch_one(&pool)
            .await
            .unwrap();
            assert_eq!(
                cancellation_mails, 1,
                "the member invited meanwhile hears of the cancellation"
            );
        }

        #[tokio::test]
        async fn cancelled_gathering_takes_no_invitations() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            let (status, body) = invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
            );
            assert_eq!(invitations(&pool, weekend).await, Vec::<String>::new());
        }

        #[tokio::test]
        async fn ended_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let past = gathering(&pool, "Herbstcamp", -10, -8).await;
            let (status, body) = invite(&pool, &cookie, past, everyone(&pool).await).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
            );
            assert_eq!(invitations(&pool, past).await, Vec::<String>::new());
        }

        async fn remind(pool: &PgPool, cookie: &str, gathering_id: i64) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/reminders"),
                &Value::Null,
            )
            .await
        }

        async fn reminded(pool: &PgPool) -> Vec<String> {
            sqlx::query_scalar("SELECT recipient FROM delivery.messages WHERE subject LIKE 'Erinnerung%' OR subject LIKE 'Reminder%' ORDER BY recipient")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        async fn answer(pool: &PgPool, gathering_id: i64, first_name: &str, status: &str) {
            sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, changed_by) SELECT invitations.id, $3, 'none', 'member' FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE gathering_id = $1 AND members.first_name = $2")
                .bind(gathering_id)
                .bind(first_name)
                .bind(status)
                .execute(pool)
                .await
                .unwrap();
        }

        async fn secret_hash(
            pool: &PgPool,
            gathering_id: i64,
            first_name: &str,
        ) -> Option<Vec<u8>> {
            sqlx::query_scalar("SELECT invitations.secret_hash FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE gathering_id = $1 AND members.first_name = $2")
                .bind(gathering_id)
                .bind(first_name)
                .fetch_one(pool)
                .await
                .unwrap()
        }

        async fn subjects_and_html(pool: &PgPool) -> Vec<(String, String)> {
            sqlx::query_as("SELECT subject, html_body FROM delivery.messages WHERE recipient IN ('Clara@example.org', 'Johannes@example.org') ORDER BY recipient, id")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn outbox_starts_each_mail_with_its_preheader() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            let mut mails = subjects_and_html(&pool).await;
            remind(&pool, &cookie, weekend).await;
            mails.extend(subjects_and_html(&pool).await);
            cancel_weekend(&pool, &cookie, weekend).await;
            mails.extend(subjects_and_html(&pool).await);
            let preheaders: Vec<&str> = mails
                .iter()
                .map(|(subject, html)| {
                    assert!(
                        html.contains(&format!("<title>{subject}</title>")),
                        "{html}"
                    );
                    let (_, body) = html.split_once("<body").unwrap_or_else(|| panic!("{html}"));
                    let (_, body) = body.split_once('>').unwrap_or_else(|| panic!("{html}"));
                    let body = body
                        .strip_prefix("<div style=\"display:none; mso-hide:all;\">")
                        .unwrap_or_else(|| panic!("{html}"));
                    body.split_once("</div><table role=\"presentation\" class=\"page\"")
                        .unwrap_or_else(|| panic!("{html}"))
                        .0
                })
                .collect();
            assert_eq!(
                preheaders,
                vec![
                    "Sag uns, ob und wann du kommst.",
                    "Tell us whether and when you come.",
                    "Von dir ist noch keine Antwort eingegangen.",
                    "We have no answer from you yet.",
                    "Das Treffen findet nicht statt. Du musst nichts weiter tun.",
                    "The gathering does not take place. There is nothing more for you to do.",
                ]
            );
        }

        #[tokio::test]
        async fn remind_pending_members() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            member(&pool, "Johannes", "en").await;
            member(&pool, "Robert", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            answer(&pool, weekend, "Root", "accepted").await;
            answer(&pool, weekend, "Robert", "tentative").await;
            sqlx::query("UPDATE roster.members SET active = false WHERE first_name = 'Johannes'")
                .execute(&pool)
                .await
                .unwrap();
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 2 }));
            assert_eq!(
                reminded(&pool).await,
                vec!["Clara@example.org", "Johannes@example.org"]
            );
            let first_reminders = progress(&pool).await;
            let (_, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 2 }));
            let kept = progress(&pool)
                .await
                .into_iter()
                .filter(|mail| first_reminders.contains(mail))
                .count();
            assert_eq!(
                kept,
                first_reminders.len() - 2,
                "a second reminder replaces the first one of each member"
            );
            assert_eq!(
                reminded(&pool).await,
                vec!["Clara@example.org", "Johannes@example.org"]
            );
        }

        #[tokio::test]
        async fn old_link_after_reminder() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, _) = one_invitation(&pool, &cookie).await;
            answer(&pool, weekend, "Root", "accepted").await;
            let old = invitation_secret(&pool).await;
            remind(&pool, &cookie, weekend).await;
            let new = invitation_secret(&pool).await;
            assert!(!opens(&pool, &old).await);
            assert!(opens(&pool, &new).await);
        }

        #[tokio::test]
        async fn reminder_skips_revoked_and_includes_failed() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            answer(&pool, weekend, "Root", "accepted").await;
            sqlx::query("UPDATE participation.invitations SET secret_hash = NULL WHERE member_id = (SELECT id FROM roster.members WHERE first_name = 'Clara')")
                .execute(&pool)
                .await
                .unwrap();
            sqlx::query(
                "UPDATE delivery.messages SET failed_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL WHERE member_id = (SELECT id FROM roster.members WHERE first_name = 'Johannes')",
            )
            .execute(&pool)
            .await
            .unwrap();
            let (_, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(reminded(&pool).await, vec!["Johannes@example.org"]);
            assert_eq!(secret_hash(&pool, weekend, "Clara").await, None);
        }

        #[tokio::test]
        async fn nobody_to_remind() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            answer(&pool, weekend, "Root", "accepted").await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 0 }));
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn no_reminder_for_a_closed_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            let before = secret_hash(&pool, weekend, "Root").await;
            sqlx::query(
                "UPDATE planning.gatherings SET first_day = $2, last_day = $3 WHERE id = $1",
            )
            .bind(weekend)
            .bind(api::testing::day(-3))
            .bind(api::testing::day(-1))
            .execute(&pool)
            .await
            .unwrap();
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
            );
            sqlx::query("UPDATE planning.gatherings SET first_day = $2, last_day = $3, cancelled_at = now() WHERE id = $1")
                .bind(weekend)
                .bind(api::testing::day(10))
                .bind(api::testing::day(12))
                .execute(&pool)
                .await
                .unwrap();
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
            );
            assert_eq!(secret_hash(&pool, weekend, "Root").await, before);
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn no_reminder_once_the_gathering_has_begun() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 0, 2).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            let before = secret_hash(&pool, weekend, "Root").await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "begun" }] })
            );
            assert_eq!(secret_hash(&pool, weekend, "Root").await, before);
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn reminder_on_the_day_before_the_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 1, 2).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
        }

        async fn set_deadline(pool: &PgPool, gathering_id: i64, days: i32) {
            sqlx::query("UPDATE planning.gatherings SET response_deadline_days = $2 WHERE id = $1")
                .bind(gathering_id)
                .bind(days)
                .execute(pool)
                .await
                .unwrap();
        }

        #[tokio::test]
        async fn remind_after_the_deadline() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            set_deadline(&pool, weekend, 11).await;
            let before = secret_hash(&pool, weekend, "Root").await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "deadlinePassed" }] })
            );
            assert_eq!(secret_hash(&pool, weekend, "Root").await, before);
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn remind_on_the_last_day_to_answer() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            set_deadline(&pool, weekend, 10).await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
        }

        #[tokio::test]
        async fn invite_and_resend_after_the_deadline() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            set_deadline(&pool, weekend, 11).await;
            let (status, _) = invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            assert_eq!(status, StatusCode::CREATED);
            let (_, list) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            let first = invitation_secret(&pool).await;
            let status = resend_invitation(&pool, &cookie, &list[0]).await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_ne!(invitation_secret(&pool).await, first);
        }

        #[tokio::test]
        async fn invite_and_resend_once_the_gathering_has_begun() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 0, 2).await;
            let (status, _) = invite(&pool, &cookie, weekend, everyone(&pool).await).await;
            assert_eq!(status, StatusCode::CREATED);
            let (_, list) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            let first = invitation_secret(&pool).await;
            let status = resend_invitation(&pool, &cookie, &list[0]).await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_ne!(invitation_secret(&pool).await, first);
        }

        async fn project_of(pool: &PgPool, gathering_id: i64) -> i64 {
            let project: i64 = sqlx::query_scalar(
                "INSERT INTO planning.projects (name) VALUES ('Weihnachtsoratorium') RETURNING id",
            )
            .fetch_one(pool)
            .await
            .unwrap();
            sqlx::query(
                "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(gathering_id)
            .bind(project)
            .execute(pool)
            .await
            .unwrap();
            project
        }

        async fn line_up(pool: &PgPool, cookie: &str, project: i64, members: &[i64]) -> Value {
            let (status, body) = send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": members }),
            )
            .await;
            assert_eq!(status, StatusCode::CREATED, "{body}");
            body
        }

        async fn set_active(pool: &PgPool, member_id: i64, active: bool) {
            sqlx::query("UPDATE roster.members SET active = $2 WHERE id = $1")
                .bind(member_id)
                .bind(active)
                .execute(pool)
                .await
                .unwrap();
        }

        async fn notified(pool: &PgPool, gathering_id: i64, first_name: &str) -> bool {
            sqlx::query_scalar("SELECT invitations.notified FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE gathering_id = $1 AND members.first_name = $2")
                .bind(gathering_id)
                .bind(first_name)
                .fetch_one(pool)
                .await
                .unwrap()
        }

        async fn notify(pool: &PgPool, cookie: &str, gathering_id: i64) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/notifications"),
                &Value::Null,
            )
            .await
        }

        async fn insert_notified(pool: &PgPool, gathering_id: i64, member_id: i64) {
            sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, gen_random_uuid()::text::bytea, true)")
                .bind(gathering_id)
                .bind(member_id)
                .execute(pool)
                .await
                .unwrap();
        }

        #[tokio::test]
        async fn no_plain_invitation_in_a_project() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            project_of(&pool, weekend).await;
            let (status, body) =
                invite(&pool, &cookie, weekend, json!({ "memberIds": [clara] })).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "inProject" }] })
            );
            assert_eq!(invitations(&pool, weekend).await, Vec::<String>::new());
            assert_eq!(mails(&pool).await, 0);
        }

        #[tokio::test]
        async fn line_up_creates_invitations_without_a_link() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            assert!(!notified(&pool, weekend, "Clara").await);
            assert_eq!(secret_hash(&pool, weekend, "Clara").await, None);
            assert_eq!(mails(&pool).await, 0);
            let (_, list) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            assert_eq!(list[0]["notified"], false);
            assert_eq!(list[0]["linkActive"], false);
            assert!(!opens(&pool, &"0".repeat(64)).await);
            assert!(!opens(&pool, "").await);
        }

        #[tokio::test]
        async fn invitation_through_the_action_to_invite_is_notified() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, _) = one_invitation(&pool, &cookie).await;
            assert!(notified(&pool, weekend, "Clara").await);
            sqlx::query("UPDATE delivery.messages SET failed_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL")
                .execute(&pool)
                .await
                .unwrap();
            assert!(notified(&pool, weekend, "Clara").await);
        }

        #[tokio::test]
        async fn notify_the_line_up() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let robert = member(&pool, "Robert", "de").await;
            let dora = member(&pool, "Dora", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            insert_notified(&pool, weekend, dora).await;
            line_up(&pool, &cookie, project, &[clara, johannes, robert]).await;
            set_active(&pool, robert, false).await;
            let (status, body) = notify(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 2 }));
            let notices: Vec<(String, bool)> = sqlx::query_as(
                "SELECT recipient, calendar IS NOT NULL FROM delivery.messages ORDER BY recipient",
            )
            .fetch_all(&pool)
            .await
            .unwrap();
            assert_eq!(
                notices,
                vec![
                    ("Clara@example.org".to_owned(), true),
                    ("Johannes@example.org".to_owned(), true)
                ]
            );
            assert!(notified(&pool, weekend, "Clara").await);
            assert!(notified(&pool, weekend, "Johannes").await);
            assert!(!notified(&pool, weekend, "Robert").await);
            assert!(opens(&pool, &invitation_secret(&pool).await).await);
            let (status, body) = notify(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 0 }));
            assert_eq!(mails(&pool).await, 2);
        }

        #[tokio::test]
        async fn notify_refuses_a_closed_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let cancelled = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let ended = gathering(&pool, "Herbstcamp", -10, -8).await;
            let running = gathering(&pool, "Chorfahrt", -1, 1).await;
            for id in [cancelled, ended, running] {
                let project = project_of(&pool, id).await;
                sqlx::query("UPDATE planning.projects SET name = $2 WHERE id = $1")
                    .bind(project)
                    .bind(format!("Project {id}"))
                    .execute(&pool)
                    .await
                    .unwrap();
                sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, false)")
                    .bind(id)
                    .bind(clara)
                    .execute(&pool)
                    .await
                    .unwrap();
            }
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{cancelled}/cancellation"),
                &Value::Null,
            )
            .await;
            for (id, code) in [(cancelled, "cancelled"), (ended, "ended")] {
                let (status, body) = notify(&pool, &cookie, id).await;
                assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
                assert_eq!(
                    body,
                    json!({ "errors": [{ "field": "gathering", "code": code }] })
                );
            }
            assert_eq!(mails(&pool).await, 0);
            let (status, body) = notify(&pool, &cookie, running).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
            let (status, _) = notify(&pool, &cookie, 999).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
        }

        #[tokio::test]
        async fn notify_without_a_session() {
            let database = fresh_database().await;
            let pool = database.pool();
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, false)")
                .bind(weekend)
                .bind(clara)
                .execute(&pool)
                .await
                .unwrap();
            let (status, _) = notify(&pool, "", weekend).await;
            assert_eq!(status, StatusCode::UNAUTHORIZED);
            assert_eq!(mails(&pool).await, 0);
        }

        #[tokio::test]
        async fn reminder_skips_not_notified_and_inactive_members_in_a_project() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let robert = member(&pool, "Robert", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            insert_notified(&pool, weekend, clara).await;
            insert_notified(&pool, weekend, robert).await;
            line_up(&pool, &cookie, project, &[johannes]).await;
            set_active(&pool, robert, false).await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(reminded(&pool).await, vec!["Clara@example.org"]);
            assert!(!notified(&pool, weekend, "Johannes").await);
        }

        #[tokio::test]
        async fn reminder_reaches_inactive_members_without_a_project() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let robert = member(&pool, "Robert", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            insert_notified(&pool, weekend, robert).await;
            set_active(&pool, robert, false).await;
            let (_, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(reminded(&pool).await, vec!["Robert@example.org"]);
        }

        #[tokio::test]
        async fn cancellation_reaches_only_notified_members() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            insert_notified(&pool, weekend, clara).await;
            line_up(&pool, &cookie, project, &[johannes]).await;
            set_active(&pool, clara, false).await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            let recipients: Vec<String> =
                sqlx::query_scalar("SELECT recipient FROM delivery.messages ORDER BY recipient")
                    .fetch_all(&pool)
                    .await
                    .unwrap();
            assert_eq!(recipients, vec!["Clara@example.org"]);
        }

        async fn insert_taken_out(pool: &PgPool, gathering_id: i64, member_id: i64, by: &str) {
            sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, secret_hash, notified, taken_out) VALUES ($1, $2, gen_random_uuid()::text::bytea, true, $3)")
                .bind(gathering_id)
                .bind(member_id)
                .bind(by)
                .execute(pool)
                .await
                .unwrap();
        }

        async fn cancel_weekend(pool: &PgPool, cookie: &str, gathering_id: i64) {
            let (status, _) = send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
        }

        async fn queued(
            pool: &PgPool,
        ) -> Vec<(i64, Option<i64>, Option<i64>, String, Option<String>)> {
            sqlx::query_as(
                "SELECT member_id, substring(reference FROM '^invitation/(.*)$')::bigint, substring(reference FROM '^project/(.*)$')::bigint, subject, calendar FROM delivery.messages ORDER BY id",
            )
            .fetch_all(pool)
            .await
            .unwrap()
        }

        #[tokio::test]
        async fn asked_member_gets_the_cancellation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let mia = member(&pool, "Mia", "en").await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            insert_notified(&pool, weekend, mia).await;
            named_by_project_mail(&pool, weekend, clara).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            let span = localization::localizer().date_span(
                "de",
                api::testing::day(10),
                api::testing::day(12),
            );
            let mails = queued(&pool).await;
            assert_eq!(mails.len(), 2);
            let (mia_id, mia_invitation, _, _, mia_calendar) = &mails[0];
            assert_eq!(*mia_id, mia);
            assert_eq!(
                *mia_invitation,
                Some(invitation_of(&pool, weekend, mia).await)
            );
            let (clara_id, invitation, project, subject, calendar) = &mails[1];
            assert_eq!(
                (*clara_id, *invitation, *project, subject.as_str()),
                (
                    clara,
                    None,
                    None,
                    format!("Abgesagt: Probenwochenende, {span}").as_str()
                )
            );
            assert_eq!(calendar, mia_calendar);
            assert!(calendar.as_deref().unwrap().contains("STATUS:CANCELLED"));
        }

        #[tokio::test]
        async fn named_member_with_a_not_notified_invitation_gets_the_cancellation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            sqlx::query(
                "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, false)",
            )
            .bind(weekend)
            .bind(clara)
            .execute(&pool)
            .await
            .unwrap();
            cancel_weekend(&pool, &cookie, weekend).await;
            let mails: Vec<_> = queued(&pool)
                .await
                .into_iter()
                .map(|(member, invitation, ..)| (member, invitation))
                .collect();
            assert_eq!(mails, vec![(clara, None)]);
        }

        #[tokio::test]
        async fn one_cancellation_mail_per_member() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let mia = member(&pool, "Mia", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            named_by_project_mail(&pool, weekend, clara).await;
            named_by_project_mail(&pool, weekend, mia).await;
            insert_notified(&pool, weekend, mia).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            let mails: Vec<_> = queued(&pool)
                .await
                .into_iter()
                .map(|(member, invitation, ..)| (member, invitation))
                .collect();
            assert_eq!(
                mails,
                vec![
                    (clara, None),
                    (mia, Some(invitation_of(&pool, weekend, mia).await))
                ]
            );
        }

        #[tokio::test]
        async fn taken_out_named_members_get_no_cancellation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            named_by_project_mail(&pool, weekend, johannes).await;
            insert_taken_out(&pool, weekend, clara, "gathering").await;
            insert_taken_out(&pool, weekend, johannes, "line_up").await;
            cancel_weekend(&pool, &cookie, weekend).await;
            assert_eq!(queued(&pool).await, vec![]);
        }

        #[tokio::test]
        async fn inactive_asked_member_gets_the_cancellation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            set_active(&pool, clara, false).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            assert_eq!(queued(&pool).await.len(), 1);
            assert_eq!(queued(&pool).await[0].0, clara);
        }

        #[tokio::test]
        async fn gathering_left_the_project_after_the_mail() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            sqlx::query("DELETE FROM planning.gathering_projects WHERE gathering_id = $1")
                .bind(weekend)
                .execute(&pool)
                .await
                .unwrap();
            cancel_weekend(&pool, &cookie, weekend).await;
            assert_eq!(queued(&pool).await.len(), 1);
            assert_eq!(queued(&pool).await[0].0, clara);
        }

        #[tokio::test]
        async fn resend_and_revocation_of_a_not_notified_invitation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            let id: i64 = sqlx::query_scalar("SELECT id FROM participation.invitations")
                .fetch_one(&pool)
                .await
                .unwrap();
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{id}/revocation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert!(!notified(&pool, weekend, "Clara").await);
            assert_eq!(mails(&pool).await, 0);
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{id}/resend"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert!(notified(&pool, weekend, "Clara").await);
            assert_eq!(mails(&pool).await, 1);
            assert!(opens(&pool, &invitation_secret(&pool).await).await);
        }

        async fn resend_cancellation(
            pool: &PgPool,
            cookie: &str,
            invitation_id: i64,
        ) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/invitations/{invitation_id}/cancellation-mail"),
                &Value::Null,
            )
            .await
        }

        async fn move_to(pool: &PgPool, gathering_id: i64, first: i32, last: i32) {
            sqlx::query(
                "UPDATE planning.gatherings SET first_day = $2, last_day = $3 WHERE id = $1",
            )
            .bind(gathering_id)
            .bind(api::testing::day(first))
            .bind(api::testing::day(last))
            .execute(pool)
            .await
            .unwrap();
        }

        async fn mail_in_overview(pool: &PgPool, cookie: &str, gathering_id: i64) -> Value {
            let state = api::testing::state(pool.clone());
            let path = format!("/api/gatherings/{gathering_id}/overview");
            let (_, overview) = send(state, cookie, "GET", &path, &Value::Null).await;
            overview["rows"][0]["mail"].clone()
        }

        type StoredMail = (
            Option<String>,
            Option<String>,
            Option<String>,
            Option<String>,
            Option<String>,
            Option<String>,
        );

        async fn newest_mail(pool: &PgPool) -> StoredMail {
            sqlx::query_as("SELECT reference, recipient, subject, text_body, html_body, calendar FROM delivery.messages ORDER BY id DESC LIMIT 1")
                .fetch_one(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn only_the_cancellation_is_resent_equal_to_the_failed_one_and_leaves_the_link() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            let id = invitation["id"].as_i64().unwrap();
            let secret = invitation_secret(&pool).await;
            testing::fail_waiting_mails(&pool).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            let first = newest_mail(&pool).await;
            assert_eq!(first.0, Some(format!("invitation/{id}")));
            assert!(first.2.as_ref().unwrap().starts_with("Abgesagt: "));
            assert!(first.5.as_ref().unwrap().contains("STATUS:CANCELLED"));
            testing::fail_waiting_mails(&pool).await;
            assert_eq!(mail_in_overview(&pool, &cookie, weekend).await, "failed");
            let state = api::testing::state(pool.clone());
            let path = format!("/api/invitations/{id}/resend");
            assert_eq!(
                send(state, &cookie, "POST", &path, &Value::Null).await,
                (
                    StatusCode::UNPROCESSABLE_ENTITY,
                    json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
                )
            );
            assert_eq!(mails(&pool).await, 2);

            let (status, _) = resend_cancellation(&pool, &cookie, id).await;

            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(mails(&pool).await, 3);
            assert_eq!(newest_mail(&pool).await, first);
            let waiting: i64 = sqlx::query_scalar(
                "SELECT count(*) FROM delivery.messages WHERE num_nonnulls(recipient, subject, text_body, html_body, calendar) > 0",
            )
            .fetch_one(&pool)
            .await
            .unwrap();
            assert_eq!(waiting, 1, "the failed mails stay without content");
            assert_eq!(mail_in_overview(&pool, &cookie, weekend).await, "waiting");
            assert!(opens(&pool, &secret).await);
            assert!(!first.3.unwrap().contains("/invitation#"));
            testing::fail_waiting_mails(&pool).await;
            assert_eq!(mail_in_overview(&pool, &cookie, weekend).await, "failed");
        }

        #[tokio::test]
        async fn cancellation_is_resent_to_an_inactive_member_whose_link_stays_revoked() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            let id = invitation["id"].as_i64().unwrap();
            let secret = invitation_secret(&pool).await;
            let state = api::testing::state(pool.clone());
            let path = format!("/api/invitations/{id}/revocation");
            send(state, &cookie, "POST", &path, &Value::Null).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            set_active(&pool, invitation["memberId"].as_i64().unwrap(), false).await;
            testing::fail_waiting_mails(&pool).await;
            let (status, _) = resend_cancellation(&pool, &cookie, id).await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(
                newest_mail(&pool).await.1.as_deref(),
                Some("Clara@example.org")
            );
            assert!(!opens(&pool, &secret).await);
        }

        #[tokio::test]
        async fn cancellation_is_resent_until_the_last_day_of_a_cancelled_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            let id = invitation["id"].as_i64().unwrap();
            let refused = |code: &str| {
                (
                    StatusCode::UNPROCESSABLE_ENTITY,
                    json!({ "errors": [{ "field": "gathering", "code": code }] }),
                )
            };
            assert_eq!(
                resend_cancellation(&pool, &cookie, id).await,
                refused("notCancelled")
            );
            move_to(&pool, weekend, -3, -1).await;
            assert_eq!(
                resend_cancellation(&pool, &cookie, id).await,
                refused("ended")
            );
            move_to(&pool, weekend, -2, 0).await;
            testing::fail_waiting_mails(&pool).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            testing::fail_waiting_mails(&pool).await;
            assert_eq!(mails(&pool).await, 2);
            let (status, _) = resend_cancellation(&pool, &cookie, id).await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(mails(&pool).await, 3);
            move_to(&pool, weekend, -3, -1).await;
            assert_eq!(
                resend_cancellation(&pool, &cookie, id).await,
                refused("ended")
            );
            assert_eq!(mails(&pool).await, 3);
        }

        #[tokio::test]
        async fn second_resend_of_a_cancellation_replaces_the_waiting_one() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            let id = invitation["id"].as_i64().unwrap();
            cancel_weekend(&pool, &cookie, weekend).await;
            testing::fail_waiting_mails(&pool).await;
            for _ in 0..2 {
                let (status, _) = resend_cancellation(&pool, &cookie, id).await;
                assert_eq!(status, StatusCode::NO_CONTENT);
            }
            assert_eq!(progress(&pool).await, vec![(2, "failed"), (4, "waiting")]);
        }

        #[tokio::test]
        async fn address_changed_while_a_resent_cancellation_waits_reaches_the_new_mail() {
            let instance = instance().await;
            let pool = &instance.pool;
            let (weekend, invitation) = one_invitation(pool, &instance.cookie).await;
            let id = invitation["id"].as_i64().unwrap();
            let clara = invitation["memberId"].as_i64().unwrap();
            cancel_weekend(pool, &instance.cookie, weekend).await;
            let delivery = delivery_to(pool, clara).await;
            let address = json!("new@example.org");
            let ((), (status, _)) =
                tokio::join!(instance.change_member(clara, "mail", address), async {
                    until_requests_wait(pool, 1).await;
                    let mut resend = pin!(resend_cancellation(pool, &instance.cookie, id));
                    tokio::select! {
                        _ = &mut resend => panic!("the resend leaves the waiting cancellation"),
                        () = until_requests_wait(pool, 2) => {}
                    }
                    delivery.commit().await.unwrap();
                    resend.await
                });
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(
                addresses_of_mails_to(pool, clara).await,
                vec!["new@example.org"]
            );
        }

        #[tokio::test]
        async fn cancellation_is_not_resent_to_a_member_taken_back_while_the_request_waits() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            let id = invitation["id"].as_i64().unwrap();
            cancel_weekend(&pool, &cookie, weekend).await;
            let before = mails(&pool).await;
            let mut taking_back = pool.begin().await.unwrap();
            sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
                .bind(weekend)
                .execute(&mut *taking_back)
                .await
                .unwrap();
            let resend = tokio::spawn({
                let pool = pool.clone();
                let cookie = cookie.clone();
                async move { resend_cancellation(&pool, &cookie, id).await.0 }
            });
            until_requests_wait(&pool, 1).await;
            sqlx::query("UPDATE participation.invitations SET notified = false, secret_hash = NULL WHERE id = $1")
                .bind(id)
                .execute(&mut *taking_back)
                .await
                .unwrap();
            taking_back.commit().await.unwrap();
            assert_eq!(resend.await.unwrap(), StatusCode::NOT_FOUND);
            assert_eq!(mails(&pool).await, before);
        }

        #[tokio::test]
        async fn cancellation_is_not_resent_without_a_notified_invitation_or_a_session() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            insert_taken_out(&pool, weekend, johannes, "gathering").await;
            cancel_weekend(&pool, &cookie, weekend).await;
            let not_notified = invitation_of(&pool, weekend, clara).await;
            let taken_out = invitation_of(&pool, weekend, johannes).await;
            for id in [not_notified, taken_out, 999_999] {
                let (status, _) = resend_cancellation(&pool, &cookie, id).await;
                assert_eq!(status, StatusCode::NOT_FOUND, "{id}");
            }
            let (status, _) = resend_cancellation(&pool, "", not_notified).await;
            assert_eq!(status, StatusCode::UNAUTHORIZED);
            assert!(!notified(&pool, weekend, "Clara").await);
            assert_eq!(mails(&pool).await, 0);
        }

        async fn change_at(
            pool: &PgPool,
            cookie: &str,
            gathering_id: i64,
            body: Value,
        ) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/line-up"),
                &body,
            )
            .await
        }

        async fn invitation_of(pool: &PgPool, gathering_id: i64, member_id: i64) -> i64 {
            sqlx::query_scalar(
                "SELECT id FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2",
            )
            .bind(gathering_id)
            .bind(member_id)
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn taken_out(pool: &PgPool, gathering_id: i64, member_id: i64) -> Option<String> {
            sqlx::query_scalar(
                "SELECT taken_out FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2",
            )
            .bind(gathering_id)
            .bind(member_id)
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn responses_of(pool: &PgPool, member_id: i64) -> Vec<i64> {
            sqlx::query_scalar("SELECT invitations.gathering_id FROM participation.responses JOIN participation.invitations ON invitations.id = responses.invitation_id WHERE invitations.member_id = $1 ORDER BY 1")
                .bind(member_id)
                .fetch_all(pool)
                .await
                .unwrap()
        }

        async fn secret_of(pool: &PgPool, first_name: &str) -> String {
            let text: String = sqlx::query_scalar("SELECT text_body FROM delivery.messages WHERE recipient = $1 || '@example.org' ORDER BY id DESC LIMIT 1")
                .bind(first_name)
                .fetch_one(pool)
                .await
                .unwrap();
            let start = text.find("/invitation#").unwrap() + "/invitation#".len();
            text[start..start + 64].to_owned()
        }

        async fn outbox(pool: &PgPool) -> Vec<String> {
            sqlx::query_scalar("SELECT recipient FROM delivery.messages ORDER BY id")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        async fn put_gathering(pool: &PgPool, cookie: &str, gathering_id: i64, project: i64) {
            let (status, body) = send(
                api::testing::state(pool.clone()),
                cookie,
                "PUT",
                &format!("/api/gatherings/{gathering_id}"),
                &json!({ "title": "Stimmprobe", "places": ["Wernigerode"], "start": { "date": api::testing::day(10).to_string() }, "end": { "date": api::testing::day(12).to_string() }, "projectIds": [project], "notifyMembers": false }),
            )
            .await;
            assert_eq!(status, StatusCode::OK, "{body}");
        }

        #[tokio::test]
        async fn take_off_one_gathering_and_back() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let ben = member(&pool, "Ben", "de").await;
            let voice_test = gathering(&pool, "Stimmprobe", 10, 12).await;
            let project = project_of(&pool, voice_test).await;
            let rehearsal = gathering(&pool, "Probe", 14, 15).await;
            sqlx::query(
                "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(rehearsal)
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
            line_up(&pool, &cookie, project, &[clara, ben]).await;
            notify(&pool, &cookie, voice_test).await;
            let old_secret = secret_of(&pool, "Clara").await;
            answer(&pool, voice_test, "Clara", "accepted").await;
            answer(&pool, rehearsal, "Clara", "accepted").await;
            let off = invitation_of(&pool, voice_test, clara).await;
            let (status, body) =
                change_at(&pool, &cookie, voice_test, json!({ "takeOff": [off] })).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(body, json!({ "takenOff": 1, "takenBack": 0 }));
            assert_eq!(
                taken_out(&pool, voice_test, clara).await.as_deref(),
                Some("gathering")
            );
            assert_eq!(taken_out(&pool, rehearsal, clara).await, None);
            assert_eq!(responses_of(&pool, clara).await, vec![rehearsal]);
            assert_eq!(outbox(&pool).await, vec!["Ben@example.org"]);
            assert!(opens(&pool, &old_secret).await);

            let dora = member(&pool, "Dora", "de").await;
            line_up(&pool, &cookie, project, &[dora]).await;
            put_gathering(&pool, &cookie, voice_test, project).await;
            set_active(&pool, clara, false).await;
            crate::access::testing::make_organizer(
                &pool,
                "Clara@example.org",
                "Clara",
                "Tester",
                "de",
            )
            .await;
            assert_eq!(
                taken_out(&pool, voice_test, clara).await.as_deref(),
                Some("gathering")
            );

            let (_, body) =
                change_at(&pool, &cookie, voice_test, json!({ "takeBack": [off] })).await;
            assert_eq!(body, json!({ "takenOff": 0, "takenBack": 1 }));
            assert_eq!(taken_out(&pool, voice_test, clara).await, None);
            assert!(!notified(&pool, voice_test, "Clara").await);
            assert_eq!(secret_hash(&pool, voice_test, "Clara").await, None);
            assert!(!opens(&pool, &old_secret).await);
            assert_eq!(outbox(&pool).await, vec!["Ben@example.org"]);
            let (_, body) = notify(&pool, &cookie, voice_test).await;
            assert_eq!(body, json!({ "count": 2 }));
            assert!(opens(&pool, &secret_of(&pool, "Clara").await).await);
        }

        async fn csv_of(pool: &PgPool, cookie: &str, gathering_id: i64) -> String {
            use axum::body::{Body, to_bytes};
            use axum::http::{Request, header};
            use tower::ServiceExt;
            let request = Request::get(format!("/api/gatherings/{gathering_id}/overview.csv"))
                .header(header::COOKIE, cookie)
                .body(Body::empty())
                .unwrap();
            let response = api::router(api::testing::state(pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
            String::from_utf8(bytes.to_vec()).unwrap()
        }

        #[tokio::test]
        async fn taken_out_member_counts_nowhere() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let ben = member(&pool, "Ben", "de").await;
            let dora = member(&pool, "Dora", "de").await;
            let erik = member(&pool, "Erik", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara, ben, dora]).await;
            notify(&pool, &cookie, weekend).await;
            line_up(&pool, &cookie, project, &[erik]).await;
            answer(&pool, weekend, "Clara", "accepted").await;
            let mut off = Vec::new();
            for member_id in [clara, ben, erik] {
                off.push(invitation_of(&pool, weekend, member_id).await);
            }
            sqlx::query("DELETE FROM delivery.messages")
                .execute(&pool)
                .await
                .unwrap();
            let (_, body) = change_at(&pool, &cookie, weekend, json!({ "takeOff": off })).await;
            assert_eq!(body, json!({ "takenOff": 3, "takenBack": 0 }));

            let state = api::testing::state(pool.clone());
            let (_, list) = send(
                state.clone(),
                &cookie,
                "GET",
                "/api/gatherings",
                &Value::Null,
            )
            .await;
            assert_eq!(
                list["upcoming"][0]["counts"],
                json!({ "accepted": 0, "tentative": 0, "declined": 0, "pending": 1, "notified": 1 })
            );
            let (_, listed) = send(
                state.clone(),
                &cookie,
                "GET",
                &format!("/api/projects/{project}/gatherings"),
                &Value::Null,
            )
            .await;
            assert_eq!(listed["upcoming"][0]["counts"]["pending"], 1);
            let (_, overview) = send(
                state.clone(),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/overview"),
                &Value::Null,
            )
            .await;
            assert_eq!(overview["rows"].as_array().unwrap().len(), 1);
            assert_eq!(overview["rows"][0]["firstName"], "Dora");
            assert_eq!(overview["totals"]["accepted"], 0);
            assert_eq!(overview["totals"]["pending"], 1);
            let csv = csv_of(&pool, &cookie, weekend).await;
            assert!(csv.contains("Dora"), "{csv}");
            assert!(!csv.contains("Clara") && !csv.contains("Ben"), "{csv}");
            let (_, invited) = send(
                state.clone(),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            assert_eq!(invited.as_array().unwrap().len(), 1);

            let (_, body) = notify(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 0 }));
            let (_, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(reminded(&pool).await, vec!["Dora@example.org"]);
            sqlx::query("DELETE FROM delivery.messages")
                .execute(&pool)
                .await
                .unwrap();
            let (status, _) = send(
                state,
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(outbox(&pool).await, vec!["Dora@example.org"]);
        }

        #[tokio::test]
        async fn organizer_routes_refuse_a_taken_out_invitation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            notify(&pool, &cookie, weekend).await;
            let secret = secret_of(&pool, "Clara").await;
            let id = invitation_of(&pool, weekend, clara).await;
            change_at(&pool, &cookie, weekend, json!({ "takeOff": [id] })).await;
            let state = api::testing::state(pool.clone());
            for (method, path, body) in [
                ("POST", format!("/api/invitations/{id}/resend"), Value::Null),
                (
                    "POST",
                    format!("/api/invitations/{id}/cancellation-mail"),
                    Value::Null,
                ),
                (
                    "POST",
                    format!("/api/invitations/{id}/revocation"),
                    Value::Null,
                ),
                (
                    "PUT",
                    format!("/api/invitations/{id}/response"),
                    json!({ "status": "declined" }),
                ),
            ] {
                let (status, _) = send(state.clone(), &cookie, method, &path, &body).await;
                assert_eq!(status, StatusCode::NOT_FOUND, "{method} {path}");
            }
            assert!(opens(&pool, &secret).await);
            assert_eq!(responses_of(&pool, clara).await, Vec::<i64>::new());
            assert_eq!(mails(&pool).await, 0);
        }

        #[tokio::test]
        async fn taken_out_member_is_invited_once_the_project_is_gone() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Stimmprobe", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            let id = invitation_of(&pool, weekend, clara).await;
            change_at(&pool, &cookie, weekend, json!({ "takeOff": [id] })).await;
            let path = format!("/api/projects/{project}");
            let state = api::testing::state(pool.clone());
            let (deleted, _) = send(state, &cookie, "DELETE", &path, &Value::Null).await;
            assert_eq!(deleted, StatusCode::NO_CONTENT);
            let (status, body) =
                invite(&pool, &cookie, weekend, json!({ "memberIds": [clara] })).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(taken_out(&pool, weekend, clara).await, None);
            assert!(notified(&pool, weekend, "Clara").await);
            assert_eq!(outbox(&pool).await, vec!["Clara@example.org"]);
            assert!(opens(&pool, &secret_of(&pool, "Clara").await).await);
            let (_, stored) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/counts"),
                &Value::Null,
            )
            .await;
            assert_eq!(stored["pending"], 1);
        }

        #[tokio::test]
        async fn sectional_rehearsal_of_18_out_of_25() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Stimmprobe", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            let mut members = Vec::new();
            for index in 0..25 {
                members.push(member(&pool, &format!("Member{index:02}"), "de").await);
            }
            line_up(&pool, &cookie, project, &members).await;
            for index in 7..18 {
                answer(&pool, weekend, &format!("Member{index:02}"), "accepted").await;
            }
            let (status, listed) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/line-up"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::OK);
            let listed = listed.as_array().unwrap();
            assert_eq!(listed.len(), 25);
            assert_eq!(listed[7]["status"], "accepted");
            assert_eq!(listed[0]["status"], "pending");
            assert_eq!(listed[0]["notified"], false);
            assert_eq!(listed[0]["takenOut"], false);
            let off: Vec<Value> = listed[7..]
                .iter()
                .map(|member| member["invitationId"].clone())
                .collect();
            let (status, body) =
                change_at(&pool, &cookie, weekend, json!({ "takeOff": off })).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(body, json!({ "takenOff": 18, "takenBack": 0 }));
            let (_, overview) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/overview"),
                &Value::Null,
            )
            .await;
            assert_eq!(overview["rows"].as_array().unwrap().len(), 7);
            let left: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.responses")
                .fetch_one(&pool)
                .await
                .unwrap();
            assert_eq!(left, 0);
            assert_eq!(mails(&pool).await, 0);
            let (_, listed) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/line-up"),
                &Value::Null,
            )
            .await;
            assert_eq!(listed[24]["takenOut"], true);
            assert_eq!(listed[24]["status"], "pending");
        }

        #[tokio::test]
        async fn line_up_at_a_gathering_ignores_what_does_not_fit() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let dora = member(&pool, "Dora", "de").await;
            let weekend = gathering(&pool, "Stimmprobe", 10, 12).await;
            let elsewhere = gathering(&pool, "Probe", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            insert_notified(&pool, weekend, dora).await;
            insert_notified(&pool, elsewhere, clara).await;
            sqlx::query(
                "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(elsewhere)
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
            let outside = invitation_of(&pool, weekend, dora).await;
            let other = invitation_of(&pool, elsewhere, clara).await;
            let (_, body) = change_at(
                &pool,
                &cookie,
                weekend,
                json!({ "takeOff": [outside, other, 999] }),
            )
            .await;
            assert_eq!(body, json!({ "takenOff": 0, "takenBack": 0 }));
            assert_eq!(taken_out(&pool, weekend, dora).await, None);
            assert_eq!(taken_out(&pool, elsewhere, clara).await, None);
            sqlx::query(
                "UPDATE participation.invitations SET taken_out = 'gathering' WHERE id = ANY($1)",
            )
            .bind([other, outside])
            .execute(&pool)
            .await
            .unwrap();
            let standing = invitation_of(&pool, weekend, clara).await;
            let (_, body) = change_at(
                &pool,
                &cookie,
                weekend,
                json!({ "takeBack": [other, outside, standing, 999] }),
            )
            .await;
            assert_eq!(body, json!({ "takenOff": 0, "takenBack": 0 }));
            assert_eq!(
                taken_out(&pool, elsewhere, clara).await.as_deref(),
                Some("gathering")
            );
            assert_eq!(
                taken_out(&pool, weekend, dora).await.as_deref(),
                Some("gathering")
            );
            assert_eq!(taken_out(&pool, weekend, clara).await, None);
            let (_, listed) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/line-up"),
                &Value::Null,
            )
            .await;
            assert_eq!(listed.as_array().unwrap().len(), 1);
            assert_eq!(listed[0]["firstName"], "Clara");
        }

        #[tokio::test]
        async fn invitation_in_both_lists_stays_as_is() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let ben = member(&pool, "Ben", "de").await;
            let weekend = gathering(&pool, "Stimmprobe", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara, ben]).await;
            answer(&pool, weekend, "Ben", "accepted").await;
            let off = invitation_of(&pool, weekend, clara).await;
            let both = invitation_of(&pool, weekend, ben).await;
            let (status, body) = change_at(
                &pool,
                &cookie,
                weekend,
                json!({ "takeOff": [off, both], "takeBack": [both] }),
            )
            .await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(body, json!({ "takenOff": 1, "takenBack": 0 }));
            assert_eq!(
                taken_out(&pool, weekend, clara).await.as_deref(),
                Some("gathering")
            );
            assert_eq!(taken_out(&pool, weekend, ben).await, None);
            assert_eq!(responses_of(&pool, ben).await, vec![weekend]);
        }

        #[tokio::test]
        async fn line_up_at_a_closed_or_unknown_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let cancelled = gathering(&pool, "Stimmprobe", 10, 12).await;
            let ended = gathering(&pool, "Herbstcamp", 13, 14).await;
            let project = project_of(&pool, cancelled).await;
            sqlx::query(
                "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(ended)
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
            line_up(&pool, &cookie, project, &[clara]).await;
            sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
                .bind(cancelled)
                .execute(&pool)
                .await
                .unwrap();
            sqlx::query(
                "UPDATE planning.gatherings SET first_day = $2, last_day = $2 WHERE id = $1",
            )
            .bind(ended)
            .bind(api::testing::day(-3))
            .execute(&pool)
            .await
            .unwrap();
            for (id, code) in [(cancelled, "cancelled"), (ended, "ended")] {
                let invitation = invitation_of(&pool, id, clara).await;
                let (status, body) =
                    change_at(&pool, &cookie, id, json!({ "takeOff": [invitation] })).await;
                assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
                assert_eq!(
                    body,
                    json!({ "errors": [{ "field": "gathering", "code": code }] })
                );
                assert_eq!(taken_out(&pool, id, clara).await, None);
            }
            let (status, _) = change_at(&pool, &cookie, 999, json!({ "takeOff": [] })).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                "/api/gatherings/999/line-up",
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            let invitation = invitation_of(&pool, ended, clara).await;
            for method in ["GET", "POST"] {
                let (status, _) = send(
                    api::testing::state(pool.clone()),
                    "",
                    method,
                    &format!("/api/gatherings/{ended}/line-up"),
                    &json!({ "takeOff": [invitation] }),
                )
                .await;
                assert_eq!(status, StatusCode::UNAUTHORIZED, "{method}");
            }
        }
    }
}
