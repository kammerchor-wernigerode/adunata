use std::time::Instant;

use access_application::{Organizer, Session, SignInRefused};
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::{Extension, Json};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{action, bearer_secret};

use crate::check::{SignedIn, failed};
use crate::cookie::{session_cookie, session_secret};
use crate::limiter::ClientAddress;
use crate::wiring::Wired;
use crate::{Tables, Wiring};

#[derive(Clone, Debug, Deserialize, ToSchema)]
pub struct SignInRequest {
    pub mail: String,
}

/// The organizer to whom a session belongs.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct SignedInOrganizer {
    pub id: i64,
    pub first_name: String,
    pub last_name: String,
}

impl From<&Organizer> for SignedInOrganizer {
    fn from(organizer: &Organizer) -> Self {
        let person = organizer.person();
        Self {
            id: person.id.0,
            first_name: person.first_name.clone(),
            last_name: person.last_name.clone(),
        }
    }
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(request_sign_in))
        .routes(routes!(sign_in))
        .routes(routes!(current_session, sign_out))
}

#[utoipa::path(
    post,
    path = "/api/sign-in-requests",
    request_body = SignInRequest,
    responses((status = 202, description = "Same answer whether or not the address belongs to an organizer"))
)]
async fn request_sign_in<S: Wiring>(
    Wired(state): Wired<S>,
    ClientAddress(client): ClientAddress,
    Json(request): Json<SignInRequest>,
) -> Response {
    let within_limit = client.is_none_or(|client| state.limiter().allow(client, Instant::now()));
    let response = if within_limit {
        send_sign_in_link(&state, &request.mail).await
    } else {
        StatusCode::ACCEPTED.into_response()
    };
    action("request a sign-in link", response)
}

async fn send_sign_in_link<S: Wiring>(state: &S, mail: &str) -> Response {
    let requested = access_application::request_sign_in_link(
        &state.transactions(),
        &Tables,
        &state.members(),
        &state.mails(),
        &state.secrets(),
        &state.clock(),
        state.limit_per_address(),
        mail,
    )
    .await;
    match requested {
        Ok(()) => StatusCode::ACCEPTED.into_response(),
        Err(failure) => (StatusCode::ACCEPTED, Extension(failure)).into_response(),
    }
}

/// Expects the secret of a sign-in link as `Authorization: Bearer <secret>`.
#[utoipa::path(
    post,
    path = "/api/sessions",
    responses(
        (status = 201, description = "Session started, its cookie is set", body = SignedInOrganizer),
        (status = 401, description = "The link is unknown, used or expired"),
    )
)]
async fn sign_in<S: Wiring>(Wired(state): Wired<S>, headers: HeaderMap) -> Response {
    action("sign in", start_session(&state, &headers).await)
}

async fn start_session<S: Wiring>(state: &S, headers: &HeaderMap) -> Response {
    let Some(link_secret) = bearer_secret(headers) else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    let started = access_application::sign_in(
        &state.transactions(),
        &Tables,
        &state.members(),
        &state.secrets(),
        &state.clock(),
        link_secret,
    )
    .await;
    match started {
        Ok(Ok(session)) => {
            let cookie = session_cookie(
                state.localhost_port(),
                &session.secret,
                Session::LIFE.as_secs(),
            );
            (
                StatusCode::CREATED,
                [(header::SET_COOKIE, cookie)],
                Json(SignedInOrganizer::from(&session.organizer)),
            )
                .into_response()
        }
        Ok(Err(SignInRefused)) => StatusCode::UNAUTHORIZED.into_response(),
        Err(failure) => failed(failure),
    }
}

#[utoipa::path(
    get,
    path = "/api/session",
    responses(
        (status = 200, description = "The signed-in organizer", body = SignedInOrganizer),
        (status = 401, description = "No valid session"),
    )
)]
async fn current_session(organizer: Result<SignedIn, Response>) -> Response {
    let response = match organizer {
        Ok(SignedIn(organizer)) => Json(SignedInOrganizer::from(&organizer)).into_response(),
        Err(refused) => refused,
    };
    action("read the current session", response)
}

#[utoipa::path(
    delete,
    path = "/api/session",
    responses((status = 204, description = "Session ended and its cookie removed"))
)]
async fn sign_out<S: Wiring>(Wired(state): Wired<S>, headers: HeaderMap) -> Response {
    action("sign out", end_session(&state, &headers).await)
}

async fn end_session<S: Wiring>(state: &S, headers: &HeaderMap) -> Response {
    let localhost_port = state.localhost_port();
    if let Some(secret) = session_secret(headers, localhost_port)
        && let Err(failure) =
            access_application::sign_out(&state.transactions(), &Tables, &state.secrets(), secret)
                .await
    {
        return failed(failure);
    }
    (
        StatusCode::NO_CONTENT,
        [(header::SET_COOKIE, session_cookie(localhost_port, "", 0))],
    )
        .into_response()
}
