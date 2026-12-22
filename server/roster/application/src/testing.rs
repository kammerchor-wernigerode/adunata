#![allow(
    clippy::unused_async_trait_impl,
    reason = "mocks implement ports whose futures are ready at once"
)]

use std::ops::{Deref, DerefMut};
use std::pin::pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};

use roster_domain::{
    Language, MailAddress, Member, MemberDetails, MemberEvent, MemberId, PersonName, Section,
    SectionId, SectionName,
};

use crate::{
    Failure, MemberConflict, MemberEvents, MemberRepository, NameTaken, Refused, SectionRepository,
    SectionView, SupportedLanguages, Transactions,
};

pub fn run<F: Future>(future: F) -> F::Output {
    let mut future = pin!(future);
    let mut context = Context::from_waker(Waker::noop());
    loop {
        if let Poll::Ready(output) = future.as_mut().poll(&mut context) {
            return output;
        }
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Journal(Vec<String>);

impl Journal {
    pub fn of(steps: &[&str]) -> Self {
        Self(steps.iter().map(|step| (*step).to_owned()).collect())
    }

    pub fn holds(&self, step: &str) -> bool {
        self.0.iter().any(|written| written == step)
    }
}

#[derive(Debug)]
pub struct StepFailed(String);

impl std::fmt::Display for StepFailed {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(formatter, "{} failed", self.0)
    }
}

impl std::error::Error for StepFailed {}

pub struct Connection {
    journal: Arc<Mutex<Journal>>,
    failing: Option<String>,
}

impl Connection {
    fn write(&mut self, step: String) -> Result<(), Failure> {
        if self.failing.as_ref() == Some(&step) {
            return Err(Failure::new(StepFailed(step)));
        }
        self.journal.lock().unwrap().0.push(step);
        Ok(())
    }
}

pub struct Transaction(Connection);

impl Deref for Transaction {
    type Target = Connection;

    fn deref(&self) -> &Connection {
        &self.0
    }
}

impl DerefMut for Transaction {
    fn deref_mut(&mut self) -> &mut Connection {
        &mut self.0
    }
}

#[derive(Default)]
pub struct Ports {
    journal: Arc<Mutex<Journal>>,
    failing: Option<String>,
    sections: Vec<SectionView>,
    members: Vec<Member>,
    refusing: bool,
    member_conflict: Option<MemberConflict>,
    name_taken: Option<String>,
    unsupported_language: bool,
}

pub fn details(first_name: &str) -> MemberDetails {
    MemberDetails {
        first_name: PersonName::new(first_name).unwrap(),
        last_name: PersonName::new("Bergmann").unwrap(),
        mail: MailAddress::new(&format!("{first_name}@example.org")).unwrap(),
        language: Language::new("de").unwrap(),
        section: None,
    }
}

impl Ports {
    pub fn with_sections(sections: Vec<SectionView>) -> Self {
        Self {
            sections,
            ..Self::default()
        }
    }

    pub fn failing_at(self, step: &str) -> Self {
        Self {
            failing: Some(step.to_owned()),
            ..self
        }
    }

    pub fn with_member(mut self, id: i64, active: bool) -> Self {
        self.members
            .push(Member::new(MemberId(id), details("Anna"), active));
        self
    }

    pub fn refusing_events(self) -> Self {
        Self {
            refusing: true,
            ..self
        }
    }

    pub fn with_member_conflict(self, conflict: MemberConflict) -> Self {
        Self {
            member_conflict: Some(conflict),
            ..self
        }
    }

    pub fn with_name_taken(self, stored: &str) -> Self {
        Self {
            name_taken: Some(stored.to_owned()),
            ..self
        }
    }

    pub fn without_language_support(self) -> Self {
        Self {
            unsupported_language: true,
            ..self
        }
    }

    fn member(&self, id: MemberId) -> Option<Member> {
        self.members
            .iter()
            .find(|member| member.id() == id)
            .cloned()
    }

    pub fn journal(&self) -> Journal {
        self.journal.lock().unwrap().clone()
    }
}

impl Transactions for Ports {
    type Connection = Connection;
    type Transaction = Transaction;

    async fn begin(&self) -> Result<Transaction, Failure> {
        Ok(Transaction(Connection {
            journal: Arc::clone(&self.journal),
            failing: self.failing.clone(),
        }))
    }

    async fn commit(&self, mut transaction: Transaction) -> Result<(), Failure> {
        transaction.write("commit".to_owned())
    }
}

impl SectionRepository<Connection> for Ports {
    async fn lock_order(&self, connection: &mut Connection) -> Result<(), Failure> {
        connection.write("lock order".to_owned())
    }

    async fn ordered(&self, connection: &mut Connection) -> Result<Vec<SectionView>, Failure> {
        connection.write("read order".to_owned())?;
        Ok(self.sections.clone())
    }

    async fn swap_positions(
        &self,
        connection: &mut Connection,
        first: SectionId,
        second: SectionId,
    ) -> Result<(), Failure> {
        connection.write(format!("swap {} and {}", first.0, second.0))
    }

    async fn insert_last(
        &self,
        connection: &mut Connection,
        name: &SectionName,
    ) -> Result<Result<Section, NameTaken>, Failure> {
        if let Some(stored) = &self.name_taken {
            return Ok(Err(NameTaken(stored.clone())));
        }
        connection.write(format!("insert section {}", name.as_str()))?;
        Ok(Ok(Section {
            id: SectionId(5),
            name: name.clone(),
        }))
    }

    async fn rename(
        &self,
        connection: &mut Connection,
        section: &Section,
    ) -> Result<Result<bool, NameTaken>, Failure> {
        if let Some(stored) = &self.name_taken {
            return Ok(Err(NameTaken(stored.clone())));
        }
        connection.write(format!(
            "rename {} to {}",
            section.id.0,
            section.name.as_str()
        ))?;
        Ok(Ok(self.sections.iter().any(|known| known.id == section.id)))
    }

    async fn lock_for_deletion(
        &self,
        connection: &mut Connection,
        id: SectionId,
    ) -> Result<bool, Failure> {
        connection.write(format!("lock section {}", id.0))?;
        Ok(self.sections.iter().any(|known| known.id == id))
    }

    async fn delete(&self, connection: &mut Connection, id: SectionId) -> Result<(), Failure> {
        connection.write(format!("delete section {}", id.0))
    }
}

fn active(active: bool) -> &'static str {
    if active { "active" } else { "inactive" }
}

impl MemberRepository<Connection> for Ports {
    async fn insert(
        &self,
        connection: &mut Connection,
        details: &MemberDetails,
        active: bool,
    ) -> Result<Result<Member, MemberConflict>, Failure> {
        if let Some(conflict) = &self.member_conflict {
            return Ok(Err(conflict.clone()));
        }
        connection.write(format!(
            "insert {} {}",
            details.first_name.as_str(),
            self::active(active)
        ))?;
        Ok(Ok(Member::new(MemberId(99), details.clone(), active)))
    }

    async fn load_for_change(
        &self,
        connection: &mut Connection,
        id: MemberId,
    ) -> Result<Option<Member>, Failure> {
        connection.write(format!("load {} for change", id.0))?;
        Ok(self.member(id))
    }

    async fn load_for_change_by_mail(
        &self,
        connection: &mut Connection,
        mail: &MailAddress,
    ) -> Result<Option<Member>, Failure> {
        connection.write(format!("load {} for change", mail.as_str()))?;
        Ok(self
            .members
            .iter()
            .find(|member| member.details().mail == *mail)
            .cloned())
    }

    async fn load_for_deletion(
        &self,
        connection: &mut Connection,
        id: MemberId,
    ) -> Result<Option<Member>, Failure> {
        connection.write(format!("load {} for deletion", id.0))?;
        Ok(self.member(id))
    }

    async fn store(
        &self,
        connection: &mut Connection,
        member: &Member,
    ) -> Result<Result<(), MemberConflict>, Failure> {
        if let Some(conflict) = &self.member_conflict {
            return Ok(Err(conflict.clone()));
        }
        connection
            .write(format!(
                "store {} {} {}",
                member.id().0,
                member.details().first_name.as_str(),
                active(member.is_active())
            ))
            .map(Ok)
    }

    async fn delete(&self, connection: &mut Connection, id: MemberId) -> Result<(), Failure> {
        connection.write(format!("delete {}", id.0))
    }

    async fn assign_section(
        &self,
        connection: &mut Connection,
        section: SectionId,
        joining: &[MemberId],
        leaving: &[MemberId],
    ) -> Result<(), Failure> {
        let ids = |ids: &[MemberId]| {
            ids.iter()
                .map(|id| id.0.to_string())
                .collect::<Vec<_>>()
                .join(",")
        };
        connection.write(format!(
            "assign {} joining {} leaving {}",
            section.0,
            ids(joining),
            ids(leaving)
        ))
    }

    async fn lock_in_section(
        &self,
        connection: &mut Connection,
        section: SectionId,
    ) -> Result<(), Failure> {
        connection.write(format!("lock members of {}", section.0))
    }
}

impl MemberEvents<Connection> for Ports {
    async fn announce(
        &self,
        connection: &mut Connection,
        event: MemberEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        if self.refusing {
            return Ok(Err(Refused("last organizer")));
        }
        connection.write(format!("announce {event:?}")).map(Ok)
    }
}

impl SupportedLanguages for Ports {
    fn supports(&self, _: &Language) -> bool {
        !self.unsupported_language
    }
}
