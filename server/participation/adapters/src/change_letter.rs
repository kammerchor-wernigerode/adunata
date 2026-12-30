use delivery_application::{button, muted};
use participation_application::{ChangedParts, KeptAnswer, Member, Phase, PlannedGathering};

use crate::gathering_head::{GatheringHead, Strip};
use crate::invitation_letter::paragraph;
use crate::letters::{Content, Letters, first_name};
use crate::{Probable, TextValue, Texts};

pub struct Change {
    pub planned: PlannedGathering,
    pub earlier: PlannedGathering,
    pub changed: ChangedParts,
    pub answer: Option<KeptAnswer>,
    pub link: Option<String>,
}

impl Change {
    fn sentence(&self) -> &'static str {
        match self.changed {
            ChangedParts::Date => "change-mail-date",
            ChangedParts::Places => "change-mail-places",
            ChangedParts::DateAndPlaces => "change-mail-date-and-places",
        }
    }

    fn preheader(&self) -> &'static str {
        match self.changed {
            ChangedParts::Date => "change-mail-preheader-date",
            ChangedParts::Places if self.names_no_new_place() => {
                "change-mail-preheader-place-removed"
            }
            ChangedParts::Places => "change-mail-preheader-places",
            ChangedParts::DateAndPlaces => "change-mail-preheader-date-and-places",
        }
    }

    fn names_no_new_place(&self) -> bool {
        self.planned.places.is_empty() || self.planned.places == self.earlier.places
    }

    fn first_day_moved(&self) -> bool {
        self.earlier.gathering.first_day != self.planned.gathering.first_day
    }

    fn deadline_passed(&self) -> bool {
        self.planned.gathering.phase == Phase::DeadlinePassed
    }

    fn about_the_answer(&self) -> Vec<&'static str> {
        let answered = self.answer.is_some();
        if self.link.is_none() {
            return match (answered, self.planned.gathering.phase) {
                (true, Phase::Begun) => vec!["change-mail-begun", "change-mail-cannot-come"],
                (true, _) => vec!["change-mail-answer-stays", "change-mail-cannot-come"],
                (false, _) => vec!["change-mail-questions"],
            };
        }
        match (answered, self.deadline_passed()) {
            (true, true) => vec!["change-mail-answer-stays"],
            (true, false) => vec!["change-mail-answer-stays", "change-mail-answer-change"],
            (false, true) => vec!["change-mail-no-answer"],
            (false, false) => vec!["change-mail-no-answer", "change-mail-ask"],
        }
    }

    fn about_the_deadline(&self) -> Vec<&'static str> {
        if self.link.is_none() || self.planned.last_day_to_answer.is_none() {
            return Vec::new();
        }
        match (self.deadline_passed(), self.first_day_moved()) {
            (false, false) => Vec::new(),
            (false, true) => vec!["change-mail-deadline"],
            (true, moved) => vec![
                if moved {
                    "change-mail-new-deadline-passed"
                } else {
                    "change-mail-deadline-passed"
                },
                "change-mail-still-decline",
                if self.answer.is_some() {
                    "change-mail-change-otherwise"
                } else {
                    "change-mail-come"
                },
            ],
        }
    }

    fn last_day_moved(&self) -> bool {
        self.earlier.gathering.last_day != self.planned.gathering.last_day
    }

    fn about_the_stay(&self) -> Vec<&'static str> {
        let Some(answer) = self.answer else {
            return Vec::new();
        };
        let outside = [
            (
                answer.arrives_too_early,
                if self.first_day_moved() {
                    "change-mail-arrival-outside"
                } else {
                    "change-mail-arrival-outside-same-start"
                },
            ),
            (
                answer.departs_too_late,
                if self.last_day_moved() {
                    "change-mail-departure-outside"
                } else {
                    "change-mail-departure-outside-same-end"
                },
            ),
        ];
        let mut sentences: Vec<&str> = outside
            .into_iter()
            .filter_map(|(outside, sentence)| outside.then_some(sentence))
            .collect();
        if self.link.is_some() && !self.deadline_passed() {
            match sentences.len() {
                0 => {}
                1 => sentences.push("change-mail-check"),
                _ => sentences.push("change-mail-check-both"),
            }
        }
        sentences
    }

    fn calendar_sentence(&self) -> &'static str {
        if self.answer.is_none() && self.link.is_some() {
            "invitation-mail-calendar"
        } else {
            "invitation-mail-calendar-begun"
        }
    }

    fn button_label(&self) -> &'static str {
        if self.answer.is_some() {
            "response-change"
        } else {
            "invitation-mail-button"
        }
    }
}

fn html_of(paragraphs: &[String], margin_below: &str) -> String {
    let last = paragraphs.len().saturating_sub(1);
    let paragraphs = paragraphs.iter().enumerate().map(|(index, text)| {
        let above = if index == 0 { "20px" } else { "0" };
        let below = if index == last { margin_below } else { "12px" };
        paragraph(&format!("{above} 0 {below}"), text)
    });
    paragraphs.collect()
}

impl<T: Texts> Letters<T> {
    fn earlier_values(&self, language: &str, change: &Change) -> Vec<String> {
        let date = change
            .changed
            .hold_the_date()
            .then(|| self.full_span(language, &change.earlier, Probable::Within));
        let places = change.changed.hold_the_places().then(|| {
            let places = &change.earlier.places;
            if places.is_empty() {
                self.texts.text(language, "place-to-follow", &[])
            } else {
                let places = self.texts.enumeration(language, places);
                let probable = change.earlier.places_probable;
                self.texts
                    .marked(language, Probable::Within, probable, places)
            }
        });
        let line = |value: String| {
            let values = [("value", TextValue::Text(value))];
            self.texts.text(language, "change-mail-earlier", &values)
        };
        date.into_iter().chain(places).map(line).collect()
    }

    pub fn change(&self, member: &Member, change: &Change) -> Content {
        let language = member.language.as_str();
        let planned = &change.planned;
        let day = planned
            .last_day_to_answer
            .map(|day| self.texts.date_span(language, day, day))
            .unwrap_or_default();
        let location = self.texts.enumeration(language, &planned.places);
        let location = self.texts.marked(
            language,
            Probable::Within,
            planned.places_probable,
            location,
        );
        let count = i64::try_from(planned.places.len()).unwrap_or(i64::MAX);
        let values = [
            first_name(member),
            ("title", TextValue::from(planned.title.as_str())),
            ("span", TextValue::Text(self.short_span(language, planned))),
            ("day", TextValue::Text(day)),
            ("count", TextValue::Number(count)),
            ("location", TextValue::Text(location)),
        ];
        let text = |id: &str| self.texts.text(language, id, &values);
        let head = GatheringHead {
            texts: self.texts.clone(),
            gathering: planned.clone(),
            full_date: self.full_span(language, planned, Probable::AtStart),
            heading: text("change-mail-title"),
            language: language.to_owned(),
        };
        let greeting = text("invitation-mail-greeting");
        let sentence = text(change.sentence());
        let earlier = self.earlier_values(language, change);
        let paragraphs: Vec<String> = [
            change.about_the_answer(),
            change.about_the_deadline(),
            change.about_the_stay(),
        ]
        .iter()
        .filter(|sentences| !sentences.is_empty())
        .map(|sentences| {
            let sentences: Vec<String> = sentences.iter().map(|id| text(id)).collect();
            sentences.join(" ")
        })
        .collect();
        let attached = text(change.calendar_sentence());
        let (link_text, end_html) = match &change.link {
            Some(link) => {
                let personal = text("invitation-mail-personal");
                (
                    format!("{link}\n\n{personal}\n\n"),
                    format!(
                        "{}{}{}<hr style=\"margin: 24px 0 16px;\">",
                        html_of(&paragraphs, "20px"),
                        button(link, &text(change.button_label())),
                        muted(&personal, "16px 0 0"),
                    ),
                )
            }
            None => (String::new(), html_of(&paragraphs, "12px")),
        };
        let earlier_html: String = earlier.iter().map(|line| muted(line, "4px 0 0")).collect();
        Content {
            subject: text("change-mail-subject"),
            preheader: text(change.preheader()),
            text: format!(
                "{}{greeting}\n\n{sentence}\n\n{}\n\n{}\n\n{link_text}{attached}\n",
                head.text(),
                earlier.join("\n"),
                paragraphs.join("\n\n"),
            ),
            html: format!(
                "{}{}{}{earlier_html}{end_html}{}",
                head.html(Strip::Planned),
                paragraph("20px 0 12px", &greeting),
                paragraph("0", &sentence),
                muted(&attached, "0"),
            ),
        }
    }
}
