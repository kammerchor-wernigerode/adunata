use std::collections::BTreeMap;

use participation_application::{PlannedGathering, PlannedTime, ZoneRule};
use time::{Date, OffsetDateTime, PrimitiveDateTime, UtcOffset};
use uuid::Uuid;

use crate::{Probable, Texts};

const NAMESPACE: Uuid = Uuid::from_u128(0x81aa_7074_4fe3_41aa_8af7_5d34_430b_dd9d);
const MAX_LINE_OCTETS: usize = 75;

#[must_use]
pub fn calendar_with<T: Texts>(
    texts: &T,
    language: &str,
    gatherings: &[PlannedGathering],
) -> String {
    let mut lines = vec![
        "BEGIN:VCALENDAR".to_owned(),
        "VERSION:2.0".to_owned(),
        "PRODID:-//Adunata//Adunata//EN".to_owned(),
        "CALSCALE:GREGORIAN".to_owned(),
    ];
    lines.extend(time_zones(gatherings));
    for gathering in gatherings {
        lines.extend(event(texts, language, gathering));
    }
    lines.push("END:VCALENDAR".to_owned());
    lines.iter().map(|line| folded(line)).collect()
}

fn event<T: Texts>(texts: &T, language: &str, planned: &PlannedGathering) -> Vec<String> {
    let (gathering, revision) = (&planned.gathering, planned.revision);
    let changed = timestamp(revision.changed_at);
    let mut lines = vec![
        "BEGIN:VEVENT".to_owned(),
        format!("UID:{}", uid(gathering.id.0, revision.created_at)),
        format!("DTSTAMP:{changed}"),
    ];
    lines.extend(start_and_end(planned));
    lines.push(format!("SUMMARY:{}", escaped(&planned.title)));
    if !planned.places.is_empty() {
        let places = planned.places.join(", ");
        let location = texts.marked(language, Probable::AtStart, planned.places_probable, places);
        lines.push(format!("LOCATION:{}", escaped(&location)));
    }
    if let Some(description) = &planned.description {
        lines.push(format!("DESCRIPTION:{}", escaped(description)));
    }
    let status = if gathering.cancelled {
        "CANCELLED"
    } else if planned.days_probable {
        "TENTATIVE"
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

fn start_and_end(planned: &PlannedGathering) -> [String; 2] {
    let days = &planned.gathering;
    let Some(times) = &planned.times else {
        let day_after = days
            .last_day
            .next_day()
            .expect("validation keeps a day after the last day");
        return [
            format!("DTSTART;VALUE=DATE:{}", day(days.first_day)),
            format!("DTEND;VALUE=DATE:{}", day(day_after)),
        ];
    };
    let edge = |name: &str, day: Date, planned: &PlannedTime| {
        let time = wall_clock(PrimitiveDateTime::new(day, planned.time));
        format!("{name};TZID={}:{time}", planned.zone)
    };
    [
        edge("DTSTART", days.first_day, &times.start),
        edge("DTEND", days.last_day, &times.end),
    ]
}

fn time_zones(gatherings: &[PlannedGathering]) -> Vec<String> {
    let mut zones: BTreeMap<&str, BTreeMap<PrimitiveDateTime, &ZoneRule>> = BTreeMap::new();
    let times = gatherings
        .iter()
        .filter_map(|planned| planned.times.as_ref())
        .flat_map(|times| [&times.start, &times.end]);
    for time in times {
        let rules = time.rules.iter().map(|rule| (rule.began, rule));
        zones.entry(&time.zone).or_default().extend(rules);
    }
    zones
        .into_iter()
        .flat_map(|(name, rules)| time_zone(name, rules.into_values()))
        .collect()
}

fn time_zone<'r>(name: &str, rules: impl Iterator<Item = &'r ZoneRule>) -> Vec<String> {
    let mut lines = vec!["BEGIN:VTIMEZONE".to_owned(), format!("TZID:{name}")];
    lines.extend(rules.flat_map(part));
    lines.push("END:VTIMEZONE".to_owned());
    lines
}

fn part(rule: &ZoneRule) -> [String; 5] {
    let kind = if rule.daylight {
        "DAYLIGHT"
    } else {
        "STANDARD"
    };
    [
        format!("BEGIN:{kind}"),
        format!("DTSTART:{}", wall_clock(rule.began)),
        format!("TZOFFSETFROM:{}", offset(rule.offset_before)),
        format!("TZOFFSETTO:{}", offset(rule.offset)),
        format!("END:{kind}"),
    ]
}

fn offset(offset: UtcOffset) -> String {
    let (hours, minutes, seconds) = offset.as_hms();
    let sign = if offset.is_negative() { '-' } else { '+' };
    let written = format!(
        "{sign}{:02}{:02}",
        hours.unsigned_abs(),
        minutes.unsigned_abs()
    );
    if seconds == 0 {
        written
    } else {
        format!("{written}{:02}", seconds.unsigned_abs())
    }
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

fn wall_clock(time: PrimitiveDateTime) -> String {
    format!(
        "{}T{:02}{:02}{:02}",
        day(time.date()),
        time.hour(),
        time.minute(),
        time.second()
    )
}

fn timestamp(instant: OffsetDateTime) -> String {
    let utc = instant.to_offset(UtcOffset::UTC);
    let time = PrimitiveDateTime::new(utc.date(), utc.time());
    format!("{}Z", wall_clock(time))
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
    use time::Time;
    use time::macros::{date, datetime, offset as utc_offset, time};

    use participation_application::{Gathering, GatheringId, Phase, PlannedTimes, Revision};

    use super::*;
    use crate::{TextValue, TimesForm};

    #[derive(Clone)]
    struct EnglishWord;

    impl Texts for EnglishWord {
        fn text(&self, _: &str, id: &str, values: &[(&str, TextValue)]) -> String {
            let [("value", TextValue::Text(value))] = values else {
                panic!("the file holds only a marked value, not {id}");
            };
            assert_eq!(id, "probable-at-start");
            format!("Probably {value}")
        }

        fn date_span(&self, _: &str, _: Date, _: Date) -> String {
            unreachable!()
        }

        fn full_date(&self, _: &str, _: Date, _: Date) -> String {
            unreachable!()
        }

        fn times(
            &self,
            _: &str,
            _: TimesForm,
            _: (Date, Date),
            _: &PlannedTimes,
            _: &str,
        ) -> String {
            unreachable!()
        }

        fn short_weekday(&self, _: &str, _: Date) -> String {
            unreachable!()
        }

        fn place(&self, _: &str, _: &[String], _: Date, _: bool) -> String {
            unreachable!()
        }

        fn enumeration(&self, _: &str, _: &[String]) -> String {
            unreachable!()
        }
    }

    fn rehearsal_weekend() -> PlannedGathering {
        PlannedGathering {
            times: None,
            days_probable: false,
            places_probable: false,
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
        calendar_with(&EnglishWord, "en", std::slice::from_ref(gathering))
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
    fn gathering_without_a_place() {
        let mut gathering = rehearsal_weekend();
        gathering.places = vec![];
        let text = file(&gathering);
        assert!(!text.contains("LOCATION"), "{text}");
        assert!(
            text.contains("\r\nSUMMARY:Rehearsal weekend\r\nDESCRIPTION:"),
            "{text}"
        );
    }

    #[test]
    fn cancelled_gathering() {
        let mut gathering = rehearsal_weekend();
        gathering.gathering.cancelled = true;
        assert!(lines(&gathering).contains(&"STATUS:CANCELLED".to_owned()));
    }

    #[test]
    fn marks_change_the_status_and_the_places_each_on_its_own() {
        let plain = "LOCATION:Music academy\\, Town hall Springfield";
        let marked = "LOCATION:Probably Music academy\\, Town hall Springfield";
        for (days, places, cancelled, status, location) in [
            (true, false, false, "STATUS:TENTATIVE", plain),
            (false, true, false, "STATUS:CONFIRMED", marked),
            (true, true, false, "STATUS:TENTATIVE", marked),
            (true, true, true, "STATUS:CANCELLED", marked),
        ] {
            let mut gathering = rehearsal_weekend();
            gathering.days_probable = days;
            gathering.places_probable = places;
            gathering.gathering.cancelled = cancelled;
            let lines = lines(&gathering);
            for line in [status, location] {
                assert!(lines.contains(&line.to_owned()), "{line} in {lines:?}");
            }
        }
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
        let text = calendar_with(&EnglishWord, "en", &gatherings);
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

    fn rule(began: PrimitiveDateTime, before: UtcOffset, offset: UtcOffset) -> ZoneRule {
        ZoneRule {
            began,
            offset_before: before,
            offset,
            daylight: offset.whole_seconds() > before.whole_seconds(),
        }
    }

    fn winter_and_summer() -> [ZoneRule; 3] {
        let (winter, summer) = (utc_offset!(+1), utc_offset!(+2));
        [
            rule(datetime!(2026-10-25 03:00), summer, winter),
            rule(datetime!(2027-03-28 02:00), winter, summer),
            rule(datetime!(2027-10-31 03:00), summer, winter),
        ]
    }

    fn at(time: Time, zone: &str, rules: &[ZoneRule]) -> PlannedTime {
        PlannedTime {
            time,
            zone: zone.to_owned(),
            offset: rules[0].offset,
            rules: rules.to_vec(),
        }
    }

    fn timed(days: (Date, Date), start: PlannedTime, end: PlannedTime) -> PlannedGathering {
        let mut planned = rehearsal_weekend();
        (planned.gathering.first_day, planned.gathering.last_day) = days;
        planned.times = Some(PlannedTimes { start, end });
        planned
    }

    fn starts_of_parts(lines: &[String]) -> Vec<String> {
        lines
            .windows(2)
            .filter(|pair| ["BEGIN:STANDARD", "BEGIN:DAYLIGHT"].contains(&pair[0].as_str()))
            .map(|pair| format!("{} {}", &pair[0][6..], &pair[1][8..]))
            .collect()
    }

    const BERLIN: &str = "Europe/Berlin";

    #[test]
    fn times_name_their_zone_and_the_zone_comes_before_the_event() {
        let rules = winter_and_summer();
        let planned = timed(
            (date!(2027 - 03 - 12), date!(2027 - 03 - 14)),
            at(time!(18:00), BERLIN, &rules[..2]),
            at(time!(15:00), BERLIN, &rules[..2]),
        );
        let text = file(&planned);
        let zone = [
            "CALSCALE:GREGORIAN",
            "BEGIN:VTIMEZONE",
            "TZID:Europe/Berlin",
            "BEGIN:STANDARD",
            "DTSTART:20261025T030000",
            "TZOFFSETFROM:+0200",
            "TZOFFSETTO:+0100",
            "END:STANDARD",
            "BEGIN:DAYLIGHT",
            "DTSTART:20270328T020000",
            "TZOFFSETFROM:+0100",
            "TZOFFSETTO:+0200",
            "END:DAYLIGHT",
            "END:VTIMEZONE",
            "BEGIN:VEVENT",
        ]
        .join("\r\n");
        assert!(text.contains(&zone), "{text}");
        assert!(text.contains("\r\nDTSTART;TZID=Europe/Berlin:20270312T180000\r\nDTEND;TZID=Europe/Berlin:20270314T150000\r\nSUMMARY:"));
        assert!(!text.contains("VALUE=DATE") && !text.contains("RRULE"));
        let mut cancelled = planned;
        cancelled.gathering.cancelled = true;
        assert_eq!(
            file(&cancelled),
            text.replace("STATUS:CONFIRMED", "STATUS:CANCELLED")
        );
    }

    #[test]
    fn two_zones_have_one_block_each() {
        let berlin = winter_and_summer();
        let lisbon = [
            rule(
                datetime!(2026-10-25 02:00),
                utc_offset!(+1),
                utc_offset!(+0),
            ),
            rule(
                datetime!(2027-03-28 01:00),
                utc_offset!(+0),
                utc_offset!(+1),
            ),
        ];
        let lines = lines(&timed(
            (date!(2027 - 03 - 12), date!(2027 - 03 - 14)),
            at(time!(08:00), BERLIN, &berlin[..2]),
            at(time!(21:00), "Europe/Lisbon", &lisbon),
        ));
        for line in [
            "TZID:Europe/Berlin",
            "TZID:Europe/Lisbon",
            "DTSTART;TZID=Europe/Berlin:20270312T080000",
            "DTEND;TZID=Europe/Lisbon:20270314T210000",
            "TZOFFSETTO:+0000",
        ] {
            assert_eq!(
                lines.iter().filter(|found| *found == line).count(),
                1,
                "{line}"
            );
        }
    }

    #[test]
    fn a_rule_that_several_times_share_stands_once_in_the_order_of_its_start() {
        let rules = winter_and_summer();
        let across = timed(
            (date!(2027 - 03 - 27), date!(2027 - 03 - 28)),
            at(time!(18:00), BERLIN, &rules[..2]),
            at(time!(15:00), BERLIN, &rules[1..]),
        );
        let expected = [
            "STANDARD 20261025T030000",
            "DAYLIGHT 20270328T020000",
            "STANDARD 20271031T030000",
        ];
        assert_eq!(starts_of_parts(&lines(&across)), expected);
        let single = |day, rules: &[ZoneRule]| {
            let (start, end) = (time!(18:00), time!(21:00));
            timed((day, day), at(start, BERLIN, rules), at(end, BERLIN, rules))
        };
        let summer = single(date!(2027 - 07 - 05), &rules[1..]);
        let winter = single(date!(2027 - 03 - 12), &rules[..2]);
        let text = calendar_with(&EnglishWord, "en", &[summer, rehearsal_weekend(), winter]);
        let project: Vec<String> = text.split("\r\n").map(str::to_owned).collect();
        assert_eq!(starts_of_parts(&project), expected);
        assert_eq!(text.matches("BEGIN:VTIMEZONE").count(), 1);
        assert_eq!(text.matches("VALUE=DATE").count(), 2);
        assert!(text.find("END:VTIMEZONE") < text.find("BEGIN:VEVENT"));
    }

    #[test]
    fn offsets_have_a_sign_and_seconds_only_where_a_zone_had_them() {
        for (value, written) in [
            (utc_offset!(+5:30), "+0530"),
            (utc_offset!(-3:30), "-0330"),
            (utc_offset!(+0), "+0000"),
            (utc_offset!(-0:44:30), "-004430"),
        ] {
            assert_eq!(offset(value), written);
        }
    }
}
