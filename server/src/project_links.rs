#[cfg(test)]
mod tests {
    use crate::participation::testing::calendar_in;
    use delivery_application::{NewMessage, Reference};
    use fluent_bundle::FluentArgs;
    use participation_application::{
        Gathering, GatheringId, Mail, Member, MemberId, Phase, PlannedGathering, PlannedTime,
        PlannedTimes, ProjectId, ProjectMailKind as MailKind, Revision,
    };
    use time::macros::{date, datetime, time};
    use time::{Date, UtcOffset};

    use crate::api;
    use crate::localization;
    use crate::participation::Settings;

    fn gathering(id: i64, title: &str, place: &str, days: (Date, Date)) -> PlannedGathering {
        PlannedGathering {
            times: None,
            days_probable: false,
            places_probable: false,
            gathering: Gathering {
                id: GatheringId(id),
                first_day: days.0,
                last_day: days.1,
                cancelled: false,
                phase: Phase::Open,
                projects: vec![ProjectId(1)],
            },
            title: title.to_owned(),
            places: vec![place.to_owned()],
            description: Some("Bitte Noten mitbringen.".to_owned()),
            deadline_days: None,
            last_day_to_answer: None,
            deadline_passed: false,
            projects_by_name: vec![],
            cancelled_at: None,
            revision: Revision {
                created_at: datetime!(2027-01-10 09:00:00 UTC),
                changed_at: datetime!(2027-01-10 09:00:00 UTC),
                version: 0,
            },
        }
    }

    fn project_mail(
        member: &Member,
        gatherings: &[PlannedGathering],
        settings: &Settings,
        kind: MailKind,
    ) -> NewMessage {
        let mail = Mail::Project {
            kind,
            project: ProjectId(1),
            name: "Weihnachtsoratorium 2027".to_owned(),
            gatherings: gatherings.to_vec(),
            secret: "secret".to_owned(),
        };
        settings.letters().message(member, &mail)
    }

    fn with_deadline(mut named: PlannedGathering, day: Date) -> PlannedGathering {
        named.deadline_days = Some(1);
        named.last_day_to_answer = Some(day);
        named
    }

    fn oratorio() -> Vec<PlannedGathering> {
        vec![
            with_deadline(
                gathering(
                    1,
                    "Probenwochenende Frühjahr",
                    "Kloster Drübeck",
                    (date!(2027 - 03 - 12), date!(2027 - 03 - 14)),
                ),
                date!(2027 - 02 - 25),
            ),
            with_deadline(
                gathering(
                    2,
                    "Generalprobe",
                    "St. Sylvestri",
                    (date!(2027 - 12 - 17), date!(2027 - 12 - 17)),
                ),
                date!(2027 - 12 - 01),
            ),
        ]
    }

    fn mehmet(language: &str) -> Member {
        Member {
            id: MemberId(3),
            first_name: "Mehmet".to_owned(),
            last_name: "Yilmaz".to_owned(),
            mail: "mehmet@example.org".to_owned(),
            language: language.to_owned(),
            active: true,
            section: None,
            sheet_music_form: None,
        }
    }

    fn mail_of(language: &str, gatherings: &[PlannedGathering]) -> NewMessage {
        project_mail(
            &mehmet(language),
            gatherings,
            &api::testing::settings(),
            MailKind::First,
        )
    }

    #[test]
    fn entry_names_the_times_and_the_span_of_the_project_stays_days() {
        let mut gatherings = oratorio();
        let planned = |time| PlannedTime {
            time,
            zone: "Europe/Berlin".to_owned(),
            offset: UtcOffset::UTC,
            rules: vec![],
        };
        gatherings[0].times = Some(PlannedTimes {
            start: planned(time!(18:00)),
            end: planned(time!(15:00)),
        });
        for (language, entry, whole_day, span) in [
            (
                "de",
                "Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 15:00",
                "Freitag, 17. Dezember 2027",
                "12. März – 17. Dezember 2027, 2 Treffen",
            ),
            (
                "en",
                "Friday, March 12, 18:00 to Sunday, March 14, 2027, 15:00",
                "Friday, December 17, 2027",
                "March 12 – December 17, 2027, 2 gatherings",
            ),
        ] {
            let mail = mail_of(language, &gatherings);
            let text = mail.text.replace('\u{a0}', " ");
            let html = mail.html.replace('\u{a0}', " ");
            for line in [entry, whole_day, span] {
                assert!(text.contains(&format!("\n{line}\n")), "{text}");
                assert!(html.contains(&format!(">{line}</p>")), "{html}");
            }
        }
    }

    #[test]
    fn marks_stand_in_the_entry_and_never_in_the_span_of_the_project() {
        let mut gatherings = oratorio();
        gatherings[0].days_probable = true;
        gatherings[0].places_probable = true;
        for (language, place, date, span) in [
            (
                "de",
                "März 2027, voraussichtlich Kloster Drübeck",
                "Voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027",
                "12. März – 17. Dezember 2027, 2 Treffen",
            ),
            (
                "en",
                "March 2027, probably Kloster Drübeck",
                "Probably Friday, March 12 to Sunday, March 14, 2027",
                "March 12 – December 17, 2027, 2 gatherings",
            ),
        ] {
            let mail = mail_of(language, &gatherings);
            let text = mail.text.replace('\u{a0}', " ");
            let html = mail.html.replace('\u{a0}', " ");
            assert!(
                text.contains(&format!("\n{place}\nProbenwochenende Frühjahr\n{date}\n")),
                "{text}"
            );
            for line in [place, date, span] {
                assert!(text.contains(&format!("\n{line}\n")), "{text}");
                assert!(html.contains(&format!(">{line}</p>")), "{html}");
            }
        }
    }

    #[test]
    fn english_plain_text_with_two_gatherings() {
        let mail = mail_of("en", &oratorio());
        let lines = [
            "Weihnachtsoratorium 2027",
            "March 12 – December 17, 2027, 2 gatherings",
            "",
            "Hello Mehmet,",
            "",
            "we are asking whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.",
            "",
            "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do.",
            "",
            "https://adunata.example.org/project#secret",
            "",
            "This link is personal. Please do not forward this mail, because it works without a password.",
            "",
            "---",
            "",
            "Kloster Drübeck, March 2027",
            "Probenwochenende Frühjahr",
            "Friday, March 12 to Sunday, March 14, 2027",
            "Answers until the end of February 25, 2027",
            "",
            "St. Sylvestri, December 2027",
            "Generalprobe",
            "Friday, December 17, 2027",
            "Answers until the end of December 1, 2027",
            "",
            "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.",
            "",
        ];
        assert_eq!(mail.text, lines.join("\n"));
        assert_eq!(
            mail.subject,
            "Invitation: Weihnachtsoratorium 2027, 2 gatherings"
        );
        assert_eq!(
            mail.preheader,
            "Will you take part? Tell us for each gathering whether you come."
        );
        assert_eq!(mail.reference, Some(Reference("project/1".to_owned())));
    }

    #[test]
    fn entry_of_a_gathering_without_a_place() {
        let mut gatherings = oratorio();
        gatherings[0].places = vec![];
        for (language, place) in [
            ("en", "Place to follow, March 2027"),
            ("de", "Ort folgt, März 2027"),
        ] {
            for kind in [MailKind::First, MailKind::Reminder] {
                let settings = api::testing::settings();
                let mail = project_mail(&mehmet(language), &gatherings, &settings, kind);
                assert!(
                    mail.text
                        .contains(&format!("\n{place}\nProbenwochenende Frühjahr\n")),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(">{place}</p>")),
                    "{}",
                    mail.html
                );
            }
        }
    }

    #[test]
    fn german_texts() {
        let mail = mail_of("de", &oratorio());
        for expected in [
            "wir fragen dich, ob du im Projekt Weihnachtsoratorium 2027 mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.",
            "Sagst du ein Treffen mit Ja oder Vielleicht zu, wirkst du mit. Wirkst du nicht mit, musst du nichts tun.",
            "Antworten bis einschließlich 25. Februar 2027",
            "Die angehängte Datei trägt die Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet.",
        ] {
            assert!(mail.text.contains(expected), "{expected} in {}", mail.text);
            assert!(
                mail.html
                    .contains(&delivery_application::escape_html(expected)),
                "{expected} in {}",
                mail.html
            );
        }
        assert_eq!(
            mail.subject,
            "Einladung: Weihnachtsoratorium 2027, 2 Treffen"
        );
        assert_eq!(
            mail.preheader,
            "Wirkst du mit? Sag uns zu jedem Treffen, ob du kommst."
        );
    }

    #[test]
    fn one_gathering() {
        let one = &oratorio()[..1];
        let english = mail_of("en", one);
        assert_eq!(
            english.subject,
            "Invitation: Weihnachtsoratorium 2027, one gathering"
        );
        assert!(
            english.text.contains("March 12–14, 2027, 1 gathering\n"),
            "{}",
            english.text
        );
        assert!(english.text.contains("The attached file adds the gathering to your calendar. That does not answer the invitation yet.\n"));
        let german = mail_of("de", one);
        assert_eq!(
            german.subject,
            "Einladung: Weihnachtsoratorium 2027, ein Treffen"
        );
        assert!(german.text.contains("Die angehängte Datei trägt das Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet.\n"));
    }

    #[test]
    fn span_ends_at_the_latest_last_day() {
        let mail = mail_of(
            "en",
            &[
                gathering(
                    1,
                    "Chorlager",
                    "Kloster Drübeck",
                    (date!(2027 - 03 - 01), date!(2027 - 03 - 30)),
                ),
                gathering(
                    2,
                    "Konzert",
                    "St. Sylvestri",
                    (date!(2027 - 03 - 10), date!(2027 - 03 - 12)),
                ),
            ],
        );
        assert!(
            mail.text.contains("March 1–30, 2027, 2 gatherings\n"),
            "{}",
            mail.text
        );
    }

    #[test]
    fn span_starts_at_the_earliest_first_day() {
        let mail = mail_of(
            "en",
            &[
                gathering(
                    2,
                    "Konzert",
                    "St. Sylvestri",
                    (date!(2027 - 03 - 10), date!(2027 - 03 - 12)),
                ),
                gathering(
                    1,
                    "Probe",
                    "Gemeindehaus",
                    (date!(2027 - 03 - 01), date!(2027 - 03 - 01)),
                ),
            ],
        );
        assert!(
            mail.text.contains("March 1–12, 2027, 2 gatherings\n"),
            "{}",
            mail.text
        );
    }

    #[test]
    fn order_of_the_html_part() {
        let mail = mail_of("en", &oratorio());
        let parts = [
            "<h1",
            "Weihnachtsoratorium 2027</h1>",
            "March 12 – December 17, 2027, 2 gatherings",
            "Hello Mehmet,",
            "we are asking whether you take part",
            "If you answer Yes or Maybe",
            "href=\"https://adunata.example.org/project#secret\"",
            "Answer now",
            "This link is personal.",
            "<hr style=\"margin: 24px 0 16px;\">",
            "Kloster Drübeck, March 2027",
            "font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">Probenwochenende Frühjahr</strong>",
            "Friday, March 12 to Sunday, March 14, 2027",
            "Answers until the end of February 25, 2027",
            "font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">Generalprobe</strong>",
            "The attached file adds the gatherings to your calendar.",
        ];
        let mut from = 0;
        for part in parts {
            let found = mail.html[from..]
                .find(part)
                .unwrap_or_else(|| panic!("{part} after {from} in {}", mail.html));
            from += found + part.len();
        }
        assert_eq!(mail.html.matches("<h1").count(), 1);
        assert_eq!(mail.html.matches("font-weight: 700").count(), 1);
        for absent in ["<h2", "<h3", "Bitte Noten", "strip"] {
            assert!(!mail.html.contains(absent), "{absent}");
            assert!(!mail.text.contains(absent), "{absent}");
        }
        for absent in ["tentative", "Tentative"] {
            assert!(!mail.html.contains(absent) && !mail.text.contains(absent));
        }
    }

    #[test]
    fn lines_of_the_deadline() {
        let mut gatherings = oratorio();
        gatherings[0].deadline_passed = true;
        gatherings[1].deadline_days = None;
        gatherings[1].last_day_to_answer = None;
        let mut begun = gathering(
            3,
            "Konzert",
            "St. Sylvestri",
            (date!(2027 - 12 - 18), date!(2027 - 12 - 19)),
        );
        begun.gathering.phase = Phase::Begun;
        begun = with_deadline(begun, date!(2027 - 12 - 01));
        gatherings.push(begun);
        let mail = mail_of("en", &gatherings);
        for part in [&mail.text, &mail.html] {
            assert!(part.contains("The deadline has passed."), "{part}");
            assert!(part.contains("The gathering has begun."), "{part}");
            assert!(!part.contains("Answers until"), "{part}");
        }
        assert!(
            mail.text
                .contains("Generalprobe\nFriday, December 17, 2027\n\n"),
            "{}",
            mail.text
        );
        let german = mail_of("de", &gatherings);
        assert!(german.text.contains("Die Frist ist abgelaufen."));
        assert!(german.text.contains("Das Treffen hat begonnen."));
    }

    #[test]
    fn calendar_file_holds_every_gathering() {
        let gatherings = oratorio();
        let mail = mail_of("en", &gatherings);
        assert_eq!(mail.calendar, Some(calendar_in("en", &gatherings)));
    }

    fn again_of(
        language: &str,
        gatherings: &[PlannedGathering],
        ensemble_name: Option<&str>,
    ) -> NewMessage {
        project_mail(
            &mehmet(language),
            gatherings,
            &Settings {
                ensemble_name: ensemble_name.map(str::to_owned),
                ..api::testing::settings()
            },
            MailKind::Again,
        )
    }

    #[test]
    fn invite_again_subjects() {
        let one = &oratorio()[..1];
        for (language, gatherings, subject) in [
            (
                "en",
                &oratorio()[..],
                "Once more: Weihnachtsoratorium 2027, 2 gatherings",
            ),
            (
                "de",
                &oratorio()[..],
                "Noch einmal: Weihnachtsoratorium 2027, 2 Treffen",
            ),
            (
                "en",
                one,
                "Once more: Weihnachtsoratorium 2027, one gathering",
            ),
            (
                "de",
                one,
                "Noch einmal: Weihnachtsoratorium 2027, ein Treffen",
            ),
        ] {
            assert_eq!(again_of(language, gatherings, None).subject, subject);
        }
    }

    #[test]
    fn invite_again_html_with_the_name_of_the_ensemble() {
        let mail = again_of("en", &oratorio(), Some("Kammerchor"));
        assert_eq!(
            mail.preheader,
            "We are asking once more whether you take part."
        );
        let parts = [
            "<h1",
            "Weihnachtsoratorium 2027</h1>",
            "Hello Mehmet,",
            "we are asking once more whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.",
            "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button. A reply to this mail does not arrive.",
            "href=\"https://adunata.example.org/project#secret\"",
            "Answer now",
            "This link is personal.",
            "<hr style=\"margin: 24px 0 16px;\">",
            "Probenwochenende Frühjahr",
            "Generalprobe",
            "The attached file adds the gatherings to your calendar.",
        ];
        let mut from = 0;
        for part in parts {
            let found = mail.html[from..]
                .find(part)
                .unwrap_or_else(|| panic!("{part} after {from} in {}", mail.html));
            from += found + part.len();
        }
        assert_eq!(mail.html.matches("<h1").count(), 1);
        for absent in ["Bitte Noten", "tentative", "through the link"] {
            assert!(!mail.html.contains(absent), "{absent}");
        }
        assert!(
            mail.text
                .contains("Answer through the link. A reply to this mail does not arrive.")
        );
        assert_eq!(mail.calendar, Some(calendar_in("en", &oratorio())));
    }

    #[test]
    fn invite_again_german_plain_text_without_the_name_of_the_ensemble() {
        let mail = again_of("de", &oratorio(), None);
        let english = again_of("en", &oratorio(), None);
        assert!(english.text.contains("there is nothing to do. Answer through the link. A reply to this mail does not arrive.\n"), "{}", english.text);
        assert!(
            mail.text.contains("wir fragen dich noch einmal, ob du im Projekt Weihnachtsoratorium 2027 mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.\n"),
            "{}",
            mail.text
        );
        let localizer = localization::localizer();
        let args = FluentArgs::new();
        let join = format!(
            "{} {}\n\nhttps://adunata.example.org/project#secret\n",
            localizer.message("de", "project-mail-join", &args),
            localizer.message("de", "reminder-mail-reply-link", &args)
        );
        assert!(mail.text.contains(&join), "{}", mail.text);
        assert!(mail.text.contains("\n---\n"));
        assert!(!mail.text.contains(&mail.preheader));
    }

    fn reminder_of(
        language: &str,
        gatherings: &[PlannedGathering],
        ensemble_name: Option<&str>,
    ) -> NewMessage {
        project_mail(
            &mehmet(language),
            gatherings,
            &Settings {
                ensemble_name: ensemble_name.map(str::to_owned),
                ..api::testing::settings()
            },
            MailKind::Reminder,
        )
    }

    #[test]
    fn mails_of_a_project_with_a_contact_mail_address() {
        for (language, join, by_button, by_link, sentence) in [
            (
                "en",
                "If you do not take part, there is nothing to do. ",
                "Answer with the button.</p>",
                "Answer through the link.\n\n",
                "A reply to this mail",
            ),
            (
                "de",
                "Wirkst du nicht mit, musst du nichts tun. ",
                "Antworte über den Button.</p>",
                "Antworte über den Link.\n\n",
                "Eine Antwort auf diese Mail",
            ),
        ] {
            for ensemble_name in [None, Some("Kammerchor")] {
                let settings = Settings {
                    contact_mail: Some("orga@example.org".parse().unwrap()),
                    ensemble_name: ensemble_name.map(str::to_owned),
                    ..api::testing::settings()
                };
                for (kind, before) in [
                    (MailKind::Again, join),
                    (MailKind::Notification, ""),
                    (MailKind::Reminder, ""),
                ] {
                    let mail = project_mail(&mehmet(language), &oratorio(), &settings, kind);
                    let html = format!("{before}{by_button}");
                    let text = format!("{before}{by_link}");
                    assert!(mail.html.contains(&html), "{html} in {}", mail.html);
                    assert!(mail.text.contains(&text), "{text} in {}", mail.text);
                    assert!(!mail.html.contains(sentence), "{}", mail.html);
                    assert!(!mail.text.contains(sentence), "{}", mail.text);
                }
            }
        }
    }

    fn three_gatherings() -> Vec<PlannedGathering> {
        let mut gatherings = oratorio();
        gatherings.push(gathering(
            3,
            "Konzert",
            "St. Sylvestri",
            (date!(2027 - 12 - 18), date!(2027 - 12 - 18)),
        ));
        gatherings
    }

    fn notification_of(
        language: &str,
        gatherings: &[PlannedGathering],
        ensemble_name: Option<&str>,
    ) -> NewMessage {
        project_mail(
            &mehmet(language),
            gatherings,
            &Settings {
                ensemble_name: ensemble_name.map(str::to_owned),
                ..api::testing::settings()
            },
            MailKind::Notification,
        )
    }

    #[test]
    fn notification_subjects_and_preheaders() {
        for (language, count, subject, preheader) in [
            (
                "en",
                1,
                "Invitation: Weihnachtsoratorium 2027, one gathering",
                "Tell us whether you come to Probenwochenende Frühjahr.",
            ),
            (
                "en",
                2,
                "Invitation: Weihnachtsoratorium 2027, 2 gatherings",
                "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe.",
            ),
            (
                "de",
                1,
                "Einladung: Weihnachtsoratorium 2027, ein Treffen",
                "Sag uns zum Treffen Probenwochenende Frühjahr, ob du kommst.",
            ),
            (
                "de",
                2,
                "Einladung: Weihnachtsoratorium 2027, 2 Treffen",
                "Sag uns zu den Treffen Probenwochenende Frühjahr und Generalprobe, ob du kommst.",
            ),
        ] {
            let mail = notification_of(language, &oratorio()[..count], None);
            assert_eq!(mail.subject, subject);
            assert_eq!(mail.preheader, preheader);
            assert!(!mail.text.contains(preheader), "{}", mail.text);
        }
    }

    fn begun(mut planned: PlannedGathering) -> PlannedGathering {
        planned.gathering.phase = Phase::Begun;
        planned
    }

    #[test]
    fn notification_of_begun_gatherings_asks_for_no_answer() {
        let cases = [
            (
                "en",
                1,
                "The gathering has begun. Responses are closed.",
                "you are in the line-up of Weihnachtsoratorium 2027. The gathering below has begun, so you can no longer respond through your personal link. Speak with the people who plan the project.",
                "The attached file adds the gathering to your calendar.",
            ),
            (
                "en",
                2,
                "The gatherings have begun. Responses are closed.",
                "you are in the line-up of Weihnachtsoratorium 2027. The gatherings below have begun, so you can no longer respond through your personal link. Speak with the people who plan the project.",
                "The attached file adds the gatherings to your calendar.",
            ),
            (
                "de",
                1,
                "Das Treffen hat begonnen. Antworten geht nicht mehr.",
                "du wirkst im Projekt Weihnachtsoratorium 2027 mit. Das Treffen unten hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Projekt planen.",
                "Die angehängte Datei trägt das Treffen in deinen Kalender ein.",
            ),
            (
                "de",
                2,
                "Die Treffen haben begonnen. Antworten geht nicht mehr.",
                "du wirkst im Projekt Weihnachtsoratorium 2027 mit. Die Treffen unten haben begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Projekt planen.",
                "Die angehängte Datei trägt die Treffen in deinen Kalender ein.",
            ),
        ];
        for (language, count, preheader, request, calendar) in cases {
            let gatherings: Vec<_> = oratorio().into_iter().take(count).map(begun).collect();
            let mail = notification_of(language, &gatherings, None);
            assert_eq!(mail.preheader, preheader);
            let link = "https://adunata.example.org/project#secret";
            let request_and_link = format!("\n\n{request}\n\n{link}\n\n");
            assert!(mail.text.contains(&request_and_link), "{}", mail.text);
            assert!(mail.html.contains(request), "{}", mail.html);
            assert!(
                mail.text.ends_with(&format!("\n{calendar}\n")),
                "{}",
                mail.text
            );
            assert!(
                mail.html.contains(&format!(">{calendar}<")),
                "{}",
                mail.html
            );
            let (button, asking) = if language == "en" {
                (
                    "View gathering",
                    [
                        "Tell us",
                        "Answer now",
                        "Answer with the button",
                        "Answer through the link",
                    ],
                )
            } else {
                (
                    "Treffen ansehen",
                    [
                        "Sag uns",
                        "Jetzt antworten",
                        "Antworte über",
                        "Damit hast du",
                    ],
                )
            };
            assert!(mail.html.contains(button), "{}", mail.html);
            for part in [&mail.text, &mail.html] {
                for sentence in asking {
                    assert!(!part.contains(sentence), "{sentence} in {part}");
                }
            }
        }
    }

    #[test]
    fn notification_asks_for_an_answer_while_one_gathering_has_not_begun() {
        let [weekend, rehearsal] = <[_; 2]>::try_from(oratorio()).unwrap();
        let mut deadline_passed = rehearsal.clone();
        deadline_passed.gathering.phase = Phase::DeadlinePassed;
        deadline_passed.deadline_passed = true;
        for other in [rehearsal, deadline_passed] {
            let mail = notification_of("en", &[begun(weekend.clone()), other], None);
            assert!(
                mail.text.contains("\nyou are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.\n\nAnswer through the link."),
                "{}",
                mail.text
            );
            assert!(mail.html.contains("Answer now"), "{}", mail.html);
            assert!(
                mail.text
                    .contains("March 14, 2027\nThe gathering has begun.\n"),
                "{}",
                mail.text
            );
        }
    }

    #[test]
    fn notification_english_plain_text_with_two_gatherings() {
        let mail = notification_of("en", &oratorio(), None);
        let lines = [
            "Weihnachtsoratorium 2027",
            "March 12 – December 17, 2027, 2 gatherings",
            "",
            "Hello Mehmet,",
            "",
            "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.",
            "",
            "Answer through the link. A reply to this mail does not arrive.",
            "",
            "https://adunata.example.org/project#secret",
            "",
            "This link is personal. Please do not forward this mail, because it works without a password.",
            "",
            "---",
            "",
            "Kloster Drübeck, March 2027",
            "Probenwochenende Frühjahr",
            "Friday, March 12 to Sunday, March 14, 2027",
            "Answers until the end of February 25, 2027",
            "",
            "St. Sylvestri, December 2027",
            "Generalprobe",
            "Friday, December 17, 2027",
            "Answers until the end of December 1, 2027",
            "",
            "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.",
            "",
        ];
        assert_eq!(mail.text, lines.join("\n"));
        assert_eq!(mail.calendar, Some(calendar_in("en", &oratorio())));
    }

    #[test]
    fn notification_order_of_the_html_part() {
        let mail = notification_of("en", &oratorio(), Some("Kammerchor"));
        let parts = [
            "<h1",
            "Weihnachtsoratorium 2027</h1>",
            "March 12 – December 17, 2027, 2 gatherings",
            "Hello Mehmet,",
            "you are in the line-up of Weihnachtsoratorium 2027.",
            "Answer with the button. A reply to this mail does not arrive.",
            "href=\"https://adunata.example.org/project#secret\"",
            "Answer now",
            "This link is personal.",
            "<hr",
            "Probenwochenende Frühjahr",
            "Generalprobe",
            "The attached file adds the gatherings to your calendar.",
        ];
        let mut from = 0;
        for part in parts {
            let found = mail.html[from..]
                .find(part)
                .unwrap_or_else(|| panic!("{part} after {from} in {}", mail.html));
            from += found + part.len();
        }
        assert_eq!(mail.html.matches("<h1").count(), 1);
    }

    #[test]
    fn notification_neither_asks_for_participation_nor_reads_like_a_reminder() {
        let english = [
            "Will you take part?",
            "whether you take part",
            "you join the line-up",
            "once more",
            "Reminder",
            "no answer",
        ];
        let german = [
            "Wirkst du mit?",
            "ob du im Projekt",
            "wirkst du mit.",
            "noch einmal",
            "Erinnerung",
            "keine Antwort",
        ];
        for (language, sentences, request) in [
            ("en", english, "you are in the line-up of"),
            (
                "de",
                german,
                "du wirkst im Projekt Weihnachtsoratorium 2027 mit. Sag uns zu den Treffen unten, ob du kommst.",
            ),
        ] {
            let mail = notification_of(language, &oratorio(), None);
            for part in [&mail.text, &mail.html] {
                assert!(part.contains(request), "{part}");
                for sentence in sentences {
                    assert!(!part.contains(sentence), "{sentence} in {part}");
                }
                assert!(!part.contains("Bitte Noten"), "{part}");
            }
            for sentence in sentences {
                assert!(!mail.preheader.contains(sentence), "{}", mail.preheader);
            }
        }
    }

    #[test]
    fn reminder_subjects_and_preheaders() {
        let all = three_gatherings();
        for (language, count, subject, preheader) in [
            (
                "en",
                1,
                "Your gatherings in Weihnachtsoratorium 2027: one open",
                "Tell us whether you come to Probenwochenende Frühjahr.",
            ),
            (
                "en",
                2,
                "Your gatherings in Weihnachtsoratorium 2027: 2 open",
                "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe.",
            ),
            (
                "en",
                3,
                "Your gatherings in Weihnachtsoratorium 2027: 3 open",
                "Tell us whether you come to Probenwochenende Frühjahr and 2 more gatherings.",
            ),
            (
                "de",
                1,
                "Erinnerung: Weihnachtsoratorium 2027, ein Treffen offen",
                "Sag uns zum Treffen Probenwochenende Frühjahr, ob du kommst.",
            ),
            (
                "de",
                2,
                "Erinnerung: Weihnachtsoratorium 2027, 2 Treffen offen",
                "Sag uns zu den Treffen Probenwochenende Frühjahr und Generalprobe, ob du kommst.",
            ),
            (
                "de",
                3,
                "Erinnerung: Weihnachtsoratorium 2027, 3 Treffen offen",
                "Sag uns zum Treffen Probenwochenende Frühjahr und zu 2 weiteren Treffen, ob du kommst.",
            ),
        ] {
            let mail = reminder_of(language, &all[..count], None);
            assert_eq!(mail.subject, subject);
            assert_eq!(mail.preheader, preheader);
            assert!(!mail.text.contains(preheader), "{}", mail.text);
        }
    }

    #[test]
    fn reminder_english_plain_text_with_one_gathering() {
        let mail = reminder_of("en", &oratorio()[1..], None);
        let lines = [
            "Weihnachtsoratorium 2027",
            "one open gathering",
            "",
            "Hello Mehmet,",
            "",
            "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.",
            "",
            "Answer through the link. A reply to this mail does not arrive.",
            "",
            "https://adunata.example.org/project#secret",
            "",
            "This link is personal. Please do not forward this mail, because it works without a password.",
            "",
            "---",
            "",
            "St. Sylvestri, December 2027",
            "Generalprobe",
            "Friday, December 17, 2027",
            "Answers until the end of December 1, 2027",
            "",
            "The attached file adds the gathering to your calendar. That does not answer the invitation yet.",
            "",
        ];
        assert_eq!(mail.text, lines.join("\n"));
        assert!(
            mail.html
                .contains("Answer with the button. A reply to this mail does not arrive.")
        );
        assert_eq!(mail.calendar, Some(calendar_in("en", &oratorio()[1..])));
    }

    #[test]
    fn reminder_html_with_the_name_of_the_ensemble() {
        let mail = reminder_of("en", &oratorio(), Some("Kammerchor"));
        let parts = [
            "<h1",
            "Weihnachtsoratorium 2027</h1>",
            "2 open gatherings",
            "Hello Mehmet,",
            "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.",
            "Answer with the button. A reply to this mail does not arrive.",
            "href=\"https://adunata.example.org/project#secret\"",
            "Answer now",
            "This link is personal.",
            "<hr style=\"margin: 24px 0 16px;\">",
            "font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">Probenwochenende Frühjahr</strong>",
            "font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">Generalprobe</strong>",
            "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.",
        ];
        let mut from = 0;
        for part in parts {
            let found = mail.html[from..]
                .find(part)
                .unwrap_or_else(|| panic!("{part} after {from} in {}", mail.html));
            from += found + part.len();
        }
        assert_eq!(mail.html.matches("<h1").count(), 1);
        assert!(
            mail.text
                .contains("Answer through the link. A reply to this mail does not arrive.\n")
        );
    }

    #[test]
    fn mails_of_a_project_without_the_name_of_the_ensemble_do_not_name_the_product() {
        for (language, by_button, by_link) in [
            (
                "en",
                "Answer with the button. A reply to this mail does not arrive.",
                "Answer through the link. A reply to this mail does not arrive.",
            ),
            (
                "de",
                "Antworte über den Button. Eine Antwort auf diese Mail kommt nicht an.",
                "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.",
            ),
        ] {
            for mail in [
                again_of(language, &oratorio(), None),
                notification_of(language, &oratorio(), None),
                reminder_of(language, &oratorio(), None),
            ] {
                assert!(mail.html.contains(by_button), "{}", mail.html);
                assert!(mail.text.contains(by_link), "{}", mail.text);
                for part in [&mail.subject, &mail.html, &mail.text] {
                    assert!(!part.contains("Adunata"), "{part}");
                }
            }
        }
    }

    #[test]
    fn reminder_leaves_out_description_span_and_earlier_asking() {
        for language in ["en", "de"] {
            for ensemble_name in [None, Some("Kammerchor")] {
                let mail = reminder_of(language, &oratorio(), ensemble_name);
                for absent in [
                    "Bitte Noten",
                    "tentative",
                    "Tentative",
                    "vorläufig",
                    "again",
                    "noch einmal",
                    "no answer",
                    "keine Antwort",
                    "join the line-up",
                    "wirkst du mit.",
                ] {
                    assert!(!mail.html.contains(absent), "{absent} in {}", mail.html);
                    assert!(!mail.text.contains(absent), "{absent} in {}", mail.text);
                }
            }
        }
    }

    #[test]
    fn reminder_german_texts() {
        let one = reminder_of("de", &oratorio()[1..], Some("Kammerchor"));
        for expected in [
            "Weihnachtsoratorium 2027\nein offenes Treffen\n\nHallo Mehmet,\n\ndu wirkst im Projekt Weihnachtsoratorium 2027 mit. Sag uns zu den Treffen unten, ob du kommst.\n\nAntworte über den Link. Eine Antwort auf diese Mail kommt nicht an.\n\nhttps://adunata.example.org/project#secret\n",
            "St. Sylvestri, Dezember 2027\nGeneralprobe\nFreitag, 17. Dezember 2027\nAntworten bis einschließlich 1. Dezember 2027\n",
        ] {
            assert!(one.text.contains(expected), "{expected} in {}", one.text);
        }
        let two = reminder_of("de", &oratorio(), None);
        assert!(two.text.contains("\n2 offene Treffen\n"), "{}", two.text);
    }
}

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
    use crate::invitations::testing::{gathering, member};
    use crate::secret;

    /// Creates the link of a member to a project and returns its secret. A newer link replaces the older. The member is asked unless the member is in the line-up.
    pub async fn create(pool: &PgPool, project_id: i64, member_id: i64) -> String {
        let secret = secret::generate();
        sqlx::query("INSERT INTO participation.project_links (project_id, member_id, secret_hash, asked) VALUES ($1, $2, $3, NOT EXISTS (SELECT 1 FROM participation.line_ups WHERE project_id = $1 AND member_id = $2)) ON CONFLICT (project_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, asked = EXCLUDED.asked")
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
            "UPDATE participation.project_links SET secret_hash = NULL WHERE project_id = $1 AND member_id = $2",
        )
        .bind(project_id)
        .bind(member_id)
        .execute(pool)
        .await
        .unwrap();
    }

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

    /// Status, body as JSON and body as text of a response.
    pub struct Answer {
        pub status: StatusCode,
        pub json: Value,
        pub text: String,
    }

    impl Instance {
        pub async fn request(&self, request: Request<Body>) -> Answer {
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
        pub async fn with_secret(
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

        pub async fn as_organizer(&self, method: &str, path: &str, body: &Value) -> Answer {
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

        pub async fn page(&self, secret: &str) -> Answer {
            self.with_secret("GET", "/api/project", secret, &Value::Null)
                .await
        }

        pub async fn answer(&self, secret: &str, gathering: i64, body: &Value) -> Answer {
            self.with_secret(
                "PUT",
                &format!("/api/project/gatherings/{gathering}/response"),
                secret,
                body,
            )
            .await
        }

        pub async fn project(&self, name: &str) -> i64 {
            sqlx::query_scalar("INSERT INTO planning.projects (name) VALUES ($1) RETURNING id")
                .bind(name)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn gathering_in(&self, project: i64, first: i32, last: i32) -> i64 {
            let id = gathering(&self.pool, "Probe", first, last).await;
            self.join(id, project).await;
            id
        }

        pub async fn join(&self, gathering: i64, project: i64) {
            sqlx::query(
                "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(gathering)
            .bind(project)
            .execute(&self.pool)
            .await
            .unwrap();
        }

        pub async fn member(&self, first_name: &str) -> i64 {
            member(&self.pool, first_name, "de").await
        }

        pub async fn add(&self, project: i64, members: &[i64]) {
            let added = self
                .as_organizer(
                    "POST",
                    &format!("/api/projects/{project}/line-up"),
                    &json!({ "memberIds": members }),
                )
                .await;
            assert_eq!(added.status, StatusCode::CREATED, "{}", added.text);
        }

        /// Makes the member active through the form of the member.
        pub async fn activate(&self, member_id: i64) {
            self.change_member(member_id, "active", json!(true)).await;
        }

        pub async fn change_member(&self, member_id: i64, field: &str, value: Value) {
            let members = self.as_organizer("GET", "/api/members", &Value::Null).await;
            let mut member = members
                .json
                .as_array()
                .unwrap()
                .iter()
                .find(|member| member["id"] == member_id)
                .unwrap()
                .clone();
            member[field] = value;
            member["newLinks"] = json!(false);
            let changed = self
                .as_organizer("PUT", &format!("/api/members/{member_id}"), &member)
                .await;
            assert_eq!(changed.status, StatusCode::OK, "{}", changed.text);
        }

        pub async fn execute(&self, statement: &str, id: i64) {
            sqlx::query(sqlx::AssertSqlSafe(statement.to_owned()))
                .bind(id)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        pub async fn mails(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM delivery.messages")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn asked(&self, project: i64, member: i64) -> bool {
            sqlx::query_scalar(
                "SELECT asked FROM participation.project_links WHERE project_id = $1 AND member_id = $2",
            )
            .bind(project)
            .bind(member)
            .fetch_one(&self.pool)
            .await
            .unwrap()
        }

        pub async fn link_state(&self, project: i64, member: i64) -> Value {
            let entry = self
                .as_organizer(
                    "GET",
                    &format!("/api/projects/{project}/line-up/{member}"),
                    &Value::Null,
                )
                .await;
            entry.json["link"]["state"].clone()
        }

        pub async fn line_up(&self, project: i64) -> Vec<i64> {
            sqlx::query_scalar(
                "SELECT member_id FROM participation.line_ups WHERE project_id = $1 ORDER BY member_id",
            )
            .bind(project)
            .fetch_all(&self.pool)
            .await
            .unwrap()
        }

        /// The invitation of a member at a gathering with whether it is notified, whether its link is active and its status, if any.
        pub async fn standing(
            &self,
            gathering: i64,
            member: i64,
        ) -> Option<(bool, bool, Option<String>)> {
            sqlx::query_as("SELECT invitations.notified, invitations.secret_hash IS NOT NULL, responses.status FROM participation.invitations LEFT JOIN participation.responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = $1 AND invitations.member_id = $2")
                .bind(gathering)
                .bind(member)
                .fetch_optional(&self.pool)
                .await
                .unwrap()
        }

        pub async fn declines(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM participation.asked_declines")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        /// Gives the invitation of a member at a gathering a link with a known secret and returns it.
        pub async fn invitation_link(&self, gathering: i64, member: i64) -> String {
            let secret = secret::generate();
            sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, $3, true) ON CONFLICT (gathering_id, member_id) DO UPDATE SET secret_hash = $3, notified = true")
                .bind(gathering)
                .bind(member)
                .bind(secret::hash(&secret))
                .execute(&self.pool)
                .await
                .unwrap();
            secret
        }

        pub async fn titled_in(&self, project: i64, title: &str, first: i32, last: i32) -> i64 {
            let id = gathering(&self.pool, title, first, last).await;
            self.join(id, project).await;
            id
        }

        pub async fn invite(&self, project: i64, members: &[i64]) -> Answer {
            self.as_organizer(
                "POST",
                &format!("/api/projects/{project}/invitations"),
                &json!({ "memberIds": members }),
            )
            .await
        }

        /// Subject, plain text, HTML part, calendar file and project of each mail in the outbox, in the order they were queued.
        pub async fn outbox(&self) -> Vec<Queued> {
            sqlx::query_as("SELECT member_id, subject, text_body, html_body, calendar, substring(reference FROM '^project/(.*)$')::bigint AS project_id FROM delivery.messages ORDER BY id")
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }

        pub async fn respond(&self, secret: &str, body: &Value) {
            let answer = self
                .with_secret("PUT", "/api/invitation/response", secret, body)
                .await;
            assert_eq!(answer.status, StatusCode::OK, "{}", answer.text);
        }

        /// The form of a gathering as it is stored, with the given projects ticked.
        pub async fn form(&self, gathering: i64, projects: &[i64]) -> Value {
            let stored = self
                .as_organizer("GET", &format!("/api/gatherings/{gathering}"), &Value::Null)
                .await
                .json;
            json!({
                "title": stored["title"],
                "places": stored["places"],
                "placesProbable": stored["placesProbable"],
                "description": stored["description"],
                "start": stored["start"],
                "end": stored["end"],
                "daysProbable": stored["daysProbable"],
                "responseDeadlineDays": stored["responseDeadlineDays"],
                "projectIds": projects,
            })
        }

        pub async fn stored_projects(&self, gathering: i64) -> Value {
            let stored = self
                .as_organizer("GET", &format!("/api/gatherings/{gathering}"), &Value::Null)
                .await;
            assert_eq!(stored.status, StatusCode::OK, "{}", stored.text);
            stored.json["projectIds"].clone()
        }

        pub async fn check(&self, gathering: i64, projects: &[i64]) -> Answer {
            let days: Option<(time::Date, time::Date)> =
                sqlx::query_as("SELECT first_day, last_day FROM planning.gatherings WHERE id = $1")
                    .bind(gathering)
                    .fetch_optional(&self.pool)
                    .await
                    .unwrap();
            let (first_day, last_day) =
                days.unwrap_or((api::testing::day(0), api::testing::day(0)));
            self.check_on(gathering, projects, first_day, last_day)
                .await
        }

        pub async fn check_on(
            &self,
            gathering: i64,
            projects: &[i64],
            first_day: time::Date,
            last_day: time::Date,
        ) -> Answer {
            self.as_organizer(
                "POST",
                &format!("/api/gatherings/{gathering}/join-check"),
                &json!({ "projectIds": projects, "firstDay": first_day.to_string(), "lastDay": last_day.to_string() }),
            )
            .await
        }

        /// Saves the form with the given projects ticked and the confirmation of a check just before, as the step "Check the change" does.
        pub async fn join_from_step(&self, gathering: i64, projects: &[i64]) -> Answer {
            let check = self.check(gathering, projects).await;
            assert_eq!(check.status, StatusCode::OK, "{}", check.text);
            let mut form = self.form(gathering, projects).await;
            form["joinConfirmation"] = check.json["confirmation"].clone();
            self.as_organizer("PUT", &format!("/api/gatherings/{gathering}"), &form)
                .await
        }

        pub async fn decline_comment(
            &self,
            project: i64,
            member: i64,
            gathering: i64,
        ) -> Option<String> {
            sqlx::query_scalar("SELECT comment FROM participation.asked_declines WHERE project_id = $1 AND member_id = $2 AND gathering_id = $3")
                .bind(project)
                .bind(member)
                .bind(gathering)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn has_link_row(&self, project: i64, member: i64) -> bool {
            sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM participation.project_links WHERE project_id = $1 AND member_id = $2)")
                .bind(project)
                .bind(member)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn remind(&self, project: i64, body: &Value) -> Answer {
            self.as_organizer("POST", &format!("/api/projects/{project}/reminders"), body)
                .await
        }

        pub async fn notify(&self, project: i64, body: &Value) -> Answer {
            let path = format!("/api/projects/{project}/notifications");
            self.as_organizer("POST", &path, body).await
        }

        pub async fn set_notified(&self, project: i64, members: &[i64]) {
            sqlx::query("UPDATE participation.invitations SET notified = true WHERE member_id = ANY($2) AND gathering_id IN (SELECT gathering_id FROM planning.gathering_projects WHERE project_id = $1)")
                .bind(project)
                .bind(members)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        pub async fn take_out(&self, gathering: i64, member: i64) {
            sqlx::query("UPDATE participation.invitations SET taken_out = 'gathering' WHERE gathering_id = $1 AND member_id = $2")
                .bind(gathering)
                .bind(member)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        pub async fn remindable(&self, project: i64) -> Vec<(i64, bool)> {
            self.flags(project, "remindable").await
        }

        pub async fn flags(&self, project: i64, flag: &str) -> Vec<(i64, bool)> {
            let line_up = self
                .as_organizer(
                    "GET",
                    &format!("/api/projects/{project}/line-up"),
                    &Value::Null,
                )
                .await;
            assert_eq!(line_up.status, StatusCode::OK, "{}", line_up.text);
            line_up
                .json
                .as_array()
                .unwrap()
                .iter()
                .map(|member| {
                    (
                        member["memberId"].as_i64().unwrap(),
                        member[flag].as_bool().unwrap(),
                    )
                })
                .collect()
        }

        pub async fn set_deadline(&self, gathering: i64, days: i32) {
            sqlx::query("UPDATE planning.gatherings SET response_deadline_days = $2 WHERE id = $1")
                .bind(gathering)
                .bind(days)
                .execute(&self.pool)
                .await
                .unwrap();
        }
    }

    #[derive(sqlx::FromRow)]
    pub struct Queued {
        pub member_id: i64,
        pub subject: String,
        pub text_body: String,
        pub html_body: String,
        pub calendar: Option<String>,
        pub project_id: Option<i64>,
    }

    impl Queued {
        /// The secret of the link to the project that the mail carries.
        pub fn secret(&self) -> String {
            let start = self.text_body.find("/project#").unwrap() + "/project#".len();
            self.text_body[start..start + 64].to_owned()
        }
    }

    pub fn yes() -> Value {
        json!({ "status": "accepted", "beds": "none", "car": "none" })
    }

    pub fn maybe() -> Value {
        json!({ "status": "tentative", "beds": "none", "car": "none" })
    }

    pub fn no(comment: &str) -> Value {
        json!({ "status": "declined", "comment": comment })
    }
}

#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use super::testing::{Instance, Queued, create, instance, maybe, no, revoke, yes};
    use crate::api;
    use crate::database::testing::until_requests_wait;
    use crate::invitations::testing::gathering;
    use crate::participation::testing::calendar_in;
    use crate::participation::testing::{calendar_file_of, planned, uid_in};
    use crate::secret;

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
        let stored: Vec<u8> =
            sqlx::query_scalar("SELECT secret_hash FROM participation.project_links")
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert_eq!(stored, secret::hash(&secret));
        let dump: String = sqlx::query_scalar(
            "SELECT row_to_json(project_links)::text FROM participation.project_links",
        )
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
    async fn page_of_the_line_up_holds_no_sheet_music_form() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        sqlx::query("UPDATE roster.members SET sheet_music_form = 'digital'")
            .execute(&instance.pool)
            .await
            .unwrap();
        instance.add(project, &[clara, ben]).await;
        let of_ben = create(&instance.pool, project, ben).await;
        let accepted = json!({ "status": "accepted", "beds": "none", "car": "none" });
        let answered = instance.answer(&of_ben, gathering, &accepted).await;
        assert_eq!(answered.status, StatusCode::OK, "{}", answered.text);
        let of_clara = create(&instance.pool, project, clara).await;
        let page = instance.page(&of_clara).await;
        assert_eq!(page.status, StatusCode::OK);
        assert!(page.text.contains("Ben"), "{}", page.text);
        assert!(!page.text.contains("sheetMusicForm"), "{}", page.text);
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
        assert_eq!(page.json["instanceTimeZone"], "Europe/Berlin");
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
                &format!("DELETE FROM participation.invitations WHERE member_id = {clara} AND gathering_id = $1"),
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
        sqlx::query(
            "UPDATE participation.invitations SET taken_out = 'gathering' WHERE gathering_id = $1",
        )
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
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.responses")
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
            "SELECT id FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2",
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
            "INSERT INTO participation.asked_declines (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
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
        let marks: Vec<(i64, Option<String>)> = sqlx::query_as("SELECT gathering_id, taken_out FROM participation.invitations WHERE member_id = $1 ORDER BY gathering_id")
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
        let advent = gathering(&instance.pool, "Adventssingen", 7, 8).await;
        let clara_secret = instance.invitation_link(advent, clara).await;
        let ben = instance.member("Ben").await;
        let ben_secret = instance.invitation_link(advent, ben).await;
        instance.respond(&ben_secret, &yes()).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        for secret in [&clara_secret, &ben_secret] {
            let page = instance
                .with_secret("GET", "/api/invitation", secret, &Value::Null)
                .await;
            assert_eq!(page.status, StatusCode::OK);
            assert_eq!(instance.page(secret).await.status, StatusCode::NOT_FOUND);
        }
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
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance.gathering_in(project, -9, -8).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 3, last_day = CURRENT_DATE - 2 WHERE id = $1",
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
    async fn state_of_the_link_follows_the_rule_that_refuses_it() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let mia = instance.member("Mia").await;
        let secret = create(&instance.pool, project, mia).await;
        assert_eq!(instance.link_state(project, mia).await, json!("active"));
        let last = instance.gathering_in(project, -1, 0).await;
        assert_eq!(instance.link_state(project, mia).await, json!("active"));
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 2, last_day = CURRENT_DATE - 1 WHERE id = $1",
                last,
            )
            .await;
        assert_eq!(instance.link_state(project, mia).await, json!("expired"));
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        let cancelled = instance.gathering_in(project, 0, 1).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 8, last_day = CURRENT_DATE - 7 WHERE id = $1",
                last,
            )
            .await;
        assert_eq!(instance.link_state(project, mia).await, json!("active"));
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 2, last_day = CURRENT_DATE - 1 WHERE id = $1",
                cancelled,
            )
            .await;
        revoke(&instance.pool, project, mia).await;
        assert_eq!(instance.link_state(project, mia).await, json!("revoked"));
    }

    #[tokio::test]
    async fn line_up_tells_whose_link_works() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 30, 31).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        instance.add(project, &[ben, clara, dora]).await;
        create(&instance.pool, project, ben).await;
        revoke(&instance.pool, project, ben).await;
        create(&instance.pool, project, clara).await;
        let line_up = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up"),
                &Value::Null,
            )
            .await;
        assert_eq!(line_up.status, StatusCode::OK, "{}", line_up.text);
        let flags: Vec<(Value, Value)> = line_up
            .json
            .as_array()
            .unwrap()
            .iter()
            .map(|member| (member["firstName"].clone(), member["linkActive"].clone()))
            .collect();
        assert_eq!(
            flags,
            vec![
                (json!("Ben"), json!(false)),
                (json!("Clara"), json!(true)),
                (json!("Dora"), json!(false)),
            ]
        );
    }

    #[tokio::test]
    async fn line_up_tells_that_an_expired_link_stopped_working() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 30, 31).await;
        let eva = instance.member("Eva").await;
        instance.add(project, &[eva]).await;
        create(&instance.pool, project, eva).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 2, last_day = CURRENT_DATE - 1 WHERE id = $1",
                probe,
            )
            .await;
        let line_up = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up"),
                &Value::Null,
            )
            .await;
        assert_eq!(line_up.status, StatusCode::OK, "{}", line_up.text);
        assert_eq!(line_up.json[0]["linkActive"], json!(false));
        assert_eq!(instance.link_state(project, eva).await, json!("expired"));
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
            .execute(
                "DELETE FROM participation.line_ups WHERE project_id = $1",
                project,
            )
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
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                clara,
            )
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
                "UPDATE participation.invitations SET notified = false WHERE gathering_id = $1",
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
    async fn nul_in_the_comment_of_a_decline() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let asked = create(&instance.pool, project, clara).await;
        let refused = instance.answer(&asked, probe, &no("Ur\u{0}laub")).await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            refused.json,
            json!({ "errors": [{ "field": "comment", "code": "invalid" }] })
        );
        assert_eq!(instance.declines().await, 0);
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
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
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
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                clara,
            )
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
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM delivery.messages")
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
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(probe)
            .execute(&mut *cancelling)
            .await
            .unwrap();
        let accepted = yes();
        let (answered, ()) = tokio::join!(instance.answer(&secret, probe, &accepted), async {
            until_requests_wait(&instance.pool, 1).await;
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
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(probe)
            .execute(&mut *cancelling)
            .await
            .unwrap();
        let declined = no("");
        let (answered, ()) = tokio::join!(instance.answer(&secret, probe, &declined), async {
            until_requests_wait(&instance.pool, 1).await;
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
        sqlx::query("SELECT 1 FROM participation.invitations WHERE gathering_id = $1 FOR UPDATE")
            .bind(probe)
            .execute(&mut *holding)
            .await
            .unwrap();
        let accepted = yes();
        let cancellation = format!("/api/gatherings/{probe}/cancellation");
        let (answered, cancelled, ()) = tokio::join!(
            instance.answer(&secret, probe, &accepted),
            async {
                until_requests_wait(&instance.pool, 1).await;
                instance
                    .as_organizer("POST", &cancellation, &Value::Null)
                    .await
            },
            async {
                until_requests_wait(&instance.pool, 2).await;
                holding.commit().await.unwrap();
            }
        );
        assert_eq!(answered.status, StatusCode::OK, "{}", answered.text);
        assert_eq!(cancelled.status, StatusCode::NO_CONTENT);
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM delivery.messages")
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
                "UPDATE participation.invitations SET secret_hash = NULL, notified = true WHERE gathering_id = $1",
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
        let links: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.project_links")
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

    #[tokio::test]
    async fn second_press_invites_again() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        let invited = instance.invite(project, &[mia, ben]).await;
        assert_eq!(invited.status, StatusCode::CREATED, "{}", invited.text);
        assert_eq!(invited.json, json!({ "count": 2 }));
        let first_mails = instance.outbox().await;
        assert_eq!(first_mails.len(), 2);
        let again = instance.invite(project, &[mia, ben]).await;
        assert_eq!(again.json, json!({ "count": 2 }));
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 2);
        for queued in &first_mails {
            assert!(
                queued.subject.starts_with("Einladung:"),
                "{}",
                queued.subject
            );
            assert_eq!(
                instance.page(&queued.secret()).await.status,
                StatusCode::NOT_FOUND
            );
        }
        for queued in &outbox {
            assert!(
                queued.subject.starts_with("Noch einmal:"),
                "{}",
                queued.subject
            );
            assert_eq!(queued.project_id, Some(project));
            assert_eq!(instance.page(&queued.secret()).await.status, StatusCode::OK);
        }
        for member in [mia, ben] {
            assert!(instance.asked(project, member).await);
            for gathering in [first, second] {
                assert_eq!(instance.standing(gathering, member).await, None);
            }
        }
        assert_eq!(instance.line_up(project).await, Vec::<i64>::new());
    }

    #[tokio::test]
    async fn invite_again_replaces_only_the_waiting_mail_of_that_member() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        instance.invite(project, &[mia, ben]).await;
        instance.invite(project, &[mia]).await;
        let outbox = instance.outbox().await;
        let mails: Vec<(i64, &str)> = outbox
            .iter()
            .map(|queued| (queued.member_id, queued.subject.as_str()))
            .collect();
        assert_eq!(
            mails,
            vec![
                (ben, "Einladung: Passion, ein Treffen"),
                (mia, "Noch einmal: Passion, ein Treffen")
            ]
        );
        for queued in &outbox {
            assert_eq!(instance.page(&queued.secret()).await.status, StatusCode::OK);
        }
    }

    #[tokio::test]
    async fn reminder_replaces_only_the_waiting_mail_of_that_member() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[clara, ben]).await;
        instance.set_notified(project, &[clara, ben]).await;
        instance.remind(project, &json!({})).await;
        let mail_to = |outbox: &[Queued], member: i64| -> Vec<String> {
            outbox
                .iter()
                .filter(|queued| queued.member_id == member)
                .map(Queued::secret)
                .collect()
        };
        let before = instance.outbox().await;
        instance
            .remind(project, &json!({ "memberIds": [clara] }))
            .await;
        let after = instance.outbox().await;
        assert_eq!(after.len(), 2);
        assert_eq!(mail_to(&after, ben), mail_to(&before, ben));
        assert_ne!(mail_to(&after, clara), mail_to(&before, clara));
    }

    async fn with_begun_probe_and_open_konzert(instance: &Instance) -> (i64, i64) {
        let project = instance.project("Passion").await;
        let probe = instance.titled_in(project, "Probe", 3, 4).await;
        instance.titled_in(project, "Konzert", 9, 10).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 1 WHERE id = $1",
                probe,
            )
            .await;
        let clara = instance.member("Clara").await;
        (project, clara)
    }

    async fn assert_only_mail_repeats_probe(instance: &Instance) {
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        let mail = &outbox[0];
        assert_eq!(mail.subject, "Einladung: Passion, 2 Treffen");
        assert!(
            mail.text_body.contains("du wirkst im Projekt Passion mit."),
            "{}",
            mail.text_body
        );
        let probe = mail.text_body.find("\nProbe\n").unwrap();
        let konzert = mail.text_body.find("\nKonzert\n").unwrap();
        assert!(probe < konzert, "{}", mail.text_body);
        let calendar = mail.calendar.as_deref().unwrap();
        assert_eq!(calendar.matches("BEGIN:VEVENT").count(), 2);
        assert_eq!(instance.page(&mail.secret()).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn reminders_repeat_the_begun_gathering_of_a_waiting_notification() {
        let instance = instance().await;
        let (project, clara) = with_begun_probe_and_open_konzert(&instance).await;
        instance.add(project, &[clara]).await;
        instance.notify(project, &json!({})).await;
        for _ in 0..2 {
            let reminded = instance.remind(project, &json!({})).await;
            assert_eq!(reminded.json, json!({ "count": 1 }), "{}", reminded.text);
            assert_only_mail_repeats_probe(&instance).await;
        }
    }

    #[tokio::test]
    async fn reminder_repeats_the_waiting_invitation_of_an_asked_member_who_joined_by_hand() {
        let instance = instance().await;
        let (project, clara) = with_begun_probe_and_open_konzert(&instance).await;
        instance.invite(project, &[clara]).await;
        instance.add(project, &[clara]).await;
        instance.remind(project, &json!({})).await;
        assert_only_mail_repeats_probe(&instance).await;
    }

    #[tokio::test]
    async fn reminders_after_a_sent_notification_name_only_the_open_gathering() {
        let instance = instance().await;
        let (project, clara) = with_begun_probe_and_open_konzert(&instance).await;
        instance.add(project, &[clara]).await;
        instance.notify(project, &json!({})).await;
        sqlx::query(crate::address_changes::integration::DELIVERED)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("UPDATE delivery.messages SET created_at = now() - interval '1 hour'")
            .execute(&instance.pool)
            .await
            .unwrap();
        for _ in 0..2 {
            instance.remind(project, &json!({})).await;
            let waiting: Vec<(String, String)> = sqlx::query_as(
                "SELECT subject, text_body FROM delivery.messages WHERE sent_at IS NULL",
            )
            .fetch_all(&instance.pool)
            .await
            .unwrap();
            assert_eq!(waiting.len(), 1);
            let (subject, text) = &waiting[0];
            assert_eq!(subject, "Erinnerung: Passion, ein Treffen offen");
            assert!(text.contains("\nKonzert\n"), "{text}");
            assert!(!text.contains("Probe"), "{text}");
        }
    }

    #[tokio::test]
    async fn one_send_with_both_kinds() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[ben]).await;
        let invited = instance.invite(project, &[ben, mia, ben]).await;
        assert_eq!(invited.json, json!({ "count": 2 }));
        let outbox = instance.outbox().await;
        let subjects = |member: i64| -> Vec<&str> {
            outbox
                .iter()
                .filter(|queued| queued.member_id == member)
                .map(|queued| queued.subject.as_str())
                .collect()
        };
        assert_eq!(subjects(ben), vec!["Noch einmal: Passion, ein Treffen"]);
        assert_eq!(subjects(mia), vec!["Einladung: Passion, ein Treffen"]);
        assert!(instance.asked(project, mia).await);
    }

    #[tokio::test]
    async fn invitation_without_members_is_refused_and_keeps_earlier_links() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.invite(project, &[ben]).await;
        let mia = instance.member("Mia").await;
        for body in [json!({}), json!({ "memberIds": [] })] {
            for id in [project, project + 1] {
                let refused = instance
                    .as_organizer("POST", &format!("/api/projects/{id}/invitations"), &body)
                    .await;
                assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY, "{body}");
                assert_eq!(
                    refused.json,
                    json!({ "errors": [{ "field": "memberIds", "code": "required" }] })
                );
            }
        }
        assert_eq!(instance.link_state(project, mia).await, Value::Null);
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        assert_eq!(
            instance.page(&outbox[0].secret()).await.status,
            StatusCode::OK
        );
    }

    #[tokio::test]
    async fn asked_member_gets_no_reminder_of_a_gathering_of_the_project() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let reminded = instance
            .as_organizer(
                "POST",
                &format!("/api/gatherings/{probe}/reminders"),
                &Value::Null,
            )
            .await;
        assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
        let to_mia = instance
            .outbox()
            .await
            .iter()
            .filter(|queued| queued.member_id == mia)
            .count();
        assert_eq!(to_mia, 1);
    }

    #[tokio::test]
    async fn revoking_keeps_the_member_asked_with_the_declines() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        let revoked = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/members/{mia}/revocation"),
                &Value::Null,
            )
            .await;
        assert_eq!(revoked.status, StatusCode::NO_CONTENT, "{}", revoked.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(instance.asked(project, mia).await);
        assert_eq!(instance.declines().await, 1);
        assert_eq!(instance.mails().await, 1);
    }

    #[tokio::test]
    async fn revoking_keeps_a_member_in_the_line_up() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &yes()).await;
        let revoked = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/members/{clara}/revocation"),
                &Value::Null,
            )
            .await;
        assert_eq!(revoked.status, StatusCode::NO_CONTENT);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance.standing(probe, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
    }

    #[tokio::test]
    async fn stopping_ends_the_asked_state_and_deletes_the_declines() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        let stopped = instance
            .as_organizer(
                "DELETE",
                &format!("/api/projects/{project}/asked/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(stopped.status, StatusCode::NO_CONTENT, "{}", stopped.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(!instance.asked(project, mia).await);
        assert_eq!(instance.declines().await, 0);
        assert_eq!(instance.mails().await, 1);
        let named: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM participation.project_mail_gatherings WHERE project_id = $1 AND member_id = $2",
        )
        .bind(project)
        .bind(mia)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(named, 1);
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.json, json!([]));
        instance.invite(project, &[mia]).await;
        let first_mail = &instance.outbox().await[0];
        assert!(
            first_mail.subject.starts_with("Einladung:"),
            "{}",
            first_mail.subject
        );
        assert_eq!(
            instance.page(&first_mail.secret()).await.status,
            StatusCode::OK
        );
        assert!(instance.asked(project, mia).await);
    }

    #[tokio::test]
    async fn routes_of_one_link_refuse_what_they_do_not_apply_to() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &yes()).await;
        let mia = instance.member("Mia").await;
        for (method, path) in [
            ("DELETE", format!("/api/projects/{project}/asked/{clara}")),
            ("DELETE", format!("/api/projects/{project}/asked/{mia}")),
            ("DELETE", format!("/api/projects/999999/asked/{clara}")),
            (
                "POST",
                format!("/api/projects/{project}/members/{mia}/revocation"),
            ),
            (
                "POST",
                format!("/api/projects/999999/members/{clara}/revocation"),
            ),
        ] {
            let answer = instance.as_organizer(method, &path, &Value::Null).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
        for (method, path) in [
            ("DELETE", format!("/api/projects/{project}/asked/{clara}")),
            (
                "POST",
                format!("/api/projects/{project}/members/{clara}/revocation"),
            ),
        ] {
            let answer = instance
                .request(
                    Request::builder()
                        .method(method)
                        .uri(&path)
                        .body(Body::empty())
                        .unwrap(),
                )
                .await;
            assert_eq!(answer.status, StatusCode::UNAUTHORIZED, "{method} {path}");
        }
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        assert_eq!(instance.mails().await, 1);
    }

    #[tokio::test]
    async fn taking_out_ends_the_link_also_after_adding_again() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &yes()).await;
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert_eq!(removed.status, StatusCode::CREATED, "{}", removed.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(!instance.asked(project, clara).await);
        instance.add(project, &[clara]).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(!instance.asked(project, clara).await);
        assert_eq!(instance.mails().await, 1);
        let removed_again = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert_eq!(removed_again.status, StatusCode::CREATED);
        instance.invite(project, &[clara]).await;
        let new_mail = &instance.outbox().await[0];
        assert_eq!(
            instance.page(&new_mail.secret()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn taking_out_an_asked_member_ends_the_asked_state() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.add(project, &[mia]).await;
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [mia] }),
            )
            .await;
        assert_eq!(removed.status, StatusCode::CREATED);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(!instance.asked(project, mia).await);
    }

    #[tokio::test]
    async fn asked_members_listed() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        instance.invite(project, &[mia, ben]).await;
        let secret = instance
            .outbox()
            .await
            .into_iter()
            .find(|queued| queued.member_id == mia)
            .unwrap()
            .secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        sqlx::query("UPDATE delivery.messages SET failed_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL WHERE member_id = $1")
            .bind(ben)
            .execute(&instance.pool)
            .await
            .unwrap();
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.status, StatusCode::OK);
        assert_eq!(
            asked.json,
            json!([
                { "memberId": ben, "firstName": "Ben", "lastName": "Tester", "active": true, "declineCount": 0, "mail": "failed" },
                { "memberId": mia, "firstName": "Mia", "lastName": "Tester", "active": true, "declineCount": 1, "mail": "waiting" },
            ])
        );
    }

    #[tokio::test]
    async fn entry_of_an_asked_member() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.titled_in(project, "Stimmprobe", 5, 6).await;
        instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        let entry = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(entry.status, StatusCode::OK, "{}", entry.text);
        assert_eq!(entry.json["asked"], json!(true));
        assert_eq!(entry.json["active"], json!(true));
        assert_eq!(
            entry.json["link"],
            json!({ "state": "active", "mail": "waiting" })
        );
        assert_eq!(entry.json["gatherings"], json!([]));
        let declines = entry.json["declines"].as_array().unwrap();
        assert_eq!(declines.len(), 1);
        assert_eq!(declines[0]["gatheringId"], json!(probe));
        assert_eq!(declines[0]["title"], json!("Stimmprobe"));
        assert_eq!(declines[0]["comment"], json!("Urlaub"));
        assert!(declines[0]["start"]["date"].is_string() && declines[0]["end"]["date"].is_string());
    }

    #[tokio::test]
    async fn decline_at_a_gathering_that_left_the_project_is_not_shown() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.json[0]["declineCount"], json!(1));
        let entry = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(entry.json["declines"].as_array().unwrap().len(), 1);
        sqlx::query("DELETE FROM planning.gathering_projects WHERE gathering_id = $1")
            .bind(probe)
            .execute(&instance.pool)
            .await
            .unwrap();
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.json[0]["declineCount"], json!(0));
        let entry = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(entry.json["declines"], json!([]));
    }

    #[tokio::test]
    async fn entry_of_a_member_of_the_line_up() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let path = format!("/api/projects/{project}/line-up/{ben}");
        let entry = instance.as_organizer("GET", &path, &Value::Null).await;
        assert_eq!(entry.status, StatusCode::OK, "{}", entry.text);
        assert_eq!(entry.json["asked"], json!(false));
        assert_eq!(entry.json["link"], Value::Null);
        assert_eq!(entry.json["declines"], json!([]));
        assert_eq!(entry.json["gatherings"].as_array().unwrap().len(), 1);
        let mia = instance.member("Mia").await;
        let neither = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(neither.status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn unknown_project() {
        let instance = instance().await;
        let mia = instance.member("Mia").await;
        assert_eq!(
            instance.invite(999_999, &[mia]).await.status,
            StatusCode::NOT_FOUND
        );
        let asked = instance
            .as_organizer("GET", "/api/projects/999999/asked", &Value::Null)
            .await;
        assert_eq!(asked.status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn refused_without_a_gathering_that_takes_responses() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let cancelled = instance.gathering_in(project, 5, 6).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance.gathering_in(project, -1, 1).await;
        let late = instance.gathering_in(project, 5, 6).await;
        instance.set_deadline(late, 7).await;
        let mia = instance.member("Mia").await;
        let refused = instance.invite(project, &[mia]).await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            refused.json,
            json!({ "errors": [{ "field": "project", "code": "noOpenGathering" }] })
        );
        let links: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.project_links")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!((links, instance.mails().await), (0, 0));
    }

    #[tokio::test]
    async fn members_skipped() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let inactive = instance.member("Tom").await;
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                inactive,
            )
            .await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let mia = instance.member("Mia").await;
        let invited = instance.invite(project, &[inactive, clara, mia]).await;
        assert_eq!(invited.json, json!({ "count": 1 }));
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        assert_eq!(outbox[0].member_id, mia);
        assert!(instance.asked(project, mia).await);
        assert_eq!(instance.line_up(project).await, vec![clara]);
    }

    #[tokio::test]
    async fn second_mail_after_leaving_the_line_up_replaces_the_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let first = instance.outbox().await[0].secret();
        assert_eq!(
            instance.answer(&first, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![clara]);
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert!(removed.status.is_success());
        let again = instance.invite(project, &[clara]).await;
        assert_eq!(again.json, json!({ "count": 1 }));
        assert!(instance.asked(project, clara).await);
        let second = instance.outbox().await[0].secret();
        assert_ne!(first, second);
        assert_eq!(instance.page(&first).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&second).await.status, StatusCode::OK);
        assert!(instance.outbox().await[0].text_body.contains("Probe"));
    }

    #[tokio::test]
    async fn mail_names_the_gatherings_that_have_neither_ended_nor_been_cancelled() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Vorjahr", -9, -8).await;
        let cancelled = instance.titled_in(project, "Abgesagt", 3, 4).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        let concert = instance.titled_in(project, "Konzert", 12, 12).await;
        let begun = instance.titled_in(project, "Laufend", -1, 1).await;
        let rehearsal = instance.titled_in(project, "Probe", 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let mail = &instance.outbox().await[0];
        let positions: Vec<usize> = ["Laufend", "Probe", "Konzert"]
            .iter()
            .map(|title| mail.text_body.find(&format!("\n{title}\n")).unwrap())
            .collect();
        assert!(positions.is_sorted(), "{}", mail.text_body);
        for absent in ["Vorjahr", "Abgesagt"] {
            assert!(!mail.text_body.contains(absent), "{absent}");
        }
        assert!(
            mail.text_body.contains("\nLaufend\n")
                && mail.text_body.contains("Das Treffen hat begonnen.")
        );
        assert!(mail.subject.ends_with("3 Treffen"), "{}", mail.subject);
        let calendar = mail.calendar.as_deref().unwrap();
        assert_eq!(calendar.matches("BEGIN:VEVENT").count(), 3);
        let mut named = Vec::new();
        for id in [begun, rehearsal, concert] {
            named.push(planned(&instance.pool, id).await);
        }
        assert_eq!(calendar, calendar_in("de", &named));
        for gathering in named {
            let single = calendar_in("de", &[gathering]);
            for line in single
                .lines()
                .filter(|line| line.starts_with("UID:") || line.starts_with("SEQUENCE:"))
            {
                assert!(calendar.contains(line), "{line}");
            }
        }
        assert!(
            mail.html_body
                .contains("<div style=\"display:none; mso-hide:all;\">Wirkst du mit? Sag uns zu jedem Treffen, ob du kommst.</div>"),
            "{}",
            mail.html_body
        );
        assert!(!mail.text_body.contains("Wirkst du mit?"));
        let recorded: Vec<i64> = sqlx::query_scalar(
            "SELECT gathering_id FROM participation.project_mail_gatherings ORDER BY gathering_id",
        )
        .fetch_all(&instance.pool)
        .await
        .unwrap();
        let mut expected = vec![begun, rehearsal, concert];
        expected.sort_unstable();
        assert_eq!(recorded, expected);
    }

    #[tokio::test]
    async fn gathering_taken_off_by_hand_is_not_named() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let voice_test = instance.titled_in(project, "Stimmprobe", 5, 6).await;
        let rehearsal = instance.titled_in(project, "Probe", 7, 8).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let invitation: i64 = sqlx::query_scalar(
            "SELECT id FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2",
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
        assert_eq!(
            instance.invite(project, &[clara]).await.json,
            json!({ "count": 1 })
        );
        let mail = &instance.outbox().await[0];
        assert!(mail.text_body.contains("\nProbe\n"));
        assert!(!mail.text_body.contains("Stimmprobe"));
        assert!(mail.subject.ends_with("ein Treffen"), "{}", mail.subject);
        assert_eq!(
            instance.standing(voice_test, clara).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(rehearsal, clara).await,
            Some((false, false, None))
        );
        let secret = mail.secret();
        assert_eq!(
            instance.answer(&secret, rehearsal, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.standing(voice_test, clara).await,
            Some((false, false, None))
        );
    }

    #[tokio::test]
    async fn member_taken_off_every_gathering_is_skipped() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let voice_test = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        instance
            .execute(
                "UPDATE participation.invitations SET taken_out = 'gathering' WHERE gathering_id = $1",
                voice_test,
            )
            .await;
        instance
            .execute(
                "DELETE FROM participation.line_ups WHERE project_id = $1",
                project,
            )
            .await;
        assert_eq!(
            instance.invite(project, &[clara]).await.json,
            json!({ "count": 0 })
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn join_after_the_mail() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let rehearsal = instance.titled_in(project, "Probe", 5, 6).await;
        let concert = instance.titled_in(project, "Konzert", 9, 10).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        let dress = instance.titled_in(project, "Generalprobe", 8, 8).await;
        assert_eq!(
            instance.answer(&secret, rehearsal, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![mia]);
        assert_eq!(
            instance.standing(rehearsal, mia).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
        assert_eq!(
            instance.standing(dress, mia).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, 1);
        let overview = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{concert}/overview"),
                &Value::Null,
            )
            .await;
        let row = &overview.json["rows"][0];
        assert_eq!(
            (row["notified"].clone(), row["linkActive"].clone()),
            (json!(true), json!(true))
        );
    }

    #[tokio::test]
    async fn added_by_hand_after_the_mail() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(project, "Konzert", 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        instance.add(project, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
        assert_eq!(instance.mails().await, 1);
    }

    #[tokio::test]
    async fn decline_first_then_yes_after_a_mail() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let third = instance.gathering_in(project, 12, 13).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        assert_eq!(
            instance.answer(&secret, first, &no("")).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.answer(&secret, second, &yes()).await.status,
            StatusCode::OK
        );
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
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn invitation_through_another_project_is_notified_by_the_mail() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let mia = instance.member("Mia").await;
        instance.add(passion, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.invite(oratorio, &[mia]).await.json,
            json!({ "count": 1 })
        );
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn mail_of_another_project_notifies_a_later_invitation() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let mia = instance.member("Mia").await;
        assert_eq!(
            instance.invite(oratorio, &[mia]).await.status,
            StatusCode::CREATED
        );
        instance.add(passion, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn line_up_save_counts_nobody_whom_a_mail_notified_everywhere() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let concert = instance.titled_in(project, "Konzert", 5, 6).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        assert_eq!(
            instance.invite(project, &[mia, ben]).await.status,
            StatusCode::CREATED
        );
        let saved = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [mia, ben] }),
            )
            .await;
        assert_eq!(saved.status, StatusCode::CREATED, "{}", saved.text);
        assert_eq!(saved.json, json!({ "count": 0, "removed": 0 }));
        for gathering in [rehearsal, concert] {
            for member in [mia, ben] {
                assert_eq!(
                    instance.standing(gathering, member).await,
                    Some((true, true, None))
                );
            }
        }
    }

    #[tokio::test]
    async fn line_up_save_counts_a_member_whom_a_mail_notified_at_only_some_gatherings() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        assert_eq!(
            instance.invite(project, &[mia]).await.status,
            StatusCode::CREATED
        );
        let dress_rehearsal = instance.titled_in(project, "Generalprobe", 5, 6).await;
        let saved = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [mia, ben] }),
            )
            .await;
        assert_eq!(saved.status, StatusCode::CREATED, "{}", saved.text);
        assert_eq!(saved.json, json!({ "count": 2, "removed": 0 }));
        assert_eq!(
            instance.standing(rehearsal, mia).await,
            Some((true, true, None))
        );
        assert_eq!(
            instance.standing(dress_rehearsal, mia).await,
            Some((false, false, None))
        );
    }

    #[tokio::test]
    async fn line_up_save_counts_nobody_whose_decline_notified_the_gathering_the_mail_missed() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        assert_eq!(
            instance.invite(project, &[mia]).await.status,
            StatusCode::CREATED
        );
        let secret = instance.outbox().await[0].secret();
        let dress_rehearsal = instance.titled_in(project, "Generalprobe", 5, 6).await;
        assert_eq!(
            instance
                .answer(&secret, dress_rehearsal, &no(""))
                .await
                .status,
            StatusCode::OK
        );
        let saved = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [mia] }),
            )
            .await;
        assert_eq!(saved.status, StatusCode::CREATED, "{}", saved.text);
        assert_eq!(saved.json, json!({ "count": 0, "removed": 0 }));
        assert_eq!(
            instance.standing(rehearsal, mia).await,
            Some((true, true, None))
        );
        assert_eq!(
            instance.standing(dress_rehearsal, mia).await,
            Some((true, true, Some("declined".to_owned())))
        );
    }

    #[tokio::test]
    async fn placing_leaves_an_invitation_taken_back_by_hand_not_notified() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let rehearsal = instance.titled_in(oratorio, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        instance.add(passion, &[mia]).await;
        instance.invite(oratorio, &[mia]).await;
        let invitation: i64 = sqlx::query_scalar(
            "SELECT id FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2",
        )
        .bind(concert)
        .bind(mia)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        for body in [
            json!({ "takeOff": [invitation] }),
            json!({ "takeBack": [invitation] }),
        ] {
            let changed = instance
                .as_organizer("POST", &format!("/api/gatherings/{concert}/line-up"), &body)
                .await;
            assert_eq!(changed.status, StatusCode::OK, "{}", changed.text);
        }
        instance.add(oratorio, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(rehearsal, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn line_up_places_nobody_at_a_named_gathering_cancelled_since() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(project, "Konzert", 5, 6).await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                rehearsal,
            )
            .await;
        instance.add(project, &[mia]).await;
        assert_eq!(instance.standing(rehearsal, mia).await, None);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn line_up_places_nobody_at_a_named_gathering_ended_since() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(project, "Konzert", 5, 6).await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 3, last_day = CURRENT_DATE - 2 WHERE id = $1",
                rehearsal,
            )
            .await;
        instance.add(project, &[mia]).await;
        assert_eq!(instance.standing(rehearsal, mia).await, None);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn mail_of_another_project_notifies_when_the_gathering_joins_a_project() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(oratorio, "Konzert", 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(oratorio, &[mia]).await;
        instance.add(passion, &[mia]).await;
        assert_eq!(instance.standing(concert, mia).await, None);
        let mut gathering = instance
            .as_organizer("GET", &format!("/api/gatherings/{concert}"), &Value::Null)
            .await
            .json;
        gathering["projectIds"] = json!([oratorio, passion]);
        let joined = instance
            .as_organizer("PUT", &format!("/api/gatherings/{concert}"), &gathering)
            .await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn mail_of_another_project_notifies_a_reactivated_member() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let mia = instance.member("Mia").await;
        instance.invite(oratorio, &[mia]).await;
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                mia,
            )
            .await;
        instance
            .execute(
                &format!("INSERT INTO participation.line_ups (project_id, member_id) VALUES ({passion}, $1)"),
                mia,
            )
            .await;
        assert_eq!(instance.standing(concert, mia).await, None);
        instance.activate(mia).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn reactivated_member_is_notified_where_the_mail_named_the_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                clara,
            )
            .await;
        assert_eq!(
            instance.answer(&secret, first, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.standing(second, clara).await, None);
        let mails = instance.mails().await;
        instance.activate(clara).await;
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, None))
        );
        assert_eq!(instance.mails().await, mails);
    }

    #[tokio::test]
    async fn member_activated_as_organizer_is_notified_where_the_mail_named_the_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                clara,
            )
            .await;
        assert_eq!(
            instance.answer(&secret, first, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.standing(second, clara).await, None);
        let mail: String = sqlx::query_scalar("SELECT mail FROM roster.members WHERE id = $1")
            .bind(clara)
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        let mails = instance.mails().await;
        crate::access::testing::make_organizer(&instance.pool, &mail, "Clara", "Grün", "de").await;
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, None))
        );
        assert_eq!(instance.mails().await, mails);
    }

    #[tokio::test]
    async fn mail_keeps_a_revoked_link_revoked() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let mia = instance.member("Mia").await;
        instance.add(passion, &[mia]).await;
        instance.invitation_link(concert, mia).await;
        instance
            .execute(
                "UPDATE participation.invitations SET secret_hash = NULL WHERE gathering_id = $1",
                concert,
            )
            .await;
        instance.invite(oratorio, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, false, None))
        );
    }

    #[tokio::test]
    async fn reminder_goes_to_members_of_the_line_up_without_a_response() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let anna = instance.member("Anna").await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        let emil = instance.member("Emil").await;
        let finn = instance.member("Finn").await;
        let mia = instance.member("Mia").await;
        instance
            .add(project, &[anna, ben, clara, dora, emil, finn])
            .await;
        instance
            .set_notified(project, &[ben, clara, dora, emil])
            .await;
        let anna_secret = create(&instance.pool, project, anna).await;
        assert_eq!(
            instance.answer(&anna_secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                dora,
            )
            .await;
        instance.take_out(probe, emil).await;
        instance.invite(project, &[mia]).await;
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((true, false, None))
        );
        let mut expected = vec![
            (anna, false),
            (ben, true),
            (clara, true),
            (dora, false),
            (emil, false),
            (finn, false),
        ];
        expected.sort_unstable();
        let mut flags = instance.remindable(project).await;
        flags.sort_unstable();
        assert_eq!(flags, expected);
        let before = instance.outbox().await.len();
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
        assert_eq!(reminded.json, json!({ "count": 2 }));
        let outbox = instance.outbox().await;
        let mut to: Vec<i64> = outbox[before..]
            .iter()
            .map(|queued| queued.member_id)
            .collect();
        to.sort_unstable();
        assert_eq!(to, vec![ben, clara]);
        for queued in &outbox[before..] {
            assert_eq!(queued.subject, "Erinnerung: Passion, ein Treffen offen");
            assert_eq!(queued.project_id, Some(project));
        }
        assert!(instance.asked(project, mia).await);
        for member in [ben, clara] {
            assert!(!instance.asked(project, member).await);
        }
    }

    #[tokio::test]
    async fn gatherings_that_take_no_responses_remind_nobody() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let cancelled = instance.gathering_in(project, 5, 6).await;
        let begun = instance.gathering_in(project, 7, 8).await;
        let closed = instance.gathering_in(project, 9, 10).await;
        let answered = instance.gathering_in(project, 11, 12).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        assert_eq!(
            instance.answer(&secret, answered, &maybe()).await.status,
            StatusCode::OK
        );
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance
            .execute(
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 1 WHERE id = $1",
                begun,
            )
            .await;
        instance.set_deadline(closed, 20).await;
        assert_eq!(instance.remindable(project).await, vec![(ben, false)]);
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
        assert_eq!(reminded.json, json!({ "count": 0 }));
        assert_eq!(instance.mails().await, 0);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn reminder_to_one_member() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[ben, clara]).await;
        instance.set_notified(project, &[ben, clara]).await;
        let reminded = instance
            .remind(project, &json!({ "memberIds": [ben] }))
            .await;
        assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
        assert_eq!(reminded.json, json!({ "count": 1 }));
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        assert_eq!(outbox[0].member_id, ben);
    }

    #[tokio::test]
    async fn chosen_members_who_are_no_recipients_get_no_reminder_while_a_recipient_does() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let anna = instance.member("Anna").await;
        let dora = instance.member("Dora").await;
        let emil = instance.member("Emil").await;
        let ben = instance.member("Ben").await;
        let mia = instance.member("Mia").await;
        let paul = instance.member("Paul").await;
        instance.add(project, &[anna, ben, dora, emil]).await;
        instance.set_notified(project, &[ben, dora, emil]).await;
        let anna_secret = create(&instance.pool, project, anna).await;
        assert_eq!(
            instance.answer(&anna_secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                dora,
            )
            .await;
        instance.take_out(probe, emil).await;
        instance.invite(project, &[mia]).await;
        let before = instance.mails().await;
        for chosen in [vec![anna, dora, emil, mia, paul], vec![]] {
            let reminded = instance
                .remind(project, &json!({ "memberIds": chosen }))
                .await;
            assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
            assert_eq!(reminded.json, json!({ "count": 0 }));
        }
        assert_eq!(instance.mails().await, before);
        assert_eq!(
            instance.remind(project, &json!({})).await.json,
            json!({ "count": 1 })
        );
        assert_eq!(instance.mails().await, before + 1);
        assert_eq!(instance.outbox().await.last().unwrap().member_id, ben);
    }

    #[tokio::test]
    async fn reminded_member_stays_a_recipient_until_answering() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        instance.set_notified(project, &[ben]).await;
        assert_eq!(
            instance.remind(project, &json!({})).await.json,
            json!({ "count": 1 })
        );
        let first = instance.outbox().await.last().unwrap().secret();
        assert_eq!(instance.remindable(project).await, vec![(ben, true)]);
        assert_eq!(
            instance.remind(project, &json!({})).await.json,
            json!({ "count": 1 })
        );
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        let second = outbox[0].secret();
        assert_eq!(instance.page(&first).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&second).await.status, StatusCode::OK);
        assert_eq!(
            instance.answer(&second, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.remindable(project).await, vec![(ben, false)]);
        assert_eq!(
            instance.remind(project, &json!({})).await.json,
            json!({ "count": 0 })
        );
    }

    #[tokio::test]
    async fn reminder_without_a_session_or_project() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let anonymous = instance
            .request(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/projects/{project}/reminders"))
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from("{}"))
                    .unwrap(),
            )
            .await;
        assert_eq!(anonymous.status, StatusCode::UNAUTHORIZED);
        assert_eq!(instance.mails().await, 0);
        assert_eq!(
            instance.remind(project + 1, &json!({})).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn reminder_names_only_open_gatherings_and_notifies_them() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.titled_in(project, "Probe", 5, 6).await;
        let konzert = instance.titled_in(project, "Konzert", 9, 10).await;
        let stimmprobe = instance.titled_in(project, "Stimmprobe", 12, 13).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        assert_eq!(
            instance.answer(&secret, konzert, &yes()).await.status,
            StatusCode::OK
        );
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                stimmprobe,
            )
            .await;
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.json, json!({ "count": 1 }));
        let outbox = instance.outbox().await;
        let mail = &outbox[0];
        assert!(mail.text_body.contains("\nProbe\n"), "{}", mail.text_body);
        assert!(!mail.text_body.contains("Konzert"));
        assert!(!mail.text_body.contains("Stimmprobe"));
        let calendar = mail.calendar.as_deref().unwrap();
        assert_eq!(calendar.matches("BEGIN:VEVENT").count(), 1);
        let uid = uid_in(&calendar_file_of(&instance.pool, probe).await);
        assert!(calendar.contains(&uid), "{calendar}");
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((true, true, None))
        );
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&mail.secret()).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn reminder_carries_the_name_of_the_ensemble() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        instance.set_notified(project, &[ben]).await;
        crate::settings::testing::set(&instance.pool, "ensemble.name", Some("Kammerchor")).await;
        let state = api::testing::state(instance.pool.clone());
        let response = api::router(state)
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/projects/{project}/reminders"))
                    .header(header::COOKIE, &instance.cookie)
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from("{}"))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::CREATED);
        let outbox = instance.outbox().await;
        let mail = &outbox[0];
        assert!(
            mail.text_body.starts_with("Kammerchor\n\nPassion\n"),
            "{}",
            mail.text_body
        );
        assert!(!mail.text_body.contains("Sag uns zum Treffen Probe"));
        let preheader = mail.html_body.find("Sag uns zum Treffen Probe").unwrap();
        let ensemble = mail.html_body.find("Kammerchor").unwrap();
        let heading = mail.html_body.find("<h1").unwrap();
        assert!(
            preheader < ensemble && ensemble < heading,
            "{}",
            mail.html_body
        );
    }

    #[tokio::test]
    async fn reminder_replaces_a_revoked_link_and_creates_a_missing_one() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[ben, clara]).await;
        instance.set_notified(project, &[ben, clara]).await;
        let revoked = create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        assert!(!instance.has_link_row(project, ben).await);
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.json, json!({ "count": 2 }));
        for queued in instance.outbox().await {
            assert_eq!(instance.page(&queued.secret()).await.status, StatusCode::OK);
        }
        assert_eq!(instance.page(&revoked).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.line_up(project).await, vec![ben, clara]);
        for member in [ben, clara] {
            assert!(!instance.asked(project, member).await);
            let entry = instance
                .as_organizer(
                    "GET",
                    &format!("/api/projects/{project}/line-up/{member}"),
                    &Value::Null,
                )
                .await;
            assert_eq!(
                entry.json["link"]["state"],
                json!("active"),
                "{}",
                entry.text
            );
            assert_eq!(
                entry.json["link"]["mail"],
                json!("waiting"),
                "{}",
                entry.text
            );
        }
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.status, StatusCode::OK, "{}", asked.text);
        assert_eq!(
            asked.json,
            json!([]),
            "a reminded member of the line-up is no asked member"
        );
    }

    #[tokio::test]
    async fn reminder_ends_the_old_link_to_a_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        instance.titled_in(project, "Konzert", 12, 13).await;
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
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.json, json!({ "count": 1 }));
        let mailed = instance.outbox().await.last().unwrap().secret();
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&mailed).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn entry_carries_whether_the_member_is_notifiable_or_remindable() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let mia = instance.member("Mia").await;
        let finn = instance.member("Finn").await;
        instance.add(project, &[ben, finn]).await;
        instance.set_notified(project, &[ben]).await;
        instance.invite(project, &[mia]).await;
        for (member, notifiable, remindable) in
            [(ben, false, true), (finn, true, false), (mia, false, false)]
        {
            let entry = instance
                .as_organizer(
                    "GET",
                    &format!("/api/projects/{project}/line-up/{member}"),
                    &Value::Null,
                )
                .await;
            assert_eq!(entry.status, StatusCode::OK, "{}", entry.text);
            assert_eq!(entry.json["notifiable"], json!(notifiable));
            assert_eq!(entry.json["remindable"], json!(remindable));
        }
    }

    #[tokio::test]
    async fn notification_goes_once_to_active_members_whom_no_gathering_notified() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let konzert = instance.gathering_in(project, 7, 8).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        let emil = instance.member("Emil").await;
        let finn = instance.member("Finn").await;
        let mia = instance.member("Mia").await;
        instance.add(project, &[ben, clara, dora, emil, finn]).await;
        instance.set_notified(project, &[clara]).await;
        instance
            .execute(
                "UPDATE roster.members SET active = false WHERE id = $1",
                dora,
            )
            .await;
        instance.take_out(probe, emil).await;
        instance.take_out(konzert, emil).await;
        instance.invite(project, &[mia]).await;
        let mut flags = instance.flags(project, "notifiable").await;
        flags.sort_unstable();
        assert_eq!(
            flags,
            [
                (ben, true),
                (clara, false),
                (dora, false),
                (emil, false),
                (finn, true)
            ]
        );
        let before = instance.outbox().await.len();
        let notified = instance.notify(project, &json!({})).await;
        assert_eq!(notified.status, StatusCode::CREATED, "{}", notified.text);
        assert_eq!(notified.json, json!({ "count": 2 }));
        let outbox = instance.outbox().await;
        let mut to: Vec<i64> = outbox[before..].iter().map(|mail| mail.member_id).collect();
        to.sort_unstable();
        assert_eq!(to, [ben, finn]);
        for mail in &outbox[before..] {
            assert_eq!(mail.subject, "Einladung: Passion, 2 Treffen");
        }
        let again = instance.notify(project, &json!({})).await;
        assert_eq!(again.status, StatusCode::CREATED, "{}", again.text);
        assert_eq!(again.json, json!({ "count": 0 }));
        assert_eq!(instance.outbox().await.len(), outbox.len());
        let mut reminded = instance.remindable(project).await;
        reminded.retain(|(_, remindable)| *remindable);
        reminded.sort_unstable();
        assert_eq!(reminded, [(ben, true), (clara, true), (finn, true)]);
    }

    #[tokio::test]
    async fn notification_to_chosen_members_reaches_only_the_recipients_among_them() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let anna = instance.member("Anna").await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[anna, ben, clara]).await;
        instance.set_notified(project, &[anna]).await;
        let notified = instance
            .notify(project, &json!({ "memberIds": [ben, anna] }))
            .await;
        assert_eq!(notified.status, StatusCode::CREATED, "{}", notified.text);
        assert_eq!(notified.json, json!({ "count": 1 }));
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        assert_eq!(outbox[0].member_id, ben);
    }

    #[tokio::test]
    async fn notification_names_and_notifies_the_gatherings_ahead_where_the_member_stands() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let begun = instance.titled_in(project, "Stimmprobe", 3, 4).await;
        let probe = instance.titled_in(project, "Probe", 5, 6).await;
        let cancelled = instance.titled_in(project, "Ausflug", 7, 8).await;
        let konzert = instance.titled_in(project, "Konzert", 9, 10).await;
        let ended = instance.titled_in(project, "Auftakt", 11, 12).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        for (statement, gathering) in [
            (
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 1 WHERE id = $1",
                begun,
            ),
            (
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            ),
            (
                "UPDATE planning.gatherings SET first_day = CURRENT_DATE - 9, last_day = CURRENT_DATE - 8 WHERE id = $1",
                ended,
            ),
        ] {
            instance.execute(statement, gathering).await;
        }
        instance.take_out(konzert, ben).await;
        let notified = instance.notify(project, &json!({})).await;
        assert_eq!(notified.json, json!({ "count": 1 }), "{}", notified.text);
        let outbox = instance.outbox().await;
        let text = &outbox[0].text_body;
        let named_first = text.find("\nStimmprobe\n").unwrap();
        assert!(named_first < text.find("\nProbe\n").unwrap(), "{text}");
        for absent in ["Ausflug", "Konzert", "Auftakt"] {
            assert!(!text.contains(absent), "{absent} in {text}");
        }
        let calendar = outbox[0].calendar.as_deref().unwrap();
        assert_eq!(calendar.matches("BEGIN:VEVENT").count(), 2);
        for gathering in [begun, probe] {
            assert_eq!(
                instance.standing(gathering, ben).await,
                Some((true, true, None))
            );
        }
        for gathering in [cancelled, konzert, ended] {
            assert_eq!(
                instance.standing(gathering, ben).await,
                Some((false, false, None))
            );
        }
    }

    #[tokio::test]
    async fn notification_replaces_an_earlier_link_asks_nobody_and_leaves_a_later_gathering() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[ben, clara]).await;
        let earlier = create(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&earlier).await.status, StatusCode::OK);
        assert!(!instance.has_link_row(project, ben).await);
        let notified = instance.notify(project, &json!({})).await;
        assert_eq!(notified.json, json!({ "count": 2 }), "{}", notified.text);
        assert_eq!(instance.page(&earlier).await.status, StatusCode::NOT_FOUND);
        for mail in instance.outbox().await {
            assert_eq!(instance.page(&mail.secret()).await.status, StatusCode::OK);
        }
        assert_eq!(instance.line_up(project).await, vec![ben, clara]);
        for member in [ben, clara] {
            assert!(!instance.asked(project, member).await);
        }
        let later = gathering(&instance.pool, "Generalprobe", 9, 10).await;
        let joined = instance.join_from_step(later, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(later, ben).await,
            Some((false, false, None))
        );
        let again = instance.notify(project, &json!({})).await;
        assert_eq!(again.json, json!({ "count": 0 }));
    }

    #[tokio::test]
    async fn notification_without_a_session_or_project() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let link = create(&instance.pool, project, ben).await;
        let anonymous = instance
            .request(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/projects/{project}/notifications"))
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from("{}"))
                    .unwrap(),
            )
            .await;
        assert_eq!(anonymous.status, StatusCode::UNAUTHORIZED);
        let unknown = instance.notify(project + 1, &json!({})).await;
        assert_eq!(unknown.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.mails().await, 0);
        assert_eq!(instance.page(&link).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn delete_of_projects_takes_line_ups_and_dependent_rows_and_keeps_other_projects() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let requiem = instance.project("Requiem").await;
        let probe = gathering(&instance.pool, "Probe", -3, -2).await;
        let clara = instance.member("Clara").await;
        for project in [passion, requiem] {
            create(&instance.pool, project, clara).await;
            sqlx::query(
                "INSERT INTO participation.line_ups (project_id, member_id) VALUES ($1, $2)",
            )
            .bind(project)
            .bind(clara)
            .execute(&instance.pool)
            .await
            .unwrap();
            for statement in [
                "INSERT INTO participation.asked_declines (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
                "INSERT INTO participation.project_mail_gatherings (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
                "INSERT INTO participation.project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) SELECT project_id, member_id, $3, project_id::text::bytea, secret_hash FROM participation.project_links WHERE project_id = $1 AND member_id = $2",
            ] {
                sqlx::query(statement)
                    .bind(project)
                    .bind(clara)
                    .bind(probe)
                    .execute(&instance.pool)
                    .await
                    .unwrap();
            }
        }
        sqlx::query("INSERT INTO delivery.messages (recipient, subject, text_body, html_body, member_id, reference) SELECT 'clara@example.org', 's', 't', 'h', member_id, 'project/' || project_id FROM participation.project_links")
            .execute(&instance.pool)
            .await
            .unwrap();
        let deleted = instance
            .as_organizer("DELETE", &format!("/api/projects/{passion}"), &Value::Null)
            .await;
        assert_eq!(deleted.status, StatusCode::NO_CONTENT, "{}", deleted.text);
        let left: Vec<(i64, i64, i64, i64)> = sqlx::query_as("SELECT projects.id, (SELECT count(*) FROM participation.project_links WHERE project_id = projects.id), (SELECT count(*) FROM participation.line_ups WHERE project_id = projects.id) + (SELECT count(*) FROM participation.asked_declines WHERE project_id = projects.id) + (SELECT count(*) FROM participation.project_mail_gatherings WHERE project_id = projects.id), (SELECT count(*) FROM participation.project_link_old_links WHERE project_id = projects.id) + (SELECT count(*) FROM delivery.messages WHERE reference = 'project/' || projects.id) FROM unnest($1::bigint[]) AS projects (id) ORDER BY id")
            .bind([passion, requiem])
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(left, [(passion, 0, 0, 0), (requiem, 1, 3, 2)]);
    }
}
