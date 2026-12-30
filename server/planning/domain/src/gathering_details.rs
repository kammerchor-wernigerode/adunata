use std::collections::HashSet;

use kernel::ProjectId;
use time::{Date, Duration};

use crate::gathering_times::{Edge, Times};
use crate::text::{Refusal, holds_control_character, line_of_text, optional_lines_of_text};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PlacesRefusal {
    Required,
    TooMany,
    TooLong,
    Invalid,
    Comma,
    Duplicate,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GatheringRefusal {
    Title(Refusal),
    Places(PlacesRefusal),
    Description(Refusal),
    FirstDayInPast,
    LastDayBeforeFirstDay,
    LastDayWithoutFollowingDay,
    TimeRequired(Edge),
    UnknownTimeZone(Edge),
    OffsetMismatch(Edge),
    NotAfterStart,
    DeadlineShorterThanOneDay,
    DeadlineInPast,
    JoinOfCancelled,
    ProjectGone(ProjectId),
    Cancelled,
    Ended,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Title(String);

impl Title {
    pub const MAX_LENGTH: usize = 200;

    #[must_use]
    pub fn restored(stored: &str) -> Self {
        Self(stored.to_owned())
    }

    pub fn new(value: &str) -> Result<Self, Refusal> {
        line_of_text(value, Self::MAX_LENGTH).map(Self)
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Places(Vec<String>);

impl Places {
    pub const MAX_COUNT: usize = 20;
    pub const MAX_PLACE_LENGTH: usize = 200;

    #[must_use]
    pub fn restored(stored: Vec<String>) -> Self {
        Self(stored)
    }

    pub fn new(values: &[String]) -> Result<Self, PlacesRefusal> {
        let places: Vec<String> = values.iter().map(|place| place.trim().to_owned()).collect();
        let any = |refused: &dyn Fn(&str) -> bool| places.iter().any(|place| refused(place));
        if any(&str::is_empty) {
            return Err(PlacesRefusal::Required);
        }
        if places.len() > Self::MAX_COUNT {
            return Err(PlacesRefusal::TooMany);
        }
        if any(&|place| place.chars().count() > Self::MAX_PLACE_LENGTH) {
            return Err(PlacesRefusal::TooLong);
        }
        if any(&holds_control_character) {
            return Err(PlacesRefusal::Invalid);
        }
        if any(&|place| place.contains(',')) {
            return Err(PlacesRefusal::Comma);
        }
        let distinct: HashSet<String> = places.iter().map(|place| place.to_lowercase()).collect();
        if distinct.len() < places.len() {
            return Err(PlacesRefusal::Duplicate);
        }
        Ok(Self(places))
    }

    #[must_use]
    pub fn as_slice(&self) -> &[String] {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringDescription(String);

impl GatheringDescription {
    pub const MAX_LENGTH: usize = 5000;

    #[must_use]
    pub fn restored(stored: &str) -> Self {
        Self(stored.to_owned())
    }

    pub fn new(value: &str) -> Result<Option<Self>, Refusal> {
        optional_lines_of_text(value, Self::MAX_LENGTH).map(|text| text.map(Self))
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Days {
    first: Date,
    last: Date,
    times: Option<Times>,
}

impl Days {
    #[must_use]
    pub fn restored(first: Date, last: Date, times: Option<Times>) -> Self {
        Self { first, last, times }
    }

    pub(crate) fn new(
        first: Date,
        last: Date,
        times: Option<Times>,
    ) -> Result<Self, GatheringRefusal> {
        if last < first {
            Err(GatheringRefusal::LastDayBeforeFirstDay)
        } else if last.next_day().is_none() {
            Err(GatheringRefusal::LastDayWithoutFollowingDay)
        } else {
            Ok(Self { first, last, times })
        }
    }

    #[must_use]
    pub fn first(&self) -> Date {
        self.first
    }

    #[must_use]
    pub fn last(&self) -> Date {
        self.last
    }

    #[must_use]
    pub fn times(&self) -> Option<&Times> {
        self.times.as_ref()
    }

    #[must_use]
    pub fn have_begun(&self, today: Date) -> bool {
        self.first <= today
    }

    #[must_use]
    pub fn have_ended(&self, today: Date) -> bool {
        self.last < today
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ResponseDeadline(i32);

impl ResponseDeadline {
    #[must_use]
    pub fn restored(days: i32) -> Self {
        Self(days)
    }

    pub fn new(days: i32) -> Result<Self, GatheringRefusal> {
        if days < 1 {
            Err(GatheringRefusal::DeadlineShorterThanOneDay)
        } else {
            Ok(Self(days))
        }
    }

    #[must_use]
    pub fn days(&self) -> i32 {
        self.0
    }

    #[must_use]
    pub fn last_day_to_answer(&self, first_day: Date) -> Option<Date> {
        first_day.checked_sub(Duration::days(i64::from(self.0)))
    }

    #[must_use]
    pub fn has_passed(&self, first_day: Date, today: Date) -> bool {
        self.last_day_to_answer(first_day)
            .is_none_or(|day| day < today)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringSchedule {
    pub days: Days,
    pub days_probable: bool,
    pub places: Places,
    pub places_probable: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringDetails {
    pub title: Title,
    pub places: Places,
    pub places_probable: bool,
    pub description: Option<GatheringDescription>,
    pub days: Days,
    pub days_probable: bool,
    pub deadline: Option<ResponseDeadline>,
}

impl GatheringDetails {
    #[must_use]
    pub fn last_day_to_answer(&self) -> Option<Date> {
        self.deadline?.last_day_to_answer(self.days.first())
    }

    #[must_use]
    pub fn schedule(&self) -> GatheringSchedule {
        GatheringSchedule {
            days: self.days.clone(),
            days_probable: self.days_probable,
            places: self.places.clone(),
            places_probable: self.places_probable,
        }
    }
}
