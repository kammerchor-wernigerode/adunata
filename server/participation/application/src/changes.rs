use std::collections::{BTreeMap, BTreeSet};

use participation_domain::{
    ChangedParts, GatheringId, HeardSchedule, Invitation, InvitationId, MemberId, Phase, Standing,
    change_recipients, members_who_heard,
};
use time::{Duration, OffsetDateTime};
use use_case::{Failure, Transactions};

use crate::answers::own_standing;
use crate::events::announced;
use crate::placing::{told_current_state, withdraw_replaced};
use crate::{
    Clock, Instance, KeptAnswer, Mail, MailSubject, Member, PlannedGathering, Store, Suppliers,
};

const WAITING_TIME: Duration = Duration::minutes(5);
const TIME_BEFORE_NEXT_TRY: Duration = Duration::minutes(1);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ChangeMailToSend {
    pub count: usize,
    pub replaces: bool,
}

struct Told {
    member: MemberId,
    invitation: Option<InvitationId>,
    heard: HeardSchedule,
    changed: ChangedParts,
    waits: bool,
}

struct Audience {
    recipients: Vec<(MemberId, Option<InvitationId>)>,
    who_heard: BTreeSet<MemberId>,
    heard: BTreeMap<MemberId, HeardSchedule>,
    waiting: Vec<MemberId>,
}

impl Audience {
    async fn at<C: Send, S: Store<C>>(
        store: &S,
        connection: &mut C,
        gathering: GatheringId,
    ) -> Result<Self, Failure> {
        let standings = store.standings_at(connection, &[gathering]).await?;
        let mut named = store.members_named(connection, gathering).await?;
        named.extend(store.members_with_old_link(connection, gathering).await?);
        let declined = store
            .members_who_declined_when_asked(connection, gathering)
            .await?;
        Ok(Self {
            recipients: change_recipients(&standings, &named, &declined),
            who_heard: members_who_heard(&standings, &named),
            heard: store.heard_schedules_at(connection, gathering).await?,
            waiting: store
                .members_with_waiting_mail(connection, gathering)
                .await?,
        })
    }

    fn members(&self) -> impl Iterator<Item = MemberId> {
        self.recipients.iter().map(|(member, _)| *member)
    }

    fn members_with_waiting_mail(&self) -> Vec<MemberId> {
        let waits = |member: &MemberId| self.waiting.contains(member);
        self.members().filter(waits).collect()
    }

    fn into_told(self, planned: &PlannedGathering) -> Vec<Told> {
        let current = planned.schedule();
        let Self {
            recipients,
            mut heard,
            waiting,
            ..
        } = self;
        recipients
            .into_iter()
            .filter_map(|(member, invitation)| {
                let heard = heard.remove(&member)?;
                let changed = heard.changed_parts(&current)?;
                Some(Told {
                    member,
                    invitation,
                    heard,
                    changed,
                    waits: waiting.contains(&member),
                })
            })
            .collect()
    }
}

pub async fn change_mail_about_in<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    clock: &impl Clock,
    connection: &mut C,
    gathering: GatheringId,
) -> Result<ChangeMailToSend, Failure> {
    let planned = announced(suppliers, connection, gathering, clock.today()).await?;
    if !planned.gathering.takes_members() {
        return Ok(ChangeMailToSend {
            count: 0,
            replaces: false,
        });
    }
    let current = planned.schedule();
    let audience = Audience::at(store, connection, gathering).await?;
    let to_tell = |member: &MemberId| {
        let heard = audience.heard.get(member);
        heard.is_none_or(|known| *known != current)
    };
    Ok(ChangeMailToSend {
        count: audience.members().filter(to_tell).count(),
        replaces: audience.members_with_waiting_mail().iter().any(to_tell),
    })
}

pub async fn schedule_of_gathering_changed_in<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    clock: &impl Clock,
    connection: &mut C,
    gathering: GatheringId,
    before: &HeardSchedule,
    notify_members: bool,
) -> Result<(), Failure> {
    let planned = announced(suppliers, connection, gathering, clock.today()).await?;
    let current = planned.schedule();
    let audience = Audience::at(store, connection, gathering).await?;
    if *before != current {
        let missed_now: Vec<MemberId> = audience
            .who_heard
            .iter()
            .copied()
            .filter(|member| !audience.heard.contains_key(member))
            .collect();
        let held = suppliers
            .hold_members_against_deletion(connection, &missed_now)
            .await?;
        store
            .keep_heard_schedule(connection, gathering, &held, before)
            .await?;
    }
    let audience = Audience::at(store, connection, gathering).await?;
    let behind: Vec<MemberId> = audience
        .heard
        .iter()
        .filter(|(_, known)| **known != current)
        .map(|(member, _)| *member)
        .collect();
    let told = audience.into_told(&planned);
    let sends = told.iter().any(|told| notify_members || told.waits);
    if !sends || !planned.gathering.takes_members() {
        return end_wait(store, connection, &planned).await;
    }
    let due_at = clock.now() + WAITING_TIME;
    store
        .plan_change_mails(connection, gathering, due_at)
        .await?;
    if notify_members {
        store.let_mails_wait(connection, gathering, &behind).await?;
    }
    Ok(())
}

async fn end_wait<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    planned: &PlannedGathering,
) -> Result<(), Failure> {
    let current = planned.schedule();
    let heard = store.heard_schedules_at(connection, planned.id()).await?;
    let up_to_date = heard
        .into_iter()
        .filter(|(_, known)| *known == current)
        .map(|(member, _)| (planned.id(), member))
        .collect();
    told_current_state(store, connection, up_to_date).await?;
    store.drop_change_mails(connection, planned.id()).await
}

pub async fn members_with_waiting_change_mail<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    planned: &PlannedGathering,
) -> Result<Vec<MemberId>, Failure> {
    let audience = Audience::at(store, connection, planned.id()).await?;
    let mut told = audience.into_told(planned);
    told.retain(|told| told.waits);
    Ok(told.into_iter().map(|told| told.member).collect())
}

pub async fn send_due_change_mails<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
) -> Result<Vec<(GatheringId, Failure)>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let now = instance.now();
    let mut transaction = transactions.begin().await?;
    let due = store
        .gatherings_with_due_change_mails(&mut *transaction, now)
        .await?;
    transactions.commit(transaction).await?;
    let mut failed = Vec::new();
    for gathering in due {
        let sent = send_change_mails(transactions, store, suppliers, instance, gathering).await;
        if let Err(failure) = sent {
            failed.push((gathering, failure));
            let next_try = instance.now() + TIME_BEFORE_NEXT_TRY;
            if let Err(failure) = postpone(transactions, store, gathering, next_try).await {
                failed.push((gathering, failure));
            }
        }
    }
    Ok(failed)
}

async fn postpone<T: Transactions, S: Store<T::Connection>>(
    transactions: &T,
    store: &S,
    gathering: GatheringId,
    due_at: OffsetDateTime,
) -> Result<(), Failure> {
    let mut transaction = transactions.begin().await?;
    store
        .postpone_change_mails(&mut *transaction, gathering, due_at)
        .await?;
    transactions.commit(transaction).await
}

async fn send_change_mails<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    gathering: GatheringId,
) -> Result<(), Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    loop {
        let mut transaction = transactions.begin().await?;
        let sent = send_to_held(store, suppliers, instance, &mut *transaction, gathering).await?;
        if sent == Sent::Yes {
            return transactions.commit(transaction).await;
        }
    }
}

#[derive(PartialEq, Eq)]
enum Sent {
    Yes,
    RecipientArrived,
}

async fn send_to_held<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    gathering: GatheringId,
) -> Result<Sent, Failure> {
    let audience = Audience::at(store, connection, gathering).await?;
    let expected: Vec<MemberId> = audience.members().collect();
    let members = suppliers.address_members(connection, &expected).await?;
    suppliers.hold_gathering(connection, gathering).await?;
    let now: OffsetDateTime = instance.now();
    if !store
        .lock_due_change_mails(connection, gathering, now)
        .await?
    {
        return Ok(Sent::Yes);
    }
    let planned = announced(suppliers, connection, gathering, instance.today()).await?;
    if planned.gathering.takes_members() {
        let invitations = store
            .load_for_change_at(connection, &[gathering], &expected)
            .await?;
        let audience = Audience::at(store, connection, gathering).await?;
        let mut told = audience.into_told(&planned);
        told.retain(|told| told.waits);
        if told.iter().any(|told| !expected.contains(&told.member)) {
            return Ok(Sent::RecipientArrived);
        }
        let mails = mails_about(suppliers, instance, &planned, &invitations, &members, told)?;
        queue(store, suppliers, connection, gathering, mails).await?;
    }
    end_wait(store, connection, &planned).await?;
    Ok(Sent::Yes)
}

struct ChangeMails {
    with_new_link: Vec<Invitation>,
    letters: Vec<(Member, Mail)>,
    replaced: Vec<(MemberId, MailSubject)>,
}

fn takes_link(planned: &PlannedGathering, member: &Member, invitation: &Invitation) -> bool {
    planned.gathering.phase != Phase::Begun
        && member.active
        && invitation.stands()
        && invitation.is_notified()
        && invitation.link().is_some()
}

fn mails_about<C: Send, P: Suppliers<C>, I: Instance>(
    suppliers: &P,
    instance: &I,
    planned: &PlannedGathering,
    invitations: &[Invitation],
    members: &[Member],
    told: Vec<Told>,
) -> Result<ChangeMails, Failure> {
    let standings: Vec<Standing> = invitations.iter().map(Invitation::standing).collect();
    let mut mails = ChangeMails {
        with_new_link: Vec::new(),
        letters: Vec::new(),
        replaced: Vec::new(),
    };
    for told in told {
        let Some(member) = members.iter().find(|member| member.id == told.member) else {
            continue;
        };
        let own_invitation = invitations
            .iter()
            .find(|invitation| invitation.member() == member.id)
            .filter(|invitation| takes_link(planned, member, invitation));
        let secret = match own_invitation {
            Some(invitation) => {
                let secret = instance.create()?;
                let mut invitation = invitation.clone();
                invitation.mailed(secret.hash);
                mails.with_new_link.push(invitation);
                Some(secret.text)
            }
            None => None,
        };
        let answer = own_standing(&standings, planned.id(), member.id)
            .and_then(Standing::response)
            .map(|response| KeptAnswer {
                arrives_too_early: response
                    .period()
                    .arrives_before(planned.gathering.first_day),
                departs_too_late: response.period().departs_after(planned.gathering.last_day),
            });
        let mail = Mail::Change {
            invitation: told.invitation.filter(|_| secret.is_some()),
            earlier: Box::new(planned.as_heard(&told.heard, suppliers.times_of(&told.heard)?)),
            gathering: planned.clone(),
            changed: told.changed,
            answer,
            secret,
        };
        mails.letters.push((member.clone(), mail));
        let about = told.invitation.map(MailSubject::Invitation);
        mails.replaced.extend(about.map(|about| (member.id, about)));
    }
    Ok(mails)
}

async fn queue<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    gathering: GatheringId,
    mails: ChangeMails,
) -> Result<(), Failure> {
    if !mails.with_new_link.is_empty() {
        store
            .store_invitations(connection, &mails.with_new_link)
            .await?;
    }
    withdraw_replaced(suppliers, connection, mails.replaced).await?;
    let told = mails
        .letters
        .iter()
        .map(|(member, _)| (gathering, member.id))
        .collect();
    told_current_state(store, connection, told).await?;
    for (member, mail) in mails.letters {
        suppliers.queue(connection, &member, mail).await?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use participation_domain::{ProjectId, TakenOut};
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{
        NOW, Ports, TODAY, accepted, cancelled, declined, gathering, in_phase, proof,
    };
    use crate::{MailState, ask_members, invitations_of_gathering, notify_members, remind_members};

    const WEEKEND: GatheringId = GatheringId(1);

    fn a_week_earlier(planned: &PlannedGathering) -> PlannedGathering {
        let mut earlier = planned.clone();
        earlier.gathering.first_day = TODAY - Duration::WEEK;
        earlier.gathering.last_day = TODAY - Duration::WEEK;
        earlier
    }

    fn elsewhere(planned: &PlannedGathering) -> PlannedGathering {
        PlannedGathering {
            places: vec!["Bonn".to_owned()],
            ..planned.clone()
        }
    }

    fn question(ports: &Ports) -> (usize, bool) {
        let connection = &mut *ports.connection();
        let mail = run(change_mail_about_in(
            ports, ports, ports, connection, WEEKEND,
        ))
        .unwrap();
        (mail.count, mail.replaces)
    }

    fn changed(ports: &Ports, before: &PlannedGathering, notify_members: bool) {
        run(schedule_of_gathering_changed_in(
            ports,
            ports,
            ports,
            &mut *ports.connection(),
            WEEKEND,
            &before.schedule(),
            notify_members,
        ))
        .unwrap();
    }

    fn sent(ports: &Ports) -> Vec<GatheringId> {
        let failed = run(send_due_change_mails(ports, ports, ports, ports)).unwrap();
        failed.into_iter().map(|(gathering, _)| gathering).collect()
    }

    fn due(planned: PlannedGathering) -> Ports {
        let earlier = a_week_earlier(&planned);
        [1, 2, 3]
            .into_iter()
            .fold(
                Ports::with_members(&[1, 2, 3]).with_gathering(planned),
                |ports, member| ports.with_heard(member, &earlier),
            )
            .with_change_mails_due_at(1, NOW)
    }

    #[test]
    fn the_question_counts_who_would_hear_a_change_and_says_whether_a_mail_waits() {
        let now = gathering(1, &[]);
        let ports = Ports::with_members(&[1, 2, 3, 4])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_answer(1, 2, declined("ill"))
            .with_notified(1, 3)
            .with_heard(3, &now)
            .with_notified(1, 4)
            .with_heard(4, &a_week_earlier(&now));
        assert_eq!(question(&ports), (2, false));
        assert_eq!(question(&ports.with_change_mails_due_at(1, NOW)), (2, true));
    }

    #[test]
    fn a_restored_state_or_only_declines_leave_nobody_to_tell() {
        let now = gathering(1, &[]);
        let ports = Ports::with_members(&[1, 2])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_heard(1, &now)
            .with_answer(1, 2, declined("ill"));
        assert_eq!(question(&ports).0, 0);
    }

    #[test]
    fn a_change_keeps_what_each_member_heard_first_and_plans_the_mails_when_asked_to() {
        let now = gathering(1, &[]);
        let first = elsewhere(&now);
        let second = a_week_earlier(&now);
        let ports = Ports::with_members(&[1, 2])
            .with_gathering(now)
            .with_notified(1, 1)
            .with_heard(1, &first)
            .with_notified(1, 2);
        changed(&ports, &second, false);
        assert_eq!(ports.heard(1, 1), Some(first.schedule()));
        assert_eq!(ports.heard(1, 2), Some(second.schedule()));
        assert_eq!(ports.change_mails_due_at(1), None);
        changed(&ports, &second, true);
        assert_eq!(ports.change_mails_due_at(1), Some(NOW + WAITING_TIME));
    }

    #[test]
    fn a_member_who_declined_hears_the_first_state_again_after_coming_back() {
        let now = gathering(1, &[]);
        let before = a_week_earlier(&now);
        let ports =
            Ports::with_members(&[2])
                .with_gathering(now)
                .with_answer(1, 2, declined("ill"));
        changed(&ports, &before, true);
        assert_eq!(ports.heard(1, 2), Some(before.schedule()));
        assert_eq!(ports.change_mails_due_at(1), None);
    }

    #[test]
    fn a_save_that_ends_the_gathering_asks_nothing_and_plans_nothing() {
        let ended = in_phase(Phase::Ended, gathering(1, &[]));
        let ports = Ports::with_members(&[1])
            .with_gathering(ended.clone())
            .with_notified(1, 1);
        assert_eq!(question(&ports), (0, false));
        changed(&ports, &a_week_earlier(&ended), true);
        assert_eq!(ports.change_mails_due_at(1), None);
    }

    #[test]
    fn a_change_without_a_mail_reaches_only_the_members_whose_mail_already_waits() {
        let now = gathering(1, &[]);
        let ports = Ports::with_members(&[1, 2])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_heard(1, &a_week_earlier(&now))
            .with_change_mails_due_at(1, NOW)
            .with_notified(1, 2);
        changed(&ports, &elsewhere(&now), false);
        assert!(ports.heard(1, 2).is_some());
        let ports = ports.with_time_of_change_mails(1, NOW);
        assert!(queued(&ports, "about 101 in Date open with secret-1 for 1"));
        assert!(ports.heard(1, 2).is_some());
    }

    #[test]
    fn mails_that_a_reminder_made_needless_do_not_wait_any_more() {
        let now = gathering(1, &[]);
        let ports = Ports::with_members(&[1])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_change_mails_due_at(1, NOW);
        assert_eq!(question(&ports), (1, false));
        changed(&ports, &a_week_earlier(&now), false);
        assert_eq!(ports.change_mails_due_at(1), None);
    }

    #[test]
    fn a_repeated_save_with_a_decision_for_a_mail_plans_what_the_first_one_left_out() {
        let now = gathering(1, &[]);
        let ports = Ports::with_members(&[1, 2])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_heard(1, &a_week_earlier(&now))
            .with_notified(1, 2);
        changed(&ports, &now, true);
        assert_eq!(ports.change_mails_due_at(1), Some(NOW + WAITING_TIME));
        assert_eq!(ports.heard(1, 2), None);
    }

    #[test]
    fn a_member_whose_link_became_one_to_a_project_is_told() {
        let now = gathering(1, &[7]);
        let ports = Ports::with_members(&[1])
            .with_gathering(now.clone())
            .with_project(7, &[])
            .with_asked_through_join(7, 1, 1);
        assert_eq!(question(&ports), (1, false));
        changed(&ports, &a_week_earlier(&now), true);
        assert!(ports.heard(1, 1).is_some());
    }

    #[test]
    fn every_further_change_starts_the_waiting_time_again() {
        for notify_members in [true, false] {
            let now = gathering(1, &[]);
            let ports = Ports::with_members(&[1])
                .with_gathering(now.clone())
                .with_notified(1, 1)
                .with_heard(1, &elsewhere(&now))
                .with_change_mails_due_at(1, NOW + Duration::MINUTE);
            changed(&ports, &a_week_earlier(&now), notify_members);
            assert_eq!(ports.change_mails_due_at(1), Some(NOW + WAITING_TIME));
        }
    }

    #[test]
    fn a_restored_state_leaves_neither_a_waiting_mail_nor_anything_to_hear() {
        let now = gathering(1, &[]);
        let ports = Ports::with_members(&[1])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_heard(1, &now)
            .with_change_mails_due_at(1, NOW);
        changed(&ports, &a_week_earlier(&now), true);
        assert_eq!(ports.heard(1, 1), None);
        assert_eq!(ports.change_mails_due_at(1), None);
    }

    #[test]
    fn a_mark_set_and_cleared_before_the_mail_goes_out_tells_nobody() {
        let unmarked = gathering(1, &[]);
        let marked = PlannedGathering {
            days_probable: true,
            places_probable: true,
            ..unmarked.clone()
        };
        let set = Ports::with_members(&[1])
            .with_gathering(marked.clone())
            .with_notified(1, 1);
        changed(&set, &unmarked, true);
        assert_eq!(set.heard(1, 1), Some(unmarked.schedule()));
        assert_eq!(set.change_mails_due_at(1), Some(NOW + WAITING_TIME));
        let cleared = Ports::with_members(&[1])
            .with_gathering(unmarked.clone())
            .with_notified(1, 1)
            .with_heard(1, &unmarked)
            .with_change_mails_due_at(1, NOW);
        assert_eq!(question(&cleared).0, 0);
        changed(&cleared, &marked, false);
        assert_eq!(cleared.heard(1, 1), None);
        assert_eq!(cleared.change_mails_due_at(1), None);
    }

    #[test]
    fn due_mails_go_out_under_the_locks_in_order_with_a_new_link_each() {
        let ports = due(gathering(1, &[]))
            .with_answer(1, 1, accepted())
            .with_notified(1, 2);
        assert_eq!(sent(&ports), []);
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "commit",
                "address members 1,2",
                "hold gathering 1",
                "lock change mails of 1",
                "lock invitations of 1,2 at 1",
                "store invitations 1@1,2@1",
                "withdraw mails about invitation 101 for 1",
                "withdraw mails about invitation 102 for 2",
                "queue change of 1 about 101 in Date answered with secret-1 for 1",
                "queue change of 1 about 102 in Date open with secret-2 for 2",
                "commit",
            ])
        );
        assert_eq!(ports.heard(1, 1), None);
        assert_eq!(ports.change_mails_due_at(1), None);
    }

    #[test]
    fn no_mail_goes_out_before_its_time() {
        let ports = due(gathering(1, &[]))
            .with_notified(1, 1)
            .with_change_mails_due_at(1, NOW + Duration::SECOND);
        assert_eq!(sent(&ports), []);
        assert_eq!(ports.journal(), Journal::of(&["commit"]));
    }

    fn queued(ports: &Ports, mail: &str) -> bool {
        assert_eq!(sent(ports), []);
        assert_eq!(ports.change_mails_due_at(1), None);
        ports.journal().holds(&format!("queue change of 1 {mail}"))
    }

    #[test]
    fn a_member_who_declined_or_left_meanwhile_gets_no_mail() {
        let ports = due(gathering(1, &[]))
            .with_answer(1, 1, declined("ill"))
            .with_taken_out(1, 2, TakenOut::ByHand)
            .with_notified(1, 3);
        assert!(queued(&ports, "about 103 in Date open with secret-1 for 3"));
        assert!(ports.heard(1, 1).is_some());
        assert!(ports.heard(1, 2).is_some());
    }

    #[test]
    fn a_state_heard_already_or_a_closed_gathering_sends_nothing() {
        let now = gathering(1, &[]);
        let same = Ports::with_members(&[1])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_heard(1, &now)
            .with_change_mails_due_at(1, NOW);
        let closed = [cancelled(now.clone()), in_phase(Phase::Ended, now)]
            .map(|planned| due(planned).with_notified(1, 1));
        for ports in closed.into_iter().chain([same]) {
            assert!(!queued(
                &ports,
                "about 101 in Date open with secret-1 for 1"
            ));
            assert!(
                !ports
                    .journal()
                    .holds("withdraw mails about invitation 101 for 1")
            );
        }
    }

    #[test]
    fn a_begun_gathering_an_inactive_member_and_a_revoked_link_get_no_link() {
        let begun = due(in_phase(Phase::Begun, gathering(1, &[]))).with_notified(1, 1);
        assert!(queued(
            &begun,
            "about nothing in Date open with no link for 1"
        ));

        let now = gathering(1, &[]);
        let inactive = Ports::with_members(&[])
            .with_member(1, false)
            .with_gathering(now.clone())
            .with_answer(1, 1, accepted())
            .with_heard(1, &elsewhere(&now))
            .with_change_mails_due_at(1, NOW);
        assert!(queued(
            &inactive,
            "about nothing in Places answered with no link for 1"
        ));

        let revoked = due(gathering(1, &[])).with_notified(1, 1);
        run(crate::revoke_invitation(
            &revoked,
            &revoked,
            &proof(),
            InvitationId(101),
        ))
        .unwrap()
        .unwrap();
        assert!(queued(
            &revoked,
            "about nothing in Date open with no link for 1"
        ));
        assert!(revoked.invitation(1, 1).unwrap().link().is_none());
        let withdrawn = "withdraw mails about invitation 101 for 1";
        assert!(revoked.journal().holds(withdrawn));
    }

    #[test]
    fn a_named_member_gets_a_mail_about_no_invitation() {
        let ports = due(gathering(1, &[7]))
            .with_project(7, &[])
            .with_asked(7, 1, &[1])
            .with_asked(7, 2, &[1])
            .with_placed(1, 2)
            .with_asked(7, 3, &[1])
            .with_decline(7, 3, 1);
        assert!(queued(
            &ports,
            "about nothing in Date open with no link for 1"
        ));
        let journal = ports.journal();
        assert!(journal.holds("queue change of 1 about nothing in Date open with no link for 2"));
        assert!(!journal.holds("queue change of 1 about nothing in Date open with no link for 3"));
    }

    #[test]
    fn a_member_who_arrives_while_the_mails_wait_for_the_lock_is_addressed_too() {
        let ports = due(gathering(1, &[]))
            .with_notified(1, 1)
            .with_notified(1, 2)
            .with_last_invitation_arriving_while_members_are_addressed();
        assert!(queued(&ports, "about 102 in Date open with secret-2 for 2"));
        assert!(ports.journal().holds("address members 1,2"));
    }

    #[test]
    fn a_gathering_whose_mails_fail_waits_a_minute_and_leaves_the_others_alone() {
        let other = gathering(2, &[]);
        let ports = due(gathering(1, &[]))
            .with_notified(1, 1)
            .with_gathering(other.clone())
            .with_notified(2, 2)
            .with_heard(2, &a_week_earlier(&other))
            .with_change_mails_due_at(2, NOW)
            .failing_at("hold gathering 1");
        assert_eq!(sent(&ports), [WEEKEND]);
        assert_eq!(
            ports.change_mails_due_at(1),
            Some(NOW + TIME_BEFORE_NEXT_TRY)
        );
        assert!(
            ports
                .journal()
                .holds("queue change of 2 about 202 in Date open with secret-1 for 2")
        );
    }

    #[test]
    fn the_wait_for_the_next_try_starts_at_the_failure() {
        let ports = due(gathering(1, &[]))
            .with_notified(1, 1)
            .with_time_between_reads(Duration::HOUR)
            .failing_at("hold gathering 1");
        assert_eq!(sent(&ports), [WEEKEND]);
        let failed_at = NOW + Duration::HOUR;
        assert_eq!(
            ports.change_mails_due_at(1),
            Some(failed_at + TIME_BEFORE_NEXT_TRY)
        );
    }

    #[test]
    fn a_waiting_mail_that_the_change_makes_needless_is_not_replaced() {
        let now = gathering(1, &[]);
        let ports = Ports::with_members(&[1, 2])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_heard(1, &now)
            .with_change_mails_due_at(1, NOW)
            .with_notified(1, 2);
        assert_eq!(question(&ports), (1, false));
    }

    #[test]
    fn a_reminder_within_the_waiting_time_leaves_nothing_to_hear() {
        let ports = due(gathering(1, &[])).with_notified(1, 1);
        run(remind_members(
            &ports,
            &ports,
            &ports,
            &ports,
            &proof(),
            WEEKEND,
        ))
        .unwrap()
        .unwrap();
        assert_eq!(ports.heard(1, 1), None);
        assert!(!queued(
            &ports,
            "about 101 in Date open with secret-2 for 1"
        ));
    }

    #[test]
    fn an_invitation_mail_and_a_mail_of_a_project_leave_nothing_to_hear() {
        let invited = due(gathering(1, &[])).with_placed(1, 1);
        run(notify_members(
            &invited,
            &invited,
            &invited,
            &invited,
            &proof(),
            WEEKEND,
        ))
        .unwrap()
        .unwrap();
        assert_eq!(invited.heard(1, 1), None);
        assert!(invited.heard(1, 2).is_some());

        let asked = due(gathering(1, &[7])).with_project(7, &[]);
        run(ask_members(
            &asked,
            &asked,
            &asked,
            &asked,
            &proof(),
            ProjectId(7),
            &[MemberId(1)],
        ))
        .unwrap()
        .unwrap();
        assert_eq!(asked.heard(1, 1), None);
        assert!(asked.heard(1, 2).is_some());
    }

    #[derive(Clone, Copy, Debug)]
    enum Step {
        Save {
            place: &'static str,
            notify_members: bool,
        },
        Remind(i64),
        Decline(i64),
        Accept(i64),
    }

    #[derive(Clone, Default)]
    struct Expected {
        place: &'static str,
        heard: BTreeMap<i64, &'static str>,
        waiting: BTreeSet<i64>,
        declined: BTreeSet<i64>,
    }

    impl Expected {
        fn to_tell(&self) -> BTreeSet<i64> {
            let told =
                |member: &i64| self.heard[member] != self.place && !self.declined.contains(member);
            self.waiting.iter().copied().filter(told).collect()
        }

        fn after(&mut self, step: Step) {
            match step {
                Step::Save {
                    place,
                    notify_members,
                } => {
                    if place == self.place && !notify_members {
                        return;
                    }
                    self.place = place;
                    if notify_members {
                        let behind = self.heard.iter().filter(|(_, heard)| **heard != place);
                        self.waiting.extend(behind.map(|(member, _)| *member));
                    }
                    if self.to_tell().is_empty() {
                        self.waiting.clear();
                    }
                }
                Step::Remind(member) => {
                    self.heard.insert(member, self.place);
                    self.waiting.remove(&member);
                }
                Step::Decline(member) => {
                    self.declined.insert(member);
                }
                Step::Accept(member) => {
                    self.declined.remove(&member);
                }
            }
        }
    }

    fn carried_out(ports: Ports, step: Step) -> Ports {
        match step {
            Step::Save {
                place,
                notify_members,
            } => {
                let connection = &mut *ports.connection();
                let before = run(announced(&ports, connection, WEEKEND, TODAY)).unwrap();
                let ports = ports.with_places(1, &[place]);
                if notify_members || before.places != [place] {
                    changed(&ports, &before, notify_members);
                }
                ports
            }
            Step::Remind(member) => {
                let told = vec![(WEEKEND, MemberId(member))];
                run(told_current_state(&ports, &mut *ports.connection(), told)).unwrap();
                ports
            }
            Step::Decline(member) => ports.answering_anew(1, member, declined("ill")),
            Step::Accept(member) => ports.answering_anew(1, member, accepted()),
        }
    }

    fn sequences_of(steps: &[Step], length: usize) -> Vec<Vec<Step>> {
        (0..length).fold(vec![vec![]], |sequences, _| {
            let longer = |sequence: Vec<Step>| {
                steps
                    .iter()
                    .map(move |step| [sequence.as_slice(), &[*step]].concat())
            };
            sequences.into_iter().flat_map(longer).collect()
        })
    }

    #[test]
    fn every_order_of_saves_reminders_and_answers_mails_whoever_waits_and_is_behind() {
        let saves = ["A", "B", "C"].into_iter().flat_map(|place| {
            [true, false].map(|notify_members| Step::Save {
                place,
                notify_members,
            })
        });
        let steps: Vec<Step> = saves
            .chain([
                Step::Remind(1),
                Step::Remind(2),
                Step::Decline(1),
                Step::Accept(1),
            ])
            .collect();
        for sequence in sequences_of(&steps, 4) {
            let earlier = PlannedGathering {
                places: vec!["B".to_owned()],
                ..gathering(1, &[])
            };
            let mut ports = Ports::with_members(&[1, 2])
                .with_gathering(gathering(1, &[]))
                .with_places(1, &["A"])
                .with_answer(1, 1, accepted())
                .with_answer(1, 2, accepted())
                .with_heard(2, &earlier);
            let mut expected = Expected {
                place: "A",
                heard: BTreeMap::from([(1, "A"), (2, "B")]),
                ..Expected::default()
            };
            for step in &sequence {
                if let Step::Save { place, .. } = *step
                    && place != expected.place
                {
                    let mut without_a_mail = expected.clone();
                    without_a_mail.after(Step::Save {
                        place,
                        notify_members: false,
                    });
                    let still_goes_out = !without_a_mail.to_tell().is_empty();
                    ports = ports.with_places(1, &[place]);
                    assert_eq!(question(&ports).1, still_goes_out, "{sequence:?}");
                    ports = ports.with_places(1, &[expected.place]);
                }
                ports = carried_out(ports, *step);
                expected.after(*step);
            }
            if ports.change_mails_due_at(1).is_some() {
                ports = ports.with_time_of_change_mails(1, NOW);
            }
            assert_eq!(sent(&ports), []);
            let journal = ports.journal();
            let mailed = |member: &i64| {
                ["secret-1", "secret-2"].iter().any(|secret| {
                    journal.holds(&format!(
                        "queue change of 1 about 10{member} in Places answered with {secret} for {member}"
                    ))
                })
            };
            let mailed: BTreeSet<i64> = [1, 2].into_iter().filter(mailed).collect();
            assert_eq!(mailed, expected.to_tell(), "{sequence:?}");
        }
    }

    #[test]
    fn a_mail_waits_for_a_member_to_tell_while_the_change_mails_wait() {
        let states = |ports: &Ports| {
            let id = WEEKEND;
            let entries = run(invitations_of_gathering(
                ports,
                ports,
                ports,
                ports,
                &proof(),
                id,
            ));
            let mut states: Vec<_> = entries
                .unwrap()
                .into_iter()
                .map(|entry| (entry.member.id.0, entry.mail))
                .collect();
            states.sort_by_key(|(member, _)| *member);
            states
        };
        let now = gathering(1, &[]);
        let ports = Ports::with_members(&[1, 2])
            .with_gathering(now.clone())
            .with_notified(1, 1)
            .with_heard(1, &a_week_earlier(&now))
            .with_answer(1, 2, declined("ill"));
        assert_eq!(states(&ports), [(1, None), (2, None)]);
        let waiting = ports.with_change_mails_due_at(1, NOW);
        assert_eq!(states(&waiting), [(1, Some(MailState::Waiting)), (2, None)]);
        let about = MailSubject::Invitation(InvitationId(101));
        let failed = waiting.with_mail(about, 1, MailState::Failed);
        assert_eq!(states(&failed), [(1, Some(MailState::Failed)), (2, None)]);
    }
}
