use time::{Date, PrimitiveDateTime};

const STEP_MINUTES: u8 = 30;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum ResponseStatus {
    Accepted,
    Tentative,
    Declined,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BedsAnswer {
    Need,
    Offer,
    None,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CarAnswer {
    Drive,
    None,
    Ride,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ResponseProposal {
    pub status: ResponseStatus,
    pub arrival: Option<PrimitiveDateTime>,
    pub departure: Option<PrimitiveDateTime>,
    pub beds: Option<BedsAnswer>,
    pub bed_count: Option<i16>,
    pub car: Option<CarAnswer>,
    pub free_seats: Option<i16>,
    pub comment: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CommentRefusal {
    TooLong,
    Invalid,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ResponseRefusal {
    ArrivalInvalid,
    DepartureInvalid,
    DepartureBeforeArrival,
    BedsRequired,
    BedCountRequired,
    BedCountOutOfRange,
    CarRequired,
    FreeSeatsRequired,
    FreeSeatsOutOfRange,
    Comment(CommentRefusal),
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Period {
    pub arrival: Option<PrimitiveDateTime>,
    pub departure: Option<PrimitiveDateTime>,
}

impl Period {
    fn checked(
        arrival: Option<PrimitiveDateTime>,
        departure: Option<PrimitiveDateTime>,
        first_day: Date,
        last_day: Date,
    ) -> Result<Self, Vec<ResponseRefusal>> {
        let fits = |time: PrimitiveDateTime| on_a_step(time) && within(time, first_day, last_day);
        let mut refusals = Vec::new();
        if !arrival.is_none_or(fits) {
            refusals.push(ResponseRefusal::ArrivalInvalid);
        }
        if !departure.is_none_or(fits) {
            refusals.push(ResponseRefusal::DepartureInvalid);
        } else if arrival
            .zip(departure)
            .is_some_and(|(arrival, departure)| departure <= arrival)
        {
            refusals.push(ResponseRefusal::DepartureBeforeArrival);
        }
        if refusals.is_empty() {
            Ok(Self { arrival, departure })
        } else {
            Err(refusals)
        }
    }

    #[must_use]
    pub fn arrives_before(&self, first_day: Date) -> bool {
        self.arrival.is_some_and(|time| time.date() < first_day)
    }

    #[must_use]
    pub fn departs_after(&self, last_day: Date) -> bool {
        self.departure.is_some_and(|time| time.date() > last_day)
    }

    fn lies_outside(&self, first_day: Date, last_day: Date) -> bool {
        [self.arrival, self.departure]
            .into_iter()
            .flatten()
            .any(|time| !within(time, first_day, last_day))
    }
}

fn on_a_step(time: PrimitiveDateTime) -> bool {
    time.minute().is_multiple_of(STEP_MINUTES) && time.second() == 0 && time.nanosecond() == 0
}

fn within(time: PrimitiveDateTime, first_day: Date, last_day: Date) -> bool {
    (first_day..=last_day).contains(&time.date())
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Beds {
    Need(i16),
    Offer(i16),
    None,
}

impl Beds {
    pub const MIN_COUNT: i16 = 1;
    pub const MAX_COUNT: i16 = 20;

    fn checked(answer: Option<BedsAnswer>, count: Option<i16>) -> Result<Self, ResponseRefusal> {
        let counted = || {
            let count = count.ok_or(ResponseRefusal::BedCountRequired)?;
            if (Self::MIN_COUNT..=Self::MAX_COUNT).contains(&count) {
                Ok(count)
            } else {
                Err(ResponseRefusal::BedCountOutOfRange)
            }
        };
        match answer.ok_or(ResponseRefusal::BedsRequired)? {
            BedsAnswer::Need => counted().map(Self::Need),
            BedsAnswer::Offer => counted().map(Self::Offer),
            BedsAnswer::None => Ok(Self::None),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Car {
    Drive { free_seats: i16 },
    None,
    Ride,
}

impl Car {
    pub const MIN_FREE_SEATS: i16 = 0;
    pub const MAX_FREE_SEATS: i16 = 8;

    fn checked(
        answer: Option<CarAnswer>,
        free_seats: Option<i16>,
    ) -> Result<Self, ResponseRefusal> {
        match answer.ok_or(ResponseRefusal::CarRequired)? {
            CarAnswer::None => Ok(Self::None),
            CarAnswer::Ride => Ok(Self::Ride),
            CarAnswer::Drive => {
                let free_seats = free_seats.ok_or(ResponseRefusal::FreeSeatsRequired)?;
                if (Self::MIN_FREE_SEATS..=Self::MAX_FREE_SEATS).contains(&free_seats) {
                    Ok(Self::Drive { free_seats })
                } else {
                    Err(ResponseRefusal::FreeSeatsOutOfRange)
                }
            }
        }
    }
}

fn checked_comment(comment: Option<&str>) -> Result<Option<String>, CommentRefusal> {
    let comment = comment.unwrap_or_default().trim();
    let allowed =
        |character: char| !character.is_control() || matches!(character, '\n' | '\r' | '\t');
    if comment.chars().count() > Response::MAX_COMMENT_LENGTH {
        Err(CommentRefusal::TooLong)
    } else if comment.chars().all(allowed) {
        Ok((!comment.is_empty()).then(|| comment.to_owned()))
    } else {
        Err(CommentRefusal::Invalid)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Response {
    status: ResponseStatus,
    period: Period,
    beds: Option<Beds>,
    car: Option<Car>,
    comment: Option<String>,
}

impl Response {
    pub const MAX_COMMENT_LENGTH: usize = 2000;

    pub fn new(
        proposal: &ResponseProposal,
        first_day: Date,
        last_day: Date,
    ) -> Result<Self, Vec<ResponseRefusal>> {
        let mut refusals = Vec::new();
        let mut response = Self::declined(None);
        response.status = proposal.status;
        if proposal.status != ResponseStatus::Declined {
            match Period::checked(proposal.arrival, proposal.departure, first_day, last_day) {
                Ok(period) => response.period = period,
                Err(refused) => refusals.extend(refused),
            }
            match Beds::checked(proposal.beds, proposal.bed_count) {
                Ok(beds) => response.beds = Some(beds),
                Err(refusal) => refusals.push(refusal),
            }
            match Car::checked(proposal.car, proposal.free_seats) {
                Ok(car) => response.car = Some(car),
                Err(refusal) => refusals.push(refusal),
            }
        }
        match checked_comment(proposal.comment.as_deref()) {
            Ok(comment) => response.comment = comment,
            Err(refusal) => refusals.push(ResponseRefusal::Comment(refusal)),
        }
        if refusals.is_empty() {
            Ok(response)
        } else {
            Err(refusals)
        }
    }

    #[must_use]
    pub fn restored(
        status: ResponseStatus,
        period: Period,
        beds: Option<Beds>,
        car: Option<Car>,
        comment: Option<String>,
    ) -> Self {
        Self {
            status,
            period,
            beds,
            car,
            comment,
        }
    }

    #[must_use]
    pub fn declined(comment: Option<String>) -> Self {
        Self {
            status: ResponseStatus::Declined,
            period: Period::default(),
            beds: None,
            car: None,
            comment,
        }
    }

    #[must_use]
    pub fn status(&self) -> ResponseStatus {
        self.status
    }

    #[must_use]
    pub fn period(&self) -> Period {
        self.period
    }

    #[must_use]
    pub fn beds(&self) -> Option<Beds> {
        self.beds
    }

    #[must_use]
    pub fn car(&self) -> Option<Car> {
        self.car
    }

    #[must_use]
    pub fn comment(&self) -> Option<&str> {
        self.comment.as_deref()
    }

    #[must_use]
    pub fn lies_outside(&self, first_day: Date, last_day: Date) -> bool {
        self.period.lies_outside(first_day, last_day)
    }
}

#[cfg(test)]
mod tests {
    use time::macros::{date, datetime};

    use super::*;

    const FIRST_DAY: Date = date!(2027 - 03 - 14);
    const LAST_DAY: Date = date!(2027 - 03 - 16);

    fn comes() -> ResponseProposal {
        ResponseProposal {
            status: ResponseStatus::Accepted,
            arrival: None,
            departure: None,
            beds: Some(BedsAnswer::None),
            bed_count: None,
            car: Some(CarAnswer::None),
            free_seats: None,
            comment: None,
        }
    }

    fn checked(proposal: &ResponseProposal) -> Result<Response, Vec<ResponseRefusal>> {
        Response::new(proposal, FIRST_DAY, LAST_DAY)
    }

    fn period(
        arrival: PrimitiveDateTime,
        departure: PrimitiveDateTime,
    ) -> Result<Response, Vec<ResponseRefusal>> {
        checked(&ResponseProposal {
            arrival: Some(arrival),
            departure: Some(departure),
            ..comes()
        })
    }

    #[test]
    fn a_decline_drops_everything_but_its_comment_and_checks_nothing_else() {
        let proposal = ResponseProposal {
            status: ResponseStatus::Declined,
            arrival: Some(datetime!(2020-01-01 0:07)),
            beds: Some(BedsAnswer::Need),
            bed_count: Some(99),
            car: Some(CarAnswer::Drive),
            free_seats: Some(99),
            comment: Some(" ill ".to_owned()),
            ..comes()
        };
        let declined = Response::declined(Some("ill".to_owned()));
        assert_eq!(checked(&proposal), Ok(declined));
    }

    #[test]
    fn a_period_lies_on_half_hours_within_the_days_of_the_gathering() {
        assert!(period(datetime!(2027-03-14 0:00), datetime!(2027-03-16 23:30)).is_ok());
        assert_eq!(
            period(datetime!(2027-03-13 23:30), datetime!(2027-03-17 0:00)),
            Err(vec![
                ResponseRefusal::ArrivalInvalid,
                ResponseRefusal::DepartureInvalid
            ])
        );
        assert_eq!(
            period(datetime!(2027-03-14 18:15), datetime!(2027-03-14 19:00:01)),
            Err(vec![
                ResponseRefusal::ArrivalInvalid,
                ResponseRefusal::DepartureInvalid
            ])
        );
    }

    #[test]
    fn a_departure_at_or_before_the_arrival_is_refused_once() {
        let noon = datetime!(2027-03-15 12:00);
        assert!(period(noon, datetime!(2027-03-15 12:30)).is_ok());
        for departure in [noon, datetime!(2027-03-15 11:30)] {
            assert_eq!(
                period(noon, departure),
                Err(vec![ResponseRefusal::DepartureBeforeArrival])
            );
        }
        assert_eq!(
            period(noon, datetime!(2027-03-15 11:45)),
            Err(vec![ResponseRefusal::DepartureInvalid])
        );
    }

    #[test]
    fn beds_need_a_count_from_1_to_20_and_no_beds_drop_it() {
        let beds = |beds, bed_count| {
            let proposal = ResponseProposal {
                beds,
                bed_count,
                ..comes()
            };
            checked(&proposal).map(|response| response.beds())
        };
        for count in [1, 20] {
            assert_eq!(
                beds(Some(BedsAnswer::Need), Some(count)),
                Ok(Some(Beds::Need(count)))
            );
        }
        for count in [0, 21] {
            assert_eq!(
                beds(Some(BedsAnswer::Offer), Some(count)),
                Err(vec![ResponseRefusal::BedCountOutOfRange])
            );
        }
        assert_eq!(
            beds(Some(BedsAnswer::Offer), None),
            Err(vec![ResponseRefusal::BedCountRequired])
        );
        assert_eq!(
            beds(None, Some(2)),
            Err(vec![ResponseRefusal::BedsRequired])
        );
        assert_eq!(beds(Some(BedsAnswer::None), Some(99)), Ok(Some(Beds::None)));
    }

    #[test]
    fn a_car_needs_its_free_seats_from_0_to_8_and_no_car_drops_them() {
        let car = |car, free_seats| {
            let proposal = ResponseProposal {
                car,
                free_seats,
                ..comes()
            };
            checked(&proposal).map(|response| response.car())
        };
        for free_seats in [0, 8] {
            assert_eq!(
                car(Some(CarAnswer::Drive), Some(free_seats)),
                Ok(Some(Car::Drive { free_seats }))
            );
        }
        for free_seats in [-1, 9] {
            assert_eq!(
                car(Some(CarAnswer::Drive), Some(free_seats)),
                Err(vec![ResponseRefusal::FreeSeatsOutOfRange])
            );
        }
        assert_eq!(
            car(Some(CarAnswer::Drive), None),
            Err(vec![ResponseRefusal::FreeSeatsRequired])
        );
        assert_eq!(car(None, None), Err(vec![ResponseRefusal::CarRequired]));
        assert_eq!(car(Some(CarAnswer::Ride), Some(99)), Ok(Some(Car::Ride)));
    }

    #[test]
    fn a_comment_is_trimmed_and_allows_only_line_breaks_and_tabs() {
        let comment = |text: &str| {
            let proposal = ResponseProposal {
                status: ResponseStatus::Declined,
                comment: Some(text.to_owned()),
                ..comes()
            };
            checked(&proposal).map(|response| response.comment().map(str::to_owned))
        };
        assert_eq!(comment(" \n "), Ok(None));
        assert_eq!(comment(" a\r\n\tb "), Ok(Some("a\r\n\tb".to_owned())));
        assert_eq!(comment(&"ü".repeat(2000)), Ok(Some("ü".repeat(2000))));
        assert_eq!(
            comment(&"\0".repeat(2001)),
            Err(vec![ResponseRefusal::Comment(CommentRefusal::TooLong)])
        );
        assert_eq!(
            comment("a\0b"),
            Err(vec![ResponseRefusal::Comment(CommentRefusal::Invalid)])
        );
    }

    #[test]
    fn every_refusal_comes_at_once_in_the_order_of_the_form() {
        let proposal = ResponseProposal {
            arrival: Some(datetime!(2027-03-01 0:00)),
            beds: None,
            car: None,
            comment: Some("a\0b".to_owned()),
            ..comes()
        };
        assert_eq!(
            checked(&proposal),
            Err(vec![
                ResponseRefusal::ArrivalInvalid,
                ResponseRefusal::BedsRequired,
                ResponseRefusal::CarRequired,
                ResponseRefusal::Comment(CommentRefusal::Invalid),
            ])
        );
    }

    #[test]
    fn a_period_lies_outside_once_the_days_moved_past_one_of_its_ends() {
        let response = period(datetime!(2027-03-14 18:00), datetime!(2027-03-16 12:00)).unwrap();
        assert!(!response.lies_outside(FIRST_DAY, LAST_DAY));
        assert!(response.lies_outside(date!(2027 - 03 - 15), LAST_DAY));
        assert!(response.lies_outside(FIRST_DAY, date!(2027 - 03 - 15)));
        assert!(!checked(&comes()).unwrap().lies_outside(LAST_DAY, LAST_DAY));
    }
}
