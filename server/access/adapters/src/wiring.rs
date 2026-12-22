use std::convert::Infallible;
use std::net::IpAddr;

use access_application::{Clock, LimitPerAddress, Members, Secrets, SignInMail};
use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use sqlx::PgConnection;
use use_case::Transactions;

use crate::SignInLimiter;

pub trait Wiring: Clone + Send + Sync + 'static {
    type Transactions: Transactions<Connection = PgConnection> + Send;
    type Members: Members<PgConnection> + Send;
    type Mails: SignInMail<PgConnection> + Send;
    type Secrets: Secrets + Send;
    type Clock: Clock + Send;

    fn transactions(&self) -> Self::Transactions;

    fn members(&self) -> Self::Members;

    fn mails(&self) -> Self::Mails;

    fn secrets(&self) -> Self::Secrets;

    fn clock(&self) -> Self::Clock;

    fn limit_per_address(&self) -> LimitPerAddress;

    fn limiter(&self) -> &SignInLimiter;

    fn trusts_proxy(&self, address: IpAddr) -> bool;

    fn localhost_port(&self) -> Option<u16>;
}

pub struct Wired<S>(pub S);

impl<S: Wiring> FromRequestParts<S> for Wired<S> {
    type Rejection = Infallible;

    fn from_request_parts(
        _: &mut Parts,
        state: &S,
    ) -> impl Future<Output = Result<Self, Self::Rejection>> + Send {
        std::future::ready(Ok(Self(state.clone())))
    }
}
