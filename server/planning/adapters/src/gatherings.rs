use axum::Json;
use axum::extract::Path;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use planning_application::{
    Days, Edge, GatheringDescription, GatheringId, GatheringProposal, GatheringRefusal,
    GatheringView, Places, PlacesRefusal, PlannedTime, PlannedTimes, ProjectId, Refusal,
    SaveRefusal, Title,
};
use serde::{Deserialize, Serialize};
use time::Date;
use use_case::Failure;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{DayOrTime, ErrorCode, FieldError, Wired, action, field_error, invalid};

use crate::day_or_time::DayOrTimeInput;
use crate::wiring::failed;
use crate::{Organizer, Tables, Wiring};

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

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

fn edges(days: &Days, times: Option<PlannedTimes>) -> (DayOrTime, DayOrTime) {
    let Some(times) = times else {
        return (DayOrTime::day(days.first()), DayOrTime::day(days.last()));
    };
    let edge = |day: Date, planned: PlannedTime| {
        DayOrTime::time(day, planned.time.time, planned.offset, planned.time.zone)
    };
    (
        edge(days.first(), times.start),
        edge(days.last(), times.end),
    )
}

impl From<GatheringView> for Gathering {
    fn from(view: GatheringView) -> Self {
        let cancelled = view.record.is_cancelled();
        let details = view.record.details;
        let (start, end) = edges(&details.days, view.times);
        let mut project_ids: Vec<i64> = view
            .record
            .projects
            .iter()
            .map(|project| project.id.0)
            .collect();
        project_ids.sort_unstable();
        Self {
            id: view.record.id.0,
            title: details.title.as_str().to_owned(),
            places: details.places.as_slice().to_vec(),
            places_probable: details.places_probable,
            description: details
                .description
                .map(|description| description.as_str().to_owned()),
            start,
            end,
            days_probable: details.days_probable,
            response_deadline_days: details.deadline.map(|deadline| deadline.days()),
            last_day_to_answer: view.last_day_to_answer,
            deadline_passed: view.deadline_passed,
            cancelled,
            begun: view.begun,
            ended: view.ended,
            project_ids,
            projects: view
                .record
                .projects
                .into_iter()
                .map(|project| GatheringProject {
                    id: project.id.0,
                    name: project.name,
                })
                .collect(),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct GatheringInput {
    #[schema(schema_with = web::required_line::<{ Title::MAX_LENGTH }>)]
    pub title: String,
    #[schema(schema_with = web::distinct_lines::<{ Places::MAX_COUNT }, { Places::MAX_PLACE_LENGTH }>)]
    pub places: Vec<String>,
    /// Whether the places are not fixed yet. Absent means false. Without a place the mark is not kept.
    #[serde(default)]
    pub places_probable: bool,
    #[serde(default)]
    #[schema(schema_with = web::optional_lines::<{ GatheringDescription::MAX_LENGTH }>)]
    pub description: Option<String>,
    /// The first day, with the start time for a gathering that has times.
    pub start: DayOrTimeInput,
    /// The last day itself, with the end time for a gathering that has times.
    pub end: DayOrTimeInput,
    /// Whether start and end are not fixed yet. Absent means false.
    #[serde(default)]
    pub days_probable: bool,
    /// Days from the last day to answer to the first day. Null or absent means no deadline.
    #[serde(default)]
    #[schema(minimum = 1)]
    pub response_deadline_days: Option<i32>,
    /// The projects the gathering lies in. Absent means none.
    #[serde(default)]
    pub project_ids: Vec<i64>,
    /// The confirmation of a check of the join, which a save that lets a gathering with invited members join a project carries.
    #[serde(default)]
    pub join_confirmation: Option<String>,
    /// Whether the members get a mail about changed days, times or places or about a changed mark of them. A change that would tell at least one member needs the decision. Every other save ignores it.
    #[serde(default)]
    pub notify_members: Option<bool>,
    /// The value `replaces` of the answer that the decision follows. A decision against a mail is asked again when no mail waits any more.
    #[serde(default)]
    pub replaces_waiting_mail: bool,
}

/// The members whom a mail about the change would tell.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct MembersToTell {
    pub count: usize,
    /// Whether the mail replaces one about an earlier change that still waits.
    pub replaces: bool,
}

impl GatheringInput {
    fn proposal(self) -> Result<GatheringProposal, Vec<FieldError>> {
        let (start, end) = match (self.start.read(), self.end.read()) {
            (Ok(start), Ok(end)) => (start, end),
            (start, end) => {
                let refused =
                    |field, code: Option<ErrorCode>| code.map(|code| field_error(field, code));
                return Err(refused("start", start.err())
                    .into_iter()
                    .chain(refused("end", end.err()))
                    .collect());
            }
        };
        Ok(GatheringProposal {
            title: self.title,
            places: self.places,
            places_probable: self.places_probable,
            description: self.description,
            first_day: start.day,
            last_day: end.day,
            days_probable: self.days_probable,
            start: start.time,
            end: end.time,
            response_deadline_days: self.response_deadline_days,
            projects: self.project_ids.into_iter().map(ProjectId).collect(),
            join_confirmation: self.join_confirmation,
            notify_members: self.notify_members,
            replaces_waiting_mail: self.replaces_waiting_mail,
        })
    }
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(create_gathering))
        .routes(routes!(get_gathering, change_gathering, delete_gathering))
        .routes(routes!(cancel_gathering))
}

pub fn code_of(refusal: Refusal) -> ErrorCode {
    match refusal {
        Refusal::Required => ErrorCode::Required,
        Refusal::TooLong => ErrorCode::TooLong,
        Refusal::Invalid => ErrorCode::Invalid,
    }
}

fn code_of_places(refusal: PlacesRefusal) -> ErrorCode {
    match refusal {
        PlacesRefusal::Required => ErrorCode::Required,
        PlacesRefusal::TooMany => ErrorCode::TooMany,
        PlacesRefusal::TooLong => ErrorCode::TooLong,
        PlacesRefusal::Invalid => ErrorCode::Invalid,
        PlacesRefusal::Comma => ErrorCode::Comma,
        PlacesRefusal::Duplicate => ErrorCode::Duplicate,
    }
}

fn field_of(edge: Edge) -> &'static str {
    match edge {
        Edge::Start => "start",
        Edge::End => "end",
    }
}

fn error_of(refusal: GatheringRefusal) -> FieldError {
    match refusal {
        GatheringRefusal::Title(refusal) => field_error("title", code_of(refusal)),
        GatheringRefusal::Places(refusal) => field_error("places", code_of_places(refusal)),
        GatheringRefusal::Description(refusal) => field_error("description", code_of(refusal)),
        GatheringRefusal::FirstDayInPast => field_error("start", ErrorCode::FirstDayInPast),
        GatheringRefusal::LastDayBeforeFirstDay => field_error("end", ErrorCode::BeforeFirstDay),
        GatheringRefusal::LastDayWithoutFollowingDay => field_error("end", ErrorCode::Invalid),
        GatheringRefusal::TimeRequired(edge) => {
            field_error(field_of(edge), ErrorCode::TimeRequired)
        }
        GatheringRefusal::UnknownTimeZone(edge) => {
            field_error(field_of(edge), ErrorCode::UnknownTimeZone)
        }
        GatheringRefusal::OffsetMismatch(edge) => {
            field_error(field_of(edge), ErrorCode::OffsetMismatch)
        }
        GatheringRefusal::NotAfterStart => field_error("end", ErrorCode::NotAfterStart),
        GatheringRefusal::DeadlineShorterThanOneDay => {
            field_error("responseDeadlineDays", ErrorCode::Invalid)
        }
        GatheringRefusal::DeadlineInPast => {
            field_error("responseDeadlineDays", ErrorCode::DeadlineInPast)
        }
        GatheringRefusal::JoinOfCancelled => field_error("projectIds", ErrorCode::Cancelled),
        GatheringRefusal::ProjectGone(project) => FieldError {
            conflict: Some(project.0.to_string()),
            ..field_error("projectIds", ErrorCode::Deleted)
        },
        GatheringRefusal::Cancelled => field_error("gathering", ErrorCode::Cancelled),
        GatheringRefusal::Ended => field_error("gathering", ErrorCode::Ended),
    }
}

#[must_use]
pub fn field_errors(refusals: Vec<GatheringRefusal>) -> Vec<FieldError> {
    refusals.into_iter().map(error_of).collect()
}

fn answered<T>(
    outcome: Result<Result<T, SaveRefusal>, Failure>,
    done: impl FnOnce(T) -> Response,
) -> Response {
    match outcome {
        Ok(Ok(value)) => done(value),
        Ok(Err(SaveRefusal::NotFound)) => StatusCode::NOT_FOUND.into_response(),
        Ok(Err(SaveRefusal::Invalid(refusals))) => invalid(field_errors(refusals)),
        Ok(Err(SaveRefusal::Refused)) => {
            invalid(vec![field_error("projectIds", ErrorCode::Changed)])
        }
        Ok(Err(SaveRefusal::TellsMembers(mail))) => {
            let body = MembersToTell {
                count: mail.count,
                replaces: mail.replaces,
            };
            (StatusCode::CONFLICT, Json(body)).into_response()
        }
        Err(failure) => failed(failure),
    }
}

#[utoipa::path(
    post,
    path = "/api/gatherings",
    request_body = GatheringInput,
    responses(
        (status = 201, description = "Gathering created", body = Gathering),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Gathering invalid or a project gone", body = web::ValidationErrors),
    )
)]
async fn create_gathering<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Json(input): Json<GatheringInput>,
) -> Response {
    let proposal = match input.proposal() {
        Ok(proposal) => proposal,
        Err(errors) => return action("create a gathering", invalid(errors)),
    };
    let clock = state.clock();
    let created = planning_application::create_gathering(
        &state.transactions(),
        &Tables,
        &state.events(&clock),
        &clock,
        &organizer,
        proposal,
    )
    .await;
    action(
        "create a gathering",
        answered(created, |view| {
            (StatusCode::CREATED, Json(Gathering::from(view))).into_response()
        }),
    )
}

#[utoipa::path(
    get,
    path = "/api/gatherings/{id}",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 200, description = "The gathering", body = Gathering),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
    )
)]
async fn get_gathering<S: Wiring>(
    _: Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let found = planning_application::gathering(
        &state.transactions(),
        &Tables,
        &state.clock(),
        GatheringId(id),
    )
    .await;
    let response = match found {
        Ok(Some(view)) => Json(Gathering::from(view)).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(failure) => failed(failure),
    };
    action("read a gathering", response)
}

#[utoipa::path(
    put,
    path = "/api/gatherings/{id}",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = GatheringInput,
    responses(
        (status = 200, description = "Gathering changed", body = Gathering),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 409, description = "The change would tell members by mail and the request holds no decision about it or one that counts on a waiting mail which left. Nothing is stored", body = MembersToTell),
        (status = 422, description = "Change invalid, a join refused, a project gone or the gathering has ended", body = web::ValidationErrors),
    )
)]
async fn change_gathering<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(input): Json<GatheringInput>,
) -> Response {
    let proposal = match input.proposal() {
        Ok(proposal) => proposal,
        Err(errors) => return action("change a gathering", invalid(errors)),
    };
    let clock = state.clock();
    let changed = planning_application::change_gathering(
        &state.transactions(),
        &Tables,
        &state.events(&clock),
        &clock,
        &organizer,
        GatheringId(id),
        proposal,
    )
    .await;
    action(
        "change a gathering",
        answered(changed, |view| Json(Gathering::from(view)).into_response()),
    )
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/cancellation",
    operation_id = "cancel",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 204, description = "Gathering cancelled and a mail queued for every notified member and every member a mail of a project named it to, unless taken out there"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled already or has ended", body = web::ValidationErrors),
    )
)]
async fn cancel_gathering<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let clock = state.clock();
    let cancelled = planning_application::cancel_gathering(
        &state.transactions(),
        &Tables,
        &state.events(&clock),
        &clock,
        &organizer,
        GatheringId(id),
    )
    .await;
    action(
        "cancel a gathering",
        answered(cancelled, |()| StatusCode::NO_CONTENT.into_response()),
    )
}

#[utoipa::path(
    delete,
    path = "/api/gatherings/{id}",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 204, description = "Gathering deleted with everything that refers to it. A gathering neither cancelled nor ended queues the cancellation mail first, for every notified member and every member a mail of a project named it to, unless taken out there. A waiting cancellation mail stays and goes out"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
    )
)]
async fn delete_gathering<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let clock = state.clock();
    let deleted = planning_application::delete_gathering(
        &state.transactions(),
        &Tables,
        &state.events(&clock),
        &clock,
        &organizer,
        GatheringId(id),
    )
    .await;
    action(
        "delete a gathering",
        answered(deleted, |()| StatusCode::NO_CONTENT.into_response()),
    )
}
