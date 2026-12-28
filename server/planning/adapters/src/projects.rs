use axum::Json;
use axum::extract::Path;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use planning_application::{
    ProjectDescription, ProjectDetails, ProjectId, ProjectName, ProjectRefusal, ProjectView,
};
use serde::{Deserialize, Serialize};
use time::Date;
use use_case::Failure;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{ErrorCode, FieldError, Wired, action, field_error, invalid};

use crate::gatherings::code_of;
use crate::wiring::failed;
use crate::{Organizer, Tables, Wiring};

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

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

impl From<ProjectView> for Project {
    fn from(view: ProjectView) -> Self {
        let details = view.record.details;
        let standing = view.record.standing;
        Self {
            id: standing.id.0,
            name: details.name.as_str().to_owned(),
            description: details
                .description
                .map(|description| description.as_str().to_owned()),
            first_day: standing.first_day,
            last_day: standing.last_day,
            gathering_count: standing.gathering_count,
            past: view.past,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectChange {
    #[schema(schema_with = web::required_line::<{ ProjectName::MAX_LENGTH }>)]
    pub name: String,
    #[serde(default)]
    #[schema(schema_with = web::optional_lines::<{ ProjectDescription::MAX_LENGTH }>)]
    pub description: Option<String>,
}

impl ProjectChange {
    fn into_details(self) -> Result<ProjectDetails, Vec<FieldError>> {
        let name =
            ProjectName::new(&self.name).map_err(|refusal| field_error("name", code_of(refusal)));
        let description = self
            .description
            .as_deref()
            .map_or(Ok(None), ProjectDescription::new)
            .map_err(|refusal| field_error("description", code_of(refusal)));
        match (name, description) {
            (Ok(name), Ok(description)) => Ok(ProjectDetails { name, description }),
            (name, description) => Err(name.err().into_iter().chain(description.err()).collect()),
        }
    }
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(create_project))
        .routes(routes!(get_project, change_project, delete_project))
}

fn answered<T>(
    outcome: Result<Result<T, ProjectRefusal>, Failure>,
    done: impl FnOnce(T) -> Response,
) -> Response {
    match outcome {
        Ok(Ok(value)) => done(value),
        Ok(Err(ProjectRefusal::NotFound)) => StatusCode::NOT_FOUND.into_response(),
        Ok(Err(ProjectRefusal::NameTaken(stored))) => invalid(vec![FieldError {
            conflict: Some(stored),
            ..field_error("name", ErrorCode::Taken)
        }]),
        Ok(Err(ProjectRefusal::Refused)) => {
            invalid(vec![field_error("project", ErrorCode::Changed)])
        }
        Err(failure) => failed(failure),
    }
}

#[utoipa::path(
    post,
    path = "/api/projects",
    request_body = ProjectChange,
    responses(
        (status = 201, description = "Project created", body = Project),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Project invalid", body = web::ValidationErrors),
    )
)]
async fn create_project<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Json(input): Json<ProjectChange>,
) -> Response {
    let details = match input.into_details() {
        Ok(details) => details,
        Err(errors) => return action("create a project", invalid(errors)),
    };
    let created = planning_application::create_project(
        &state.transactions(),
        &Tables,
        &state.clock(),
        &organizer,
        details,
    )
    .await;
    action(
        "create a project",
        answered(created, |view| {
            (StatusCode::CREATED, Json(Project::from(view))).into_response()
        }),
    )
}

#[utoipa::path(
    get,
    path = "/api/projects/{id}",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 200, description = "The project", body = Project),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn get_project<S: Wiring>(
    _: Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let found = planning_application::project(
        &state.transactions(),
        &Tables,
        &state.clock(),
        ProjectId(id),
    )
    .await;
    let response = match found {
        Ok(Some(view)) => Json(Project::from(view)).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(failure) => failed(failure),
    };
    action("read a project", response)
}

#[utoipa::path(
    put,
    path = "/api/projects/{id}",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = ProjectChange,
    responses(
        (status = 200, description = "Project changed", body = Project),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
        (status = 422, description = "Project invalid", body = web::ValidationErrors),
    )
)]
async fn change_project<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(input): Json<ProjectChange>,
) -> Response {
    let details = match input.into_details() {
        Ok(details) => details,
        Err(errors) => return action("change a project", invalid(errors)),
    };
    let changed = planning_application::change_project(
        &state.transactions(),
        &Tables,
        &state.clock(),
        &organizer,
        ProjectId(id),
        details,
    )
    .await;
    action(
        "change a project",
        answered(changed, |view| Json(Project::from(view)).into_response()),
    )
}

#[utoipa::path(
    delete,
    path = "/api/projects/{id}",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 204, description = "Project deleted"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn delete_project<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let deleted = planning_application::delete_project(
        &state.transactions(),
        &Tables,
        &state.events(&state.clock()),
        &organizer,
        ProjectId(id),
    )
    .await;
    action(
        "delete a project",
        answered(deleted, |()| StatusCode::NO_CONTENT.into_response()),
    )
}
