#![allow(
    clippy::unused_async_trait_impl,
    reason = "mocks implement ports whose futures are ready at once"
)]

use std::collections::BTreeSet;
use std::sync::Mutex;
use std::time::{Duration, SystemTime};

use access_domain::{MemberId, OrganizerRole, Session, SignInLink};
use use_case::testing::{Connection, Journal, Recorder, Transaction};
use use_case::{Failure, Transactions};

use crate::{
    Applicant, Clock, Members, NotAdmitted, Person, RoleRepository, Secret, Secrets,
    SessionRepository, SignInLinkRepository, SignInMail, WaitingSignInMail,
};

pub const MOMENT: Duration = Duration::from_millis(1);
pub const HOUR: Duration = Duration::from_hours(1);
pub const DAY: Duration = Duration::from_hours(24);

pub fn right_before(duration: Duration) -> Duration {
    duration.saturating_sub(MOMENT)
}

pub fn address_of(member: i64) -> String {
    format!("member-{member}@example.org")
}

pub fn applicant(mail: &str) -> Applicant {
    Applicant {
        mail: mail.to_owned(),
        first_name: "Ada".to_owned(),
        last_name: "Lovelace".to_owned(),
        language: "en".to_owned(),
    }
}

fn person(id: i64, mail: &str, active: bool) -> Person {
    Person {
        id: MemberId(id),
        first_name: "Ada".to_owned(),
        last_name: "Lovelace".to_owned(),
        mail: mail.to_owned(),
        language: "en".to_owned(),
        active,
    }
}

fn hash_of(secret: &str) -> Vec<u8> {
    secret.as_bytes().to_vec()
}

#[derive(Default)]
struct Stored {
    members: Vec<Person>,
    roles: BTreeSet<MemberId>,
    links: Vec<SignInLink>,
    sessions: Vec<Session>,
    secrets: usize,
    link_ends_in_mails: Vec<SystemTime>,
}

pub struct Ports {
    recorder: Recorder,
    now: SystemTime,
    stored: Mutex<Stored>,
}

impl Default for Ports {
    fn default() -> Self {
        Self {
            recorder: Recorder::default(),
            now: SystemTime::UNIX_EPOCH + DAY * 20_000,
            stored: Mutex::default(),
        }
    }
}

impl Ports {
    pub fn with_organizer(id: i64) -> Self {
        Self::default().with_member(id, true).with_role(id)
    }

    pub fn with_member(self, id: i64, active: bool) -> Self {
        let member = person(id, &address_of(id), active);
        self.stored.lock().unwrap().members.push(member);
        self
    }

    pub fn with_role(self, id: i64) -> Self {
        self.stored.lock().unwrap().roles.insert(MemberId(id));
        self
    }

    pub fn with_link(self, id: i64, secret: &str) -> Self {
        let link = SignInLink::issued(MemberId(id), hash_of(secret), self.now);
        self.stored.lock().unwrap().links.push(link);
        self
    }

    pub fn with_used_link(self, id: i64, secret: &str) -> Self {
        let mut link = SignInLink::issued(MemberId(id), hash_of(secret), self.now);
        assert!(link.redeem(self.now));
        self.stored.lock().unwrap().links.push(link);
        self
    }

    pub fn with_session(self, id: i64, secret: &str) -> Self {
        let session = Session::started(MemberId(id), hash_of(secret), self.now);
        self.stored.lock().unwrap().sessions.push(session);
        self
    }

    pub fn later(self, duration: Duration) -> Self {
        Self {
            now: self.now + duration,
            ..self
        }
    }

    pub fn failing_at(self, step: &str) -> Self {
        Self {
            recorder: self.recorder.failing_at(step),
            ..self
        }
    }

    pub fn transaction(&self) -> Transaction {
        self.recorder.begin()
    }

    pub fn journal(&self) -> Journal {
        self.recorder.journal()
    }

    pub fn holders(&self) -> Vec<i64> {
        let stored = self.stored.lock().unwrap();
        stored.roles.iter().map(|holder| holder.0).collect()
    }

    pub fn links_of(&self, id: i64) -> usize {
        let stored = self.stored.lock().unwrap();
        let of_member = |link: &&SignInLink| link.member() == MemberId(id);
        stored.links.iter().filter(of_member).count()
    }

    pub fn link_secrets(&self) -> Vec<String> {
        let stored = self.stored.lock().unwrap();
        stored
            .links
            .iter()
            .map(|link| String::from_utf8(link.secret_hash().to_vec()).unwrap())
            .collect()
    }

    pub fn link_ends(&self) -> Vec<SystemTime> {
        let stored = self.stored.lock().unwrap();
        stored.links.iter().map(SignInLink::ends_at).collect()
    }

    pub fn link_ends_in_mails(&self) -> Vec<SystemTime> {
        self.stored.lock().unwrap().link_ends_in_mails.clone()
    }

    pub fn sessions_of(&self, id: i64) -> usize {
        let stored = self.stored.lock().unwrap();
        let of_member = |session: &&Session| session.member() == MemberId(id);
        stored.sessions.iter().filter(of_member).count()
    }

    fn find(&self, matches: impl Fn(&Person) -> bool) -> Option<Person> {
        let stored = self.stored.lock().unwrap();
        stored
            .members
            .iter()
            .find(|member| matches(member))
            .cloned()
    }
}

impl Transactions for Ports {
    type Connection = Connection;
    type Transaction = Transaction;

    async fn begin(&self) -> Result<Transaction, Failure> {
        Ok(self.recorder.begin())
    }

    async fn commit(&self, mut transaction: Transaction) -> Result<(), Failure> {
        transaction.write("commit".to_owned())
    }
}

impl Members<Connection> for Ports {
    async fn person(&self, _: &mut Connection, id: MemberId) -> Result<Option<Person>, Failure> {
        Ok(self.find(|member| member.id == id))
    }

    async fn hold_person(
        &self,
        connection: &mut Connection,
        id: MemberId,
    ) -> Result<Option<Person>, Failure> {
        connection.write(format!("hold {}", id.0))?;
        Ok(self.find(|member| member.id == id))
    }

    async fn person_by_mail(
        &self,
        _: &mut Connection,
        mail: &str,
    ) -> Result<Option<Person>, Failure> {
        Ok(self.find(|member| member.mail == mail))
    }

    async fn active_among(
        &self,
        _: &mut Connection,
        ids: &[MemberId],
    ) -> Result<Vec<MemberId>, Failure> {
        let stored = self.stored.lock().unwrap();
        Ok(stored
            .members
            .iter()
            .filter(|member| member.active && ids.contains(&member.id))
            .map(|member| member.id)
            .collect())
    }

    async fn admit(
        &self,
        connection: &mut Connection,
        applicant: &Applicant,
    ) -> Result<Result<Person, NotAdmitted>, Failure> {
        if !applicant.mail.contains('@') {
            return Ok(Err(NotAdmitted("invalid mail".to_owned())));
        }
        if let Some(member) = self.find(|member| member.mail == applicant.mail) {
            connection.write(format!("reactivate {}", member.id.0))?;
            return Ok(Ok(Person {
                active: true,
                ..member
            }));
        }
        connection.write(format!("insert {} as 100", applicant.mail))?;
        Ok(Ok(person(100, &applicant.mail, true)))
    }
}

impl RoleRepository<Connection> for Ports {
    async fn holders(&self, _: &mut Connection) -> Result<Vec<MemberId>, Failure> {
        Ok(self.stored.lock().unwrap().roles.iter().copied().collect())
    }

    async fn lock_holders(&self, connection: &mut Connection) -> Result<Vec<MemberId>, Failure> {
        connection.write("lock holders".to_owned())?;
        Ok(self.stored.lock().unwrap().roles.iter().copied().collect())
    }

    async fn holds_role(&self, _: &mut Connection, member: MemberId) -> Result<bool, Failure> {
        Ok(self.stored.lock().unwrap().roles.contains(&member))
    }

    async fn hold_role(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<bool, Failure> {
        connection.write(format!("hold role of {}", member.0))?;
        Ok(self.stored.lock().unwrap().roles.contains(&member))
    }

    async fn store_role(
        &self,
        connection: &mut Connection,
        role: &OrganizerRole,
    ) -> Result<(), Failure> {
        connection.write(format!("store role of {}", role.member().0))?;
        self.stored.lock().unwrap().roles.insert(role.member());
        Ok(())
    }

    async fn delete_role(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<(), Failure> {
        connection.write(format!("delete role of {}", member.0))?;
        self.stored.lock().unwrap().roles.remove(&member);
        Ok(())
    }
}

impl SignInLinkRepository<Connection> for Ports {
    async fn insert_link(
        &self,
        connection: &mut Connection,
        link: &SignInLink,
    ) -> Result<(), Failure> {
        connection.write(format!("insert link of {}", link.member().0))?;
        self.stored.lock().unwrap().links.push(link.clone());
        Ok(())
    }

    async fn member_of_link(
        &self,
        _: &mut Connection,
        secret_hash: &[u8],
    ) -> Result<Option<MemberId>, Failure> {
        let stored = self.stored.lock().unwrap();
        Ok(stored
            .links
            .iter()
            .find(|link| link.secret_hash() == secret_hash)
            .map(SignInLink::member))
    }

    async fn load_link_for_change(
        &self,
        _: &mut Connection,
        secret_hash: &[u8],
    ) -> Result<Option<SignInLink>, Failure> {
        let stored = self.stored.lock().unwrap();
        Ok(stored
            .links
            .iter()
            .find(|link| link.secret_hash() == secret_hash)
            .cloned())
    }

    async fn store_link(
        &self,
        connection: &mut Connection,
        link: &SignInLink,
    ) -> Result<(), Failure> {
        let state = if link.used_at().is_some() {
            "used"
        } else {
            "unused"
        };
        connection.write(format!("store {state} link of {}", link.member().0))?;
        let mut stored = self.stored.lock().unwrap();
        stored
            .links
            .retain(|other| other.secret_hash() != link.secret_hash());
        stored.links.push(link.clone());
        Ok(())
    }

    async fn links_created_after(
        &self,
        _: &mut Connection,
        member: MemberId,
        instant: SystemTime,
    ) -> Result<Vec<SystemTime>, Failure> {
        let stored = self.stored.lock().unwrap();
        Ok(stored
            .links
            .iter()
            .filter(|link| link.member() == member && link.created_at() > instant)
            .map(SignInLink::created_at)
            .collect())
    }

    async fn lock_ended_links_of(
        &self,
        connection: &mut Connection,
        member: MemberId,
        _: SystemTime,
    ) -> Result<(), Failure> {
        connection.write(format!("lock ended links of {}", member.0))
    }

    async fn count_unused_links_of(
        &self,
        _: &mut Connection,
        member: MemberId,
        now: SystemTime,
    ) -> Result<usize, Failure> {
        let stored = self.stored.lock().unwrap();
        let unused = stored
            .links
            .iter()
            .filter(|link| link.member() == member && link.used_at().is_none())
            .filter(|link| link.ends_at() > now);
        Ok(unused.count())
    }

    async fn delete_unused_links_of(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<(), Failure> {
        connection.write(format!("delete unused links of {}", member.0))?;
        let mut stored = self.stored.lock().unwrap();
        stored
            .links
            .retain(|link| link.member() != member || link.used_at().is_some());
        Ok(())
    }

    async fn delete_links_of(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<(), Failure> {
        connection.write(format!("delete links of {}", member.0))?;
        let mut stored = self.stored.lock().unwrap();
        stored.links.retain(|link| link.member() != member);
        Ok(())
    }

    async fn delete_used_and_ended_links(
        &self,
        connection: &mut Connection,
        now: SystemTime,
    ) -> Result<u64, Failure> {
        connection.write("delete used and ended links".to_owned())?;
        let mut stored = self.stored.lock().unwrap();
        let before = stored.links.len();
        stored
            .links
            .retain(|link| link.used_at().is_none() && link.ends_at() > now);
        Ok((before - stored.links.len()) as u64)
    }
}

impl SessionRepository<Connection> for Ports {
    async fn insert_session(
        &self,
        connection: &mut Connection,
        session: &Session,
    ) -> Result<(), Failure> {
        connection.write(format!("insert session of {}", session.member().0))?;
        self.stored.lock().unwrap().sessions.push(session.clone());
        Ok(())
    }

    async fn session_and_role(
        &self,
        _: &mut Connection,
        secret_hash: &[u8],
    ) -> Result<Option<(Session, bool)>, Failure> {
        let stored = self.stored.lock().unwrap();
        Ok(stored
            .sessions
            .iter()
            .find(|session| session.secret_hash() == secret_hash)
            .map(|session| (session.clone(), stored.roles.contains(&session.member()))))
    }

    async fn delete_session(
        &self,
        connection: &mut Connection,
        secret_hash: &[u8],
    ) -> Result<(), Failure> {
        connection.write("delete session".to_owned())?;
        let mut stored = self.stored.lock().unwrap();
        stored
            .sessions
            .retain(|session| session.secret_hash() != secret_hash);
        Ok(())
    }

    async fn delete_sessions_of(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<(), Failure> {
        connection.write(format!("delete sessions of {}", member.0))?;
        let mut stored = self.stored.lock().unwrap();
        stored.sessions.retain(|session| session.member() != member);
        Ok(())
    }

    async fn delete_ended_sessions(
        &self,
        connection: &mut Connection,
        now: SystemTime,
    ) -> Result<u64, Failure> {
        connection.write("delete ended sessions".to_owned())?;
        let mut stored = self.stored.lock().unwrap();
        let before = stored.sessions.len();
        stored.sessions.retain(|session| session.counts(now));
        Ok((before - stored.sessions.len()) as u64)
    }
}

impl SignInMail<Connection> for Ports {
    async fn send(
        &self,
        connection: &mut Connection,
        person: &Person,
        secret: &str,
        link_ends_at: SystemTime,
    ) -> Result<(), Failure> {
        connection.write(format!("send {secret} to {}", person.id.0))?;
        let mut stored = self.stored.lock().unwrap();
        stored.link_ends_in_mails.push(link_ends_at);
        Ok(())
    }
}

impl WaitingSignInMail<Connection> for Ports {
    async fn withdraw(&self, connection: &mut Connection, member: MemberId) -> Result<(), Failure> {
        connection.write(format!("withdraw sign-in mail of {}", member.0))
    }
}

impl Secrets for Ports {
    fn create(&self) -> Result<Secret, Failure> {
        let mut stored = self.stored.lock().unwrap();
        stored.secrets += 1;
        let text = format!("secret-{}", stored.secrets);
        Ok(Secret {
            hash: hash_of(&text),
            text,
        })
    }

    fn hash(&self, secret: &str) -> Vec<u8> {
        hash_of(secret)
    }
}

impl Clock for Ports {
    fn now(&self) -> SystemTime {
        self.now
    }
}
