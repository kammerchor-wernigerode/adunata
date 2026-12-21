use roster_domain::{Direction, SectionId, swap_partner};

use crate::{Failure, OrganizerProof, SectionRepository, Transactions};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SectionView {
    pub id: SectionId,
    pub name: String,
}

pub async fn move_section<P>(
    ports: &P,
    organizer: &OrganizerProof,
    id: SectionId,
    direction: Direction,
) -> Result<Option<Vec<SectionView>>, Failure>
where
    P: Transactions + SectionRepository<P::Connection>,
{
    let mut transaction = ports.begin().await?;
    let order = move_section_in(ports, &mut *transaction, organizer, id, direction).await?;
    if order.is_some() {
        ports.commit(transaction).await?;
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
    use roster_domain::{Direction, SectionId};

    use super::{SectionView, move_section};
    use crate::OrganizerProof;
    use crate::testing::{Journal, Ports, run};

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

    #[test]
    fn a_move_swaps_the_section_with_its_neighbour_and_commits() {
        let ports = Ports::with_sections(three_sections());
        let order = run(move_section(
            &ports,
            &OrganizerProof::issued_by_access(),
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
            &OrganizerProof::issued_by_access(),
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
            &OrganizerProof::issued_by_access(),
            SectionId(9),
            Direction::Up,
        ))
        .unwrap();
        assert_eq!(order, None);
        assert!(!ports.journal().holds("commit"));
    }
}
