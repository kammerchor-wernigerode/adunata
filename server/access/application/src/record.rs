use std::time::SystemTime;

use access_domain::MemberId;
use use_case::Failure;

use crate::{Organizer, RecordQueries};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SignInLinkRecord {
    pub created_at: SystemTime,
    pub ends_at: SystemTime,
    pub used_at: Option<SystemTime>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AccessRecord {
    pub holds_role: bool,
    pub sign_in_links: Vec<SignInLinkRecord>,
    pub ends_of_sessions: Vec<SystemTime>,
}

pub async fn record_of_member_in<C: Send, Q: RecordQueries<C>>(
    queries: &Q,
    connection: &mut C,
    _: &Organizer,
    member: MemberId,
) -> Result<AccessRecord, Failure> {
    queries.record_of_member(connection, member).await
}
