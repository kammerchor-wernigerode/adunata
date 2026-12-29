use axum::Extension;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use planning_application::{ChangeMails, Clock, PlanningEvents, TimeZones};
use sqlx::PgConnection;
use use_case::{Failure, Transactions};

use crate::OrganizerCheck;

pub trait Wiring: OrganizerCheck + Clone + 'static {
    type Transactions: Transactions<Connection = PgConnection> + Send;
    type Clock: Clock + TimeZones + Send;
    type Events: PlanningEvents<PgConnection> + ChangeMails<PgConnection> + Send;

    fn transactions(&self) -> Self::Transactions;

    fn clock(&self) -> Self::Clock;

    fn events(&self, clock: &Self::Clock) -> Self::Events;
}

pub fn failed(failure: Failure) -> Response {
    (StatusCode::INTERNAL_SERVER_ERROR, Extension(failure)).into_response()
}
