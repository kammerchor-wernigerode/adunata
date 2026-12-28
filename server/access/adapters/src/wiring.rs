use std::net::IpAddr;

use access_application::{Clock, LimitPerAddress, Members, Secrets, SignInMail, WaitingSignInMail};
use sqlx::PgConnection;
use use_case::Transactions;

use crate::SignInLimiter;

pub trait Texts: Sync {
    fn text(&self, language: &str, id: &str, values: &[(&str, &str)]) -> String;
}

pub trait Wiring: Clone + Send + Sync + 'static {
    type Transactions: Transactions<Connection = PgConnection> + Send;
    type Members: Members<PgConnection> + Send;
    type Mails: SignInMail<PgConnection> + Send;
    type WaitingMails: WaitingSignInMail<PgConnection> + Send;
    type Secrets: Secrets + Send;
    type Clock: Clock + Send;

    fn transactions(&self) -> Self::Transactions;

    fn members(&self) -> Self::Members;

    fn mails(&self) -> Self::Mails;

    fn waiting_mails(&self) -> Self::WaitingMails;

    fn secrets(&self) -> Self::Secrets;

    fn clock(&self) -> Self::Clock;

    fn limit_per_address(&self) -> LimitPerAddress;

    fn limiter(&self) -> &SignInLimiter;

    fn trusts_proxy(&self, address: IpAddr) -> bool;

    fn localhost_port(&self) -> Option<u16>;
}
