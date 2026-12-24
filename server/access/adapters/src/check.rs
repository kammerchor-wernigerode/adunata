use access_application::{Organizer, check_session};
use axum::Extension;
use axum::extract::FromRequestParts;
use axum::http::StatusCode;
use axum::http::request::Parts;
use axum::response::{IntoResponse, Response};
use use_case::Failure;
use web::action;

use crate::cookie::session_secret;
use crate::{Tables, Wiring};

#[must_use]
pub fn failed(failure: Failure) -> Response {
    (StatusCode::INTERNAL_SERVER_ERROR, Extension(failure)).into_response()
}

#[expect(
    clippy::result_large_err,
    reason = "the web framework takes a rejection as a whole answer"
)]
pub async fn check<S: Wiring>(parts: &Parts, state: &S) -> Result<Organizer, Response> {
    let Some(secret) = session_secret(&parts.headers, state.localhost_port()) else {
        return Err(StatusCode::UNAUTHORIZED.into_response());
    };
    check_session(
        &state.transactions(),
        &Tables,
        &state.members(),
        &state.secrets(),
        &state.clock(),
        secret,
    )
    .await
    .map_err(|failure| action("check a session", failed(failure)))?
    .ok_or_else(|| StatusCode::UNAUTHORIZED.into_response())
}

pub struct SignedIn(pub Organizer);

impl<S: Wiring> FromRequestParts<S> for SignedIn {
    type Rejection = Response;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        check(parts, state).await.map(Self)
    }
}
