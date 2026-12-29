use std::error::Error;
use std::fmt;

use participation_domain::{
    GatheringId, InvitationId, Join, JoinOutcome, LineUp, MemberId, ProjectId, Standing,
    cancellation_recipients,
};
use time::Date;
use use_case::Failure;

use crate::answers::active_among;
use crate::joins::{concerned_members, confirmation_of, joining_projects};
use crate::placing::{
    Place, about_invitations, distinct, hold_gatherings_around, own_links, placement, placement_of,
    projects_of, store_placement, withdraw_replaced,
};
use crate::{Clock, Instance, Mail, MailSubject, PlannedGathering, Store, Suppliers};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct OutcomeChanged;

#[derive(Debug)]
struct AnnouncedGatheringIsGone;

impl fmt::Display for AnnouncedGatheringIsGone {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("a gathering was gone in the transaction that announced it")
    }
}

impl Error for AnnouncedGatheringIsGone {}

pub async fn announced<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    id: GatheringId,
    today: Date,
) -> Result<PlannedGathering, Failure> {
    suppliers
        .gathering(connection, id, today)
        .await?
        .ok_or_else(|| Failure::new(AnnouncedGatheringIsGone))
}

async fn recipients_at<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    gathering: GatheringId,
) -> Result<Vec<(MemberId, Option<InvitationId>)>, Failure> {
    let standings = store.standings_at(connection, &[gathering]).await?;
    let named = store.members_named(connection, gathering).await?;
    Ok(cancellation_recipients(&standings, &named))
}

pub async fn hold_recipients_of_cancellation_in<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    gathering: GatheringId,
) -> Result<bool, Failure> {
    let expected = recipients_at(store, connection, gathering).await?;
    let held: Vec<MemberId> = expected.iter().map(|(member, _)| *member).collect();
    suppliers.address_members(connection, &held).await?;
    suppliers.hold_gathering(connection, gathering).await?;
    let found = recipients_at(store, connection, gathering).await?;
    Ok(found.iter().all(|(member, _)| held.contains(member)))
}

pub async fn gathering_cancelled_in<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    clock: &impl Clock,
    connection: &mut C,
    gathering: GatheringId,
) -> Result<(), Failure> {
    let planned = announced(suppliers, connection, gathering, clock.today()).await?;
    store.delete_changes_at(connection, &[gathering]).await?;
    queue_cancellations(store, suppliers, connection, &planned, true).await
}

async fn queue_cancellations<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    planned: &PlannedGathering,
    about_invitation: bool,
) -> Result<(), Failure> {
    let recipients = recipients_at(store, connection, planned.id()).await?;
    let ids: Vec<MemberId> = recipients.iter().map(|(member, _)| *member).collect();
    let members = suppliers.address_members(connection, &ids).await?;
    if about_invitation {
        let replaced = recipients
            .iter()
            .filter_map(|(member, invitation)| {
                Some((*member, MailSubject::Invitation((*invitation)?)))
            })
            .collect();
        withdraw_replaced(suppliers, connection, replaced).await?;
    }
    for (id, invitation) in recipients {
        if let Some(member) = members.iter().find(|member| member.id == id) {
            let mail = Mail::Cancellation {
                invitation: invitation.filter(|_| about_invitation),
                gathering: planned.clone(),
            };
            suppliers.queue(connection, member, mail).await?;
        }
    }
    Ok(())
}

pub async fn gathering_about_to_be_deleted_in<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    clock: &impl Clock,
    connection: &mut C,
    gathering: GatheringId,
    cancelled_by_deletion: bool,
) -> Result<(), Failure> {
    let planned = announced(suppliers, connection, gathering, clock.today()).await?;
    if cancelled_by_deletion {
        queue_cancellations(store, suppliers, connection, &planned, false).await?;
    }
    let ids = store.lock_invitations_at(connection, &[gathering]).await?;
    store.delete_invitations(connection, &ids).await?;
    store.delete_changes_at(connection, &[gathering]).await?;
    store
        .delete_traces_of_gatherings(connection, &[gathering])
        .await?;
    let about = about_invitations(&ids);
    if !cancelled_by_deletion && let Some(cancelled_at) = planned.cancelled_at {
        suppliers.release(connection, &about, cancelled_at).await?;
    }
    suppliers.remove(connection, &about).await?;
    Ok(())
}

pub async fn projects_of_gathering_changed_in<C, S, P, I>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    gathering: GatheringId,
    joined: &[ProjectId],
    confirmation: Option<&str>,
) -> Result<Result<(), OutcomeChanged>, Failure>
where
    C: Send,
    S: Store<C>,
    P: Suppliers<C>,
    I: Instance,
{
    let standings = store.standings_at(connection, &[gathering]).await?;
    let confirmation = confirmation.filter(|_| !joined.is_empty());
    let unconfirmed = !joined.is_empty() && confirmation.is_none();
    if unconfirmed && standings.iter().any(Standing::stands) {
        return Ok(Err(OutcomeChanged));
    }
    let today = instance.today();
    let around = if confirmation.is_some() {
        suppliers
            .hold_unended_gatherings(connection, joined, today)
            .await?
    } else {
        Vec::new()
    };
    let gatherings = distinct(around.into_iter().chain([gathering]));
    let planned = suppliers
        .gatherings_by_first_day(connection, &gatherings, today)
        .await?;
    let projects = projects_of(&planned);
    let line_ups = store.line_ups(connection, &projects).await?;
    let invited: &[Standing] = if confirmation.is_some() {
        &standings
    } else {
        &[]
    };
    let drawn: Vec<LineUp> = line_ups
        .into_iter()
        .filter(|line_up| {
            planned
                .iter()
                .any(|known| known.id() == gathering && known.gathering.lies_in(line_up.project()))
        })
        .collect();
    let members = concerned_members(&drawn, invited);
    if members.is_empty() && confirmation.is_none() {
        return Ok(Ok(()));
    }
    let mut place =
        placement_of(store, suppliers, connection, &planned, &projects, &members).await?;
    let active = active_among(suppliers, connection, &place.members).await?;
    let mut leaving = Vec::new();
    let mut expected = None;
    if let Some(confirmation) = confirmation {
        let Some(changed) = planned.iter().find(|known| known.id() == gathering) else {
            return Err(Failure::new(AnnouncedGatheringIsGone));
        };
        let by_name = suppliers
            .projects_by_name(connection, joined, today)
            .await?;
        let join = Join {
            gathering,
            first_day: changed.gathering.first_day,
            last_day: changed.gathering.last_day,
            projects: changed.gathering.projects.clone(),
            joining_by_name: joining_projects(&by_name),
        };
        let standings = place.placement.standings();
        let line_ups = place.placement.line_ups();
        let outcome = JoinOutcome::of(&join, &standings, line_ups, &active, today);
        if confirmation_of(&outcome, instance) != confirmation {
            return Ok(Err(OutcomeChanged));
        }
        let own_link = &mut own_links(instance);
        leaving = place
            .placement
            .settle(&outcome, &active, instance.now(), own_link)?;
        expected = Some(outcome.coming_from_line_ups());
    }
    let placed = place
        .placement
        .place(&[gathering], &active, &mut own_links(instance))?;
    let placed: Vec<MemberId> = placed.into_iter().map(|(_, member)| member).collect();
    if expected.is_some_and(|expected| expected != placed) {
        return Ok(Err(OutcomeChanged));
    }
    store_placement(store, connection, &place.placement).await?;
    if confirmation.is_some() && !all_active(suppliers, connection, &placed).await? {
        return Ok(Err(OutcomeChanged));
    }
    if !leaving.is_empty() {
        store.delete_invitations(connection, &leaving).await?;
        suppliers
            .remove(connection, &about_invitations(&leaving))
            .await?;
    }
    Ok(Ok(()))
}

async fn all_active<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    members: &[MemberId],
) -> Result<bool, Failure> {
    let active = active_among(suppliers, connection, members).await?;
    Ok(members.iter().all(|member| active.contains(member)))
}

pub async fn project_about_to_be_deleted_in<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    project: ProjectId,
) -> Result<(), Failure> {
    store.lock_line_ups(connection, &[project]).await?;
    store.delete_line_ups(connection, &[project]).await?;
    suppliers
        .remove(connection, &[MailSubject::Project(project)])
        .await?;
    Ok(())
}

pub async fn member_about_to_be_deleted_in<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    member: MemberId,
) -> Result<(), Failure> {
    store.delete_invitations_of(connection, member).await?;
    store.delete_heard_schedules_of(connection, member).await?;
    store.delete_from_line_ups(connection, member).await
}

pub async fn member_became_active_in<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    member: MemberId,
) -> Result<(), Failure> {
    let today = instance.today();
    let with_member = store.projects_with(connection, member).await?;
    let with_link = store.projects_with_link_of(connection, member).await?;
    let projects = distinct(with_member.iter().copied().chain(with_link));
    let mut held = suppliers.hold_projects(connection, &projects).await?;
    hold_gatherings_around(store, suppliers, connection, member, &held, today).await?;
    held.retain(|project| with_member.contains(project));
    let gatherings = suppliers
        .hold_unended_gatherings(connection, &held, today)
        .await?;
    let Place {
        mut placement,
        members,
    } = placement(
        store,
        suppliers,
        connection,
        (&held, &gatherings),
        &[member],
        today,
    )
    .await?;
    placement.place(&gatherings, &members, &mut own_links(instance))?;
    store_placement(store, connection, &placement).await
}

#[cfg(test)]
mod tests {
    use participation_domain::{ResponseStatus, TakenOut};
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, TODAY, accepted, cancelled, declined, gathering, members, proof};
    use crate::{JoinProposal, check_join};

    const WEEKEND: GatheringId = GatheringId(1);
    const PASSION: ProjectId = ProjectId(7);

    fn deleted(ports: &Ports, cancelled_by_deletion: bool) -> Result<(), Failure> {
        run(gathering_about_to_be_deleted_in(
            ports,
            ports,
            ports,
            &mut *ports.connection(),
            WEEKEND,
            cancelled_by_deletion,
        ))
    }

    fn changed(ports: &Ports, joined: &[ProjectId], confirmation: Option<&str>) -> bool {
        run(projects_of_gathering_changed_in(
            ports,
            ports,
            ports,
            &mut *ports.connection(),
            WEEKEND,
            joined,
            confirmation,
        ))
        .unwrap()
        .is_ok()
    }

    fn joining(lies_in: &[i64]) -> Ports {
        Ports::with_members(&[1, 2, 3, 4, 5])
            .with_member(9, false)
            .with_gathering(gathering(1, lies_in))
            .with_gathering(gathering(2, &[7, 8]))
            .with_project(7, &[4, 9])
            .with_project(8, &[5])
            .with_answer(1, 1, accepted())
            .with_answer(1, 2, declined("ill"))
            .with_notified(1, 3)
    }

    fn confirmation() -> String {
        let before = joining(&[]);
        let proposal = JoinProposal {
            projects: vec![PASSION],
            first_day: TODAY,
            last_day: TODAY,
        };
        let checked = run(check_join(
            &before,
            &before,
            &before,
            &before,
            &proof(),
            WEEKEND,
            &proposal,
        ));
        checked.unwrap().unwrap().confirmation
    }

    fn holds_recipients(ports: &Ports) -> bool {
        let connection = &mut *ports.connection();
        run(hold_recipients_of_cancellation_in(
            ports, ports, connection, WEEKEND,
        ))
        .unwrap()
    }

    #[test]
    fn a_cancellation_reaches_the_notified_and_the_named_and_belongs_to_the_invitation() {
        let ports = Ports::with_members(&[4, 5, 6])
            .with_gathering(cancelled(gathering(1, &[7])))
            .with_project(7, &[])
            .with_asked(7, 5, &[1])
            .with_notified(1, 4)
            .with_placed(1, 6);
        run(gathering_cancelled_in(
            &ports,
            &ports,
            &ports,
            &mut *ports.connection(),
            WEEKEND,
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "delete changes of 1",
                "address members 4,5",
                "withdraw mails about invitation 104 for 4",
                "queue cancellation of 1 about 104 for 4",
                "queue cancellation of 1 about nothing for 5",
            ])
        );
    }

    #[test]
    fn a_cancellation_begins_again_when_a_recipient_arrives_while_it_waits() {
        let expected = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[]))
            .with_notified(1, 4);
        assert!(holds_recipients(&expected));
        assert_eq!(
            expected.journal(),
            Journal::of(&["address members 4", "hold gathering 1"])
        );
        let surprised = expected
            .with_notified(1, 5)
            .with_last_invitation_arriving_while_members_are_addressed();
        assert!(!holds_recipients(&surprised));
    }

    #[test]
    fn a_deletion_queues_cancellations_before_it_locks_invitations_and_removes_after() {
        let ports = Ports::with_members(&[4])
            .with_gathering(cancelled(gathering(1, &[])))
            .with_notified(1, 4);
        deleted(&ports, true).unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "address members 4",
                "queue cancellation of 1 about nothing for 4",
                "lock invitations at 1",
                "delete invitations 104",
                "delete changes of 1",
                "delete traces of 1",
                "remove mails about invitation 104",
            ])
        );
    }

    #[test]
    fn a_deletion_releases_the_mails_of_an_earlier_cancellation_before_it_removes_the_rest() {
        let ports = Ports::with_members(&[4])
            .with_gathering(cancelled(gathering(1, &[])))
            .with_notified(1, 4);
        deleted(&ports, false).unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock invitations at 1",
                "delete invitations 104",
                "delete changes of 1",
                "delete traces of 1",
                "release mails about invitation 104",
                "remove mails about invitation 104",
            ])
        );
    }

    #[test]
    fn a_confirmed_join_settles_the_invited_places_the_line_up_and_removes_mails_last() {
        let ports = joining(&[7]);
        assert!(changed(&ports, &[PASSION], Some(&confirmation())));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold gatherings of 7",
                "hold members 1,2,3,4,9",
                "lock invitations of 1,2,3,4,9 at 1,2",
                "store line-up 7 with 1,2,3",
                "store invitations 4@1,1@2",
                "delete invitations 102,103",
                "remove mails about invitation 102,invitation 103",
            ])
        );
        let line_up = ports.line_up(7);
        assert!(line_up.holds(MemberId(1)));
        assert_eq!(line_up.asked(), members(&[2, 3]));
        assert_eq!(ports.declines(7, 2).len(), 1);
        let entered = ports.invitation(1, 1).unwrap();
        let status = entered.answer().unwrap().response.status();
        assert_eq!(status, ResponseStatus::Accepted);
        assert!(ports.invitation(1, 9).is_none());
    }

    #[test]
    fn a_stale_or_missing_confirmation_refuses_the_join_and_writes_nothing() {
        let stale = joining(&[7]).with_notified(1, 4);
        assert!(!changed(&stale, &[PASSION], Some(&confirmation())));
        assert!(!changed(&stale, &[PASSION], None));
        assert_eq!(
            stale.journal(),
            Journal::of(&[
                "hold gatherings of 7",
                "hold members 1,2,3,4,9",
                "lock invitations of 1,2,3,4,9 at 1,2",
            ])
        );
    }

    #[test]
    fn a_gathering_at_which_nobody_stands_joins_without_a_confirmation() {
        let ports = Ports::with_members(&[4, 5])
            .with_member(9, false)
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4, 9])
            .with_taken_out(1, 5, TakenOut::ByHand);
        assert!(changed(&ports, &[PASSION], None));
        assert!(ports.invitation(1, 4).is_some());
        assert!(ports.invitation(1, 9).is_none());
    }

    #[test]
    fn a_change_of_a_gathering_without_a_line_up_locks_nothing() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[]))
            .with_notified(1, 4);
        assert!(changed(&ports, &[], None));
        assert_eq!(ports.journal(), Journal::default());
    }

    #[test]
    fn a_deleted_project_loses_its_mails_and_its_line_up() {
        let ports = Ports::with_members(&[4]).with_project(7, &[4]);
        run(project_about_to_be_deleted_in(
            &ports,
            &ports,
            &mut *ports.connection(),
            PASSION,
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock line-ups 7",
                "delete line-ups 7",
                "remove mails about project 7"
            ])
        );
    }

    #[test]
    fn a_deleted_member_leaves_without_a_lock_on_a_project() {
        let ports = Ports::with_members(&[4]).with_project(7, &[4]);
        run(member_about_to_be_deleted_in(
            &ports,
            &mut *ports.connection(),
            MemberId(4),
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "delete invitations of 4",
                "delete what 4 has yet to hear",
                "delete 4 from line-ups",
            ])
        );
    }

    #[test]
    fn a_returned_member_stands_at_the_gatherings_of_every_own_line_up() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[7]))
            .with_gathering(gathering(2, &[8]))
            .with_gathering(gathering(3, &[9]))
            .with_project(7, &[4])
            .with_project(8, &[4])
            .with_project(9, &[]);
        run(member_became_active_in(
            &ports,
            &ports,
            &ports,
            &mut *ports.connection(),
            MemberId(4),
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold projects 7,8",
                "hold gathering 1",
                "hold gathering 2",
                "hold gatherings of 7,8",
                "hold members 4",
                "lock invitations of 4 at 1,2",
                "store invitations 4@1,4@2",
            ])
        );
    }

    #[test]
    fn a_returned_member_holds_what_a_new_address_locks_before_the_first_invitation() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[7, 8]))
            .with_gathering(gathering(2, &[8]))
            .with_gathering(gathering(3, &[]))
            .with_project(7, &[4])
            .with_project(8, &[])
            .with_asked(8, 4, &[1, 2])
            .with_notified(3, 4);
        run(member_became_active_in(
            &ports,
            &ports,
            &ports,
            &mut *ports.connection(),
            MemberId(4),
        ))
        .unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold projects 7,8",
                "hold gathering 1",
                "hold gathering 2",
                "hold gathering 3",
                "hold gatherings of 7",
                "hold members 4",
                "lock invitations of 4 at 1",
                "store invitations 4@1",
            ])
        );
    }
}
