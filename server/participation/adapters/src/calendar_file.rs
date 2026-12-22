use participation_application::PlannedGathering;
use time::{Date, OffsetDateTime, UtcOffset};
use uuid::Uuid;

const NAMESPACE: Uuid = Uuid::from_u128(0x81aa_7074_4fe3_41aa_8af7_5d34_430b_dd9d);
const MAX_LINE_OCTETS: usize = 75;

#[must_use]
pub fn calendar_with(gatherings: &[PlannedGathering]) -> String {
    let mut lines = vec![
        "BEGIN:VCALENDAR".to_owned(),
        "VERSION:2.0".to_owned(),
        "PRODID:-//Adunata//Adunata//EN".to_owned(),
        "CALSCALE:GREGORIAN".to_owned(),
    ];
    for gathering in gatherings {
        lines.extend(event(gathering));
    }
    lines.push("END:VCALENDAR".to_owned());
    lines.iter().map(|line| folded(line)).collect()
}

fn event(planned: &PlannedGathering) -> Vec<String> {
    let (gathering, revision) = (&planned.gathering, planned.revision);
    let changed = timestamp(revision.changed_at);
    let mut lines = vec![
        "BEGIN:VEVENT".to_owned(),
        format!("UID:{}", uid(gathering.id.0, revision.created_at)),
        format!("DTSTAMP:{changed}"),
        format!("DTSTART;VALUE=DATE:{}", day(gathering.first_day)),
        format!(
            "DTEND;VALUE=DATE:{}",
            day(gathering
                .last_day
                .next_day()
                .expect("validation keeps a day after the last day"))
        ),
        format!("SUMMARY:{}", escaped(&planned.title)),
        format!("LOCATION:{}", escaped(&planned.places.join(", "))),
    ];
    if let Some(description) = &planned.description {
        lines.push(format!("DESCRIPTION:{}", escaped(description)));
    }
    let status = if gathering.cancelled {
        "CANCELLED"
    } else {
        "CONFIRMED"
    };
    lines.extend([
        format!("STATUS:{status}"),
        "TRANSP:OPAQUE".to_owned(),
        format!("CREATED:{}", timestamp(revision.created_at)),
        format!("LAST-MODIFIED:{changed}"),
        format!("SEQUENCE:{}", revision.version),
        "END:VEVENT".to_owned(),
    ]);
    lines
}
fn uid(id: i64, created_at: OffsetDateTime) -> String {
    let microseconds = created_at.unix_timestamp_nanos() / 1000;
    uuid_v5(&format!("gathering:{id}:{microseconds}"))
}

fn uuid_v5(name: &str) -> String {
    Uuid::new_v5(&NAMESPACE, name.as_bytes()).to_string()
}

fn day(date: Date) -> String {
    format!(
        "{:04}{:02}{:02}",
        date.year(),
        u8::from(date.month()),
        date.day()
    )
}

fn timestamp(instant: OffsetDateTime) -> String {
    let utc = instant.to_offset(UtcOffset::UTC);
    format!(
        "{}T{:02}{:02}{:02}Z",
        day(utc.date()),
        utc.hour(),
        utc.minute(),
        utc.second()
    )
}
fn escaped(text: &str) -> String {
    text.replace('\\', "\\\\")
        .replace(';', "\\;")
        .replace(',', "\\,")
        .replace("\r\n", "\\n")
        .replace(['\r', '\n'], "\\n")
}
fn folded(line: &str) -> String {
    let mut result = String::with_capacity(line.len() + 2);
    let mut width = 0;
    for character in line.chars() {
        if width + character.len_utf8() > MAX_LINE_OCTETS {
            result.push_str("\r\n ");
            width = 1;
        }
        result.push(character);
        width += character.len_utf8();
    }
    result.push_str("\r\n");
    result
}

#[cfg(test)]
mod tests {
    use time::macros::{date, datetime};

    use participation_application::{Gathering, GatheringId, Phase, Revision};

    use super::*;

    fn rehearsal_weekend() -> PlannedGathering {
        PlannedGathering {
            gathering: Gathering {
                id: GatheringId(7),
                first_day: date!(2027 - 03 - 12),
                last_day: date!(2027 - 03 - 14),
                cancelled: false,
                phase: Phase::Open,
                projects: vec![],
            },
            title: "Rehearsal weekend".to_owned(),
            places: vec![
                "Music academy".to_owned(),
                "Town hall Springfield".to_owned(),
            ],
            description: Some("Please bring your scores.\nWe start with dinner.".to_owned()),
            deadline_days: None,
            last_day_to_answer: None,
            deadline_passed: false,
            projects_by_name: vec![],
            cancelled_at: None,
            revision: Revision {
                created_at: datetime!(2027-01-10 09:00:00.123456 UTC),
                changed_at: datetime!(2027-02-20 19:00:00 +01:00),
                version: 2,
            },
        }
    }

    fn file(gathering: &PlannedGathering) -> String {
        calendar_with(std::slice::from_ref(gathering))
    }

    fn lines(gathering: &PlannedGathering) -> Vec<String> {
        file(gathering).split("\r\n").map(str::to_owned).collect()
    }

    #[test]
    fn stable_uid() {
        assert_eq!(
            uuid_v5("gathering:7:1799571600123456"),
            "32d095c3-d573-5219-bd27-a2702c08aa6a"
        );
        assert_eq!(
            uid(7, datetime!(2027-01-10 09:00:00.123456 UTC)),
            uuid_v5(&format!(
                "gathering:7:{}",
                datetime!(2027-01-10 09:00:00 UTC).unix_timestamp() * 1_000_000 + 123_456
            ))
        );
    }

    #[test]
    fn gathering_over_three_days() {
        let text = file(&rehearsal_weekend());
        let expected = [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//Adunata//Adunata//EN",
            "CALSCALE:GREGORIAN",
            "BEGIN:VEVENT",
            &format!("UID:{}", uid(7, datetime!(2027-01-10 09:00:00.123456 UTC))),
            "DTSTAMP:20270220T180000Z",
            "DTSTART;VALUE=DATE:20270312",
            "DTEND;VALUE=DATE:20270315",
            "SUMMARY:Rehearsal weekend",
            "LOCATION:Music academy\\, Town hall Springfield",
            "DESCRIPTION:Please bring your scores.\\nWe start with dinner.",
            "STATUS:CONFIRMED",
            "TRANSP:OPAQUE",
            "CREATED:20270110T090000Z",
            "LAST-MODIFIED:20270220T180000Z",
            "SEQUENCE:2",
            "END:VEVENT",
            "END:VCALENDAR",
            "",
        ]
        .join("\r\n");
        assert_eq!(text, expected);
        for absent in [
            "METHOD",
            "URL",
            "ATTENDEE",
            "ORGANIZER",
            "VALARM",
            "VTIMEZONE",
        ] {
            assert!(!text.contains(absent), "{absent}");
        }
    }

    #[test]
    fn gathering_of_one_day() {
        let mut gathering = rehearsal_weekend();
        gathering.gathering.last_day = gathering.gathering.first_day;
        let lines = lines(&gathering);
        assert!(lines.contains(&"DTSTART;VALUE=DATE:20270312".to_owned()));
        assert!(lines.contains(&"DTEND;VALUE=DATE:20270313".to_owned()));
    }

    #[test]
    fn gathering_without_description() {
        let mut gathering = rehearsal_weekend();
        gathering.description = None;
        assert!(
            !lines(&gathering)
                .iter()
                .any(|line| line.starts_with("DESCRIPTION"))
        );
    }

    #[test]
    fn cancelled_gathering() {
        let mut gathering = rehearsal_weekend();
        gathering.gathering.cancelled = true;
        assert!(lines(&gathering).contains(&"STATUS:CANCELLED".to_owned()));
    }

    #[test]
    fn escapes_text() {
        assert_eq!(escaped("a\\b;c,d\r\ne\nf\rg"), "a\\\\b\\;c\\,d\\ne\\nf\\ng");
    }

    #[test]
    fn long_title_with_umlauts() {
        let mut gathering = rehearsal_weekend();
        gathering.title = "Übungstag für Bässe, Größe; "
            .repeat(8)
            .chars()
            .take(200)
            .collect();
        let text = file(&gathering);
        assert!(text.ends_with("\r\n"));
        for line in text.trim_end_matches("\r\n").split("\r\n") {
            assert!(line.len() <= MAX_LINE_OCTETS, "{line}");
        }
        let unfolded = text.replace("\r\n ", "");
        assert!(unfolded.contains(&format!("\r\nSUMMARY:{}\r\n", escaped(&gathering.title))));
        assert!(
            text.split("\r\n")
                .filter(|line| line.starts_with(' '))
                .count()
                >= 3
        );
    }

    #[test]
    fn file_of_several_gatherings_holds_the_event_of_each_single_file() {
        let first = rehearsal_weekend();
        let mut second = rehearsal_weekend();
        second.gathering.id = GatheringId(8);
        second.title = "Concert".to_owned();
        second.description = None;
        let mut third = rehearsal_weekend();
        third.gathering.id = GatheringId(9);
        third.gathering.cancelled = true;
        second.revision.version = 5;
        let gatherings = [first, second, third];
        let text = calendar_with(&gatherings);
        let header = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Adunata//Adunata//EN\r\nCALSCALE:GREGORIAN\r\n";
        let events: String = gatherings
            .iter()
            .map(|gathering| {
                file(gathering)
                    .strip_prefix(header)
                    .unwrap()
                    .strip_suffix("END:VCALENDAR\r\n")
                    .unwrap()
                    .to_owned()
            })
            .collect();
        assert_eq!(text, format!("{header}{events}END:VCALENDAR\r\n"));
        assert_eq!(text.matches("BEGIN:VEVENT").count(), 3);
        assert!(text.contains("SEQUENCE:5"));
    }
}
