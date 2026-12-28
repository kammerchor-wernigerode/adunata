use axum::Extension;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use participation_application::{Instance, Suppliers};
use sqlx::PgConnection;
use use_case::{Failure, Transactions};

use crate::{OrganizerCheck, Snapshots, Texts};

pub trait Wiring: OrganizerCheck + Clone + 'static {
    type Transactions: Transactions<Connection = PgConnection> + Send;
    type Suppliers: Suppliers<PgConnection> + Send;
    type Instance: Instance + Send;
    type Texts: Texts + Send;

    fn transactions(&self) -> Self::Transactions;

    fn snapshots(&self) -> Snapshots;

    fn suppliers(&self) -> Self::Suppliers;

    fn instance(&self) -> Self::Instance;

    fn texts(&self) -> Self::Texts;

    fn time_zone(&self) -> String;
}

pub fn failed(failure: Failure) -> Response {
    (StatusCode::INTERNAL_SERVER_ERROR, Extension(failure)).into_response()
}

pub fn answered<T, R>(
    outcome: Result<Result<T, R>, Failure>,
    refused: impl FnOnce(R) -> Response,
    done: impl FnOnce(T) -> Response,
) -> Response {
    match outcome {
        Ok(Ok(value)) => done(value),
        Ok(Err(refusal)) => refused(refusal),
        Err(failure) => failed(failure),
    }
}

pub fn found<T>(outcome: Result<Option<T>, Failure>, done: impl FnOnce(T) -> Response) -> Response {
    match outcome {
        Ok(Some(value)) => done(value),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(failure) => failed(failure),
    }
}
