use std::fmt::Write;

use delivery_application::{MUTED, button, escape_html, heading, muted};
use participation_application::{Member, Phase, PlannedGathering, ProjectMailKind};

use crate::letters::{Content, Letters, first_name, number};
use crate::{Probable, TextValue, Texts};

fn prefix_of(kind: ProjectMailKind) -> &'static str {
    match kind {
        ProjectMailKind::First => "project-mail",
        ProjectMailKind::Again => "project-mail-again",
        ProjectMailKind::Notification | ProjectMailKind::Reminder => "project-mail-reminder",
    }
}

fn has_begun(planned: &PlannedGathering) -> bool {
    matches!(planned.gathering.phase, Phase::Begun | Phase::Ended)
}

impl<T: Texts> Letters<T> {
    pub fn project(
        &self,
        member: &Member,
        name: &str,
        gatherings: &[PlannedGathering],
        link: &str,
        kind: ProjectMailKind,
    ) -> Content {
        let language = member.language.as_str();
        let titles = self.titles(language, gatherings);
        let values = [
            first_name(member),
            ("name", TextValue::from(name)),
            ("count", number(gatherings.len())),
            ("titles", TextValue::from(titles.as_str())),
        ];
        let text = |id: &str| self.texts.text(language, id, &values);
        let all_begun = kind == ProjectMailKind::Notification && gatherings.iter().all(has_begun);
        let (prefix, calendar, button_label) = if all_begun {
            (
                "project-mail-begun",
                "project-mail-begun-calendar",
                "invitation-mail-button-begun",
            )
        } else {
            (
                prefix_of(kind),
                "project-mail-calendar",
                "invitation-mail-button",
            )
        };
        let span = match kind {
            ProjectMailKind::Reminder => text("project-mail-reminder-line"),
            ProjectMailKind::First | ProjectMailKind::Again | ProjectMailKind::Notification => {
                format!(
                    "{}, {}",
                    self.span(language, gatherings),
                    text("gatherings-count")
                )
            }
        };
        let subject = match kind {
            ProjectMailKind::Notification => text("project-mail-subject"),
            _ => text(&format!("{prefix}-subject")),
        };
        let before_link = |reply: &str| {
            if all_begun {
                return None;
            }
            let reply = self.reply_variant(reply);
            Some(match kind {
                ProjectMailKind::First => text("project-mail-join"),
                ProjectMailKind::Again => {
                    format!("{} {}", text("project-mail-join"), text(&reply))
                }
                ProjectMailKind::Notification | ProjectMailKind::Reminder => text(&reply),
            })
        };
        let line_before_link = before_link("reminder-mail-reply-link")
            .map(|line| format!("{line}\n\n"))
            .unwrap_or_default();
        let paragraph_before_button = before_link("reminder-mail-reply-button")
            .map(|line| format!("<p style=\"margin: 0 0 20px;\">{}</p>", escape_html(&line)))
            .unwrap_or_default();
        let greeting = text("invitation-mail-greeting");
        let request = text(&format!("{prefix}-request"));
        let personal = text("invitation-mail-personal");
        let attached = text(calendar);
        let (entries_text, entries_html) = self.entries(language, gatherings);
        Content {
            subject,
            preheader: text(&format!("{prefix}-preheader")),
            text: format!(
                "{name}\n{span}\n\n{greeting}\n\n{request}\n\n{line_before_link}{link}\n\n{personal}\n\n---\n\n{entries_text}{attached}\n"
            ),
            html: format!(
                "{}{}<p style=\"margin: 20px 0 12px;\">{}</p><p style=\"margin: 0 0 20px;\">{}</p>{paragraph_before_button}{}{}<hr style=\"margin: 24px 0 16px;\"><table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">{entries_html}</table>{}",
                heading(name),
                muted(&span, "6px 0 0"),
                escape_html(&greeting),
                escape_html(&request),
                button(link, &text(button_label)),
                muted(&personal, "16px 0 0"),
                muted(&attached, "0")
            ),
        }
    }

    fn entries(&self, language: &str, gatherings: &[PlannedGathering]) -> (String, String) {
        let mut text = String::new();
        let mut html = String::new();
        for planned in gatherings {
            let days = &planned.gathering;
            let place = self.texts.place(
                language,
                &planned.places,
                days.first_day,
                planned.places_probable,
            );
            let full_date = self.full_span(language, planned, Probable::AtStart);
            let deadline = self.deadline_line(language, planned);
            let mut lines = vec![place.clone(), planned.title.clone(), full_date.clone()];
            lines.extend(deadline.clone());
            write!(text, "{}\n\n", lines.join("\n")).expect("writing to a string cannot fail");
            write!(
                html,
                "<tr><td style=\"padding: 0 0 16px;\"><p class=\"muted\" style=\"margin: 0; color: {}; font-size: 14px; line-height: 20px; font-family: Georgia, serif; font-style: italic;\">{}</p><p style=\"margin: 2px 0 0; font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">{}</strong></p><p style=\"margin: 2px 0 0;\">{}</p>{}</td></tr>",
                MUTED.0,
                escape_html(&place),
                escape_html(&planned.title),
                escape_html(&full_date),
                deadline
                    .map(|line| muted(&line, "2px 0 0"))
                    .unwrap_or_default()
            )
            .expect("writing to a string cannot fail");
        }
        (text, html)
    }

    fn span(&self, language: &str, gatherings: &[PlannedGathering]) -> String {
        let days = || gatherings.iter().map(|planned| &planned.gathering);
        let first_day = days().map(|gathering| gathering.first_day).min();
        let last_day = days().map(|gathering| gathering.last_day).max();
        first_day
            .zip(last_day)
            .map(|(first_day, last_day)| self.texts.date_span(language, first_day, last_day))
            .unwrap_or_default()
    }

    fn titles(&self, language: &str, gatherings: &[PlannedGathering]) -> String {
        match gatherings {
            [] => String::new(),
            [only] => only.title.clone(),
            [first, second] => self.texts.text(
                language,
                "project-mail-reminder-titles-two",
                &[
                    ("first", TextValue::from(first.title.as_str())),
                    ("second", TextValue::from(second.title.as_str())),
                ],
            ),
            [first, others @ ..] => self.texts.text(
                language,
                "project-mail-reminder-titles-more",
                &[
                    ("first", TextValue::from(first.title.as_str())),
                    ("others", number(others.len())),
                ],
            ),
        }
    }

    fn deadline_line(&self, language: &str, planned: &PlannedGathering) -> Option<String> {
        if has_begun(planned) {
            return Some(self.texts.text(language, "project-mail-begun", &[]));
        }
        if planned.deadline_passed {
            return Some(
                self.texts
                    .text(language, "project-mail-deadline-passed", &[]),
            );
        }
        let day = planned.last_day_to_answer?;
        let day = self.texts.date_span(language, day, day);
        let values = [("day", TextValue::from(day.as_str()))];
        Some(self.texts.text(language, "project-mail-deadline", &values))
    }
}
