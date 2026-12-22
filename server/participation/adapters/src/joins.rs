use axum::Json;
use axum::extract::Path;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use participation_application as application;
use participation_application::{GatheringId, JoinObstacle, JoinProposal, JoinRefusal, ProjectId};
use serde::{Deserialize, Serialize};
use time::Date;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{ErrorCode, FieldError, Wired, action, field_error, invalid};

use crate::wiring::answered;
use crate::{Organizer, Tables, Wiring};

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

/// The projects a gathering would lie in after a save and its first and last day, as the form holds them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinCheckInput {
    #[serde(default)]
    pub project_ids: Vec<i64>,
    /// The first day as the form holds it, which decides the project of the old link.
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub first_day: Date,
    /// The last day as the form holds it. Before today no member of a line-up comes.
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub last_day: Date,
}

impl From<JoinCheckInput> for JoinProposal {
    fn from(input: JoinCheckInput) -> Self {
        Self {
            projects: input.project_ids.into_iter().map(ProjectId).collect(),
            first_day: input.first_day,
            last_day: input.last_day,
        }
    }
}

/// What a join does for one project the gathering does not lie in yet.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinedProject {
    pub id: i64,
    pub name: String,
    /// Invited members who enter the line-up because they accepted or accepted tentatively.
    pub entering: i64,
    /// Invited members who leave the gathering and become asked in the project.
    pub asked: i64,
    /// Those of the asked members who declined.
    pub declined: i64,
    /// Those of the asked members who never answered.
    pub never_answered: i64,
    /// Active members of the line-up who come to the gathering. 0 while the last day of the check lies before today.
    pub from_line_up: i64,
    /// Whether the old links of the members who become asked lead to this project. True for exactly one joining project.
    pub old_link: bool,
}

fn number(count: usize) -> i64 {
    i64::try_from(count).unwrap_or(i64::MAX)
}

impl From<application::JoinedProject> for JoinedProject {
    fn from(joined: application::JoinedProject) -> Self {
        Self {
            id: joined.id.0,
            name: joined.name,
            entering: number(joined.entering),
            asked: number(joined.asked_after_decline + joined.asked_without_answer),
            declined: number(joined.asked_after_decline),
            never_answered: number(joined.asked_without_answer),
            from_line_up: number(joined.from_line_up),
            old_link: joined.old_link,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LeavingMember {
    pub first_name: String,
    pub last_name: String,
}

/// The outcome of a join as it stands now. Invited members whom a line-up of a project of the gathering after the save holds are left as they are and counted nowhere but in `invitedCount`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinCheck {
    /// The members who stand at the gathering.
    pub invited_count: i64,
    /// The projects the gathering does not lie in yet, in ascending order of their ids.
    pub projects: Vec<JoinedProject>,
    /// The members who leave the gathering, by last name and then first name.
    pub leaving: Vec<LeavingMember>,
    /// Stands for exactly this outcome. A save carries it as `joinConfirmation`.
    pub confirmation: String,
}

impl From<application::JoinCheck> for JoinCheck {
    fn from(check: application::JoinCheck) -> Self {
        Self {
            invited_count: number(check.invited_count),
            projects: check
                .projects
                .into_iter()
                .map(JoinedProject::from)
                .collect(),
            leaving: check
                .leaving
                .into_iter()
                .map(|member| LeavingMember {
                    first_name: member.first_name,
                    last_name: member.last_name,
                })
                .collect(),
            confirmation: check.confirmation,
        }
    }
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new().routes(routes!(check_join))
}

fn error_of(obstacle: JoinObstacle) -> FieldError {
    match obstacle {
        JoinObstacle::GatheringCancelled => field_error("projectIds", ErrorCode::Cancelled),
        JoinObstacle::GatheringEnded => field_error("gathering", ErrorCode::Ended),
        JoinObstacle::ProjectGone(project) => FieldError {
            conflict: Some(project.0.to_string()),
            ..field_error("projectIds", ErrorCode::Deleted)
        },
    }
}

fn refused(refusal: JoinRefusal) -> Response {
    match refusal {
        JoinRefusal::NotFound => StatusCode::NOT_FOUND.into_response(),
        JoinRefusal::Refused(obstacles) => invalid(obstacles.into_iter().map(error_of).collect()),
    }
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/join-check",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = JoinCheckInput,
    responses(
        (status = 200, description = "The outcome of the join as it stands now. Nothing is stored.", body = JoinCheck),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled or has ended, or a project is gone", body = web::ValidationErrors),
    )
)]
async fn check_join<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(input): Json<JoinCheckInput>,
) -> Response {
    let checked = application::check_join(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        GatheringId(id),
        &input.into(),
    )
    .await;
    let response = answered(checked, refused, |check| {
        Json(JoinCheck::from(check)).into_response()
    });
    action("check a join", response)
}
