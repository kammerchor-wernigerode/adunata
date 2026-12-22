use roster_domain::{
    Direction, MemberId, Section, SectionId, SectionName, membership_change, swap_partner,
};
use use_case::{Failure, Transactions, finish};

use crate::{MemberRepository, NameTaken, OrganizerProof, SectionRepository};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SectionView {
    pub id: SectionId,
    pub name: String,
}

impl From<&Section> for SectionView {
    fn from(section: &Section) -> Self {
        Self {
            id: section.id,
            name: section.name.as_str().to_owned(),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SectionRefusal {
    NotFound,
    NameTaken(String),
}

impl From<NameTaken> for SectionRefusal {
    fn from(NameTaken(stored): NameTaken) -> Self {
        Self::NameTaken(stored)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SectionChange {
    pub name: SectionName,
    pub joining: Vec<MemberId>,
    pub leaving: Vec<MemberId>,
}

pub type SectionOutcome<T> = Result<Result<T, SectionRefusal>, Failure>;

pub async fn sections<T, S>(transactions: &T, store: &S) -> Result<Vec<SectionView>, Failure>
where
    T: Transactions,
    S: SectionRepository<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let order = sections_in(store, &mut *transaction).await?;
    transactions.commit(transaction).await?;
    Ok(order)
}

pub async fn sections_in<C: Send, R: SectionRepository<C>>(
    sections: &R,
    connection: &mut C,
) -> Result<Vec<SectionView>, Failure> {
    sections.ordered(connection).await
}

pub async fn add_section<T, S>(
    transactions: &T,
    store: &S,
    organizer: &OrganizerProof,
    change: SectionChange,
) -> SectionOutcome<SectionView>
where
    T: Transactions,
    S: SectionRepository<T::Connection> + MemberRepository<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let outcome = add_section_in(store, &mut *transaction, organizer, change).await?;
    finish(transactions, transaction, outcome).await
}

pub async fn add_section_in<C, R>(
    store: &R,
    connection: &mut C,
    _: &OrganizerProof,
    change: SectionChange,
) -> SectionOutcome<SectionView>
where
    C: Send,
    R: SectionRepository<C> + MemberRepository<C>,
{
    store.lock_order(connection).await?;
    let section = match store.insert_last(connection, &change.name).await? {
        Ok(section) => section,
        Err(taken) => return Ok(Err(taken.into())),
    };
    assign(store, connection, section.id, &change).await?;
    Ok(Ok(SectionView::from(&section)))
}

pub async fn change_section<T, S>(
    transactions: &T,
    store: &S,
    organizer: &OrganizerProof,
    id: SectionId,
    change: SectionChange,
) -> SectionOutcome<SectionView>
where
    T: Transactions,
    S: SectionRepository<T::Connection> + MemberRepository<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let outcome = change_section_in(store, &mut *transaction, organizer, id, change).await?;
    finish(transactions, transaction, outcome).await
}

pub async fn change_section_in<C, R>(
    store: &R,
    connection: &mut C,
    _: &OrganizerProof,
    id: SectionId,
    change: SectionChange,
) -> SectionOutcome<SectionView>
where
    C: Send,
    R: SectionRepository<C> + MemberRepository<C>,
{
    let section = Section {
        id,
        name: change.name.clone(),
    };
    match SectionRepository::rename(store, connection, &section).await? {
        Ok(true) => {}
        Ok(false) => return Ok(Err(SectionRefusal::NotFound)),
        Err(taken) => return Ok(Err(taken.into())),
    }
    assign(store, connection, id, &change).await?;
    Ok(Ok(SectionView::from(&section)))
}

async fn assign<C: Send, R: MemberRepository<C>>(
    members: &R,
    connection: &mut C,
    section: SectionId,
    change: &SectionChange,
) -> Result<(), Failure> {
    let (joining, leaving) = membership_change(&change.joining, &change.leaving);
    if joining.is_empty() && leaving.is_empty() {
        return Ok(());
    }
    members
        .assign_section(connection, section, &joining, &leaving)
        .await
}

pub async fn delete_section<T, S>(
    transactions: &T,
    store: &S,
    organizer: &OrganizerProof,
    id: SectionId,
) -> SectionOutcome<()>
where
    T: Transactions,
    S: SectionRepository<T::Connection> + MemberRepository<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let outcome = delete_section_in(store, &mut *transaction, organizer, id).await?;
    finish(transactions, transaction, outcome).await
}

pub async fn delete_section_in<C, R>(
    store: &R,
    connection: &mut C,
    _: &OrganizerProof,
    id: SectionId,
) -> SectionOutcome<()>
where
    C: Send,
    R: SectionRepository<C> + MemberRepository<C>,
{
    store.lock_order(connection).await?;
    if !store.lock_for_deletion(connection, id).await? {
        return Ok(Err(SectionRefusal::NotFound));
    }
    store.lock_in_section(connection, id).await?;
    SectionRepository::delete(store, connection, id).await?;
    Ok(Ok(()))
}

pub async fn move_section<T, S>(
    transactions: &T,
    store: &S,
    organizer: &OrganizerProof,
    id: SectionId,
    direction: Direction,
) -> Result<Option<Vec<SectionView>>, Failure>
where
    T: Transactions,
    S: SectionRepository<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let order = move_section_in(store, &mut *transaction, organizer, id, direction).await?;
    if order.is_some() {
        transactions.commit(transaction).await?;
    }
    Ok(order)
}

pub async fn move_section_in<C: Send, R: SectionRepository<C>>(
    sections: &R,
    connection: &mut C,
    _: &OrganizerProof,
    id: SectionId,
    direction: Direction,
) -> Result<Option<Vec<SectionView>>, Failure> {
    sections.lock_order(connection).await?;
    let mut order = sections.ordered(connection).await?;
    let ids: Vec<SectionId> = order.iter().map(|section| section.id).collect();
    let Ok(partner) = swap_partner(&ids, id, direction) else {
        return Ok(None);
    };
    if let Some(partner) = partner {
        sections.swap_positions(connection, id, partner).await?;
        let position = |wanted| ids.iter().position(|id| *id == wanted);
        if let (Some(mine), Some(other)) = (position(id), position(partner)) {
            order.swap(mine, other);
        }
    }
    Ok(Some(order))
}

#[cfg(test)]
mod tests {
    use roster_domain::{Direction, MemberId, SectionId, SectionName};

    use super::*;
    use crate::OrganizerProof;
    use crate::testing::Ports;
    use use_case::testing::{Journal, run};

    fn three_sections() -> Vec<SectionView> {
        ["Soprano", "Alto", "Tenor"]
            .into_iter()
            .zip(1..)
            .map(|(name, id)| SectionView {
                id: SectionId(id),
                name: name.to_owned(),
            })
            .collect()
    }

    fn proof() -> OrganizerProof {
        OrganizerProof::issued_by_access()
    }

    fn change(name: &str, joining: &[i64], leaving: &[i64]) -> SectionChange {
        SectionChange {
            name: SectionName::new(name).unwrap(),
            joining: joining.iter().copied().map(MemberId).collect(),
            leaving: leaving.iter().copied().map(MemberId).collect(),
        }
    }

    #[test]
    fn a_move_swaps_the_section_with_its_neighbour_and_commits() {
        let ports = Ports::with_sections(three_sections());
        let order = run(move_section(
            &ports,
            &ports,
            &proof(),
            SectionId(2),
            Direction::Up,
        ))
        .unwrap()
        .unwrap();
        assert_eq!(
            order.iter().map(|section| section.id.0).collect::<Vec<_>>(),
            [2, 1, 3]
        );
        assert_eq!(
            ports.journal(),
            Journal::of(&["lock order", "read order", "swap 2 and 1", "commit"])
        );
    }

    #[test]
    fn a_failed_step_commits_nothing() {
        let ports = Ports::with_sections(three_sections()).failing_at("swap 2 and 1");
        let result = run(move_section(
            &ports,
            &ports,
            &proof(),
            SectionId(2),
            Direction::Up,
        ));
        assert!(result.is_err());
        assert!(!ports.journal().holds("commit"), "{:?}", ports.journal());
    }

    #[test]
    fn an_unknown_section_commits_nothing() {
        let ports = Ports::with_sections(three_sections());
        let order = run(move_section(
            &ports,
            &ports,
            &proof(),
            SectionId(9),
            Direction::Up,
        ))
        .unwrap();
        assert_eq!(order, None);
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_new_section_comes_last_with_its_members() {
        let ports = Ports::default();
        let added = run(add_section(
            &ports,
            &ports,
            &proof(),
            change("Bass", &[1, 2], &[2, 3]),
        ))
        .unwrap()
        .unwrap();
        assert_eq!(added.name, "Bass");
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock order",
                "insert section Bass",
                "assign 5 joining 1 leaving 3",
                "commit"
            ])
        );
    }

    #[test]
    fn a_taken_name_returns_the_stored_name_and_commits_nothing() {
        let ports = Ports::with_sections(three_sections()).with_name_taken("ALTO");
        let added = run(add_section(
            &ports,
            &ports,
            &proof(),
            change("alto", &[1], &[]),
        ));
        assert_eq!(
            added.unwrap(),
            Err(SectionRefusal::NameTaken("ALTO".to_owned()))
        );
        let changed = run(change_section(
            &ports,
            &ports,
            &proof(),
            SectionId(1),
            change("alto", &[], &[]),
        ));
        assert_eq!(
            changed.unwrap(),
            Err(SectionRefusal::NameTaken("ALTO".to_owned()))
        );
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_change_without_members_touches_no_member() {
        let ports = Ports::with_sections(three_sections());
        run(change_section(
            &ports,
            &ports,
            &proof(),
            SectionId(1),
            change("Sopran", &[4], &[4]),
        ))
        .unwrap()
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&["rename 1 to Sopran", "commit"])
        );
    }

    #[test]
    fn a_deleted_section_locks_its_members_first() {
        let ports = Ports::with_sections(three_sections());
        run(delete_section(&ports, &ports, &proof(), SectionId(3)))
            .unwrap()
            .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock order",
                "lock section 3",
                "lock members of 3",
                "delete section 3",
                "commit"
            ])
        );
        assert_eq!(
            run(delete_section(&ports, &ports, &proof(), SectionId(9))).unwrap(),
            Err(SectionRefusal::NotFound)
        );
    }
}
