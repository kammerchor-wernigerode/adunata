use participation_domain::{
    Beds, Car, GatheringId, MemberId, ProjectId, Response, ResponseCounts, Standing,
    cancellation_recipients,
};
use time::{Date, PrimitiveDateTime};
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
    pub changed_at: Option<PrimitiveDateTime>,
    pub outside_span: bool,
    pub mail: Option<MailState>,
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
    let entries = entries_of(suppliers, connection, &standings).await?;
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
        .map(|entry| row_of(entry, &planned, clock))
        .collect();
    Ok(Some(Overview {
        totals: Totals::of(&rows),
        gathering: planned,
        rows,
        sections,
        cancellation_mails,
    }))
}

fn row_of(entry: InvitationEntry, planned: &PlannedGathering, clock: &impl Clock) -> OverviewRow {
    let (first_day, last_day) = (planned.gathering.first_day, planned.gathering.last_day);
    let answer = entry.standing.answer.as_ref();
    OverviewRow {
        changed_at: answer.map(|answer| clock.wall_clock(answer.changed_at)),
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
    use time::macros::datetime;
    use use_case::testing::run;

    use super::*;
    use crate::MailSubject;
    use crate::testing::{
        Ports, accepted, cancelled, declined, gathering, in_phase, members, proof,
    };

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
                "sections"
            ]
        );
        let rows: Vec<MemberId> = overview.rows.iter().map(|row| row.member.id).collect();
        assert_eq!(rows, members(&[5, 4]));
        assert_eq!(overview.rows[1].mail, Some(MailState::Sent));
        assert_eq!(
            overview.rows[1].changed_at,
            Some(datetime!(2027-03-14 12:00))
        );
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
