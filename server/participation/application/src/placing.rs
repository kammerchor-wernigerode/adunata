use participation_domain::{
    Gathering, GatheringId, Invitation, InvitationId, LineUp, MemberId, Placement, ProjectId,
    SecretHash,
};
use time::Date;
use use_case::Failure;

use crate::{Instance, MailSubject, Member, MemberOrder, PlannedGathering, Store, Suppliers};

pub fn distinct<T: Ord>(items: impl IntoIterator<Item = T>) -> Vec<T> {
    let mut items: Vec<T> = items.into_iter().collect();
    items.sort_unstable();
    items.dedup();
    items
}

pub fn without<T: Copy + PartialEq>(items: &[T], others: &[T]) -> Vec<T> {
    let only_here = |item: &T| !others.contains(item);
    items.iter().copied().filter(only_here).collect()
}

pub fn about_invitations(ids: &[InvitationId]) -> Vec<MailSubject> {
    ids.iter().copied().map(MailSubject::Invitation).collect()
}

pub async fn withdraw_replaced<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    mut replaced: Vec<(MemberId, MailSubject)>,
) -> Result<(), Failure> {
    replaced.sort_unstable_by_key(|(member, _)| *member);
    for (member, about) in replaced {
        suppliers
            .withdraw_for_member(connection, member, &[about])
            .await?;
    }
    Ok(())
}

pub async fn told_current_state<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    told: Vec<(GatheringId, MemberId)>,
) -> Result<(), Failure> {
    if told.is_empty() {
        return Ok(());
    }
    store
        .delete_heard_schedules(connection, &distinct(told))
        .await
}

pub fn own_links<I: Instance>(
    instance: &I,
) -> impl FnMut() -> Result<SecretHash, Failure> + use<'_, I> {
    || instance.create().map(|secret| secret.hash)
}

pub fn projects_of<'a>(
    gatherings: impl IntoIterator<Item = &'a PlannedGathering>,
) -> Vec<ProjectId> {
    distinct(
        gatherings
            .into_iter()
            .flat_map(|planned| planned.gathering.projects.iter().copied()),
    )
}

pub async fn line_up_of<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    project: ProjectId,
) -> Result<LineUp, Failure> {
    let found = store.line_ups(connection, &[project]).await?.pop();
    Ok(found.unwrap_or_else(|| LineUp::empty(project)))
}

pub async fn invitations_for_change<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    gatherings: &[GatheringId],
    members: &[MemberId],
) -> Result<(Vec<MemberId>, Vec<Invitation>), Failure> {
    let held = suppliers
        .hold_members_against_deletion(connection, members)
        .await?;
    let invitations = store
        .load_for_change_at(connection, gatherings, &held)
        .await?;
    Ok((held, invitations))
}

pub async fn hold_gatherings_around<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    member: MemberId,
    projects: &[ProjectId],
    today: Date,
) -> Result<Vec<GatheringId>, Failure> {
    let standings = store.standings_of(connection, member).await?;
    let mut ids: Vec<GatheringId> = standings.iter().map(|known| known.gathering).collect();
    for project in projects {
        let planned = suppliers
            .gatherings_of_project_by_first_day(connection, *project, today)
            .await?;
        let unended = planned.iter().filter(|known| !known.gathering.has_ended());
        ids.extend(unended.map(PlannedGathering::id));
    }
    let ids = distinct(ids);
    for id in &ids {
        suppliers.hold_gathering(connection, *id).await?;
    }
    Ok(ids)
}

pub async fn members_as_held<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    held: &[MemberId],
) -> Result<Vec<Member>, Failure> {
    suppliers
        .members(connection, held, MemberOrder::Identifier)
        .await
}

pub struct Place {
    pub placement: Placement,
    pub members: Vec<MemberId>,
}

pub async fn placement<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    (changing, gatherings): (&[ProjectId], &[GatheringId]),
    members: &[MemberId],
    today: Date,
) -> Result<Place, Failure> {
    let planned = suppliers
        .gatherings_by_first_day(connection, gatherings, today)
        .await?;
    let around = projects_of(&planned);
    let projects = distinct(changing.iter().copied().chain(around));
    placement_of(store, suppliers, connection, &planned, &projects, members).await
}

pub async fn placement_of<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    planned: &[PlannedGathering],
    projects: &[ProjectId],
    members: &[MemberId],
) -> Result<Place, Failure> {
    let ids: Vec<GatheringId> = planned.iter().map(PlannedGathering::id).collect();
    let (members, invitations) =
        invitations_for_change(store, suppliers, connection, &ids, members).await?;
    let line_ups = store.line_ups(connection, projects).await?;
    let gatherings: Vec<Gathering> = planned
        .iter()
        .map(|known| known.gathering.clone())
        .collect();
    Ok(Place {
        placement: Placement::new(gatherings, line_ups, invitations),
        members,
    })
}

pub async fn store_placement<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    placement: &Placement,
) -> Result<(), Failure> {
    for line_up in placement.changed_line_ups() {
        store.store_line_up(connection, &line_up).await?;
    }
    let invitations = placement.changed_invitations();
    if !invitations.is_empty() {
        store.store_invitations(connection, &invitations).await?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::Ports;

    #[test]
    fn senders_with_the_same_recipients_lock_their_mails_in_the_same_order() {
        let ports = Ports::with_members(&[4, 5, 6]);
        let replaced = [6, 4, 5]
            .map(|member| (MemberId(member), MailSubject::Project(ProjectId(7))))
            .to_vec();
        run(withdraw_replaced(
            &ports,
            &mut *ports.connection(),
            replaced,
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "withdraw mails about project 7 for 4",
                "withdraw mails about project 7 for 5",
                "withdraw mails about project 7 for 6",
            ])
        );
    }
}
