use participation_application::{
    Beds, Car, InvitationStatus, OverviewRow, Response, Section, Standing,
};
use time::{Date, PrimitiveDateTime};

use crate::Texts;

const CSV_HEADINGS: [&str; 11] = [
    "overview-csv-last-name",
    "overview-csv-first-name",
    "overview-csv-section",
    "overview-csv-status",
    "overview-csv-arrival",
    "overview-csv-departure",
    "overview-csv-beds-needed",
    "overview-csv-beds-offered",
    "overview-csv-free-seats",
    "overview-csv-seats-needed",
    "overview-csv-comment",
];

pub fn csv(
    rows: &[OverviewRow],
    sections: &[Section],
    texts: &impl Texts,
    language: &str,
) -> String {
    let text = |id: &str| texts.text(language, id, &[]);
    let mut file = String::from("\u{feff}");
    push_record(&mut file, CSV_HEADINGS.map(text));
    for row in rows {
        push_record(&mut file, record(row, sections, text));
    }
    file
}

fn record(row: &OverviewRow, sections: &[Section], text: impl Fn(&str) -> String) -> [String; 11] {
    let response = row.standing.response();
    let period = response.map(Response::period).unwrap_or_default();
    let (beds_needed, beds_offered) = match response.and_then(Response::beds) {
        Some(Beds::Need(count)) => (count.to_string(), String::new()),
        Some(Beds::Offer(count)) => (String::new(), count.to_string()),
        Some(Beds::None) | None => (String::new(), String::new()),
    };
    let (free_seats, seats_needed) = match response.and_then(Response::car) {
        Some(Car::Drive { free_seats }) => (free_seats.to_string(), String::new()),
        Some(Car::Ride) => (String::new(), "1".to_owned()),
        Some(Car::None) | None => (String::new(), String::new()),
    };
    [
        row.member.last_name.clone(),
        row.member.first_name.clone(),
        section_name(row, sections),
        text(status_message(&row.standing)),
        csv_time(period.arrival),
        csv_time(period.departure),
        beds_needed,
        beds_offered,
        free_seats,
        seats_needed,
        response
            .and_then(Response::comment)
            .unwrap_or_default()
            .to_owned(),
    ]
}

fn section_name(row: &OverviewRow, sections: &[Section]) -> String {
    sections
        .iter()
        .find(|section| Some(section.id) == row.member.section)
        .map(|section| section.name.clone())
        .unwrap_or_default()
}

fn status_message(standing: &Standing) -> &'static str {
    match standing.status() {
        InvitationStatus::Pending if !standing.notified => "notify-not-notified",
        InvitationStatus::Pending => "status-pending",
        InvitationStatus::Accepted => "status-accepted",
        InvitationStatus::Tentative => "status-tentative",
        InvitationStatus::Declined => "status-declined",
    }
}

fn csv_time(time: Option<PrimitiveDateTime>) -> String {
    time.map(|time| {
        time.format(time::macros::format_description!(
            "[year]-[month]-[day] [hour]:[minute]"
        ))
        .expect("a wall-clock time must format")
    })
    .unwrap_or_default()
}

fn push_record(file: &mut String, cells: [String; 11]) {
    let cells = cells.map(|cell| csv_cell(&cell));
    file.push_str(&cells.join(","));
    file.push_str("\r\n");
}

fn csv_cell(value: &str) -> String {
    let guarded = if value.starts_with(['=', '+', '-', '@', '\t', '\r']) {
        format!("'{value}")
    } else {
        value.to_owned()
    };
    if guarded.contains([',', '"', '\r', '\n']) {
        format!("\"{}\"", guarded.replace('"', "\"\""))
    } else {
        guarded
    }
}

pub fn content_disposition(title: &str, first_day: Date) -> String {
    let name: String = title
        .chars()
        .map(|character| {
            if character.is_control() || r#"/\:*?"<>|"#.contains(character) {
                '_'
            } else {
                character
            }
        })
        .collect();
    let name = format!("{name} {first_day}.csv");
    let fallback: String = name
        .chars()
        .map(|character| if character.is_ascii() { character } else { '_' })
        .collect();
    let encoded: String = name
        .bytes()
        .map(|byte| {
            if byte.is_ascii_alphanumeric() || b"-._~".contains(&byte) {
                char::from(byte).to_string()
            } else {
                format!("%{byte:02X}")
            }
        })
        .collect();
    format!("attachment; filename=\"{fallback}\"; filename*=UTF-8''{encoded}")
}

#[cfg(test)]
mod tests {
    use time::macros::date;

    use super::*;

    #[test]
    fn comment_with_special_characters() {
        assert_eq!(
            csv_cell("Late, \"maybe\"\nBring a tent"),
            "\"Late, \"\"maybe\"\"\nBring a tent\""
        );
    }

    #[test]
    fn formula_in_a_comment() {
        assert_eq!(csv_cell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"");
    }

    #[test]
    fn guarded_starts() {
        assert_eq!(csv_cell("-Smith"), "'-Smith");
        assert_eq!(csv_cell("+1"), "'+1");
        assert_eq!(csv_cell("@sum"), "'@sum");
        assert_eq!(csv_cell("\tnote"), "'\tnote");
        assert_eq!(csv_cell("\rnote"), "\"'\rnote\"");
        assert_eq!(csv_cell("Smith-Jones"), "Smith-Jones");
    }

    #[test]
    fn title_with_umlaut_slash_and_quote() {
        assert_eq!(
            content_disposition("Rehearsal \"Süd\"/Nord", date!(2027 - 03 - 14)),
            "attachment; filename=\"Rehearsal _S_d__Nord 2027-03-14.csv\"; filename*=UTF-8''Rehearsal%20_S%C3%BCd__Nord%202027-03-14.csv"
        );
    }
}
