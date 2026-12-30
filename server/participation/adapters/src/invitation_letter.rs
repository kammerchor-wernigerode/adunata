use delivery_application::{button, escape_html, muted};
use participation_application::{InvitationMailKind, Member, Phase, PlannedGathering};
use time::Date;

use crate::gathering_head::{GatheringHead, Strip};
use crate::letters::{Content, Letters, first_name, subject_of_invitation};
use crate::{Probable, TextValue, Texts};

#[derive(Clone, Copy)]
enum Situation {
    Reminder(Option<Date>),
    Begun,
    DeadlinePassed(Date),
    Open(Option<Date>),
}

impl Situation {
    fn of(planned: &PlannedGathering, kind: InvitationMailKind) -> Self {
        let has_begun = matches!(planned.gathering.phase, Phase::Begun | Phase::Ended);
        match (kind, planned.last_day_to_answer) {
            (InvitationMailKind::Reminder, day) => Self::Reminder(day),
            (InvitationMailKind::Invitation, _) if has_begun => Self::Begun,
            (InvitationMailKind::Invitation, Some(day)) if planned.deadline_passed => {
                Self::DeadlinePassed(day)
            }
            (InvitationMailKind::Invitation, day) => Self::Open(day),
        }
    }

    fn preheader(self) -> &'static str {
        match self {
            Self::Reminder(_) => "reminder-mail-preheader",
            Self::Begun => "invitation-mail-preheader-begun",
            Self::DeadlinePassed(_) => "invitation-mail-preheader-deadline-passed",
            Self::Open(_) => "invitation-mail-preheader",
        }
    }

    fn button_label(self) -> &'static str {
        match self {
            Self::Begun => "invitation-mail-button-begun",
            Self::Reminder(_) | Self::DeadlinePassed(_) | Self::Open(_) => "invitation-mail-button",
        }
    }

    fn calendar_sentence(self) -> &'static str {
        match self {
            Self::Begun => "invitation-mail-calendar-begun",
            Self::Reminder(_) | Self::DeadlinePassed(_) | Self::Open(_) => {
                "invitation-mail-calendar"
            }
        }
    }

    fn request(self) -> &'static [&'static str] {
        match self {
            Self::Reminder(Some(_)) => &["reminder-mail-pending-deadline"],
            Self::Reminder(None) => &["reminder-mail-pending"],
            Self::Begun => &["invitation-mail-begun"],
            Self::DeadlinePassed(_) => &["invitation-mail-deadline-passed"],
            Self::Open(Some(_)) => &["invitation-mail-ask", "invitation-mail-deadline"],
            Self::Open(None) => &["invitation-mail-ask"],
        }
    }

    fn day_to_answer(self) -> Option<Date> {
        match self {
            Self::Reminder(day) | Self::Open(day) => day,
            Self::DeadlinePassed(day) => Some(day),
            Self::Begun => None,
        }
    }
}

pub fn paragraph(margin: &str, text: &str) -> String {
    format!("<p style=\"margin: {margin};\">{}</p>", escape_html(text))
}

impl<T: Texts> Letters<T> {
    fn request(&self, language: &str, situation: Situation) -> String {
        let day = situation
            .day_to_answer()
            .map(|day| self.texts.date_span(language, day, day))
            .unwrap_or_default();
        let values = [("day", TextValue::from(day.as_str()))];
        let sentences: Vec<String> = situation
            .request()
            .iter()
            .map(|id| self.texts.text(language, id, &values))
            .collect();
        sentences.join(" ")
    }

    pub fn invitation(
        &self,
        member: &Member,
        planned: &PlannedGathering,
        link: &str,
        kind: InvitationMailKind,
    ) -> Content {
        let language = member.language.as_str();
        let span = self.short_span(language, planned);
        let values = [
            first_name(member),
            ("title", TextValue::from(planned.title.as_str())),
            ("span", TextValue::from(span.as_str())),
        ];
        let text = |id: &str| self.texts.text(language, id, &values);
        let situation = Situation::of(planned, kind);
        let head = GatheringHead {
            texts: self.texts.clone(),
            gathering: planned.clone(),
            full_date: self.full_span(language, planned, Probable::AtStart),
            heading: planned.title.clone(),
            language: language.to_owned(),
        };
        let greeting = text("invitation-mail-greeting");
        let request = self.request(language, situation);
        let personal = text("invitation-mail-personal");
        let attached = text(situation.calendar_sentence());
        let (reply_text, ask_html) = match kind {
            InvitationMailKind::Invitation => (String::new(), paragraph("0 0 20px", &request)),
            InvitationMailKind::Reminder => {
                let by_link = text(&self.reply_variant("reminder-mail-reply-link"));
                let by_button = text(&self.reply_variant("reminder-mail-reply-button"));
                let ask = paragraph("0 0 12px", &request) + &paragraph("0 0 20px", &by_button);
                (format!("{by_link}\n\n"), ask)
            }
        };
        let (description_text, description_html) = match &planned.description {
            Some(description) => (
                format!("{description}\n\n"),
                paragraph("0 0 12px", description).replace('\n', "<br>"),
            ),
            None => (String::new(), String::new()),
        };
        Content {
            subject: text(subject_of_invitation(kind)),
            preheader: text(situation.preheader()),
            text: format!(
                "{}{greeting}\n\n{request}\n\n{reply_text}{link}\n\n{personal}\n\n{description_text}{attached}\n",
                head.text()
            ),
            html: format!(
                "{}{}{ask_html}{}{}<hr style=\"margin: 24px 0 16px;\">{description_html}{}",
                head.html(Strip::Planned),
                paragraph("20px 0 12px", &greeting),
                button(link, &text(situation.button_label())),
                muted(&personal, "16px 0 0"),
                muted(&attached, "0")
            ),
        }
    }

    pub fn cancellation(&self, member: &Member, planned: &PlannedGathering) -> Content {
        let language = member.language.as_str();
        let span = self.short_span(language, planned);
        let location = self.texts.enumeration(language, &planned.places);
        let values = [
            first_name(member),
            ("title", TextValue::from(planned.title.as_str())),
            ("location", TextValue::from(location.as_str())),
            ("span", TextValue::from(span.as_str())),
        ];
        let text = |id: &str| self.texts.text(language, id, &values);
        let head = GatheringHead {
            texts: self.texts.clone(),
            gathering: planned.clone(),
            full_date: self.full_span(language, planned, Probable::AtStart),
            heading: text("invitation-cancelled-tab"),
            language: language.to_owned(),
        };
        let greeting = text("invitation-mail-greeting");
        let body = text(if planned.places.is_empty() || planned.places_probable {
            "cancellation-mail-body-without-place"
        } else {
            "cancellation-mail-body"
        });
        let attached = text("cancellation-mail-calendar");
        Content {
            subject: text("cancellation-mail-subject"),
            preheader: text("cancellation-mail-preheader"),
            text: format!("{}{greeting}\n\n{body}\n\n{attached}\n", head.text()),
            html: format!(
                "{}{}{}{}",
                head.html(Strip::Cancelled),
                paragraph("20px 0 12px", &greeting),
                paragraph("0 0 12px", &body),
                muted(&attached, "0")
            ),
        }
    }
}
