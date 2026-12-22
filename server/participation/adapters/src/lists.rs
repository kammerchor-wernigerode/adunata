use axum::Json;
use axum::extract::Path;
use axum::response::{IntoResponse, Response};
use participation_application as application;
use participation_application::{GatheringId, ProjectId};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{Wired, action};

use crate::representation::{Gathering, Project, ResponseCounts};
use crate::wiring::{failed, found};
use crate::{Organizer, Tables, Wiring};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ListedGathering {
    pub gathering: Gathering,
    pub counts: ResponseCounts,
}

impl From<application::ListedGathering> for ListedGathering {
    fn from(listed: application::ListedGathering) -> Self {
        Self {
            gathering: listed.gathering.into(),
            counts: listed.counts.into(),
        }
    }
}

/// A project with the size of its line-up.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ListedProject {
    #[serde(flatten)]
    pub project: Project,
    /// The number of active members in the line-up.
    pub active_line_up_count: i64,
}

impl From<application::ListedProject> for ListedProject {
    fn from(listed: application::ListedProject) -> Self {
        Self {
            project: listed.project.into(),
            active_line_up_count: i64::try_from(listed.active_line_up_count).unwrap_or(i64::MAX),
        }
    }
}

/// Gatherings split at the present. Upcoming ones come first, ordered by first day. Past ones follow with the latest first. Every project follows in the order of the projects, so each id a gathering names stands among them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct GatheringList {
    pub upcoming: Vec<ListedGathering>,
    pub past: Vec<ListedGathering>,
    pub projects: Vec<ListedProject>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectGathering {
    pub gathering: Gathering,
    pub counts: ResponseCounts,
    /// The names of the other projects of the gathering, by name.
    pub other_projects: Vec<String>,
}

/// The gatherings of a project. Upcoming ones are neither cancelled nor ended and come by first day. The others follow with the latest first day first.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectGatherings {
    pub upcoming: Vec<ProjectGathering>,
    pub past_and_cancelled: Vec<ProjectGathering>,
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(list_gatherings))
        .routes(routes!(get_gathering_counts))
        .routes(routes!(list_projects))
        .routes(routes!(list_project_gatherings))
}

fn all<T, R: From<T>>(items: Vec<T>) -> Vec<R> {
    items.into_iter().map(R::from).collect()
}

#[utoipa::path(
    get,
    path = "/api/gatherings",
    responses(
        (status = 200, description = "Upcoming and past gatherings with every project", body = GatheringList),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_gatherings<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
) -> Response {
    let listed = application::gathering_list(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
    )
    .await;
    let response = match listed {
        Ok(list) => Json(GatheringList {
            upcoming: all(list.upcoming),
            past: all(list.past),
            projects: all(list.projects),
        })
        .into_response(),
        Err(failure) => failed(failure),
    };
    action("list the gatherings", response)
}

#[utoipa::path(
    get,
    path = "/api/gatherings/{id}/counts",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 200, description = "The counts of the gathering, as the list of gatherings carries them", body = ResponseCounts),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
    )
)]
async fn get_gathering_counts<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let counts = application::counts_of_gathering(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        GatheringId(id),
    )
    .await;
    let response = found(counts, |counts| {
        Json(ResponseCounts::from(counts)).into_response()
    });
    action("count the responses at a gathering", response)
}

#[utoipa::path(
    get,
    path = "/api/projects",
    responses(
        (status = 200, description = "Current projects in their order, then past projects with the latest last day first", body = Vec<ListedProject>),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_projects<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
) -> Response {
    let listed = application::project_list(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
    )
    .await;
    let response = match listed {
        Ok(projects) => Json(all::<_, ListedProject>(projects)).into_response(),
        Err(failure) => failed(failure),
    };
    action("list the projects", response)
}

#[utoipa::path(
    get,
    path = "/api/projects/{id}/gatherings",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 200, description = "The gatherings of the project", body = ProjectGatherings),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn list_project_gatherings<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let project = ProjectId(id);
    let listed = application::gatherings_of_project(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        project,
    )
    .await;
    let entries = |listed: Vec<application::ListedGathering>| {
        listed
            .into_iter()
            .map(|listed| ProjectGathering {
                other_projects: listed.gathering.names_of_other_projects(project),
                gathering: listed.gathering.into(),
                counts: listed.counts.into(),
            })
            .collect()
    };
    let response = found(listed, |listed| {
        Json(ProjectGatherings {
            upcoming: entries(listed.upcoming),
            past_and_cancelled: entries(listed.past_and_cancelled),
        })
        .into_response()
    });
    action("list the gatherings of a project", response)
}
