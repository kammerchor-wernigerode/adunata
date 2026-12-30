use std::fmt::Write;

use delivery_application::{MUTED, SEPARATOR, STRIP_EDGE, escape_html, heading, muted};
use participation_application::PlannedGathering;
use time::Date;

use crate::letters::number;
use crate::{TextValue, Texts};

const LONGEST_STRIP_WITH_EVERY_DAY: i64 = 7;

#[derive(Clone, Copy, PartialEq)]
pub enum Strip {
    Planned,
    Cancelled,
}

pub struct GatheringHead<T> {
    pub texts: T,
    pub gathering: PlannedGathering,
    pub full_date: String,
    pub heading: String,
    pub language: String,
}

impl<T: Texts> GatheringHead<T> {
    fn place(&self) -> String {
        let planned = &self.gathering;
        self.texts.place(
            &self.language,
            &planned.places,
            planned.gathering.first_day,
            planned.places_probable,
        )
    }

    pub fn text(&self) -> String {
        let projects = self
            .part_of()
            .map(|line| format!("{line}\n"))
            .unwrap_or_default();
        format!(
            "{}\n{}\n{}\n{projects}\n",
            self.place(),
            self.heading,
            self.full_date
        )
    }

    pub fn html(&self, strip: Strip) -> String {
        let projects = self
            .part_of()
            .map(|line| muted(&line, "4px 0 0"))
            .unwrap_or_default();
        format!(
            "<p class=\"muted\" style=\"margin: 0 0 4px; color: {}; font-family: Georgia, serif; font-style: italic;\">{}</p>{}{}{}{projects}",
            MUTED.0,
            escape_html(&self.place()),
            heading(&self.heading),
            self.day_strip(strip),
            muted(&self.full_date, "6px 0 0")
        )
    }

    fn part_of(&self) -> Option<String> {
        let projects = &self.gathering.projects_by_name;
        if projects.is_empty() {
            return None;
        }
        let names: Vec<String> = projects
            .iter()
            .map(|project| project.name.clone())
            .collect();
        let names = self.texts.enumeration(&self.language, &names);
        let values = [
            ("count", number(projects.len())),
            ("names", TextValue::from(names.as_str())),
        ];
        Some(
            self.texts
                .text(&self.language, "gathering-part-of", &values),
        )
    }

    fn day_strip(&self, strip: Strip) -> String {
        let cells = self.day_cells(strip);
        let width = 100 / cells.len();
        let separator = SEPARATOR.0;
        let mut row = String::new();
        for (index, cell) in cells.iter().enumerate() {
            let border = if index == 0 {
                String::new()
            } else {
                format!(" border-left: 1px solid {separator};")
            };
            write!(
                row,
                "<td width=\"{width}%\" style=\"padding: 8px 0;{border}\">{cell}</td>"
            )
            .expect("writing to a string cannot fail");
        }
        let (class, edge, color) = match strip {
            Strip::Planned => ("strip", "solid", String::new()),
            Strip::Cancelled => ("strip muted", "dashed", format!(" color: {};", MUTED.0)),
        };
        format!(
            "<table role=\"presentation\" aria-hidden=\"true\" class=\"{class}\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin-top: 16px; border: 1px {edge} {}; border-radius: 8px; table-layout: fixed; text-align: center;{color}\"><tr>{row}</tr></table>",
            STRIP_EDGE.0
        )
    }

    fn day_cells(&self, strip: Strip) -> Vec<String> {
        let days = &self.gathering.gathering;
        let (first, last) = (days.first_day, days.last_day);
        let count = (last - first).whole_days() + 1;
        if count <= LONGEST_STRIP_WITH_EVERY_DAY {
            return std::iter::successors(Some(first), |day| day.next_day())
                .take_while(|day| *day <= last)
                .map(|day| self.day_cell(day, strip))
                .collect();
        }
        let values = [("count", TextValue::Number(count))];
        let length = self.texts.text(&self.language, "day-strip-length", &values);
        vec![
            self.day_cell(first, strip),
            format!(
                "<span class=\"muted\" style=\"color: {};\">{}</span>",
                MUTED.0,
                escape_html(&length)
            ),
            self.day_cell(last, strip),
        ]
    }

    fn day_cell(&self, day: Date, strip: Strip) -> String {
        let values = [("day", TextValue::Number(day.day().into()))];
        let number = escape_html(&self.texts.text(&self.language, "day-of-month", &values));
        let weekday = escape_html(&self.texts.short_weekday(&self.language, day));
        let strike = if strip == Strip::Cancelled {
            " text-decoration: line-through;"
        } else {
            ""
        };
        format!(
            "<span style=\"white-space: nowrap;{strike}\">{weekday}</span><br><span style=\"font-family: Georgia, serif; font-weight: 700; font-size: 24px; line-height: 1.1; white-space: nowrap;{strike}\">{number}</span>"
        )
    }
}
