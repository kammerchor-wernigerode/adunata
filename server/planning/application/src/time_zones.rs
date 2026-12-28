use std::error::Error;
use std::fmt;

use planning_domain::{Days, GatheringProposal, KnownZone, KnownZones, ProposedTime, ZonedTime};
use time::{Date, PrimitiveDateTime, UtcOffset};
use use_case::Failure;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ZoneRule {
    pub began: PrimitiveDateTime,
    pub offset_before: UtcOffset,
    pub offset: UtcOffset,
    pub daylight: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ZoneAtTime {
    pub name: String,
    pub offset: UtcOffset,
    pub rules: Vec<ZoneRule>,
}

pub trait TimeZones: Sync {
    fn at(&self, zone: &str, time: PrimitiveDateTime) -> Option<ZoneAtTime>;
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PlannedTime {
    pub time: ZonedTime,
    pub offset: UtcOffset,
    pub rules: Vec<ZoneRule>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PlannedTimes {
    pub start: PlannedTime,
    pub end: PlannedTime,
}

#[derive(Debug)]
struct StoredTimeZoneIsUnknown(String);

impl fmt::Display for StoredTimeZoneIsUnknown {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            formatter,
            "the time zone database does not know the stored time zone {}",
            self.0
        )
    }
}

impl Error for StoredTimeZoneIsUnknown {}

pub fn known_zones<Z: TimeZones>(zones: &Z, proposal: &GatheringProposal) -> KnownZones {
    let known = |day: Date, proposed: Option<&ProposedTime>| {
        let proposed = proposed?;
        let found = zones.at(&proposed.zone, PrimitiveDateTime::new(day, proposed.time))?;
        Some(KnownZone {
            name: found.name,
            offset: found.offset,
        })
    };
    KnownZones {
        start: known(proposal.first_day, proposal.start.as_ref()),
        end: known(proposal.last_day, proposal.end.as_ref()),
    }
}

fn planned<Z: TimeZones>(zones: &Z, day: Date, stored: &ZonedTime) -> Result<PlannedTime, Failure> {
    let found = zones
        .at(&stored.zone, PrimitiveDateTime::new(day, stored.time))
        .ok_or_else(|| Failure::new(StoredTimeZoneIsUnknown(stored.zone.clone())))?;
    Ok(PlannedTime {
        time: stored.clone(),
        offset: found.offset,
        rules: found.rules,
    })
}

pub fn planned_times<Z: TimeZones>(
    zones: &Z,
    days: &Days,
) -> Result<Option<PlannedTimes>, Failure> {
    let Some(times) = days.times() else {
        return Ok(None);
    };
    Ok(Some(PlannedTimes {
        start: planned(zones, days.first(), &times.start)?,
        end: planned(zones, days.last(), &times.end)?,
    }))
}
