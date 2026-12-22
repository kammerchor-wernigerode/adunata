use std::collections::HashMap;

use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgConnection, PgPool, Postgres, Transaction};
use time::Date;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::gatherings::{self, Gathering};
use crate::projects::{self, Project};

/// The counts of the responses per status as columns, for a query over `invitations` joined with `responses`. An invitation without a response is pending. The query leaves out taken out invitations itself.
pub const RESPONSE_COUNTS: &str = "count(*) FILTER (WHERE responses.status = 'accepted') AS accepted, count(*) FILTER (WHERE responses.status = 'tentative') AS tentative, count(*) FILTER (WHERE responses.status = 'declined') AS declined, count(*) FILTER (WHERE responses.invitation_id IS NULL) AS pending, count(*) FILTER (WHERE invitations.notified) AS notified";

/// Invitations per status, either of one gathering or of one member across the open gatherings of a project. An invitation without a response is pending.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, ToSchema, FromRow)]
pub struct ResponseCounts {
    pub accepted: i64,
    pub tentative: i64,
    pub declined: i64,
    pub pending: i64,
    /// The invitations whose member received a mail about the gathering, the ones a cancellation reaches.
    pub notified: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ListedGathering {
    pub gathering: Gathering,
    pub counts: ResponseCounts,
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

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(list_gatherings))
        .routes(routes!(list_projects))
        .routes(routes!(list_project_gatherings))
}

async fn read_snapshot(pool: &PgPool) -> Result<Transaction<'static, Postgres>, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    Ok(transaction)
}

#[derive(FromRow)]
struct GatheringCounts {
    gathering_id: i64,
    #[sqlx(flatten)]
    counts: ResponseCounts,
}

async fn with_counts(
    connection: &mut PgConnection,
    gatherings: Vec<Gathering>,
) -> Result<Vec<ListedGathering>, sqlx::Error> {
    let ids: Vec<i64> = gatherings.iter().map(|gathering| gathering.id).collect();
    let query = format!(
        "SELECT invitations.gathering_id, {RESPONSE_COUNTS} FROM invitations LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = ANY($1) AND invitations.taken_out IS NULL GROUP BY invitations.gathering_id"
    );
    let mut counts: HashMap<i64, ResponseCounts> =
        sqlx::query_as::<_, GatheringCounts>(sqlx::AssertSqlSafe(query))
            .bind(ids)
            .fetch_all(connection)
            .await?
            .into_iter()
            .map(|found| (found.gathering_id, found.counts))
            .collect();
    Ok(gatherings
        .into_iter()
        .map(|gathering| ListedGathering {
            counts: counts.remove(&gathering.id).unwrap_or_default(),
            gathering,
        })
        .collect())
}

#[utoipa::path(
    get,
    path = "/api/gatherings",
    responses(
        (status = 200, description = "Upcoming and past gatherings with every project", body = GatheringList),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_gatherings(_: Organizer, State(state): State<AppState>) -> Response {
    match gathering_list(&state).await {
        Ok(list) => Json(list).into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Every gathering and every project, read from one snapshot so the projects name each id the gatherings name.
async fn gathering_list(state: &AppState) -> Result<GatheringList, sqlx::Error> {
    let today = state.time_zone.today();
    let mut snapshot = read_snapshot(&state.pool).await?;
    let gatherings = gatherings::list(&mut snapshot, today).await?;
    let listed = with_counts(&mut snapshot, gatherings).await?;
    let projects = listed_projects(&mut snapshot, today).await?;
    snapshot.commit().await?;
    let (past, upcoming): (Vec<ListedGathering>, Vec<ListedGathering>) = listed
        .into_iter()
        .partition(|listed| listed.gathering.ended);
    Ok(GatheringList {
        upcoming,
        past: past.into_iter().rev().collect(),
        projects,
    })
}

#[utoipa::path(
    get,
    path = "/api/projects",
    responses(
        (status = 200, description = "Current projects in their order, then past projects with the latest last day first", body = Vec<ListedProject>),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_projects(_: Organizer, State(state): State<AppState>) -> Response {
    match project_list(&state).await {
        Ok(projects) => Json(projects).into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

async fn project_list(state: &AppState) -> Result<Vec<ListedProject>, sqlx::Error> {
    let mut snapshot = read_snapshot(&state.pool).await?;
    let projects = listed_projects(&mut snapshot, state.time_zone.today()).await?;
    snapshot.commit().await?;
    Ok(projects)
}

async fn listed_projects(
    connection: &mut PgConnection,
    today: Date,
) -> Result<Vec<ListedProject>, sqlx::Error> {
    let projects = projects::list(connection, today).await?;
    let active_line_up_counts: HashMap<i64, i64> = sqlx::query_as("SELECT line_ups.project_id, count(*) FROM line_ups JOIN members ON members.id = line_ups.member_id WHERE members.active GROUP BY line_ups.project_id")
        .fetch_all(connection)
        .await?
        .into_iter()
        .collect();
    Ok(projects
        .into_iter()
        .map(|project| ListedProject {
            active_line_up_count: active_line_up_counts
                .get(&project.id)
                .copied()
                .unwrap_or_default(),
            project,
        })
        .collect())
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
async fn list_project_gatherings(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    match project_gatherings(&state, id).await {
        Ok(Some(found)) => Json(found).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// The gatherings of the project with this id, read from one snapshot so the gatherings and the other projects they name agree.
async fn project_gatherings(
    state: &AppState,
    id: i64,
) -> Result<Option<ProjectGatherings>, sqlx::Error> {
    let mut transaction = read_snapshot(&state.pool).await?;
    let exists: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM projects WHERE id = $1)")
        .bind(id)
        .fetch_one(&mut *transaction)
        .await?;
    if !exists {
        transaction.rollback().await?;
        return Ok(None);
    }
    let listed = gatherings::list_in_project(&mut transaction, id, state.time_zone.today()).await?;
    let listed = with_counts(&mut transaction, listed).await?;
    let ids: Vec<i64> = listed.iter().map(|listed| listed.gathering.id).collect();
    let others: Vec<(i64, String)> = sqlx::query_as("SELECT gathering_projects.gathering_id, projects.name FROM gathering_projects JOIN projects ON projects.id = gathering_projects.project_id WHERE gathering_projects.gathering_id = ANY($1) AND projects.id <> $2 ORDER BY lower(projects.name)")
        .bind(&ids)
        .bind(id)
        .fetch_all(&mut *transaction)
        .await?;
    transaction.commit().await?;
    let (upcoming, mut past_and_cancelled): (Vec<ProjectGathering>, Vec<ProjectGathering>) = listed
        .into_iter()
        .map(|listed| ProjectGathering {
            other_projects: others
                .iter()
                .filter(|(gathering_id, _)| *gathering_id == listed.gathering.id)
                .map(|(_, name)| name.clone())
                .collect(),
            gathering: listed.gathering,
            counts: listed.counts,
        })
        .partition(|entry| !entry.gathering.cancelled && !entry.gathering.ended);
    past_and_cancelled.reverse();
    Ok(Some(ProjectGatherings {
        upcoming,
        past_and_cancelled,
    }))
}
