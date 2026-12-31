use participation_domain::{
    Beds, Car, GatheringId, MemberId, ProjectId, Response, ResponseCounts, Standing,
    cancellation_recipients,
};
use time::Date;
use use_case::{Failure, Transactions};

use crate::invitations::entries_of;
use crate::{
    Clock, InvitationEntry, MailState, Member, OrganizerProof, PlannedGathering, PlannedProject,
    Section, Store, Suppliers,
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ListedGathering {
    pub gathering: PlannedGathering,
    pub counts: ResponseCounts,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ListedProject {
    pub project: PlannedProject,
    pub active_line_up_count: usize,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringList {
    pub upcoming: Vec<ListedGathering>,
    pub past: Vec<ListedGathering>,
    pub projects: Vec<ListedProject>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectGatherings {
    pub upcoming: Vec<ListedGathering>,
    pub past_and_cancelled: Vec<ListedGathering>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct OverviewRow {
    pub member: Member,
    pub standing: Standing,
    pub outside_span: bool,
    pub mail: Option<MailState>,
    pub remindable: bool,
    pub notifiable: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Totals {
    pub counts: ResponseCounts,
    pub beds_needed: i64,
    pub beds_offered: i64,
    pub cars: i64,
    pub free_seats: i64,
    pub rides: i64,
}

impl Totals {
    fn of(rows: &[OverviewRow]) -> Self {
        let standings = rows.iter().map(|row| row.standing.clone());
        let mut totals = Self {
            counts: ResponseCounts::of(standings),
            ..Self::default()
        };
        for response in rows.iter().filter_map(|row| row.standing.response()) {
            totals.add(response);
        }
        totals
    }

    fn add(&mut self, response: &Response) {
        match response.beds() {
            Some(Beds::Need(count)) => self.beds_needed += i64::from(count),
            Some(Beds::Offer(count)) => self.beds_offered += i64::from(count),
            Some(Beds::None) | None => {}
        }
        match response.car() {
            Some(Car::Drive { free_seats }) => {
                self.cars += 1;
                self.free_seats += i64::from(free_seats);
            }
            Some(Car::Ride) => self.rides += 1,
            Some(Car::None) | None => {}
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Overview {
    pub gathering: PlannedGathering,
    pub rows: Vec<OverviewRow>,
    pub totals: Totals,
    pub sections: Vec<Section>,
    pub cancellation_mails: usize,
    pub left_to_invite: usize,
}

async fn with_counts<C: Send, S: Store<C>>(
    store: &S,
    connection: &mut C,
    gatherings: Vec<PlannedGathering>,
) -> Result<Vec<ListedGathering>, Failure> {
    let ids: Vec<GatheringId> = gatherings.iter().map(PlannedGathering::id).collect();
    let counts = store.counts_at(connection, &ids).await?;
    let counts_of = |id: GatheringId| {
        let found = counts.iter().find(|(gathering, _)| *gathering == id);
        found.map(|(_, counts)| *counts).unwrap_or_default()
    };
    Ok(gatherings
        .into_iter()
        .map(|gathering| ListedGathering {
            counts: counts_of(gathering.id()),
            gathering,
        })
        .collect())
}

async fn listed_projects<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    today: Date,
) -> Result<Vec<ListedProject>, Failure> {
    let projects = suppliers.all_projects(connection, today).await?;
    let in_line_ups = store.members_of_line_ups(connection).await?;
    let active: Vec<MemberId> = suppliers
        .active_members(connection)
        .await?
        .iter()
        .map(|member| member.id)
        .collect();
    let size_of = |project: ProjectId| {
        in_line_ups
            .iter()
            .filter(|(of, member)| *of == project && active.contains(member))
            .count()
    };
    Ok(projects
        .into_iter()
        .map(|project| ListedProject {
            active_line_up_count: size_of(project.id),
            project,
        })
        .collect())
}

pub async fn gathering_list<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
) -> Result<GatheringList, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let today = clock.today();
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let gatherings = suppliers
        .all_gatherings_by_first_day(connection, today)
        .await?;
    let listed = with_counts(store, connection, gatherings).await?;
    let projects = listed_projects(store, suppliers, connection, today).await?;
    transactions.commit(transaction).await?;
    let (mut past, upcoming): (Vec<ListedGathering>, Vec<ListedGathering>) = listed
        .into_iter()
        .partition(|listed| listed.gathering.gathering.has_ended());
    past.reverse();
    Ok(GatheringList {
        upcoming,
        past,
        projects,
    })
}

pub async fn project_list<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
) -> Result<Vec<ListedProject>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let projects = listed_projects(store, suppliers, connection, clock.today()).await?;
    transactions.commit(transaction).await?;
    Ok(projects)
}

pub async fn gatherings_of_project<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    project: ProjectId,
) -> Result<Option<ProjectGatherings>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let today = clock.today();
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    if suppliers
        .project(connection, project, today)
        .await?
        .is_none()
    {
        return Ok(None);
    }
    let gatherings = suppliers
        .gatherings_of_project_by_first_day(connection, project, today)
        .await?;
    let listed = with_counts(store, connection, gatherings).await?;
    transactions.commit(transaction).await?;
    let (upcoming, mut past_and_cancelled): (Vec<ListedGathering>, Vec<ListedGathering>) = listed
        .into_iter()
        .partition(|listed| listed.gathering.gathering.takes_members());
    past_and_cancelled.reverse();
    Ok(Some(ProjectGatherings {
        upcoming,
        past_and_cancelled,
    }))
}

pub async fn counts_of_gathering<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    id: GatheringId,
) -> Result<Option<ResponseCounts>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let planned = suppliers.gathering(connection, id, clock.today()).await?;
    let counts = store.counts_at(connection, &[id]).await?.pop();
    transactions.commit(transaction).await?;
    Ok(planned.map(|_| counts.map(|(_, counts)| counts).unwrap_or_default()))
}

pub async fn overview<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    id: GatheringId,
) -> Result<Option<Overview>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let today = clock.today();
    let Some(planned) = suppliers.gathering(connection, id, today).await? else {
        return Ok(None);
    };
    let standings = store.standings_at(connection, &[id]).await?;
    let entries = entries_of(store, suppliers, connection, &planned, &standings).await?;
    let left_to_invite = suppliers
        .active_members(connection)
        .await?
        .iter()
        .filter(|active| entries.iter().all(|entry| entry.member.id != active.id))
        .count();
    let sections = suppliers.sections(connection).await?;
    let cancellation_mails = if planned.gathering.takes_members() {
        let named = store.members_named(connection, id).await?;
        cancellation_recipients(&standings, &named).len()
    } else {
        0
    };
    transactions.commit(transaction).await?;
    let rows: Vec<OverviewRow> = entries
        .into_iter()
        .map(|entry| row_of(entry, &planned))
        .collect();
    Ok(Some(Overview {
        totals: Totals::of(&rows),
        gathering: planned,
        rows,
        sections,
        cancellation_mails,
        left_to_invite,
    }))
}

fn row_of(entry: InvitationEntry, planned: &PlannedGathering) -> OverviewRow {
    let gathering = &planned.gathering;
    let (first_day, last_day) = (gathering.first_day, gathering.last_day);
    let answer = entry.standing.answer.as_ref();
    let active = entry.member.active;
    OverviewRow {
        remindable: gathering.check_reminder().is_ok()
            && (active || gathering.reminds_inactive_members())
            && entry.standing.awaits_reminder(),
        notifiable: gathering.check_open().is_ok()
            && active
            && entry.standing.awaits_notification(),
        outside_span: answer
            .is_some_and(|answer| answer.response.lies_outside(first_day, last_day)),
        member: entry.member,
        standing: entry.standing,
        mail: entry.mail,
    }
}

#[cfg(test)]
mod tests {
    use participation_domain::{InvitationId, Phase, TakenOut};
    use use_case::testing::run;

    use super::*;
    use crate::testing::{
        Ports, accepted, cancelled, declined, gathering, in_phase, members, proof,
    };
    use crate::{MailSubject, notify_members, remind_members, revoke_invitation};

    fn ids(listed: &[ListedGathering]) -> Vec<i64> {
        let ids = listed.iter().map(|listed| listed.gathering.id().0);
        ids.collect()
    }

    fn overview_of(ports: &Ports) -> Overview {
        run(overview(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            GatheringId(1),
        ))
        .unwrap()
        .unwrap()
    }

    #[test]
    fn the_list_of_gatherings_splits_at_the_present_and_asks_each_port_once() {
        let ports = Ports::with_members(&[4, 5])
            .with_member(8, false)
            .with_gathering(in_phase(Phase::Ended, gathering(1, &[])))
            .with_gathering(in_phase(Phase::Ended, gathering(2, &[])))
            .with_gathering(cancelled(gathering(3, &[7])))
            .with_gathering(gathering(4, &[]))
            .with_project(7, &[4, 5, 8])
            .with_project(9, &[4])
            .with_answer(4, 4, accepted());
        let list = run(gathering_list(&ports, &ports, &ports, &ports, &proof())).unwrap();
        assert_eq!(
            ports.calls(),
            ["all gatherings", "counts", "all projects", "active members"]
        );
        assert_eq!(ids(&list.upcoming), [3, 4]);
        assert_eq!(ids(&list.past), [2, 1]);
        assert_eq!(list.upcoming[1].counts.accepted, 1);
        let sizes: Vec<usize> = list
            .projects
            .iter()
            .map(|listed| listed.active_line_up_count)
            .collect();
        assert_eq!(sizes, [2, 1]);
    }

    #[test]
    fn a_cancelled_gathering_of_a_project_stands_among_the_past_ones_latest_first() {
        let ports = Ports::with_members(&[])
            .with_gathering(in_phase(Phase::Ended, gathering(1, &[7])))
            .with_gathering(cancelled(gathering(2, &[7])))
            .with_gathering(gathering(3, &[7]))
            .with_project(7, &[]);
        let of = |project: i64| {
            let project = ProjectId(project);
            run(gatherings_of_project(
                &ports,
                &ports,
                &ports,
                &ports,
                &proof(),
                project,
            ))
            .unwrap()
        };
        let found = of(7).unwrap();
        assert_eq!(ids(&found.upcoming), [3]);
        assert_eq!(ids(&found.past_and_cancelled), [2, 1]);
        assert_eq!(of(9), None);
    }

    #[test]
    fn the_overview_keeps_the_order_of_the_port_and_adds_up_beds_and_cars() {
        let ports = Ports::with_members(&[4, 5, 6])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[])
            .with_asked(7, 9, &[1])
            .with_answer(1, 4, accepted())
            .with_answer(1, 5, declined("ill"))
            .with_taken_out(1, 6, TakenOut::ByHand)
            .with_mail(
                MailSubject::Invitation(InvitationId(104)),
                4,
                MailState::Sent,
            );
        let overview = overview_of(&ports);
        assert_eq!(
            ports.calls(),
            [
                "gathering",
                "members by last name",
                "newest mails",
                "active members",
                "sections"
            ]
        );
        let rows: Vec<MemberId> = overview.rows.iter().map(|row| row.member.id).collect();
        assert_eq!(rows, members(&[5, 4]));
        assert_eq!(overview.rows[1].mail, Some(MailState::Sent));
        let totals = overview.totals;
        assert_eq!((totals.counts.accepted, totals.counts.declined), (1, 1));
        assert_eq!((totals.beds_needed, totals.beds_offered), (2, 0));
        assert_eq!((totals.cars, totals.free_seats, totals.rides), (1, 3, 0));
        assert_eq!(overview.cancellation_mails, 3);
    }

    #[test]
    fn a_closed_gathering_announces_no_cancellation_mail() {
        for planned in [
            cancelled(gathering(1, &[])),
            in_phase(Phase::Ended, gathering(1, &[])),
        ] {
            let ports = Ports::with_members(&[4])
                .with_gathering(planned)
                .with_notified(1, 4);
            assert_eq!(overview_of(&ports).cancellation_mails, 0);
        }
    }

    #[test]
    fn active_members_without_a_row_are_left_to_invite_at_every_gathering() {
        let invited = |planned: PlannedGathering, ids: &[i64]| {
            let ports = Ports::with_members(&[4, 5, 6])
                .with_member(8, false)
                .with_gathering(planned);
            ids.iter()
                .fold(ports, |ports, id| ports.with_notified(1, *id))
        };
        let plain = || gathering(1, &[]);
        let taken_out = invited(plain(), &[4, 5]).with_taken_out(1, 6, TakenOut::ByHand);
        for (case, ports, left) in [
            ("no invitations", invited(plain(), &[]), 3),
            ("some left", invited(plain(), &[4, 5]), 1),
            ("nobody left", invited(plain(), &[4, 5, 6]), 0),
            ("inactive invited", invited(plain(), &[4, 5, 8]), 1),
            ("taken out", taken_out, 1),
            ("in a project", invited(gathering(1, &[7]), &[4, 5]), 1),
            ("cancelled", invited(cancelled(plain()), &[4, 5]), 1),
            (
                "ended",
                invited(in_phase(Phase::Ended, plain()), &[4, 5]),
                1,
            ),
        ] {
            assert_eq!(overview_of(&ports).left_to_invite, left, "{case}");
        }
    }

    fn with_every_kind_of_invitation(planned: PlannedGathering) -> Ports {
        let (inactive_pending, inactive_placed, revoked, answered_unnotified) = (7, 8, 9, 10);
        let ports = Ports::with_members(&[4, 5, 6, revoked, answered_unnotified, 11])
            .with_member(inactive_pending, false)
            .with_member(inactive_placed, false)
            .with_gathering(planned)
            .with_notified(1, 4)
            .with_placed(1, 5)
            .with_answer(1, 6, accepted())
            .with_notified(1, inactive_pending)
            .with_placed(1, inactive_placed)
            .with_notified(1, revoked)
            .with_placed(1, answered_unnotified)
            .answering_anew(1, answered_unnotified, accepted())
            .with_taken_out(1, 11, TakenOut::ByHand);
        let id = InvitationId(100 + revoked);
        run(revoke_invitation(&ports, &ports, &proof(), id))
            .unwrap()
            .unwrap();
        ports
    }

    fn mailed(ports: &Ports) -> Vec<i64> {
        let journal = ports.journal();
        let queued = |id: &i64| {
            ["queue invitation", "queue reminder"].iter().any(|text| {
                (1..=9).any(|secret| {
                    let about = 100 + id;
                    journal.holds(&format!("{text} {about} with secret-{secret} for {id}"))
                })
            })
        };
        (4..=11).filter(queued).collect()
    }

    fn flagged(overview: &Overview, flag: fn(&OverviewRow) -> bool) -> Vec<i64> {
        let rows = overview.rows.iter().filter(|row| flag(row));
        let mut ids: Vec<i64> = rows.map(|row| row.member.id.0).collect();
        ids.sort_unstable();
        ids
    }

    #[test]
    fn the_flags_of_the_rows_name_exactly_the_members_whom_the_mails_reach() {
        let none: &[i64] = &[];
        let plain = || gathering(1, &[]);
        for (planned, reminded, notified) in [
            (plain(), &[4, 7][..], &[5, 10][..]),
            (gathering(1, &[7]), &[4], &[5, 10]),
            (in_phase(Phase::DeadlinePassed, plain()), none, &[5, 10]),
            (in_phase(Phase::Begun, plain()), none, &[5, 10]),
            (in_phase(Phase::Ended, plain()), none, none),
            (cancelled(plain()), none, none),
        ] {
            let case = format!("{:?}", planned.gathering);
            let ports = with_every_kind_of_invitation(planned.clone());
            let overview = overview_of(&ports);
            assert_eq!(flagged(&overview, |row| row.remindable), reminded, "{case}");
            assert_eq!(flagged(&overview, |row| row.notifiable), notified, "{case}");

            let id = planned.id();
            let sent = run(remind_members(&ports, &ports, &ports, &ports, &proof(), id));
            assert_eq!(sent.unwrap().unwrap_or_default(), reminded.len(), "{case}");
            assert_eq!(mailed(&ports), reminded, "{case}");

            let ports = with_every_kind_of_invitation(planned);
            let sent = run(notify_members(&ports, &ports, &ports, &ports, &proof(), id));
            assert_eq!(sent.unwrap().unwrap_or_default(), notified.len(), "{case}");
            assert_eq!(mailed(&ports), notified, "{case}");
        }
    }

    #[test]
    fn counts_of_an_unknown_gathering_are_missing_and_of_an_empty_one_zero() {
        let ports = Ports::with_members(&[]).with_gathering(gathering(1, &[]));
        let counts = |id: i64| {
            let id = GatheringId(id);
            run(counts_of_gathering(
                &ports,
                &ports,
                &ports,
                &ports,
                &proof(),
                id,
            ))
            .unwrap()
        };
        assert_eq!(counts(1), Some(ResponseCounts::default()));
        assert_eq!(counts(9), None);
    }
}
