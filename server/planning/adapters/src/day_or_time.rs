use planning_application::ProposedTime;
use serde::{Deserialize, Serialize};
use time::format_description::well_known::Rfc3339;
use time::macros::format_description;
use time::{Date, OffsetDateTime, PrimitiveDateTime, UtcOffset};
use utoipa::ToSchema;
use web::ErrorCode;

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

/// The start or the end of a gathering in a request, with either `date` or `dateTime` and `timeZone`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct DayOrTimeInput {
    #[serde(
        default,
        with = "iso_date::option",
        skip_serializing_if = "Option::is_none"
    )]
    #[schema(value_type = Option<String>, format = Date, nullable = false)]
    pub date: Option<Date>,
    /// The time on the wall after RFC 3339, with seconds `00`. The offset may be absent. Another offset than that of the time zone at that time is refused. A time that exists twice has the earlier of its two offsets.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schema(nullable = false, example = "2027-03-12T18:00:00")]
    pub date_time: Option<String>,
    /// The name of the time zone in the IANA time zone database. Required with `dateTime`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[schema(nullable = false, example = "Europe/Berlin")]
    pub time_zone: Option<String>,
}

pub struct Edge {
    pub day: Date,
    pub time: Option<ProposedTime>,
}

fn parsed(text: &str) -> Option<(PrimitiveDateTime, Option<UtcOffset>)> {
    let without_offset = format_description!("[year]-[month]-[day]T[hour]:[minute]:[second]");
    OffsetDateTime::parse(text, &Rfc3339)
        .map(|moment| {
            let wall_clock = PrimitiveDateTime::new(moment.date(), moment.time());
            (wall_clock, Some(moment.offset()))
        })
        .or_else(|_| PrimitiveDateTime::parse(text, without_offset).map(|time| (time, None)))
        .ok()
}

impl DayOrTimeInput {
    pub fn read(self) -> Result<Edge, ErrorCode> {
        match (self.date, self.date_time, self.time_zone) {
            (Some(day), None, None) => Ok(Edge { day, time: None }),
            (Some(_), _, _) => Err(ErrorCode::Invalid),
            (None, None, _) | (None, Some(_), None) => Err(ErrorCode::Required),
            (None, Some(date_time), Some(zone)) => {
                let (moment, offset) = parsed(&date_time).ok_or(ErrorCode::Invalid)?;
                if moment.second() != 0 || moment.nanosecond() != 0 {
                    return Err(ErrorCode::Invalid);
                }
                Ok(Edge {
                    day: moment.date(),
                    time: Some(ProposedTime {
                        time: moment.time(),
                        zone,
                        offset,
                    }),
                })
            }
        }
    }
}
