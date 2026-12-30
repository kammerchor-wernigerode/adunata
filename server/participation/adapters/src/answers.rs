use axum::Json;
use axum::extract::Path;
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use participation_application as application;
use participation_application::{
    AnswerRefusal, CalendarFile, CommentRefusal, GatheringId, InvitationId, PlannedGathering,
    ResponseRefusal,
};
use serde::{Deserialize, Serialize};
use time::Date;
use use_case::Failure;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{DayOrTime, ErrorCode, FieldError, Wired, action, field_error, invalid};

use crate::personal_link::LinkSecret;
use crate::representation::{ResponseStatus, ResponseValues, edges};
use crate::wiring::{answered, found};
use crate::{Organizer, Tables, Texts, Wiring, calendar_with};

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

/// Whether a member can still answer through the personal link.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum LinkState {
    /// The gathering has not begun, so the member answers or changes the answer.
    Open,
    /// The first day has begun. The member sees the answer without a form.
    Begun,
    /// The deadline for responses has passed before the first day. The member can only decline.
    DeadlinePassed,
    /// The last day has passed. The member sees the gathering and the own answer only.
    Ended,
    /// Organizers cancelled the gathering. The member sees that and no form.
    Cancelled,
    /// Organizers took the member out at the gathering. The member sees the gathering only, without a form, a response or attendees.
    TakenOut,
}

impl From<application::LinkState> for LinkState {
    fn from(state: application::LinkState) -> Self {
        match state {
            application::LinkState::Open => Self::Open,
            application::LinkState::Begun => Self::Begun,
            application::LinkState::DeadlinePassed => Self::DeadlinePassed,
            application::LinkState::Ended => Self::Ended,
            application::LinkState::Cancelled => Self::Cancelled,
            application::LinkState::TakenOut => Self::TakenOut,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct InvitedGathering {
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
    /// The last day on which the member can answer, or null without a deadline.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub last_day_to_answer: Option<Date>,
    /// The names of the projects the gathering lies in, by name ignoring case.
    pub project_names: Vec<String>,
}

impl From<PlannedGathering> for InvitedGathering {
    fn from(planned: PlannedGathering) -> Self {
        let (start, end) = edges(&planned);
        Self {
            title: planned.title,
            places: planned.places,
            places_probable: planned.places_probable,
            description: planned.description,
            start,
            end,
            days_probable: planned.days_probable,
            last_day_to_answer: planned.last_day_to_answer,
            project_names: planned
                .projects_by_name
                .into_iter()
                .map(|project| project.name)
                .collect(),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct InvitationPage {
    pub first_name: String,
    pub gathering: InvitedGathering,
    pub state: LinkState,
    pub response: Option<ResponseValues>,
    /// Who comes. Absent once the gathering has ended or when it is cancelled.
    pub attendees: Option<Attendees>,
    /// Whether the page offers the calendar file of the gathering.
    pub calendar: bool,
    /// The name of the time zone of the instance in the IANA time zone database.
    pub instance_time_zone: String,
}

impl InvitationPage {
    fn shown(page: application::InvitationPage, instance_time_zone: String) -> Self {
        Self {
            first_name: page.first_name,
            gathering: page.gathering.into(),
            state: page.state.into(),
            response: page.response.as_ref().map(ResponseValues::from),
            attendees: page.attendees.map(Attendees::from),
            calendar: page.calendar,
            instance_time_zone,
        }
    }
}

/// A member who accepted or accepted tentatively, as other invited members see them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Attendee {
    pub name: String,
    pub status: ResponseStatus,
}

/// What invited members see of each other. Names and status for those who come, counts for everyone else, and never a period, beds, car, free seats, comment or mail address.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Attendees {
    pub coming: Vec<Attendee>,
    pub declined: i64,
    pub pending: i64,
}

impl From<application::Attendees> for Attendees {
    fn from(attendees: application::Attendees) -> Self {
        Self {
            coming: attendees
                .coming
                .into_iter()
                .map(|attendee| Attendee {
                    name: attendee.name,
                    status: attendee.status.into(),
                })
                .collect(),
            declined: attendees.declined,
            pending: attendees.pending,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPageGathering {
    pub id: i64,
    pub title: String,
    /// The places in the order the organizer entered them.
    pub places: Vec<String>,
    /// Whether the places are not fixed yet. Always false without a place.
    pub places_probable: bool,
    /// The first day, with the start time for a gathering that has times.
    pub start: DayOrTime,
    /// The last day itself, with the end time for a gathering that has times.
    pub end: DayOrTime,
    /// Whether start and end are not fixed yet.
    pub days_probable: bool,
    /// The last day on which the member can answer, or null without a deadline.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub last_day_to_answer: Option<Date>,
    pub state: LinkState,
    /// The names of the other projects the gathering lies in, by name ignoring case.
    pub other_projects: Vec<String>,
    /// The member's own answer: the response at the gathering or, for an asked member, the stored decline.
    pub response: Option<ResponseValues>,
    /// Who comes. Only a member of the line-up sees it, and not once the gathering has ended or when it is cancelled.
    pub attendees: Option<Attendees>,
    /// Whether the page offers the calendar file of the gathering.
    pub calendar: bool,
}

impl From<application::ProjectPageGathering> for ProjectPageGathering {
    fn from(shown: application::ProjectPageGathering) -> Self {
        let planned = shown.gathering;
        let (start, end) = edges(&planned);
        Self {
            id: planned.gathering.id.0,
            title: planned.title,
            places: planned.places,
            places_probable: planned.places_probable,
            start,
            end,
            days_probable: planned.days_probable,
            last_day_to_answer: planned.last_day_to_answer,
            state: shown.state.into(),
            other_projects: shown.other_projects,
            response: shown.response.as_ref().map(ResponseValues::from),
            attendees: shown.attendees.map(Attendees::from),
            calendar: shown.calendar,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPage {
    pub name: String,
    pub description: Option<String>,
    pub first_name: String,
    /// Whether the member is in the line-up. Otherwise the member is asked and sees every gathering of the project.
    pub in_line_up: bool,
    /// The gatherings the link opens, by first day.
    pub gatherings: Vec<ProjectPageGathering>,
    /// The title of the gathering whose old link opened the page, while that gathering lies in the project.
    pub moved_gathering: Option<String>,
    /// The name of the time zone of the instance in the IANA time zone database.
    pub instance_time_zone: String,
}

impl ProjectPage {
    fn shown(page: application::ProjectPage, instance_time_zone: String) -> Self {
        Self {
            name: page.project.name,
            description: page.project.description,
            first_name: page.first_name,
            in_line_up: page.in_line_up,
            gatherings: page
                .gatherings
                .into_iter()
                .map(ProjectPageGathering::from)
                .collect(),
            moved_gathering: page.moved_gathering,
            instance_time_zone,
        }
    }
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(invitation_page))
        .routes(routes!(calendar_file))
        .routes(routes!(answer))
        .routes(routes!(answer_for_member))
        .routes(routes!(project_page))
        .routes(routes!(answer_in_project))
        .routes(routes!(project_calendar_file))
}

fn error_of(refusal: ResponseRefusal) -> FieldError {
    let (field, code) = match refusal {
        ResponseRefusal::ArrivalInvalid => ("arrival", ErrorCode::Invalid),
        ResponseRefusal::DepartureInvalid => ("departure", ErrorCode::Invalid),
        ResponseRefusal::DepartureBeforeArrival => ("departure", ErrorCode::BeforeArrival),
        ResponseRefusal::BedsRequired => ("beds", ErrorCode::Required),
        ResponseRefusal::BedCountRequired => ("bedCount", ErrorCode::Required),
        ResponseRefusal::BedCountOutOfRange => ("bedCount", ErrorCode::TooLarge),
        ResponseRefusal::CarRequired => ("car", ErrorCode::Required),
        ResponseRefusal::FreeSeatsRequired => ("freeSeats", ErrorCode::Required),
        ResponseRefusal::FreeSeatsOutOfRange => ("freeSeats", ErrorCode::Invalid),
        ResponseRefusal::Comment(CommentRefusal::TooLong) => ("comment", ErrorCode::TooLong),
        ResponseRefusal::Comment(CommentRefusal::Invalid) => ("comment", ErrorCode::Invalid),
    };
    field_error(field, code)
}

fn code_of(state: application::LinkState) -> ErrorCode {
    match state {
        application::LinkState::DeadlinePassed => ErrorCode::DeadlinePassed,
        application::LinkState::Begun => ErrorCode::Begun,
        application::LinkState::Ended => ErrorCode::Ended,
        application::LinkState::Cancelled => ErrorCode::Cancelled,
        application::LinkState::TakenOut => ErrorCode::TakenOut,
        application::LinkState::Open => ErrorCode::Invalid,
    }
}

fn refused(refusal: AnswerRefusal) -> Response {
    match refusal {
        AnswerRefusal::NotFound => StatusCode::NOT_FOUND.into_response(),
        AnswerRefusal::Closed(state) => invalid(vec![field_error("gathering", code_of(state))]),
        AnswerRefusal::Invalid(refusals) => invalid(refusals.into_iter().map(error_of).collect()),
    }
}

fn stored(outcome: Result<Result<application::Response, AnswerRefusal>, Failure>) -> Response {
    answered(outcome, refused, |response| {
        Json(ResponseValues::from(&response)).into_response()
    })
}

fn calendar_response<T: Texts>(texts: &T, file: &CalendarFile) -> Response {
    (
        [
            (header::CONTENT_TYPE, "text/calendar; charset=utf-8"),
            (
                header::CONTENT_DISPOSITION,
                "attachment; filename=\"gathering.ics\"",
            ),
        ],
        calendar_with(texts, &file.language, std::slice::from_ref(&file.gathering)),
    )
        .into_response()
}

#[utoipa::path(
    put,
    path = "/api/invitations/{id}/response",
    params(("id" = i64, Path, description = "Id of the invitation")),
    request_body = ResponseValues,
    responses(
        (status = 200, description = "Response stored on the member's behalf", body = ResponseValues),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such invitation, or its member is taken out at the gathering"),
        (status = 422, description = "Response invalid", body = web::ValidationErrors),
    )
)]
async fn answer_for_member<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(values): Json<ResponseValues>,
) -> Response {
    let answer = application::answer_for_member(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        InvitationId(id),
        &values.into(),
    )
    .await;
    action("answer an invitation for a member", stored(answer))
}

/// Expects the secret of the personal link as `Authorization: Bearer <secret>`.
#[utoipa::path(
    put,
    path = "/api/invitation/response",
    request_body = ResponseValues,
    responses(
        (status = 200, description = "Response stored, as the page shows it now", body = ResponseValues),
        (status = 404, description = "The link is unknown or revoked, or its invitation was deleted or the link was replaced meanwhile"),
        (status = 422, description = "Response invalid, or the gathering has begun, ended or was cancelled, or the member is taken out there, or its deadline has passed and the status is not declined", body = web::ValidationErrors),
    )
)]
async fn answer<S: Wiring>(
    LinkSecret(secret): LinkSecret,
    Wired(state): Wired<S>,
    Json(values): Json<ResponseValues>,
) -> Response {
    let answer = application::answer_invitation(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &secret,
        &values.into(),
    )
    .await;
    action("answer an invitation", stored(answer))
}

/// Expects the secret of the personal link as `Authorization: Bearer <secret>`.
#[utoipa::path(
    get,
    path = "/api/invitation",
    responses(
        (status = 200, description = "The gathering and the state of the link", body = InvitationPage),
        (status = 404, description = "The link is unknown or revoked"),
    )
)]
async fn invitation_page<S: Wiring>(
    LinkSecret(secret): LinkSecret,
    Wired(state): Wired<S>,
) -> Response {
    let page = application::invitation_page(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &secret,
    )
    .await;
    let response = found(page, |page| {
        Json(InvitationPage::shown(page, state.time_zone())).into_response()
    });
    action("read the page of an invitation", response)
}

/// Expects the secret of the personal link as `Authorization: Bearer <secret>`.
#[utoipa::path(
    get,
    path = "/api/invitation/calendar",
    responses(
        (status = 200, description = "The calendar file of the gathering", body = String, content_type = "text/calendar"),
        (status = 404, description = "The link is unknown or revoked, or the page offers no calendar file"),
    )
)]
async fn calendar_file<S: Wiring>(
    LinkSecret(secret): LinkSecret,
    Wired(state): Wired<S>,
) -> Response {
    let offered = application::calendar_of_invitation(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &secret,
    )
    .await;
    action(
        "read the calendar file of an invitation",
        found(offered, |file| calendar_response(&state.texts(), &file)),
    )
}

/// Expects the secret of the link to a project as `Authorization: Bearer <secret>`.
#[utoipa::path(
    get,
    path = "/api/project",
    responses(
        (status = 200, description = "The project and the gatherings the link opens", body = ProjectPage),
        (status = 404, description = "The link is unknown, revoked, replaced or expired, or its member is neither asked nor in the line-up"),
    )
)]
async fn project_page<S: Wiring>(
    LinkSecret(secret): LinkSecret,
    Wired(state): Wired<S>,
) -> Response {
    let page = application::project_page(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &secret,
    )
    .await;
    let response = found(page, |page| {
        Json(ProjectPage::shown(page, state.time_zone())).into_response()
    });
    action("read the page of a project", response)
}

/// Expects the secret of the link to a project as `Authorization: Bearer <secret>`. The first Yes or Maybe of an asked member puts the member in the line-up. A decline of an asked member stays stored without an invitation.
#[utoipa::path(
    put,
    path = "/api/project/gatherings/{id}/response",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = ResponseValues,
    responses(
        (status = 200, description = "Response stored, as the page shows it now", body = ResponseValues),
        (status = 404, description = "The link is unknown, revoked, replaced or expired, or it does not open the gathering"),
        (status = 422, description = "Response invalid, or the gathering has begun, ended or was cancelled, or its deadline has passed and the member is asked or the status is not declined", body = web::ValidationErrors),
    )
)]
async fn answer_in_project<S: Wiring>(
    LinkSecret(secret): LinkSecret,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(values): Json<ResponseValues>,
) -> Response {
    let answer = application::answer_in_project(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &secret,
        GatheringId(id),
        &values.into(),
    )
    .await;
    action("answer through a link to a project", stored(answer))
}

/// Expects the secret of the link to a project as `Authorization: Bearer <secret>`.
#[utoipa::path(
    get,
    path = "/api/project/gatherings/{id}/calendar",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 200, description = "The calendar file of the gathering", body = String, content_type = "text/calendar"),
        (status = 404, description = "The link is unknown, revoked, replaced or expired, it does not open the gathering, or the page offers no calendar file for it"),
    )
)]
async fn project_calendar_file<S: Wiring>(
    LinkSecret(secret): LinkSecret,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let offered = application::calendar_in_project(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &secret,
        GatheringId(id),
    )
    .await;
    action(
        "read a calendar file through a link to a project",
        found(offered, |file| calendar_response(&state.texts(), &file)),
    )
}
