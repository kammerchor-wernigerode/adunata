use roster_domain::{
    Language, MailAddress, Member, MemberDetails, MemberEvent, MemberId, PersonName, SectionId,
    SheetMusicForm,
};
use use_case::{Failure, Transactions, finish};

use crate::{
    LinksToOldAddress, MemberConflict, MemberEvents, MemberOrder, MemberQueries, MemberRepository,
    OrganizerProof, Refused, SupportedLanguages,
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MemberView {
    pub id: MemberId,
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    pub language: String,
    pub active: bool,
    pub section: Option<SectionId>,
    pub sheet_music_form: Option<SheetMusicForm>,
}

impl From<&Member> for MemberView {
    fn from(member: &Member) -> Self {
        let details = member.details();
        Self {
            id: member.id(),
            first_name: details.first_name.as_str().to_owned(),
            last_name: details.last_name.as_str().to_owned(),
            mail: details.mail.as_str().to_owned(),
            language: details.language.as_str().to_owned(),
            active: member.is_active(),
            section: details.section,
            sheet_music_form: details.sheet_music_form,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum MemberRefusal {
    NotFound,
    MailTaken(String),
    UnknownSection,
    UnsupportedLanguage,
    Refused(Refused),
    LinksStop(usize),
}

impl From<MemberConflict> for MemberRefusal {
    fn from(conflict: MemberConflict) -> Self {
        match conflict {
            MemberConflict::MailTaken(stored) => Self::MailTaken(stored),
            MemberConflict::UnknownSection => Self::UnknownSection,
        }
    }
}

pub type MemberOutcome<T> = Result<Result<T, MemberRefusal>, Failure>;

pub async fn add_member<T, S, L>(
    transactions: &T,
    store: &S,
    languages: &L,
    organizer: &OrganizerProof,
    details: MemberDetails,
) -> MemberOutcome<MemberView>
where
    T: Transactions,
    S: MemberRepository<T::Connection>,
    L: SupportedLanguages,
{
    let mut transaction = transactions.begin().await?;
    let outcome = add_member_in(store, languages, &mut *transaction, organizer, details).await?;
    finish(transactions, transaction, outcome).await
}

pub async fn add_member_in<C: Send, R: MemberRepository<C>, L: SupportedLanguages>(
    members: &R,
    languages: &L,
    connection: &mut C,
    _: &OrganizerProof,
    details: MemberDetails,
) -> MemberOutcome<MemberView> {
    if !languages.supports(&details.language) {
        return Ok(Err(MemberRefusal::UnsupportedLanguage));
    }
    Ok(members
        .insert(connection, &details, true)
        .await?
        .map(|member| MemberView::from(&member))
        .map_err(MemberRefusal::from))
}

#[expect(
    clippy::too_many_arguments,
    reason = "the ports of the use case stay visible in its signature"
)]
pub async fn change_member<T, S, E, L>(
    transactions: &T,
    store: &S,
    events: &E,
    languages: &L,
    organizer: &OrganizerProof,
    id: MemberId,
    details: MemberDetails,
    active: bool,
    new_links: Option<bool>,
) -> MemberOutcome<MemberView>
where
    T: Transactions,
    S: MemberRepository<T::Connection>,
    E: MemberEvents<T::Connection> + LinksToOldAddress<T::Connection>,
    L: SupportedLanguages,
{
    let mut transaction = transactions.begin().await?;
    let outcome = change_member_in(
        store,
        events,
        languages,
        &mut *transaction,
        organizer,
        id,
        details,
        active,
        new_links,
    )
    .await?;
    finish(transactions, transaction, outcome).await
}

#[expect(
    clippy::too_many_arguments,
    reason = "the ports of the use case stay visible in its signature"
)]
pub async fn change_member_in<C, R, E, L>(
    members: &R,
    events: &E,
    languages: &L,
    connection: &mut C,
    _: &OrganizerProof,
    id: MemberId,
    details: MemberDetails,
    active: bool,
    new_links: Option<bool>,
) -> MemberOutcome<MemberView>
where
    C: Send,
    R: MemberRepository<C>,
    E: MemberEvents<C> + LinksToOldAddress<C>,
    L: SupportedLanguages,
{
    if !languages.supports(&details.language) {
        return Ok(Err(MemberRefusal::UnsupportedLanguage));
    }
    let Some(mut member) = members.load_for_change(connection, id).await? else {
        return Ok(Err(MemberRefusal::NotFound));
    };
    let revised = member.revise(details, new_links.unwrap_or(false));
    let mut returned = None;
    let mut left = None;
    if active {
        returned = member.reactivate();
    } else if let Some(event) = member.deactivate() {
        if let Err(refused) = events.announce(connection, event).await? {
            return Ok(Err(MemberRefusal::Refused(refused)));
        }
        left = Some(MemberEvent::BecameInactive(id));
    }
    if let Err(conflict) = members.store(connection, &member).await? {
        return Ok(Err(conflict.into()));
    }
    for event in returned.into_iter().chain(revised).chain(left) {
        if new_links.is_none() && matches!(event, MemberEvent::AddressChanged { .. }) {
            let count = events.count_of(connection, id).await?;
            if count > 0 {
                return Ok(Err(MemberRefusal::LinksStop(count)));
            }
        }
        if let Err(refused) = events.announce(connection, event).await? {
            return Ok(Err(MemberRefusal::Refused(refused)));
        }
    }
    Ok(Ok(MemberView::from(&member)))
}

pub async fn delete_member<T, S, E>(
    transactions: &T,
    store: &S,
    events: &E,
    organizer: &OrganizerProof,
    id: MemberId,
) -> MemberOutcome<()>
where
    T: Transactions,
    S: MemberRepository<T::Connection>,
    E: MemberEvents<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let outcome = delete_member_in(store, events, &mut *transaction, organizer, id).await?;
    finish(transactions, transaction, outcome).await
}

pub async fn delete_member_in<C: Send, R: MemberRepository<C>, E: MemberEvents<C>>(
    members: &R,
    events: &E,
    connection: &mut C,
    _: &OrganizerProof,
    id: MemberId,
) -> MemberOutcome<()> {
    let Some(member) = members.load_for_deletion(connection, id).await? else {
        return Ok(Err(MemberRefusal::NotFound));
    };
    if let Err(refused) = events.announce(connection, member.delete()).await? {
        return Ok(Err(MemberRefusal::Refused(refused)));
    }
    members.delete(connection, id).await?;
    Ok(Ok(()))
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Applicant {
    pub mail: MailAddress,
    pub first_name: PersonName,
    pub last_name: PersonName,
    pub language: Language,
}

pub async fn admit_member<T, S, E>(
    transactions: &T,
    store: &S,
    events: &E,
    applicant: Applicant,
) -> MemberOutcome<MemberView>
where
    T: Transactions,
    S: MemberRepository<T::Connection>,
    E: MemberEvents<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let outcome = admit_member_in(store, events, &mut *transaction, applicant).await?;
    finish(transactions, transaction, outcome).await
}

pub async fn admit_member_in<C: Send, R: MemberRepository<C>, E: MemberEvents<C>>(
    members: &R,
    events: &E,
    connection: &mut C,
    applicant: Applicant,
) -> MemberOutcome<MemberView> {
    if let Some(member) = members
        .load_for_change_by_mail(connection, &applicant.mail)
        .await?
    {
        return reactivate(members, events, connection, member).await;
    }
    let details = MemberDetails {
        first_name: applicant.first_name,
        last_name: applicant.last_name,
        mail: applicant.mail.clone(),
        language: applicant.language,
        section: None,
        sheet_music_form: None,
    };
    match members.insert(connection, &details, true).await? {
        Ok(member) => Ok(Ok(MemberView::from(&member))),
        Err(MemberConflict::MailTaken(_)) => {
            match members
                .load_for_change_by_mail(connection, &applicant.mail)
                .await?
            {
                Some(member) => reactivate(members, events, connection, member).await,
                None => Ok(Err(MemberRefusal::NotFound)),
            }
        }
        Err(conflict) => Ok(Err(conflict.into())),
    }
}

async fn reactivate<C: Send, R: MemberRepository<C>, E: MemberEvents<C>>(
    members: &R,
    events: &E,
    connection: &mut C,
    mut member: Member,
) -> MemberOutcome<MemberView> {
    let Some(event) = member.reactivate() else {
        return Ok(Ok(MemberView::from(&member)));
    };
    if let Err(conflict) = members.store(connection, &member).await? {
        return Ok(Err(conflict.into()));
    }
    if let Err(refused) = events.announce(connection, event).await? {
        return Ok(Err(MemberRefusal::Refused(refused)));
    }
    Ok(Ok(MemberView::from(&member)))
}

pub async fn all_members<T, S>(transactions: &T, store: &S) -> Result<Vec<MemberView>, Failure>
where
    T: Transactions,
    S: MemberQueries<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let members = all_members_in(store, &mut *transaction).await?;
    transactions.commit(transaction).await?;
    Ok(members)
}

pub async fn all_members_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
) -> Result<Vec<MemberView>, Failure> {
    queries.all_members(connection).await
}

pub async fn active_members_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
) -> Result<Vec<MemberView>, Failure> {
    queries.active_members(connection).await
}

pub async fn member_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
    id: MemberId,
) -> Result<Option<MemberView>, Failure> {
    Ok(queries
        .members_by_id(connection, &[id], MemberOrder::Identifier)
        .await?
        .pop())
}

pub async fn hold_member_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
    id: MemberId,
) -> Result<Option<MemberView>, Failure> {
    queries.hold_member(connection, id).await
}

pub async fn hold_members_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
    ids: &[MemberId],
) -> Result<Vec<MemberView>, Failure> {
    queries.hold_members(connection, ids).await
}

pub async fn members_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
    ids: &[MemberId],
    order: MemberOrder,
) -> Result<Vec<MemberView>, Failure> {
    queries.members_by_id(connection, ids, order).await
}

pub async fn hold_members_against_deletion_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
    ids: &[MemberId],
) -> Result<Vec<MemberId>, Failure> {
    queries.hold_members_against_deletion(connection, ids).await
}

pub async fn member_by_mail_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
    mail: &str,
) -> Result<Option<MemberView>, Failure> {
    queries.member_by_mail(connection, mail).await
}

pub async fn active_members<T, S>(transactions: &T, store: &S) -> Result<Vec<MemberView>, Failure>
where
    T: Transactions,
    S: MemberQueries<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let members = active_members_in(store, &mut *transaction).await?;
    transactions.commit(transaction).await?;
    Ok(members)
}

pub async fn member<T, S>(
    transactions: &T,
    store: &S,
    id: MemberId,
) -> Result<Option<MemberView>, Failure>
where
    T: Transactions,
    S: MemberQueries<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let member = member_in(store, &mut *transaction, id).await?;
    transactions.commit(transaction).await?;
    Ok(member)
}

pub async fn members<T, S>(
    transactions: &T,
    store: &S,
    ids: &[MemberId],
    order: MemberOrder,
) -> Result<Vec<MemberView>, Failure>
where
    T: Transactions,
    S: MemberQueries<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let members = members_in(store, &mut *transaction, ids, order).await?;
    transactions.commit(transaction).await?;
    Ok(members)
}

pub async fn member_by_mail<T, S>(
    transactions: &T,
    store: &S,
    mail: &str,
) -> Result<Option<MemberView>, Failure>
where
    T: Transactions,
    S: MemberQueries<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let member = member_by_mail_in(store, &mut *transaction, mail).await?;
    transactions.commit(transaction).await?;
    Ok(member)
}

#[cfg(test)]
mod tests {
    use roster_domain::{Language, MailAddress, MemberId, PersonName};

    use super::*;
    use crate::testing::{Ports, details};
    use use_case::testing::{Journal, run};

    fn proof() -> OrganizerProof {
        OrganizerProof::issued_by_access()
    }

    fn change(
        ports: &Ports,
        id: i64,
        details: MemberDetails,
        active: bool,
    ) -> MemberOutcome<MemberView> {
        change_with(ports, id, details, active, None)
    }

    fn change_with(
        ports: &Ports,
        id: i64,
        details: MemberDetails,
        active: bool,
        new_links: Option<bool>,
    ) -> MemberOutcome<MemberView> {
        run(change_member(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            MemberId(id),
            details,
            active,
            new_links,
        ))
    }

    #[test]
    fn a_new_member_is_stored_as_active() {
        let ports = Ports::default();
        let added = run(add_member(&ports, &ports, &ports, &proof(), details("Ben")))
            .unwrap()
            .unwrap();
        assert!(added.active);
        assert_eq!(
            ports.journal(),
            Journal::of(&["insert Ben active", "commit"])
        );
    }

    #[test]
    fn an_unsupported_language_stores_nothing() {
        let ports = Ports::default().without_language_support();
        let added = run(add_member(&ports, &ports, &ports, &proof(), details("Ben")));
        assert_eq!(added.unwrap(), Err(MemberRefusal::UnsupportedLanguage));
        assert_eq!(ports.journal(), Journal::default());
    }

    #[test]
    fn a_taken_mail_address_returns_the_stored_address() {
        let ports = Ports::default()
            .with_member(4, true)
            .with_member_conflict(MemberConflict::MailTaken("BEN@example.org".to_owned()));
        let added = run(add_member(&ports, &ports, &ports, &proof(), details("Ben")));
        assert_eq!(
            added.unwrap(),
            Err(MemberRefusal::MailTaken("BEN@example.org".to_owned()))
        );
        let changed = change(&ports, 4, details("Ben"), true);
        assert_eq!(
            changed.unwrap(),
            Err(MemberRefusal::MailTaken("BEN@example.org".to_owned()))
        );
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_deactivation_is_announced_before_the_member_is_stored() {
        let ports = Ports::default().with_member(4, true);
        let changed = change(&ports, 4, details("Clara"), false).unwrap().unwrap();
        assert!(!changed.active);
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load 4 for change",
                "announce AboutToBeDeactivated(MemberId(4))",
                "store 4 Clara inactive",
                "count links of 4",
                "announce AddressChanged { member: MemberId(4), new_links: false }",
                "announce new contact Clara@example.org of 4",
                "announce BecameInactive(MemberId(4))",
                "commit"
            ])
        );
    }

    #[test]
    fn an_inactive_member_who_stays_inactive_raises_nothing() {
        let ports = Ports::default().with_member(4, false);
        change(&ports, 4, details("Anna"), false).unwrap().unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&["load 4 for change", "store 4 Anna inactive", "commit"])
        );
    }

    #[test]
    fn a_new_contact_is_announced_after_the_return_that_locks_more_than_mails() {
        let ports = Ports::default().with_member(4, false);
        change(&ports, 4, details("Clara"), true).unwrap().unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load 4 for change",
                "store 4 Clara active",
                "announce BecameActive(MemberId(4))",
                "count links of 4",
                "announce AddressChanged { member: MemberId(4), new_links: false }",
                "announce new contact Clara@example.org of 4",
                "commit"
            ])
        );
    }

    #[test]
    fn links_that_stop_ask_for_a_decision_and_roll_the_change_back() {
        let ports = Ports::default().with_member(4, true).with_links(2);
        let changed = change(&ports, 4, details("Clara"), true);
        assert_eq!(changed.unwrap(), Err(MemberRefusal::LinksStop(2)));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load 4 for change",
                "store 4 Clara active",
                "count links of 4"
            ])
        );
    }

    #[test]
    fn a_decision_reaches_the_receivers_without_a_second_question() {
        for (new_links, announced) in [
            (
                true,
                "announce AddressChanged { member: MemberId(4), new_links: true }",
            ),
            (
                false,
                "announce AddressChanged { member: MemberId(4), new_links: false }",
            ),
        ] {
            let ports = Ports::default().with_member(4, true).with_links(2);
            change_with(&ports, 4, details("Clara"), true, Some(new_links))
                .unwrap()
                .unwrap();
            assert!(ports.journal().holds(announced));
            assert!(!ports.journal().holds("count links of 4"));
        }
    }

    #[test]
    fn a_change_without_a_new_address_never_asks_about_links() {
        let ports = Ports::default().with_member(4, true).with_links(2);
        let renamed = MemberDetails {
            last_name: PersonName::new("Berg").unwrap(),
            ..details("Anna")
        };
        assert!(change(&ports, 4, renamed, true).unwrap().is_ok());
    }

    #[test]
    fn a_return_is_announced_after_the_member_is_stored() {
        let ports = Ports::default().with_member(4, false);
        change(&ports, 4, details("Anna"), true).unwrap().unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load 4 for change",
                "store 4 Anna active",
                "announce BecameActive(MemberId(4))",
                "commit"
            ])
        );
    }

    #[test]
    fn a_change_that_keeps_the_state_announces_nothing() {
        let ports = Ports::default().with_member(4, true);
        change(&ports, 4, details("Anna"), true).unwrap().unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&["load 4 for change", "store 4 Anna active", "commit"])
        );
    }

    #[test]
    fn a_refused_deactivation_stores_nothing() {
        let ports = Ports::default().with_member(4, true).refusing_events();
        let changed = change(&ports, 4, details("Anna"), false);
        assert_eq!(
            changed.unwrap(),
            Err(MemberRefusal::Refused(Refused("last organizer")))
        );
        assert_eq!(ports.journal(), Journal::of(&["load 4 for change"]));
    }

    #[test]
    fn a_deletion_is_announced_before_the_member_is_deleted() {
        let ports = Ports::default().with_member(4, true);
        run(delete_member(&ports, &ports, &ports, &proof(), MemberId(4)))
            .unwrap()
            .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load 4 for deletion",
                "announce AboutToBeDeleted(MemberId(4))",
                "delete 4",
                "commit"
            ])
        );
    }

    #[test]
    fn a_refused_deletion_deletes_nothing() {
        let ports = Ports::default().with_member(4, true).refusing_events();
        let deleted = run(delete_member(&ports, &ports, &ports, &proof(), MemberId(4)));
        assert_eq!(
            deleted.unwrap(),
            Err(MemberRefusal::Refused(Refused("last organizer")))
        );
        assert_eq!(ports.journal(), Journal::of(&["load 4 for deletion"]));
    }

    #[test]
    fn an_unknown_member_is_not_found() {
        let ports = Ports::default();
        assert_eq!(
            change(&ports, 4, details("Anna"), true).unwrap(),
            Err(MemberRefusal::NotFound)
        );
        assert_eq!(
            run(delete_member(&ports, &ports, &ports, &proof(), MemberId(4))).unwrap(),
            Err(MemberRefusal::NotFound)
        );
    }

    fn applicant(first_name: &str) -> Applicant {
        Applicant {
            mail: MailAddress::new(&format!("{first_name}@example.org")).unwrap(),
            first_name: PersonName::new(first_name).unwrap(),
            last_name: PersonName::new("Bergmann").unwrap(),
            language: Language::new("en").unwrap(),
        }
    }

    #[test]
    fn admitting_an_unknown_address_creates_an_active_member() {
        let ports = Ports::default();
        run(admit_member(&ports, &ports, &ports, applicant("Ben")))
            .unwrap()
            .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load Ben@example.org for change",
                "insert Ben active",
                "commit"
            ])
        );
    }

    #[test]
    fn admitting_an_inactive_member_makes_the_member_active_again() {
        let ports = Ports::default().with_member(4, false);
        let admitted = run(admit_member(&ports, &ports, &ports, applicant("Anna")))
            .unwrap()
            .unwrap();
        assert_eq!(admitted.first_name, "Anna");
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load Anna@example.org for change",
                "store 4 Anna active",
                "announce BecameActive(MemberId(4))",
                "commit"
            ])
        );
    }

    #[test]
    fn admitting_an_active_member_changes_nothing() {
        let ports = Ports::default().with_member(4, true);
        run(admit_member(&ports, &ports, &ports, applicant("Anna")))
            .unwrap()
            .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&["load Anna@example.org for change", "commit"])
        );
    }
}
