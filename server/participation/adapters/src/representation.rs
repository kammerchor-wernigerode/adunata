use participation_application as application;
use participation_application::{
    PlannedGathering, PlannedProject, PlannedTime, Section as KnownSection,
};
use serde::{Deserialize, Serialize};
use time::{Date, PrimitiveDateTime};
use utoipa::ToSchema;
use web::{DayOrTime, ErrorCode, FieldError, field_error};

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");
time::serde::format_description!(
    wall_clock,
    PrimitiveDateTime,
    "[year]-[month]-[day]T[hour]:[minute]"
);

pub fn edges(planned: &PlannedGathering) -> (DayOrTime, DayOrTime) {
    let days = &planned.gathering;
    let Some(times) = &planned.times else {
        return (
            DayOrTime::day(days.first_day),
            DayOrTime::day(days.last_day),
        );
    };
    let edge = |day: Date, planned: &PlannedTime| {
        DayOrTime::time(day, planned.time, planned.offset, planned.zone.clone())
    };
    (
        edge(days.first_day, &times.start),
        edge(days.last_day, &times.end),
    )
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct GatheringProject {
    pub id: i64,
    pub name: String,
}

/// A span of days on which the ensemble meets, as organizers see it.
#[expect(
    clippy::struct_excessive_bools,
    reason = "each flag is a separate field of the API contract"
)]
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Gathering {
    pub id: i64,
    pub title: String,
    /// The places in the order the organizer entered them.
    pub places: Vec<String>,
    /// Whether the places are not fixed yet. Always false without a place.
    pub places_probable: bool,
    pub description: Option<String>,
    /// The first day, with the start time for a gathering that has times.
    pub start: DayOrTime,
    /// The last day itself, with the end time for a gathering that has times.
    pub end: DayOrTime,
    /// Whether start and end are not fixed yet.
    pub days_probable: bool,
    /// Days from the last day to answer to the first day, or null without a deadline.
    pub response_deadline_days: Option<i32>,
    /// The first day minus the deadline, or null without a deadline.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub last_day_to_answer: Option<Date>,
    /// Whether the last day to answer has passed in the time zone of the instance.
    pub deadline_passed: bool,
    pub cancelled: bool,
    /// Whether the first day has begun in the time zone of the instance.
    pub begun: bool,
    /// Whether the last day has passed in the time zone of the instance.
    pub ended: bool,
    /// The ids of the projects the gathering lies in, in ascending order.
    pub project_ids: Vec<i64>,
    /// The projects the gathering lies in, by name ignoring case.
    pub projects: Vec<GatheringProject>,
}

impl From<PlannedGathering> for Gathering {
    fn from(planned: PlannedGathering) -> Self {
        let phase = planned.gathering.phase;
        let ended = phase == application::Phase::Ended;
        let (start, end) = edges(&planned);
        Self {
            id: planned.gathering.id.0,
            title: planned.title,
            places: planned.places,
            places_probable: planned.places_probable,
            description: planned.description,
            start,
            end,
            days_probable: planned.days_probable,
            response_deadline_days: planned.deadline_days,
            last_day_to_answer: planned.last_day_to_answer,
            deadline_passed: planned.deadline_passed,
            cancelled: planned.gathering.cancelled,
            begun: ended || phase == application::Phase::Begun,
            ended,
            project_ids: planned.gathering.projects.iter().map(|id| id.0).collect(),
            projects: planned
                .projects_by_name
                .into_iter()
                .map(|project| GatheringProject {
                    id: project.id.0,
                    name: project.name,
                })
                .collect(),
        }
    }
}

/// A collection of gatherings with a name and a description. It spans from the first day of its first gathering to the last day of its last one, counting cancelled gatherings.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    /// The first day of the first gathering, or null without a gathering.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub first_day: Option<Date>,
    /// The last day of the last gathering, or null without a gathering.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub last_day: Option<Date>,
    pub gathering_count: i64,
    /// Whether the last day has passed in the time zone of the instance. A project without a gathering is never past.
    pub past: bool,
}

impl From<PlannedProject> for Project {
    fn from(planned: PlannedProject) -> Self {
        Self {
            id: planned.id.0,
            name: planned.name,
            description: planned.description,
            first_day: planned.first_day,
            last_day: planned.last_day,
            gathering_count: planned.gathering_count,
            past: planned.past,
        }
    }
}

/// A voice or instrument group of the ensemble.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    pub id: i64,
    pub name: String,
}

impl From<KnownSection> for Section {
    fn from(section: KnownSection) -> Self {
        Self {
            id: section.id.0,
            name: section.name,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum MailState {
    Waiting,
    Sent,
    Failed,
}

impl From<application::MailState> for MailState {
    fn from(state: application::MailState) -> Self {
        match state {
            application::MailState::Waiting => Self::Waiting,
            application::MailState::Sent => Self::Sent,
            application::MailState::Failed => Self::Failed,
        }
    }
}

/// Where an invitation stands. Without a response it is pending.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum InvitationStatus {
    Pending,
    Accepted,
    Tentative,
    Declined,
}

impl From<application::InvitationStatus> for InvitationStatus {
    fn from(status: application::InvitationStatus) -> Self {
        match status {
            application::InvitationStatus::Pending => Self::Pending,
            application::InvitationStatus::Accepted => Self::Accepted,
            application::InvitationStatus::Tentative => Self::Tentative,
            application::InvitationStatus::Declined => Self::Declined,
        }
    }
}

/// Invitations per status, either of one gathering or of one member across the open gatherings of a project. An invitation without a response is pending.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ResponseCounts {
    pub accepted: i64,
    pub tentative: i64,
    pub declined: i64,
    pub pending: i64,
    /// The invitations whose member received a mail about the gathering, the ones a cancellation reaches.
    pub notified: i64,
}

impl From<application::ResponseCounts> for ResponseCounts {
    fn from(counts: application::ResponseCounts) -> Self {
        Self {
            accepted: counts.accepted,
            tentative: counts.tentative,
            declined: counts.declined,
            pending: counts.pending,
            notified: counts.notified,
        }
    }
}

/// The members to invite, at least one.
#[derive(Clone, Debug, Default, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct InvitationRequest {
    #[serde(default)]
    #[schema(required = true, min_items = 1)]
    pub member_ids: Vec<i64>,
}

impl InvitationRequest {
    pub fn chosen(self) -> Result<Vec<application::MemberId>, FieldError> {
        if self.member_ids.is_empty() {
            return Err(field_error("memberIds", ErrorCode::Required));
        }
        let member_ids = self.member_ids.into_iter();
        Ok(member_ids.map(application::MemberId).collect())
    }
}

/// Which members of the line-up a mail of a project reaches. Without ids it reaches every recipient of the mail.
#[derive(Clone, Debug, Default, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LineUpMailRequest {
    #[serde(default)]
    pub member_ids: Option<Vec<i64>>,
}

impl LineUpMailRequest {
    pub fn chosen(self) -> Option<Vec<application::MemberId>> {
        let member_ids = self.member_ids?;
        Some(member_ids.into_iter().map(application::MemberId).collect())
    }
}

/// How many members the action reached. Each route that answers with it says which members it counts, such as the members invited, notified or placed from a line-up.
#[derive(Clone, Debug, Serialize, Deserialize, ToSchema)]
pub struct Invited {
    pub count: usize,
}

/// Whether a member comes. An invitation without a response is pending.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum ResponseStatus {
    Accepted,
    Tentative,
    Declined,
}

impl From<ResponseStatus> for application::ResponseStatus {
    fn from(status: ResponseStatus) -> Self {
        match status {
            ResponseStatus::Accepted => Self::Accepted,
            ResponseStatus::Tentative => Self::Tentative,
            ResponseStatus::Declined => Self::Declined,
        }
    }
}

impl From<application::ResponseStatus> for ResponseStatus {
    fn from(status: application::ResponseStatus) -> Self {
        match status {
            application::ResponseStatus::Accepted => Self::Accepted,
            application::ResponseStatus::Tentative => Self::Tentative,
            application::ResponseStatus::Declined => Self::Declined,
        }
    }
}

/// The form in which a member uses sheet music.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum SheetMusicForm {
    Paper,
    Digital,
}

impl From<application::SheetMusicForm> for SheetMusicForm {
    fn from(form: application::SheetMusicForm) -> Self {
        match form {
            application::SheetMusicForm::Paper => Self::Paper,
            application::SheetMusicForm::Digital => Self::Digital,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum Beds {
    Need,
    Offer,
    None,
}

impl Beds {
    pub fn stated(beds: Option<application::Beds>) -> (Option<Self>, Option<i16>) {
        match beds {
            Some(application::Beds::Need(count)) => (Some(Self::Need), Some(count)),
            Some(application::Beds::Offer(count)) => (Some(Self::Offer), Some(count)),
            Some(application::Beds::None) => (Some(Self::None), None),
            None => (None, None),
        }
    }
}

impl From<Beds> for application::BedsAnswer {
    fn from(beds: Beds) -> Self {
        match beds {
            Beds::Need => Self::Need,
            Beds::Offer => Self::Offer,
            Beds::None => Self::None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum Car {
    Drive,
    None,
    Ride,
}

impl Car {
    pub fn stated(car: Option<application::Car>) -> (Option<Self>, Option<i16>) {
        match car {
            Some(application::Car::Drive { free_seats }) => (Some(Self::Drive), Some(free_seats)),
            Some(application::Car::None) => (Some(Self::None), None),
            Some(application::Car::Ride) => (Some(Self::Ride), None),
            None => (None, None),
        }
    }
}

impl From<Car> for application::CarAnswer {
    fn from(car: Car) -> Self {
        match car {
            Car::Drive => Self::Drive,
            Car::None => Self::None,
            Car::Ride => Self::Ride,
        }
    }
}

/// The answer to an invitation. Times are wall-clock times at the place of the gathering without an offset, such as 2027-03-14T18:00.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ResponseValues {
    pub status: ResponseStatus,
    #[serde(default, with = "wall_clock::option")]
    #[schema(value_type = Option<String>, example = "2027-03-14T18:00")]
    pub arrival: Option<PrimitiveDateTime>,
    #[serde(default, with = "wall_clock::option")]
    #[schema(value_type = Option<String>, example = "2027-03-16T15:00")]
    pub departure: Option<PrimitiveDateTime>,
    #[serde(default)]
    pub beds: Option<Beds>,
    #[serde(default)]
    #[schema(minimum = 1, maximum = 20)]
    pub bed_count: Option<i16>,
    /// Whether the member comes by car, without one or looks for a ride. Null when the response holds no statement.
    #[serde(default)]
    pub car: Option<Car>,
    /// Free seats in the car, not counting the driver.
    #[serde(default)]
    #[schema(minimum = 0, maximum = 8)]
    pub free_seats: Option<i16>,
    #[serde(default)]
    #[schema(schema_with = web::optional_lines::<{ application::Response::MAX_COMMENT_LENGTH }>)]
    pub comment: Option<String>,
}

impl From<ResponseValues> for application::ResponseProposal {
    fn from(values: ResponseValues) -> Self {
        Self {
            status: values.status.into(),
            arrival: values.arrival,
            departure: values.departure,
            beds: values.beds.map(Into::into),
            bed_count: values.bed_count,
            car: values.car.map(Into::into),
            free_seats: values.free_seats,
            comment: values.comment,
        }
    }
}

impl From<&application::Response> for ResponseValues {
    fn from(response: &application::Response) -> Self {
        let period = response.period();
        let (beds, bed_count) = Beds::stated(response.beds());
        let (car, free_seats) = Car::stated(response.car());
        Self {
            status: response.status().into(),
            arrival: period.arrival,
            departure: period.departure,
            beds,
            bed_count,
            car,
            free_seats,
            comment: response.comment().map(str::to_owned),
        }
    }
}
