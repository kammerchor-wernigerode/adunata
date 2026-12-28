use time::{Date, PrimitiveDateTime, Time, UtcOffset};

use crate::GatheringRefusal;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Edge {
    Start,
    End,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProposedTime {
    pub time: Time,
    pub zone: String,
    pub offset: Option<UtcOffset>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct KnownZone {
    pub name: String,
    pub offset: UtcOffset,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct KnownZones {
    pub start: Option<KnownZone>,
    pub end: Option<KnownZone>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ZonedTime {
    pub time: Time,
    pub zone: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Times {
    pub start: ZonedTime,
    pub end: ZonedTime,
}

struct Checked {
    time: ZonedTime,
    offset: UtcOffset,
}

fn checked(
    edge: Edge,
    proposed: &ProposedTime,
    zone: Option<&KnownZone>,
) -> Result<Checked, GatheringRefusal> {
    let zone = zone.ok_or(GatheringRefusal::UnknownTimeZone(edge))?;
    if proposed.offset.is_some_and(|given| given != zone.offset) {
        return Err(GatheringRefusal::OffsetMismatch(edge));
    }
    Ok(Checked {
        time: ZonedTime {
            time: proposed.time,
            zone: zone.name.clone(),
        },
        offset: zone.offset,
    })
}

impl Times {
    pub(crate) fn new(
        (first, start): (Date, Option<&ProposedTime>),
        (last, end): (Date, Option<&ProposedTime>),
        zones: &KnownZones,
    ) -> Result<Option<Self>, Vec<GatheringRefusal>> {
        let (start, end) = match (start, end) {
            (None, None) => return Ok(None),
            (Some(_), None) => return Err(vec![GatheringRefusal::TimeRequired(Edge::End)]),
            (None, Some(_)) => return Err(vec![GatheringRefusal::TimeRequired(Edge::Start)]),
            (Some(start), Some(end)) => (
                checked(Edge::Start, start, zones.start.as_ref()),
                checked(Edge::End, end, zones.end.as_ref()),
            ),
        };
        let (start, end) = match (start, end) {
            (Ok(start), Ok(end)) => (start, end),
            (start, end) => return Err(start.err().into_iter().chain(end.err()).collect()),
        };
        let moment = |day: Date, checked: &Checked| {
            PrimitiveDateTime::new(day, checked.time.time).assume_offset(checked.offset)
        };
        if first <= last && moment(last, &end) <= moment(first, &start) {
            return Err(vec![GatheringRefusal::NotAfterStart]);
        }
        Ok(Some(Self {
            start: start.time,
            end: end.time,
        }))
    }
}

#[cfg(test)]
mod tests {
    use time::macros::{date, offset, time};

    use super::*;

    const DAY: Date = date!(2027 - 03 - 12);
    const BERLIN: (&str, UtcOffset) = ("Europe/Berlin", offset!(+1));
    const LISBON: (&str, UtcOffset) = ("Europe/Lisbon", offset!(+0));

    fn known((name, offset): (&str, UtcOffset)) -> KnownZone {
        KnownZone {
            name: name.to_owned(),
            offset,
        }
    }

    fn proposed(time: Time, (zone, _): (&str, UtcOffset)) -> ProposedTime {
        ProposedTime {
            time,
            zone: zone.to_owned(),
            offset: None,
        }
    }

    fn times(
        (first, start, start_zone): (Date, Time, (&str, UtcOffset)),
        (last, end, end_zone): (Date, Time, (&str, UtcOffset)),
    ) -> Result<Option<Times>, Vec<GatheringRefusal>> {
        Times::new(
            (first, Some(&proposed(start, start_zone))),
            (last, Some(&proposed(end, end_zone))),
            &KnownZones {
                start: Some(known(start_zone)),
                end: Some(known(end_zone)),
            },
        )
    }

    #[test]
    fn a_gathering_has_both_times_or_none() {
        let time = proposed(time!(18:00), BERLIN);
        let zones = KnownZones {
            start: Some(known(BERLIN)),
            end: Some(known(BERLIN)),
        };
        assert_eq!(Times::new((DAY, None), (DAY, None), &zones), Ok(None));
        assert_eq!(
            Times::new((DAY, Some(&time)), (DAY, None), &zones),
            Err(vec![GatheringRefusal::TimeRequired(Edge::End)])
        );
        assert_eq!(
            Times::new((DAY, None), (DAY, Some(&time)), &zones),
            Err(vec![GatheringRefusal::TimeRequired(Edge::Start)])
        );
    }

    #[test]
    fn each_time_keeps_its_zone_in_the_spelling_of_the_database() {
        let start = ProposedTime {
            zone: "europe/berlin".to_owned(),
            ..proposed(time!(08:00), BERLIN)
        };
        let end = proposed(time!(21:00), LISBON);
        let zones = KnownZones {
            start: Some(known(BERLIN)),
            end: Some(known(LISBON)),
        };
        let times = Times::new((DAY, Some(&start)), (DAY, Some(&end)), &zones)
            .unwrap()
            .unwrap();
        assert_eq!(times.start.zone, "Europe/Berlin");
        assert_eq!(times.start.time, time!(08:00));
        assert_eq!(times.end.zone, "Europe/Lisbon");
        assert_eq!(times.end.time, time!(21:00));
    }

    #[test]
    fn every_unknown_zone_is_refused_at_its_own_end() {
        let start = proposed(time!(18:00), BERLIN);
        let end = proposed(time!(19:00), BERLIN);
        assert_eq!(
            Times::new(
                (DAY, Some(&start)),
                (DAY, Some(&end)),
                &KnownZones::default()
            ),
            Err(vec![
                GatheringRefusal::UnknownTimeZone(Edge::Start),
                GatheringRefusal::UnknownTimeZone(Edge::End),
            ])
        );
    }

    #[test]
    fn an_offset_that_the_zone_does_not_have_is_refused() {
        let with_offset = |offset| ProposedTime {
            offset: Some(offset),
            ..proposed(time!(18:00), BERLIN)
        };
        let end = proposed(time!(19:00), BERLIN);
        let zones = KnownZones {
            start: Some(known(BERLIN)),
            end: Some(known(BERLIN)),
        };
        let checked =
            |start: ProposedTime| Times::new((DAY, Some(&start)), (DAY, Some(&end)), &zones);
        assert!(checked(with_offset(offset!(+1))).is_ok());
        assert_eq!(
            checked(with_offset(offset!(+2))),
            Err(vec![GatheringRefusal::OffsetMismatch(Edge::Start)])
        );
    }

    #[test]
    fn the_end_is_a_later_moment_than_the_start() {
        let refused = Err(vec![GatheringRefusal::NotAfterStart]);
        for (start, end) in [
            ((DAY, time!(18:00), BERLIN), (DAY, time!(15:00), BERLIN)),
            ((DAY, time!(18:00), BERLIN), (DAY, time!(18:00), BERLIN)),
            ((DAY, time!(18:00), LISBON), (DAY, time!(18:30), BERLIN)),
        ] {
            assert_eq!(times(start, end), refused, "{start:?} {end:?}");
        }
        assert!(times((DAY, time!(18:00), BERLIN), (DAY, time!(17:30), LISBON)).is_ok());
    }

    #[test]
    fn a_last_day_before_the_first_day_leaves_the_refusal_to_the_days() {
        let tokyo = ("Asia/Tokyo", offset!(+9));
        let honolulu = ("Pacific/Honolulu", offset!(-10));
        let (first, last) = (date!(2027 - 01 - 02), date!(2027 - 01 - 01));
        let times = times((first, time!(10:00), tokyo), (last, time!(20:00), honolulu)).unwrap();
        assert_eq!(
            crate::Days::new(first, last, times),
            Err(GatheringRefusal::LastDayBeforeFirstDay)
        );
    }
}
