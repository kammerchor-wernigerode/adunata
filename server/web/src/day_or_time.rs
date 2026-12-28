use serde::{Deserialize, Serialize};
use time::{Date, OffsetDateTime, PrimitiveDateTime, Time, UtcOffset};
use utoipa::ToSchema;

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

/// The start or the end of a gathering, which is a whole day or a time with its time zone.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(untagged)]
pub enum DayOrTime {
    Day(WholeDay),
    Time(ZonedTime),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct WholeDay {
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub date: Date,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ZonedTime {
    /// The time on the wall with the offset of the time zone at that time, after RFC 3339.
    #[serde(with = "time::serde::rfc3339")]
    #[schema(value_type = String, format = DateTime, example = "2027-03-12T18:00:00+01:00")]
    pub date_time: OffsetDateTime,
    /// The name of the time zone in the IANA time zone database.
    #[schema(example = "Europe/Berlin")]
    pub time_zone: String,
}

impl DayOrTime {
    #[must_use]
    pub fn day(date: Date) -> Self {
        Self::Day(WholeDay { date })
    }

    #[must_use]
    pub fn time(date: Date, time: Time, offset: UtcOffset, time_zone: String) -> Self {
        Self::Time(ZonedTime {
            date_time: PrimitiveDateTime::new(date, time).assume_offset(offset),
            time_zone,
        })
    }
}
