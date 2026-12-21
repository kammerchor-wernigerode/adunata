use axum::Json;
use axum::extract::{FromRef, Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use roster_application::{SectionId, SectionView};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::{Organizer, OrganizerCheck, Store};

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
    Store: FromRef<S>,
{
    OpenApiRouter::new().routes(routes!(move_section))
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
    State(store): State<Store>,
    Path(id): Path<i64>,
    Json(request): Json<Move>,
) -> Response {
    match roster_application::move_section(
        &store,
        &organizer,
        SectionId(id),
        request.direction.into(),
    )
    .await
    {
        Ok(Some(order)) => {
            Json(order.into_iter().map(Section::from).collect::<Vec<_>>()).into_response()
        }
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}
