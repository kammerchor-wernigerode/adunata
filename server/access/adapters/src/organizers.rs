use access_application::{GrantRefusal, LastOrganizer, MemberId};
use axum::Json;
use axum::extract::Path;
use axum::extract::rejection::PathRejection;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{ErrorCode, Wired, action, field_error, invalid};

use crate::check::{SignedIn, failed};
use crate::{Tables, Wiring};

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(list_organizers))
        .routes(routes!(grant_role, revoke_role))
}

#[utoipa::path(
    get,
    path = "/api/organizers",
    responses(
        (status = 200, description = "Ids of the members who hold the organizer role", body = Vec<i64>),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_organizers<S: Wiring>(
    organizer: Result<SignedIn, Response>,
    Wired(state): Wired<S>,
) -> Response {
    let response = match organizer {
        Ok(SignedIn(organizer)) => {
            match access_application::organizers(&state.transactions(), &Tables, &organizer).await {
                Ok(holders) => {
                    Json(holders.iter().map(|holder| holder.0).collect::<Vec<_>>()).into_response()
                }
                Err(failure) => failed(failure),
            }
        }
        Err(refused) => refused,
    };
    action("list the organizers", response)
}

#[utoipa::path(
    put,
    path = "/api/organizers/{memberId}",
    params(("memberId" = i64, Path, description = "Id of the member")),
    responses(
        (status = 204, description = "The member holds the organizer role, also when the member held it before"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such member"),
        (status = 422, description = "The member is inactive", body = web::ValidationErrors),
    )
)]
async fn grant_role<S: Wiring>(
    organizer: Result<SignedIn, Response>,
    Wired(state): Wired<S>,
    member: Result<Path<i64>, PathRejection>,
) -> Response {
    let response = match (organizer, member) {
        (Err(refused), _) => refused,
        (Ok(_), Err(malformed)) => malformed.into_response(),
        (Ok(SignedIn(organizer)), Ok(Path(member))) => {
            let granted = access_application::grant_role(
                &state.transactions(),
                &Tables,
                &state.members(),
                &organizer,
                MemberId(member),
            )
            .await;
            match granted {
                Ok(Ok(())) => StatusCode::NO_CONTENT.into_response(),
                Ok(Err(GrantRefusal::FormerOrganizer)) => StatusCode::UNAUTHORIZED.into_response(),
                Ok(Err(GrantRefusal::UnknownMember)) => StatusCode::NOT_FOUND.into_response(),
                Ok(Err(GrantRefusal::InactiveMember)) => {
                    invalid(vec![field_error("organizer", ErrorCode::Invalid)])
                }
                Err(failure) => failed(failure),
            }
        }
    };
    action("grant the organizer role", response)
}

#[utoipa::path(
    delete,
    path = "/api/organizers/{memberId}",
    params(("memberId" = i64, Path, description = "Id of the member")),
    responses(
        (status = 204, description = "The member does not hold the organizer role, also when the member never held it"),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "The member is the last active organizer", body = web::ValidationErrors),
    )
)]
async fn revoke_role<S: Wiring>(
    organizer: Result<SignedIn, Response>,
    Wired(state): Wired<S>,
    member: Result<Path<i64>, PathRejection>,
) -> Response {
    let response = match (organizer, member) {
        (Err(refused), _) => refused,
        (Ok(_), Err(malformed)) => malformed.into_response(),
        (Ok(SignedIn(organizer)), Ok(Path(member))) => {
            let revoked = access_application::revoke_role(
                &state.transactions(),
                &Tables,
                &state.members(),
                &state.waiting_mails(),
                &organizer,
                MemberId(member),
            )
            .await;
            match revoked {
                Ok(Ok(())) => StatusCode::NO_CONTENT.into_response(),
                Ok(Err(LastOrganizer)) => {
                    invalid(vec![field_error("organizer", ErrorCode::LastOrganizer)])
                }
                Err(failure) => failed(failure),
            }
        }
    };
    action("revoke the organizer role", response)
}
