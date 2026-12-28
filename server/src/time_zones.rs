use jiff::civil;
use jiff::tz::{AmbiguousOffset, Offset, TimeZone, TimeZoneTransition};
use jiff::{SignedDuration, Timestamp};
use planning_application::{TimeZones, ZoneAtTime, ZoneRule};
use time::{Date, Month, PrimitiveDateTime, Time, UtcOffset};

const AN_INSTANT: SignedDuration = SignedDuration::from_nanos(1);
const AREAS: [&str; 10] = [
    "Africa",
    "America",
    "Antarctica",
    "Arctic",
    "Asia",
    "Atlantic",
    "Australia",
    "Europe",
    "Indian",
    "Pacific",
];

#[derive(Clone, Copy)]
pub struct BundledTimeZones;

fn names_a_city(name: &str) -> bool {
    name.split_once('/')
        .is_some_and(|(area, _)| AREAS.contains(&area))
}

pub fn time_zone_named(name: &str) -> Option<TimeZone> {
    let zone = TimeZone::get(name).ok()?;
    match zone.iana_name()? {
        "UTC" | "Etc/UTC" => TimeZone::get("UTC").ok(),
        known => names_a_city(known).then_some(zone),
    }
}

fn signed(number: u8) -> i8 {
    i8::try_from(number).expect("parts of a date and of a time fit into i8")
}

fn unsigned(number: i8) -> u8 {
    u8::try_from(number).expect("parts of a date and of a time are positive")
}

fn civil_of(time: PrimitiveDateTime) -> Option<civil::DateTime> {
    civil::DateTime::new(
        i16::try_from(time.year()).ok()?,
        signed(time.month().into()),
        signed(time.day()),
        signed(time.hour()),
        signed(time.minute()),
        signed(time.second()),
        i32::try_from(time.nanosecond()).ok()?,
    )
    .ok()
}

pub fn wall_clock_of(civil: civil::DateTime) -> PrimitiveDateTime {
    let month = Month::try_from(unsigned(civil.month())).expect("jiff yields valid months");
    let date = Date::from_calendar_date(civil.year().into(), month, unsigned(civil.day()))
        .expect("jiff yields valid dates");
    let time = Time::from_hms_nano(
        unsigned(civil.hour()),
        unsigned(civil.minute()),
        unsigned(civil.second()),
        u32::try_from(civil.subsec_nanosecond()).expect("nanoseconds are positive"),
    )
    .expect("jiff yields valid times");
    PrimitiveDateTime::new(date, time)
}

fn utc_offset_of(offset: Offset) -> UtcOffset {
    UtcOffset::from_whole_seconds(offset.seconds()).expect("a zone lies within a day of UTC")
}

fn first_rule(offset: Offset) -> ZoneRule {
    ZoneRule {
        began: wall_clock_of(civil::date(1970, 1, 1).at(0, 0, 0, 0)),
        offset_before: utc_offset_of(offset),
        offset: utc_offset_of(offset),
        daylight: false,
    }
}

fn rule_since(zone: &TimeZone, change: &TimeZoneTransition) -> ZoneRule {
    let before = zone.to_offset(change.timestamp() - AN_INSTANT);
    ZoneRule {
        began: wall_clock_of(before.to_datetime(change.timestamp())),
        offset_before: utc_offset_of(before),
        offset: utc_offset_of(change.offset()),
        daylight: change.dst().is_dst(),
    }
}

fn rule_at(zone: &TimeZone, moment: Timestamp) -> ZoneRule {
    let just_after = moment.checked_add(AN_INSTANT).unwrap_or(moment);
    zone.preceding(just_after).next().map_or_else(
        || first_rule(zone.to_offset(moment)),
        |change| rule_since(zone, &change),
    )
}

fn rule_before(zone: &TimeZone, moment: Timestamp) -> Option<ZoneRule> {
    let just_after = moment.checked_add(AN_INSTANT).unwrap_or(moment);
    let change = zone.preceding(just_after).next()?;
    Some(rule_at(zone, change.timestamp() - AN_INSTANT))
}

fn rule_after(zone: &TimeZone, moment: Timestamp) -> Option<ZoneRule> {
    let change = zone.following(moment).next()?;
    Some(rule_since(zone, &change))
}

impl TimeZones for BundledTimeZones {
    fn at(&self, zone: &str, time: PrimitiveDateTime) -> Option<ZoneAtTime> {
        let zone = time_zone_named(zone)?;
        let time = civil_of(time)?;
        let ambiguous = zone.to_ambiguous_timestamp(time).offset();
        let offset = match ambiguous {
            AmbiguousOffset::Unambiguous { offset } => offset,
            AmbiguousOffset::Gap { before, .. } | AmbiguousOffset::Fold { before, .. } => before,
        };
        let moment = offset.to_timestamp(time).ok()?;
        let skipped = matches!(ambiguous, AmbiguousOffset::Gap { .. });
        let rules = skipped
            .then(|| rule_before(&zone, moment))
            .flatten()
            .into_iter()
            .chain([rule_at(&zone, moment)])
            .chain(rule_after(&zone, moment))
            .collect();
        Some(ZoneAtTime {
            name: zone.iana_name()?.to_owned(),
            offset: utc_offset_of(offset),
            rules,
        })
    }
}

#[cfg(test)]
mod tests {
    use time::macros::{datetime, offset};

    use super::*;

    fn at(zone: &str, time: PrimitiveDateTime) -> ZoneAtTime {
        BundledTimeZones.at(zone, time).unwrap()
    }

    #[test]
    fn offset_in_winter_and_in_summer() {
        for (zone, winter, summer) in [
            ("Europe/Berlin", offset!(+1), offset!(+2)),
            ("America/New_York", offset!(-5), offset!(-4)),
        ] {
            assert_eq!(at(zone, datetime!(2027-01-12 18:00)).offset, winter);
            assert_eq!(at(zone, datetime!(2027-07-05 18:00)).offset, summer);
        }
    }

    #[test]
    fn a_skipped_time_keeps_the_offset_before_and_has_three_rules() {
        for (zone, skipped, before, after, winter_began, next_winter) in [
            (
                "Europe/Berlin",
                datetime!(2027-03-28 02:30),
                offset!(+1),
                offset!(+2),
                datetime!(2026-10-25 03:00),
                datetime!(2027-10-31 03:00),
            ),
            (
                "America/New_York",
                datetime!(2027-03-14 02:30),
                offset!(-5),
                offset!(-4),
                datetime!(2026-11-01 02:00),
                datetime!(2027-11-07 02:00),
            ),
        ] {
            let gap_begins = skipped.replace_minute(0).unwrap();
            for time in [gap_begins, skipped] {
                let found = at(zone, time);
                assert_eq!(found.offset, before);
                assert_eq!(
                    found.rules,
                    [
                        ZoneRule {
                            began: winter_began,
                            offset_before: after,
                            offset: before,
                            daylight: false,
                        },
                        ZoneRule {
                            began: gap_begins,
                            offset_before: before,
                            offset: after,
                            daylight: true,
                        },
                        ZoneRule {
                            began: next_winter,
                            offset_before: after,
                            offset: before,
                            daylight: false,
                        },
                    ]
                );
            }
        }
    }

    #[test]
    fn a_repeated_time_gets_the_earlier_offset_and_the_rule_before_the_change() {
        for (zone, repeated, earlier) in [
            ("Europe/Berlin", datetime!(2027-10-31 02:30), offset!(+2)),
            ("America/New_York", datetime!(2027-11-07 01:30), offset!(-4)),
        ] {
            let found = at(zone, repeated);
            assert_eq!(found.offset, earlier);
            let daylight: Vec<bool> = found.rules.iter().map(|rule| rule.daylight).collect();
            assert_eq!(daylight, [true, false]);
        }
    }

    #[test]
    fn the_rule_holds_from_the_moment_of_its_change_on() {
        let first = at("Europe/Berlin", datetime!(2027-03-28 03:00));
        assert_eq!(first.rules[0].began, datetime!(2027-03-28 02:00));
        let last = at("Europe/Berlin", datetime!(2027-03-28 01:59));
        assert_eq!(last.rules[0].began, datetime!(2026-10-25 03:00));
        assert_eq!(last.rules[1], first.rules[0]);
    }

    #[test]
    fn a_zone_without_a_change_has_one_rule_since_1970() {
        let found = at("UTC", datetime!(2027-03-12 18:00));
        assert_eq!(found.name, "UTC");
        assert_eq!(
            found.rules,
            [ZoneRule {
                began: datetime!(1970-01-01 00:00),
                offset_before: UtcOffset::UTC,
                offset: UtcOffset::UTC,
                daylight: false,
            }]
        );
    }

    #[test]
    fn a_name_comes_back_as_the_database_spells_it() {
        let time = datetime!(2027-03-12 18:00);
        assert_eq!(at("europe/berlin", time).name, "Europe/Berlin");
        assert_eq!(at("utc", time).name, "UTC");
        for unknown in ["Europe/Wernigerode", "", "Etc/Unknown", "+01:00"] {
            assert_eq!(BundledTimeZones.at(unknown, time), None, "{unknown}");
        }
    }

    #[test]
    fn only_a_city_in_its_area_and_utc_name_a_time_zone() {
        for refused in [
            "Etc/GMT+2",
            "etc/gmt-14",
            "EST5EDT",
            "CET",
            "GMT",
            "US/Central",
            "Singapore",
            "Etc/Unknown",
        ] {
            assert!(time_zone_named(refused).is_none(), "{refused}");
        }
        for (given, known) in [
            ("Asia/Singapore", "Asia/Singapore"),
            ("america/north_dakota/center", "America/North_Dakota/Center"),
            ("UTC", "UTC"),
            ("Etc/UTC", "UTC"),
        ] {
            assert_eq!(time_zone_named(given).unwrap().iana_name(), Some(known));
        }
    }

    #[test]
    fn the_last_days_of_the_calendar_cause_no_panic() {
        for zone in ["Pacific/Honolulu", "Pacific/Kiritimati", "UTC"] {
            BundledTimeZones.at(zone, datetime!(9999-12-30 23:59));
            BundledTimeZones.at(zone, datetime!(9999-12-31 23:59));
        }
    }
}
