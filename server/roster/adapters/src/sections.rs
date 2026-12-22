use axum::extract::{FromRef, Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::{Extension, Json};
use roster_application::{
    MemberId, SectionId, SectionName, SectionOutcome, SectionRefusal, SectionView,
};
use serde::{Deserialize, Serialize};
use use_case::Failure;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{ErrorCode, FieldError, UseCase, field_error, invalid};

use crate::{Database, Organizer, OrganizerCheck, Tables, refusal_code};

/// A voice or instrument group of the ensemble.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    pub id: i64,
    pub name: String,
}

impl From<SectionView> for Section {
    fn from(section: SectionView) -> Self {
        Self {
            id: section.id.0,
            name: section.name,
        }
    }
}

/// What an organizer enters for a section, with the members to put into it and those to take out of it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct SectionChange {
    pub name: String,
    #[serde(default)]
    pub member_ids: Vec<i64>,
    #[serde(default)]
    pub removed_member_ids: Vec<i64>,
}

impl SectionChange {
    fn into_change(self) -> Result<roster_application::SectionChange, FieldError> {
        let name = SectionName::new(&self.name)
            .map_err(|refusal| field_error("name", refusal_code(refusal)))?;
        let ids = |ids: Vec<i64>| ids.into_iter().map(MemberId).collect();
        Ok(roster_application::SectionChange {
            name,
            joining: ids(self.member_ids),
            leaving: ids(self.removed_member_ids),
        })
    }
}

/// Where a section moves by one place in the order.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum Direction {
    Up,
    Down,
}

impl From<Direction> for roster_application::Direction {
    fn from(direction: Direction) -> Self {
        match direction {
            Direction::Up => Self::Up,
            Direction::Down => Self::Down,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Move {
    pub direction: Direction,
}

pub fn router<S>() -> OpenApiRouter<S>
where
    S: OrganizerCheck + Clone + Send + Sync + 'static,
    Database: FromRef<S>,
{
    OpenApiRouter::new()
        .routes(routes!(list_sections, add_section))
        .routes(routes!(change_section, delete_section))
        .routes(routes!(move_section))
}

fn action(use_case: &'static str, response: Response) -> Response {
    (Extension(UseCase(use_case)), response).into_response()
}

fn failed(failure: Failure) -> Response {
    (StatusCode::INTERNAL_SERVER_ERROR, Extension(failure)).into_response()
}

fn answer<T>(
    use_case: &'static str,
    outcome: SectionOutcome<T>,
    done: impl FnOnce(T) -> Response,
) -> Response {
    action(use_case, answered(outcome, done))
}

fn answered<T>(outcome: SectionOutcome<T>, done: impl FnOnce(T) -> Response) -> Response {
    match outcome {
        Ok(Ok(value)) => done(value),
        Ok(Err(SectionRefusal::NotFound)) => StatusCode::NOT_FOUND.into_response(),
        Ok(Err(SectionRefusal::NameTaken(stored))) => invalid(vec![FieldError {
            conflict: Some(stored),
            ..field_error("name", ErrorCode::Taken)
        }]),
        Err(failure) => failed(failure),
    }
}

#[utoipa::path(
    get,
    path = "/api/sections",
    responses(
        (status = 200, description = "Every section in its order", body = Vec<Section>),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_sections(_: Organizer, State(database): State<Database>) -> Response {
    let response = match roster_application::sections(&database, &Tables).await {
        Ok(order) => Json(order.into_iter().map(Section::from).collect::<Vec<_>>()).into_response(),
        Err(failure) => failed(failure),
    };
    action("list the sections", response)
}

#[utoipa::path(
    post,
    path = "/api/sections",
    request_body = SectionChange,
    responses(
        (status = 201, description = "Section added as the last one, with the given members moved into it. A member in both lists, an unknown id and a deleted member change nothing", body = Section),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Section invalid", body = web::ValidationErrors),
    )
)]
async fn add_section(
    Organizer(organizer): Organizer,
    State(database): State<Database>,
    Json(section): Json<SectionChange>,
) -> Response {
    let change = match section.into_change() {
        Ok(change) => change,
        Err(error) => return invalid(vec![error]),
    };
    answer(
        "add a section",
        roster_application::add_section(&database, &Tables, &organizer, change).await,
        |added| (StatusCode::CREATED, Json(Section::from(added))).into_response(),
    )
}

#[utoipa::path(
    put,
    path = "/api/sections/{id}",
    params(("id" = i64, Path, description = "Id of the section")),
    request_body = SectionChange,
    responses(
        (status = 200, description = "Section renamed, with the given members moved into it and the removed members taken out of it where they still are in it. A member in both lists, an unknown id and a deleted member change nothing", body = Section),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such section"),
        (status = 422, description = "Section invalid", body = web::ValidationErrors),
    )
)]
async fn change_section(
    Organizer(organizer): Organizer,
    State(database): State<Database>,
    Path(id): Path<i64>,
    Json(section): Json<SectionChange>,
) -> Response {
    let change = match section.into_change() {
        Ok(change) => change,
        Err(error) => return invalid(vec![error]),
    };
    answer(
        "change a section",
        roster_application::change_section(&database, &Tables, &organizer, SectionId(id), change)
            .await,
        |changed| Json(Section::from(changed)).into_response(),
    )
}

#[utoipa::path(
    delete,
    path = "/api/sections/{id}",
    params(("id" = i64, Path, description = "Id of the section")),
    responses(
        (status = 204, description = "Section deleted, the others keep their order"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such section"),
    )
)]
async fn delete_section(
    Organizer(organizer): Organizer,
    State(database): State<Database>,
    Path(id): Path<i64>,
) -> Response {
    answer(
        "delete a section",
        roster_application::delete_section(&database, &Tables, &organizer, SectionId(id)).await,
        |()| StatusCode::NO_CONTENT.into_response(),
    )
}

#[utoipa::path(
    post,
    path = "/api/sections/{id}/move",
    params(("id" = i64, Path, description = "Id of the section")),
    request_body = Move,
    responses(
        (status = 200, description = "Every section in its new order. A move past either end changes nothing", body = Vec<Section>),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such section"),
    )
)]
async fn move_section(
    Organizer(organizer): Organizer,
    State(database): State<Database>,
    Path(id): Path<i64>,
    Json(request): Json<Move>,
) -> Response {
    let moved = roster_application::move_section(
        &database,
        &Tables,
        &organizer,
        SectionId(id),
        request.direction.into(),
    )
    .await;
    let response = match moved {
        Ok(Some(order)) => {
            Json(order.into_iter().map(Section::from).collect::<Vec<_>>()).into_response()
        }
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(failure) => failed(failure),
    };
    action("move a section", response)
}
