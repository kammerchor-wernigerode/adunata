use std::error::Error;
use std::fmt;
use std::time::SystemTime;

use access_domain::{MemberId, OrganizerRole, Session, SignInLink};
use use_case::Failure;

use crate::AccessRecord;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Person {
    pub id: MemberId,
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    pub language: String,
    pub active: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Applicant {
    pub mail: String,
    pub first_name: String,
    pub last_name: String,
    pub language: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NotAdmitted(pub String);

impl fmt::Display for NotAdmitted {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.0)
    }
}

impl Error for NotAdmitted {}

pub trait Members<C>: Sync {
    fn person(
        &self,
        connection: &mut C,
        id: MemberId,
    ) -> impl Future<Output = Result<Option<Person>, Failure>> + Send;

    fn hold_person(
        &self,
        connection: &mut C,
        id: MemberId,
    ) -> impl Future<Output = Result<Option<Person>, Failure>> + Send;

    fn person_by_mail(
        &self,
        connection: &mut C,
        mail: &str,
    ) -> impl Future<Output = Result<Option<Person>, Failure>> + Send;

    fn active_among(
        &self,
        connection: &mut C,
        ids: &[MemberId],
    ) -> impl Future<Output = Result<Vec<MemberId>, Failure>> + Send;

    fn admit(
        &self,
        connection: &mut C,
        applicant: &Applicant,
    ) -> impl Future<Output = Result<Result<Person, NotAdmitted>, Failure>> + Send;
}

pub trait RoleRepository<C>: Sync {
    fn holders(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<MemberId>, Failure>> + Send;

    fn lock_holders(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<MemberId>, Failure>> + Send;

    fn holds_role(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<bool, Failure>> + Send;

    fn hold_role(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<bool, Failure>> + Send;

    fn store_role(
        &self,
        connection: &mut C,
        role: &OrganizerRole,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_role(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub trait RecordQueries<C>: Sync {
    fn record_of_member(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<AccessRecord, Failure>> + Send;
}

pub trait SignInLinkRepository<C>: Sync {
    fn insert_link(
        &self,
        connection: &mut C,
        link: &SignInLink,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn member_of_link(
        &self,
        connection: &mut C,
        secret_hash: &[u8],
    ) -> impl Future<Output = Result<Option<MemberId>, Failure>> + Send;

    fn load_link_for_change(
        &self,
        connection: &mut C,
        secret_hash: &[u8],
    ) -> impl Future<Output = Result<Option<SignInLink>, Failure>> + Send;

    fn store_link(
        &self,
        connection: &mut C,
        link: &SignInLink,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn links_created_after(
        &self,
        connection: &mut C,
        member: MemberId,
        instant: SystemTime,
    ) -> impl Future<Output = Result<Vec<SystemTime>, Failure>> + Send;

    fn lock_ended_links_of(
        &self,
        connection: &mut C,
        member: MemberId,
        now: SystemTime,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn count_unused_links_of(
        &self,
        connection: &mut C,
        member: MemberId,
        now: SystemTime,
    ) -> impl Future<Output = Result<usize, Failure>> + Send;

    fn delete_unused_links_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_links_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_used_and_ended_links(
        &self,
        connection: &mut C,
        now: SystemTime,
    ) -> impl Future<Output = Result<u64, Failure>> + Send;
}

pub trait SessionRepository<C>: Sync {
    fn insert_session(
        &self,
        connection: &mut C,
        session: &Session,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn session_and_role(
        &self,
        connection: &mut C,
        secret_hash: &[u8],
    ) -> impl Future<Output = Result<Option<(Session, bool)>, Failure>> + Send;

    fn delete_session(
        &self,
        connection: &mut C,
        secret_hash: &[u8],
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_sessions_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_ended_sessions(
        &self,
        connection: &mut C,
        now: SystemTime,
    ) -> impl Future<Output = Result<u64, Failure>> + Send;
}

pub trait SignInMail<C>: Sync {
    fn send(
        &self,
        connection: &mut C,
        person: &Person,
        secret: &str,
        link_ends_at: SystemTime,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub trait WaitingSignInMail<C>: Sync {
    fn withdraw(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

#[derive(Clone)]
pub struct Secret {
    pub text: String,
    pub hash: Vec<u8>,
}

pub trait Secrets: Sync {
    fn create(&self) -> Result<Secret, Failure>;

    fn hash(&self, secret: &str) -> Vec<u8>;
}

pub trait Clock: Sync {
    fn now(&self) -> SystemTime;
}
