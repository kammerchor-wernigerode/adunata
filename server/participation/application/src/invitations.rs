use std::error::Error;
use std::fmt;

use participation_domain::{
    Closed, Gathering, GatheringId, Invitation, InvitationId, MemberId, Standing, TakenOut,
};
use time::Date;
use use_case::{Failure, Transactions, finish};

use crate::changes::members_with_waiting_change_mail;
use crate::placing::{
    about_invitations, distinct, invitations_for_change, told_current_state, withdraw_replaced,
    without,
};
use crate::{
    Instance, InvitationMailKind, Mail, MailState, MailSubject, Member, MemberOrder,
    OrganizerProof, PlannedGathering, Store, Suppliers,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum InvitationRefusal {
    NotFound,
    Closed(Closed),
}

impl From<Closed> for InvitationRefusal {
    fn from(closed: Closed) -> Self {
        Self::Closed(closed)
    }
}

#[derive(Debug)]
struct StoredInvitationIsGone;

impl fmt::Display for StoredInvitationIsGone {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("an invitation was gone in the transaction that stored it")
    }
}

impl Error for StoredInvitationIsGone {}

type Outcome<T> = Result<Result<T, InvitationRefusal>, Failure>;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringLineUpChange {
    pub take_off: Vec<InvitationId>,
    pub take_back: Vec<InvitationId>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct GatheringLineUpChanged {
    pub taken_off: usize,
    pub taken_back: usize,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct InvitationEntry {
    pub member: Member,
    pub standing: Standing,
    pub mail: Option<MailState>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringLineUpMember {
    pub member: Member,
    pub standing: Standing,
}

async fn open_gathering<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    id: GatheringId,
    today: Date,
) -> Outcome<PlannedGathering> {
    checked_gathering(suppliers, connection, id, today, Gathering::check_open).await
}

async fn checked_gathering<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    id: GatheringId,
    today: Date,
    check: fn(&Gathering) -> Result<(), Closed>,
) -> Outcome<PlannedGathering> {
    if !suppliers.hold_gathering(connection, id).await? {
        return Ok(Err(InvitationRefusal::NotFound));
    }
    let Some(planned) = suppliers.gathering(connection, id, today).await? else {
        return Ok(Err(InvitationRefusal::NotFound));
    };
    let checked = check(&planned.gathering);
    Ok(checked.map(|()| planned).map_err(InvitationRefusal::from))
}

async fn send<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    (planned, kind): (&PlannedGathering, InvitationMailKind),
    recipients: Vec<(Member, Invitation)>,
) -> Result<usize, Failure> {
    let mut invitations = Vec::new();
    let mut letters = Vec::new();
    let mut mailed_before = Vec::new();
    for (member, mut invitation) in recipients {
        if invitation.is_notified() {
            mailed_before.push(member.id);
        }
        let secret = instance.create()?;
        invitation.mailed(secret.hash);
        invitations.push(invitation);
        letters.push((member, secret.text));
    }
    if letters.is_empty() {
        return Ok(0);
    }
    let stored = store.store_invitations(connection, &invitations).await?;
    let replaced = stored
        .iter()
        .filter(|invitation| mailed_before.contains(&invitation.member()))
        .filter_map(|invitation| {
            let about = MailSubject::Invitation(invitation.id()?);
            Some((invitation.member(), about))
        })
        .collect();
    withdraw_replaced(suppliers, connection, replaced).await?;
    let told = letters
        .iter()
        .map(|(member, _)| (planned.id(), member.id))
        .collect();
    told_current_state(store, connection, told).await?;
    let count = letters.len();
    for (member, secret) in letters {
        let invitation = stored
            .iter()
            .find(|invitation| invitation.member() == member.id)
            .and_then(Invitation::id)
            .ok_or_else(|| Failure::new(StoredInvitationIsGone))?;
        let mail = Mail::Invitation {
            kind,
            invitation,
            gathering: planned.clone(),
            secret,
        };
        suppliers.queue(connection, &member, mail).await?;
    }
    Ok(count)
}

pub async fn invite_members<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    id: GatheringId,
    chosen: &[MemberId],
) -> Outcome<usize>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let invited = invite(store, suppliers, instance, &mut *transaction, id, chosen).await?;
    finish(transactions, transaction, invited).await
}

async fn invite<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    id: GatheringId,
    chosen: &[MemberId],
) -> Outcome<usize> {
    let mut members = suppliers.address_members(connection, chosen).await?;
    let planned = match open_gathering(suppliers, connection, id, instance.today()).await? {
        Ok(planned) => planned,
        Err(refusal) => return Ok(Err(refusal)),
    };
    if let Err(closed) = planned.gathering.check_plain_invitation() {
        return Ok(Err(closed.into()));
    }
    members.retain(|member| member.active);
    let ids: Vec<MemberId> = members.iter().map(|member| member.id).collect();
    let invitations = store.load_for_change_at(connection, &[id], &ids).await?;
    let recipients = members
        .into_iter()
        .filter_map(|member| {
            let known = invitations
                .iter()
                .find(|invitation| invitation.member() == member.id);
            match known {
                None => Some(Invitation::placed(id, member.id)),
                Some(known) if known.stands() => None,
                Some(taken_out) => {
                    let mut invitation = taken_out.clone();
                    invitation.take_back();
                    Some(invitation)
                }
            }
            .map(|invitation| (member, invitation))
        })
        .collect();
    let kind = InvitationMailKind::Invitation;
    send(
        store,
        suppliers,
        instance,
        connection,
        (&planned, kind),
        recipients,
    )
    .await
    .map(Ok)
}

pub async fn notify_members<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    id: GatheringId,
) -> Outcome<usize>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let kind = InvitationMailKind::Invitation;
    let notified = mail_all(store, suppliers, instance, &mut *transaction, id, kind).await?;
    finish(transactions, transaction, notified).await
}

pub async fn remind_members<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    id: GatheringId,
) -> Outcome<usize>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let kind = InvitationMailKind::Reminder;
    let reminded = mail_all(store, suppliers, instance, &mut *transaction, id, kind).await?;
    finish(transactions, transaction, reminded).await
}

async fn mail_all<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    id: GatheringId,
    kind: InvitationMailKind,
) -> Outcome<usize> {
    let standings = store.standings_at(connection, &[id]).await?;
    let invited = distinct(standings.iter().map(|standing| standing.member));
    let mut members = suppliers.address_members(connection, &invited).await?;
    let planned = match open_gathering(suppliers, connection, id, instance.today()).await? {
        Ok(planned) => planned,
        Err(refusal) => return Ok(Err(refusal)),
    };
    let reminds = kind == InvitationMailKind::Reminder;
    if reminds && let Err(closed) = planned.gathering.check_reminder() {
        return Ok(Err(closed.into()));
    }
    let reaches_inactive = reminds && planned.gathering.reminds_inactive_members();
    members.retain(|member| member.active || reaches_inactive);
    let ids: Vec<MemberId> = members.iter().map(|member| member.id).collect();
    let invitations = store.load_for_change_at(connection, &[id], &ids).await?;
    let awaits = |invitation: &Invitation| {
        if reminds {
            invitation.awaits_reminder()
        } else {
            invitation.awaits_notification()
        }
    };
    let recipients = invitations
        .into_iter()
        .filter(awaits)
        .filter_map(|invitation| {
            let member = members
                .iter()
                .find(|member| member.id == invitation.member())?;
            Some((member.clone(), invitation))
        })
        .collect();
    send(
        store,
        suppliers,
        instance,
        connection,
        (&planned, kind),
        recipients,
    )
    .await
    .map(Ok)
}

pub async fn resend_invitation<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    id: InvitationId,
) -> Outcome<()>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let resent = resend(store, suppliers, instance, &mut *transaction, id).await?;
    finish(transactions, transaction, resent).await
}

pub async fn resend<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    id: InvitationId,
) -> Outcome<()> {
    let Some(standing) = store
        .standing(connection, id)
        .await?
        .filter(Standing::stands)
    else {
        return Ok(Err(InvitationRefusal::NotFound));
    };
    let addressed = suppliers
        .address_members(connection, &[standing.member])
        .await?;
    let gathering = standing.gathering;
    let planned = match open_gathering(suppliers, connection, gathering, instance.today()).await? {
        Ok(planned) => planned,
        Err(refusal) => return Ok(Err(refusal)),
    };
    let invitation = standing_as_held(store, connection, &standing).await?;
    let Some(recipient) = addressed.into_iter().next().zip(invitation) else {
        return Ok(Err(InvitationRefusal::NotFound));
    };
    let kind = InvitationMailKind::Invitation;
    send(
        store,
        suppliers,
        instance,
        connection,
        (&planned, kind),
        vec![recipient],
    )
    .await?;
    Ok(Ok(()))
}

async fn standing_as_held<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    standing: &Standing,
) -> Result<Option<Invitation>, Failure> {
    let invitations = store
        .load_for_change_at(connection, &[standing.gathering], &[standing.member])
        .await?;
    Ok(invitations
        .into_iter()
        .find(|invitation| invitation.stands() && invitation.id() == standing.id))
}

pub async fn resend_cancellation<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    id: InvitationId,
) -> Outcome<()>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: crate::Clock,
{
    let mut transaction = transactions.begin().await?;
    let resent = cancel_again(store, suppliers, &mut *transaction, id, clock.today()).await?;
    finish(transactions, transaction, resent).await
}

async fn cancel_again<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    id: InvitationId,
    today: Date,
) -> Outcome<()> {
    let Some(standing) = store
        .standing(connection, id)
        .await?
        .filter(|standing| standing.stands() && standing.notified)
    else {
        return Ok(Err(InvitationRefusal::NotFound));
    };
    let addressed = suppliers
        .address_members(connection, &[standing.member])
        .await?;
    let check = Gathering::check_cancellation_mail;
    let gathering = standing.gathering;
    let planned = match checked_gathering(suppliers, connection, gathering, today, check).await? {
        Ok(planned) => planned,
        Err(refusal) => return Ok(Err(refusal)),
    };
    let invitation = standing_as_held(store, connection, &standing)
        .await?
        .filter(Invitation::is_notified);
    let Some((member, _)) = addressed.into_iter().next().zip(invitation) else {
        return Ok(Err(InvitationRefusal::NotFound));
    };
    let replaced = vec![(member.id, MailSubject::Invitation(id))];
    withdraw_replaced(suppliers, connection, replaced).await?;
    let mail = Mail::Cancellation {
        invitation: Some(id),
        gathering: planned,
    };
    suppliers.queue(connection, &member, mail).await?;
    Ok(Ok(()))
}

pub async fn revoke_invitation<T, S>(
    transactions: &T,
    store: &S,
    _: &OrganizerProof,
    id: InvitationId,
) -> Outcome<()>
where
    T: Transactions,
    S: Store<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let found = store.load_for_change(&mut *transaction, id).await?;
    let Some(mut invitation) = found.filter(Invitation::stands) else {
        return Ok(Err(InvitationRefusal::NotFound));
    };
    invitation.revoke();
    store
        .store_invitations(&mut *transaction, &[invitation])
        .await?;
    transactions.commit(transaction).await?;
    Ok(Ok(()))
}

pub async fn change_line_up_at_gathering<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    id: GatheringId,
    change: &GatheringLineUpChange,
) -> Outcome<GatheringLineUpChanged>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: crate::Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let changed = change_at(store, suppliers, connection, id, change, clock.today()).await?;
    finish(transactions, transaction, changed).await
}

async fn change_at<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    id: GatheringId,
    change: &GatheringLineUpChange,
    today: Date,
) -> Outcome<GatheringLineUpChanged> {
    suppliers.hold_projects_of(connection, id).await?;
    let planned = match open_gathering(suppliers, connection, id, today).await? {
        Ok(planned) => planned,
        Err(refusal) => return Ok(Err(refusal)),
    };
    let off = without(&change.take_off, &change.take_back);
    let back = without(&change.take_back, &change.take_off);
    let line_ups = store
        .line_ups(connection, &planned.gathering.projects)
        .await?;
    let standings = store.standings_at(connection, &[id]).await?;
    let named = |standing: &&Standing| {
        standing
            .id
            .is_some_and(|id| off.contains(&id) || back.contains(&id))
            && line_ups
                .iter()
                .any(|line_up| line_up.holds(standing.member))
    };
    let members = distinct(
        standings
            .iter()
            .filter(named)
            .map(|standing| standing.member),
    );
    let (_, invitations) =
        invitations_for_change(store, suppliers, connection, &[id], &members).await?;
    let mut taken_off = Vec::new();
    let mut changed = Vec::new();
    for mut invitation in invitations {
        let Some(id) = invitation.id() else {
            continue;
        };
        if invitation.stands() && off.contains(&id) {
            invitation.take_out(TakenOut::ByHand);
            taken_off.push(id);
            changed.push(invitation);
        } else if !invitation.stands() && back.contains(&id) {
            invitation.take_back();
            changed.push(invitation);
        }
    }
    if !changed.is_empty() {
        store.store_invitations(connection, &changed).await?;
    }
    if !taken_off.is_empty() {
        suppliers
            .withdraw(connection, &about_invitations(&taken_off))
            .await?;
    }
    Ok(Ok(GatheringLineUpChanged {
        taken_off: taken_off.len(),
        taken_back: changed.len() - taken_off.len(),
    }))
}

pub async fn invitations_of_gathering<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    id: GatheringId,
) -> Result<Vec<InvitationEntry>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: crate::Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let Some(planned) = suppliers.gathering(connection, id, clock.today()).await? else {
        return Ok(Vec::new());
    };
    let standings = store.standings_at(connection, &[id]).await?;
    let entries = entries_of(store, suppliers, connection, &planned, &standings).await?;
    transactions.commit(transaction).await?;
    Ok(entries)
}

pub async fn entries_of<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    planned: &PlannedGathering,
    standings: &[Standing],
) -> Result<Vec<InvitationEntry>, Failure> {
    let here = || standings.iter().filter(|standing| standing.stands());
    let ids = distinct(here().map(|standing| standing.member));
    let members = suppliers
        .members(connection, &ids, MemberOrder::LastNameFirst)
        .await?;
    let invitations: Vec<InvitationId> = here().filter_map(|standing| standing.id).collect();
    let newest = suppliers
        .newest(connection, &about_invitations(&invitations))
        .await?;
    let waiting = members_with_waiting_change_mail(store, connection, planned).await?;
    let mail_about = |standing: &Standing| {
        let about = MailSubject::Invitation(standing.id?);
        let mail = newest.iter().find(|mail| mail.about == about);
        let state = mail.map(|mail| mail.state);
        let waits = waiting.contains(&standing.member) && state != Some(MailState::Failed);
        if waits {
            Some(MailState::Waiting)
        } else {
            state
        }
    };
    Ok(members
        .into_iter()
        .filter_map(|member| {
            let standing = here().find(|standing| standing.member == member.id)?;
            Some(InvitationEntry {
                mail: mail_about(standing),
                standing: standing.clone(),
                member,
            })
        })
        .collect())
}

pub async fn line_up_at_gathering<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    id: GatheringId,
) -> Result<Option<Vec<GatheringLineUpMember>>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: crate::Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let today = clock.today();
    let Some(planned) = suppliers.gathering(connection, id, today).await? else {
        return Ok(None);
    };
    let line_ups = store
        .line_ups(connection, &planned.gathering.projects)
        .await?;
    let mut standings = store.standings_at(connection, &[id]).await?;
    standings.retain(|standing| {
        line_ups
            .iter()
            .any(|line_up| line_up.holds(standing.member))
    });
    let ids = distinct(standings.iter().map(|standing| standing.member));
    let members = suppliers
        .members(connection, &ids, MemberOrder::LastNameFirst)
        .await?;
    transactions.commit(transaction).await?;
    let listed = members.into_iter().filter_map(|member| {
        let standing = standings
            .iter()
            .find(|standing| standing.member == member.id)?;
        Some(GatheringLineUpMember {
            standing: standing.clone(),
            member,
        })
    });
    Ok(Some(listed.collect()))
}

#[cfg(test)]
mod tests {
    use participation_domain::Phase;
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, accepted, cancelled, gathering, in_phase, members, proof};

    const WEEKEND: GatheringId = GatheringId(1);

    fn invited(ports: &Ports, chosen: &[MemberId]) -> Outcome<usize> {
        run(invite_members(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            WEEKEND,
            chosen,
        ))
    }

    fn notified(ports: &Ports) -> Outcome<usize> {
        run(notify_members(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            WEEKEND,
        ))
    }

    fn reminded(ports: &Ports) -> Outcome<usize> {
        run(remind_members(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            WEEKEND,
        ))
    }

    fn resent(ports: &Ports, id: i64) -> Outcome<()> {
        run(resend_invitation(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            InvitationId(id),
        ))
    }

    fn cancelled_again(ports: &Ports, id: i64) -> Outcome<()> {
        run(resend_cancellation(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            InvitationId(id),
        ))
    }

    fn changed(
        ports: &Ports,
        take_off: &[i64],
        take_back: &[i64],
    ) -> Outcome<GatheringLineUpChanged> {
        let ids = |ids: &[i64]| ids.iter().copied().map(InvitationId).collect();
        let change = GatheringLineUpChange {
            take_off: ids(take_off),
            take_back: ids(take_back),
        };
        run(change_line_up_at_gathering(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            WEEKEND,
            &change,
        ))
    }

    #[test]
    fn inviting_holds_members_then_gathering_before_invitations_and_mails_last() {
        let ports = Ports::with_members(&[4, 5, 6])
            .with_member(7, false)
            .with_gathering(gathering(1, &[]))
            .with_notified(1, 5)
            .with_taken_out(1, 6, TakenOut::ByHand);
        assert_eq!(invited(&ports, &members(&[4, 5, 6, 7])).unwrap(), Ok(2));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "address members 4,5,6,7",
                "hold gathering 1",
                "lock invitations of 4,5,6 at 1",
                "store invitations 4@1,6@1",
                "queue invitation 104 with secret-1 for 4",
                "queue invitation 106 with secret-2 for 6",
                "commit",
            ])
        );
        let returned = ports.invitation(1, 6).unwrap();
        assert!(returned.stands() && returned.is_notified());
    }

    #[test]
    fn only_chosen_active_members_are_invited() {
        let ports = Ports::with_members(&[4, 5])
            .with_member(7, false)
            .with_gathering(gathering(1, &[]));
        assert_eq!(invited(&ports, &members(&[5, 7, 99])).unwrap(), Ok(1));
        assert!(ports.invitation(1, 5).is_some());
        assert!(ports.invitation(1, 7).is_none());
    }

    #[test]
    fn a_closed_gathering_refuses_every_mail_and_commits_nothing() {
        for (planned, closed) in [
            (cancelled(gathering(1, &[7])), Closed::Cancelled),
            (in_phase(Phase::Ended, gathering(1, &[7])), Closed::Ended),
        ] {
            let ports = Ports::with_members(&[4])
                .with_gathering(planned)
                .with_project(7, &[4])
                .with_notified(1, 4);
            let refusal = InvitationRefusal::Closed(closed);
            assert_eq!(invited(&ports, &members(&[4])).unwrap(), Err(refusal));
            assert_eq!(notified(&ports).unwrap(), Err(refusal));
            assert_eq!(reminded(&ports).unwrap(), Err(refusal));
            assert_eq!(resent(&ports, 104).unwrap(), Err(refusal));
            assert_eq!(changed(&ports, &[104], &[]).unwrap(), Err(refusal));
            let (address, hold) = ("address members 4", "hold gathering 1");
            let refused = [address, hold].repeat(4);
            assert_eq!(
                ports.journal(),
                Journal::of(&[refused, vec!["hold projects of 1", hold]].concat())
            );
        }
    }

    #[test]
    fn a_gathering_in_a_project_refuses_the_plain_invitation() {
        let ports = Ports::with_members(&[4]).with_gathering(gathering(1, &[7]));
        assert_eq!(
            invited(&ports, &members(&[4])).unwrap(),
            Err(InvitationRefusal::Closed(Closed::InProject))
        );
    }

    #[test]
    fn a_reminder_is_refused_after_the_deadline_while_a_resend_goes_out() {
        let planned = in_phase(Phase::DeadlinePassed, gathering(1, &[]));
        let ports = Ports::with_members(&[4])
            .with_gathering(planned)
            .with_notified(1, 4);
        assert_eq!(
            reminded(&ports).unwrap(),
            Err(InvitationRefusal::Closed(Closed::DeadlinePassed))
        );
        assert_eq!(resent(&ports, 104).unwrap(), Ok(()));
    }

    #[test]
    fn a_notification_reaches_active_members_who_are_not_notified() {
        let ports = Ports::with_members(&[4, 5, 6])
            .with_member(7, false)
            .with_gathering(gathering(1, &[7]))
            .with_placed(1, 4)
            .with_notified(1, 5)
            .with_taken_out(1, 6, TakenOut::ByHand)
            .with_placed(1, 7);
        assert_eq!(notified(&ports).unwrap(), Ok(1));
        assert!(
            ports
                .journal()
                .holds("queue invitation 104 with secret-1 for 4")
        );
        assert!(!ports.invitation(1, 7).unwrap().is_notified());
    }

    #[test]
    fn a_notification_leaves_out_a_member_who_arrives_while_it_waits_for_the_members() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4, 5])
            .with_placed(1, 4)
            .with_placed(1, 5)
            .with_last_invitation_arriving_while_members_are_addressed();
        assert_eq!(notified(&ports).unwrap(), Ok(1));
        assert!(!ports.invitation(1, 5).unwrap().is_notified());
    }

    #[test]
    fn a_reminder_reaches_an_inactive_member_only_outside_of_projects() {
        let ports = |projects: &[i64]| {
            Ports::with_members(&[4, 5])
                .with_member(7, false)
                .with_gathering(gathering(1, projects))
                .with_notified(1, 4)
                .with_answer(1, 5, accepted())
                .with_notified(1, 7)
        };
        assert_eq!(reminded(&ports(&[])).unwrap(), Ok(2));
        assert_eq!(reminded(&ports(&[7])).unwrap(), Ok(1));
    }

    #[test]
    fn nobody_to_remind_queues_no_mail_and_is_no_refusal() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[]))
            .with_answer(1, 4, accepted());
        assert_eq!(reminded(&ports).unwrap(), Ok(0));
    }

    #[test]
    fn a_resend_locks_the_member_then_the_gathering_and_then_the_invitation() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[]))
            .with_notified(1, 4);
        assert_eq!(resent(&ports, 104).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "address members 4",
                "hold gathering 1",
                "lock invitations of 4 at 1",
                "store invitations 4@1",
                "withdraw mails about invitation 104 for 4",
                "queue invitation 104 with secret-1 for 4",
                "commit",
            ])
        );
    }

    #[test]
    fn a_taken_out_invitation_is_neither_resent_nor_revoked() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[7]))
            .with_taken_out(1, 4, TakenOut::ByHand);
        let revoked = |ports: &Ports, id: i64| {
            run(revoke_invitation(ports, ports, &proof(), InvitationId(id))).unwrap()
        };
        for id in [104, 999] {
            let unknown = Err(InvitationRefusal::NotFound);
            assert_eq!(resent(&ports, id).unwrap(), unknown);
            assert_eq!(revoked(&ports, id), unknown);
        }
        assert!(!ports.journal().holds("commit"));
        assert!(ports.invitation(1, 4).unwrap().link().is_some());
    }

    #[test]
    fn a_resent_cancellation_locks_like_a_resend_and_stores_no_invitation() {
        let ports = Ports::with_members(&[])
            .with_member(4, false)
            .with_gathering(cancelled(gathering(1, &[7])))
            .with_notified(1, 4);
        assert_eq!(cancelled_again(&ports, 104).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "address members 4",
                "hold gathering 1",
                "lock invitations of 4 at 1",
                "withdraw mails about invitation 104 for 4",
                "queue cancellation of 1 about 104 for 4",
                "commit",
            ])
        );
    }

    #[test]
    fn a_cancellation_is_resent_only_while_the_cancelled_gathering_lasts() {
        for (planned, closed) in [
            (gathering(1, &[]), Closed::NotCancelled),
            (in_phase(Phase::Ended, gathering(1, &[])), Closed::Ended),
            (
                cancelled(in_phase(Phase::Ended, gathering(1, &[]))),
                Closed::Ended,
            ),
        ] {
            let ports = Ports::with_members(&[4])
                .with_gathering(planned)
                .with_notified(1, 4);
            assert_eq!(
                cancelled_again(&ports, 104).unwrap(),
                Err(InvitationRefusal::Closed(closed))
            );
            assert_eq!(
                ports.journal(),
                Journal::of(&["address members 4", "hold gathering 1"])
            );
        }
    }

    #[test]
    fn a_cancellation_is_not_resent_to_who_never_heard_of_the_gathering_or_is_taken_out() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(cancelled(gathering(1, &[7])))
            .with_taken_out(1, 4, TakenOut::ByHand)
            .with_placed(1, 5);
        for id in [104, 105, 999] {
            let refusal = Err(InvitationRefusal::NotFound);
            assert_eq!(cancelled_again(&ports, id).unwrap(), refusal, "{id}");
        }
        assert_eq!(ports.journal(), Journal::default());
    }

    #[test]
    fn a_mail_that_cannot_be_queued_commits_nothing() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[]))
            .failing_at("queue invitation 104 with secret-1 for 4");
        assert!(invited(&ports, &members(&[4])).is_err());
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_change_at_a_gathering_holds_its_projects_first_and_withdraws_mails_last() {
        let ports = Ports::with_members(&[4, 5, 6, 8])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4, 5, 6])
            .with_answer(1, 4, accepted())
            .with_taken_out(1, 5, TakenOut::WithLineUp)
            .with_notified(1, 6)
            .with_notified(1, 8);
        assert_eq!(
            changed(&ports, &[104, 106, 108], &[105, 106]).unwrap(),
            Ok(GatheringLineUpChanged {
                taken_off: 1,
                taken_back: 1
            })
        );
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold projects of 1",
                "hold gathering 1",
                "hold members 4,5",
                "lock invitations of 4,5 at 1",
                "store invitations 4@1,5@1",
                "withdraw mails about invitation 104",
                "commit",
            ])
        );
        let taken_off = ports.invitation(1, 4).unwrap();
        assert_eq!(taken_off.taken_out(), Some(TakenOut::ByHand));
        assert!(ports.invitation(1, 8).unwrap().stands());
    }

    #[test]
    fn a_member_whom_no_line_up_holds_is_missing_in_the_line_up_at_the_gathering() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4])
            .with_taken_out(1, 4, TakenOut::ByHand)
            .with_notified(1, 5);
        let listed = run(line_up_at_gathering(
            &ports,
            &ports,
            &ports,
            &ports,
            &proof(),
            WEEKEND,
        ));
        let ids: Vec<MemberId> = listed
            .unwrap()
            .unwrap()
            .iter()
            .map(|listed| listed.member.id)
            .collect();
        assert_eq!(ids, members(&[4]));
    }
}
