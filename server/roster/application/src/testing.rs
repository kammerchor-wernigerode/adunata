#![allow(
    clippy::unused_async_trait_impl,
    reason = "mocks implement ports whose futures are ready at once"
)]

use roster_domain::{
    Language, MailAddress, Member, MemberDetails, MemberEvent, MemberId, PersonName, Section,
    SectionId, SectionName,
};
use use_case::testing::{Connection, Journal, Recorder, Transaction};
use use_case::{Failure, Transactions};

use crate::{
    LinksToOldAddress, MemberConflict, MemberEvents, MemberRepository, NameTaken, Refused,
    SectionRepository, SectionView, SupportedLanguages,
};

#[derive(Default)]
pub struct Ports {
    recorder: Recorder,
    sections: Vec<SectionView>,
    members: Vec<Member>,
    refusing: bool,
    links: usize,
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
        sheet_music_form: None,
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
            recorder: self.recorder.failing_at(step),
            ..self
        }
    }

    pub fn with_member(mut self, id: i64, active: bool) -> Self {
        self.members
            .push(Member::new(MemberId(id), details("Anna"), active));
        self
    }

    pub fn with_links(self, links: usize) -> Self {
        Self { links, ..self }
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
        self.recorder.journal()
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
        let announced = match event {
            MemberEvent::ContactChanged { member, mail, .. } => {
                format!("new contact {} of {}", mail.as_str(), member.0)
            }
            other => format!("{other:?}"),
        };
        connection.write(format!("announce {announced}")).map(Ok)
    }
}

impl LinksToOldAddress<Connection> for Ports {
    async fn count_of(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<usize, Failure> {
        connection.write(format!("count links of {}", member.0))?;
        Ok(self.links)
    }
}

impl SupportedLanguages for Ports {
    fn supports(&self, _: &Language) -> bool {
        !self.unsupported_language
    }
}
