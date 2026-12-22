use std::error::Error;
use std::fmt;

use planning_domain::{
    GatheringId, GatheringProposal, GatheringRefusal, NewGathering, PlanningEvent, ProjectId,
    join_refusals, joining,
};
use time::Date;
use use_case::{Failure, Transactions, finish};

use crate::{
    Clock, GatheringQueries, GatheringRepository, GatheringView, OrganizerProof, PlanningEvents,
    ProjectQueries, ProjectRepository, Refused,
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SaveRefusal {
    NotFound,
    Invalid(Vec<GatheringRefusal>),
    Refused,
}

impl From<Vec<GatheringRefusal>> for SaveRefusal {
    fn from(refusals: Vec<GatheringRefusal>) -> Self {
        Self::Invalid(refusals)
    }
}

impl From<GatheringRefusal> for SaveRefusal {
    fn from(refusal: GatheringRefusal) -> Self {
        Self::Invalid(vec![refusal])
    }
}

impl From<Refused> for SaveRefusal {
    fn from(_: Refused) -> Self {
        Self::Refused
    }
}

type Outcome<T> = Result<Result<T, SaveRefusal>, Failure>;

#[derive(Debug)]
struct SavedGatheringIsGone;

impl fmt::Display for SavedGatheringIsGone {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("a gathering was gone in the transaction that saved it")
    }
}

impl Error for SavedGatheringIsGone {}

pub async fn create_gathering<T, S, E, K>(
    transactions: &T,
    store: &S,
    events: &E,
    clock: &K,
    _: &OrganizerProof,
    proposal: GatheringProposal,
) -> Outcome<GatheringView>
where
    T: Transactions,
    S: GatheringRepository<T::Connection>
        + GatheringQueries<T::Connection>
        + ProjectRepository<T::Connection>,
    E: PlanningEvents<T::Connection>,
    K: Clock,
{
    let today = clock.today();
    let mut transaction = transactions.begin().await?;
    let created = create(store, events, &mut *transaction, proposal, today).await?;
    finish(transactions, transaction, created).await
}

async fn create<C, S, E>(
    store: &S,
    events: &E,
    connection: &mut C,
    proposal: GatheringProposal,
    today: Date,
) -> Outcome<GatheringView>
where
    C: Send,
    S: GatheringRepository<C> + GatheringQueries<C> + ProjectRepository<C>,
    E: PlanningEvents<C>,
{
    let known = store.lock_known(connection, &proposal.projects).await?;
    let gathering = match NewGathering::planned(proposal, &known, today) {
        Ok(gathering) => gathering,
        Err(refusals) => return Ok(Err(refusals.into())),
    };
    let id = GatheringRepository::insert(store, connection, &gathering).await?;
    if let Err(refused) = events
        .announce(connection, gathering.created_as(id))
        .await?
    {
        return Ok(Err(refused.into()));
    }
    saved(store, connection, id, today).await.map(Ok)
}

pub async fn change_gathering<T, S, E, K>(
    transactions: &T,
    store: &S,
    events: &E,
    clock: &K,
    _: &OrganizerProof,
    id: GatheringId,
    proposal: GatheringProposal,
) -> Outcome<GatheringView>
where
    T: Transactions,
    S: GatheringRepository<T::Connection>
        + GatheringQueries<T::Connection>
        + ProjectRepository<T::Connection>,
    E: PlanningEvents<T::Connection>,
    K: Clock,
{
    let today = clock.today();
    let mut transaction = transactions.begin().await?;
    let changed = change(store, events, &mut *transaction, id, proposal, today).await?;
    finish(transactions, transaction, changed).await
}

async fn change<C, S, E>(
    store: &S,
    events: &E,
    connection: &mut C,
    id: GatheringId,
    proposal: GatheringProposal,
    today: Date,
) -> Outcome<GatheringView>
where
    C: Send,
    S: GatheringRepository<C> + GatheringQueries<C> + ProjectRepository<C>,
    E: PlanningEvents<C>,
{
    let known = store.lock_known(connection, &proposal.projects).await?;
    let Some(mut gathering) = store
        .load_for_change_with_unended_of(connection, id, &proposal.projects, today)
        .await?
    else {
        return Ok(Err(SaveRefusal::NotFound));
    };
    let event = match gathering.revise(proposal, &known, today) {
        Ok(event) => event,
        Err(refusals) => return Ok(Err(refusals.into())),
    };
    GatheringRepository::store(store, connection, &gathering).await?;
    if let Err(refused) = events.announce(connection, event).await? {
        return Ok(Err(refused.into()));
    }
    saved(store, connection, id, today).await.map(Ok)
}

async fn saved<C: Send, S: GatheringQueries<C>>(
    store: &S,
    connection: &mut C,
    id: GatheringId,
    today: Date,
) -> Result<GatheringView, Failure> {
    gathering_in(store, connection, id, today)
        .await?
        .ok_or_else(|| Failure::new(SavedGatheringIsGone))
}

pub async fn cancel_gathering<T, S, E, K>(
    transactions: &T,
    store: &S,
    events: &E,
    clock: &K,
    _: &OrganizerProof,
    id: GatheringId,
) -> Outcome<()>
where
    T: Transactions,
    S: GatheringRepository<T::Connection>,
    E: PlanningEvents<T::Connection>,
    K: Clock,
{
    let today = clock.today();
    let mut transaction = transactions.begin().await?;
    let cancelled = cancel(store, events, &mut *transaction, id, today).await?;
    finish(transactions, transaction, cancelled).await
}

async fn cancel<C: Send, S: GatheringRepository<C>, E: PlanningEvents<C>>(
    store: &S,
    events: &E,
    connection: &mut C,
    id: GatheringId,
    today: Date,
) -> Outcome<()> {
    let Some(mut gathering) = store.load_for_change(connection, id).await? else {
        return Ok(Err(SaveRefusal::NotFound));
    };
    let event = match gathering.cancel(today) {
        Ok(event) => event,
        Err(refusal) => return Ok(Err(refusal.into())),
    };
    store.store_cancellation(connection, &gathering).await?;
    let announced = events.announce(connection, event).await?;
    Ok(announced.map_err(SaveRefusal::from))
}

pub async fn delete_gathering<T, S, E, K>(
    transactions: &T,
    store: &S,
    events: &E,
    clock: &K,
    _: &OrganizerProof,
    id: GatheringId,
) -> Outcome<()>
where
    T: Transactions,
    S: GatheringRepository<T::Connection>,
    E: PlanningEvents<T::Connection>,
    K: Clock,
{
    let today = clock.today();
    let mut transaction = transactions.begin().await?;
    let deleted = delete(store, events, &mut *transaction, id, today).await?;
    finish(transactions, transaction, deleted).await
}

async fn delete<C: Send, S: GatheringRepository<C>, E: PlanningEvents<C>>(
    store: &S,
    events: &E,
    connection: &mut C,
    id: GatheringId,
    today: Date,
) -> Outcome<()> {
    let Some(mut gathering) = store.load_for_change(connection, id).await? else {
        return Ok(Err(SaveRefusal::NotFound));
    };
    let event = gathering.delete(today);
    if let PlanningEvent::GatheringAboutToBeDeleted {
        cancelled_by_deletion: true,
        ..
    } = event
    {
        store.store_cancellation(connection, &gathering).await?;
    }
    if let Err(refused) = events.announce(connection, event).await? {
        return Ok(Err(refused.into()));
    }
    store.delete(connection, id).await?;
    Ok(Ok(()))
}

pub async fn gathering<T, S, K>(
    transactions: &T,
    store: &S,
    clock: &K,
    id: GatheringId,
) -> Result<Option<GatheringView>, Failure>
where
    T: Transactions,
    S: GatheringQueries<T::Connection>,
    K: Clock,
{
    let mut transaction = transactions.begin().await?;
    let found = gathering_in(store, &mut *transaction, id, clock.today()).await?;
    transactions.commit(transaction).await?;
    Ok(found)
}

pub async fn gathering_in<C: Send, Q: GatheringQueries<C>>(
    queries: &Q,
    connection: &mut C,
    id: GatheringId,
    today: Date,
) -> Result<Option<GatheringView>, Failure> {
    let found = queries.gathering(connection, id).await?;
    Ok(found.map(|record| GatheringView::on(today, record)))
}

pub async fn all_gatherings_in<C: Send, Q: GatheringQueries<C>>(
    queries: &Q,
    connection: &mut C,
    today: Date,
) -> Result<Vec<GatheringView>, Failure> {
    let found = queries.all_gatherings(connection).await?;
    Ok(found
        .into_iter()
        .map(|record| GatheringView::on(today, record))
        .collect())
}

pub async fn gatherings_of_project_in<C: Send, Q: GatheringQueries<C>>(
    queries: &Q,
    connection: &mut C,
    project: ProjectId,
    today: Date,
) -> Result<Vec<GatheringView>, Failure> {
    let found = queries.gatherings_of_project(connection, project).await?;
    Ok(found
        .into_iter()
        .map(|record| GatheringView::on(today, record))
        .collect())
}

pub async fn gatherings_in<C: Send, Q: GatheringQueries<C>>(
    queries: &Q,
    connection: &mut C,
    ids: &[GatheringId],
    today: Date,
) -> Result<Vec<GatheringView>, Failure> {
    let found = queries.gatherings_by_id(connection, ids).await?;
    Ok(found
        .into_iter()
        .map(|record| GatheringView::on(today, record))
        .collect())
}

pub async fn gatherings_ended_before_in<C: Send, Q: GatheringQueries<C>>(
    queries: &Q,
    connection: &mut C,
    day: Date,
) -> Result<Vec<GatheringId>, Failure> {
    queries.gatherings_ended_before(connection, day).await
}

pub async fn joining_projects_in<C, Q>(
    queries: &Q,
    connection: &mut C,
    id: GatheringId,
    named: &[ProjectId],
    today: Date,
) -> Outcome<Vec<ProjectId>>
where
    C: Send,
    Q: GatheringQueries<C> + ProjectQueries<C>,
{
    let known = queries.known_projects(connection, named).await?;
    let Some(gathering) = gathering_in(queries, connection, id, today).await? else {
        return Ok(Err(SaveRefusal::NotFound));
    };
    if gathering.ended {
        return Ok(Err(GatheringRefusal::Ended.into()));
    }
    let current: Vec<ProjectId> = gathering
        .record
        .projects
        .iter()
        .map(|project| project.id)
        .collect();
    let refusals = join_refusals(named, &current, gathering.record.is_cancelled(), &known);
    if refusals.is_empty() {
        Ok(Ok(joining(named, &current)))
    } else {
        Ok(Err(refusals.into()))
    }
}

#[cfg(test)]
mod tests {
    use time::Duration;
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, TODAY, proposal};

    const ID: GatheringId = GatheringId(4);

    fn proof() -> OrganizerProof {
        OrganizerProof::issued_by_access()
    }

    fn created(ports: &Ports, projects: &[i64]) -> Outcome<GatheringView> {
        let proposal = proposal(projects);
        run(create_gathering(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            proposal,
        ))
    }

    fn changed(ports: &Ports, projects: &[i64]) -> Outcome<GatheringView> {
        let proposal = proposal(projects);
        run(change_gathering(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            ID,
            proposal,
        ))
    }

    fn cancelled(ports: &Ports) -> Outcome<()> {
        run(cancel_gathering(ports, ports, ports, ports, &proof(), ID))
    }

    fn deleted(ports: &Ports) -> Outcome<()> {
        run(delete_gathering(ports, ports, ports, ports, &proof(), ID))
    }

    #[test]
    fn creating_locks_the_projects_and_announces_them_after_the_write() {
        let ports = Ports::default()
            .with_projects(&[2, 5])
            .with_gathering(99, 0, &[2, 5]);
        assert!(created(&ports, &[5, 2]).unwrap().is_ok());
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock projects 5,2",
                "insert Probe in 2,5",
                "announce projects of 99 joined 2,5 left  confirmed by None",
                "read 99",
                "commit",
            ])
        );
    }

    #[test]
    fn an_invalid_gathering_is_not_written() {
        let ports = Ports::default().with_projects(&[2]);
        assert_eq!(
            created(&ports, &[2, 7]).unwrap(),
            Err(GatheringRefusal::ProjectGone(ProjectId(7)).into())
        );
        assert_eq!(ports.journal(), Journal::of(&["lock projects 2,7"]));
    }

    #[test]
    fn changing_locks_projects_before_gatherings_and_announces_after_the_write() {
        let ports = Ports::default()
            .with_projects(&[2, 5])
            .with_gathering(4, 0, &[1, 2]);
        assert!(changed(&ports, &[2, 5]).unwrap().is_ok());
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock projects 2,5",
                "load 4 with unended of 2,5",
                "store 4 in 2,5",
                "announce projects of 4 joined 5 left 1 confirmed by Some(\"abc\")",
                "read 4",
                "commit",
            ])
        );
    }

    #[test]
    fn a_refused_join_commits_nothing() {
        let ports = Ports::default()
            .with_projects(&[2])
            .with_gathering(4, 0, &[])
            .refusing_events();
        assert_eq!(changed(&ports, &[2]).unwrap(), Err(SaveRefusal::Refused));
        assert_eq!(created(&ports, &[2]).unwrap(), Err(SaveRefusal::Refused));
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_refused_deletion_or_cancellation_commits_nothing_and_deletes_nothing() {
        let ports = Ports::default().with_gathering(4, 0, &[]).refusing_events();
        assert_eq!(deleted(&ports).unwrap(), Err(SaveRefusal::Refused));
        assert_eq!(cancelled(&ports).unwrap(), Err(SaveRefusal::Refused));
        assert!(!ports.journal().holds("delete gathering 4"));
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn an_unknown_gathering_announces_nothing() {
        let ports = Ports::default();
        assert_eq!(changed(&ports, &[]).unwrap(), Err(SaveRefusal::NotFound));
        assert_eq!(cancelled(&ports).unwrap(), Err(SaveRefusal::NotFound));
        assert_eq!(deleted(&ports).unwrap(), Err(SaveRefusal::NotFound));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock projects ",
                "load 4 with unended of ",
                "load 4",
                "load 4",
            ])
        );
    }

    #[test]
    fn an_ended_gathering_refuses_change_and_cancellation() {
        let ports = Ports::default().with_gathering(4, -1, &[]);
        let ended = SaveRefusal::from(GatheringRefusal::Ended);
        assert_eq!(changed(&ports, &[]).unwrap(), Err(ended.clone()));
        assert_eq!(cancelled(&ports).unwrap(), Err(ended));
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn cancelling_announces_after_the_write() {
        let ports = Ports::default().with_gathering(4, 0, &[]);
        assert_eq!(cancelled(&ports).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load 4",
                "store cancellation of 4",
                "announce GatheringCancelled(GatheringId(4))",
                "commit",
            ])
        );
    }

    #[test]
    fn deleting_an_open_gathering_stores_its_cancellation_and_announces_before_the_delete() {
        let ports = Ports::default().with_gathering(4, 0, &[]);
        assert_eq!(deleted(&ports).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load 4",
                "store cancellation of 4",
                "announce deletion of 4 that cancelled it: true",
                "delete gathering 4",
                "commit",
            ])
        );
    }

    #[test]
    fn deleting_an_ended_gathering_cancels_nothing() {
        let ports = Ports::default().with_gathering(4, -1, &[]);
        assert_eq!(deleted(&ports).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load 4",
                "announce deletion of 4 that cancelled it: false",
                "delete gathering 4",
                "commit",
            ])
        );
    }

    #[test]
    fn a_technical_error_after_the_event_commits_nothing() {
        let ports = Ports::default()
            .with_gathering(4, 0, &[])
            .failing_at("delete gathering 4");
        assert!(deleted(&ports).is_err());
        assert!(!ports.journal().holds("commit"));
        let ports = Ports::default()
            .with_gathering(4, 0, &[])
            .failing_at("announce GatheringCancelled(GatheringId(4))");
        assert!(cancelled(&ports).is_err());
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn derived_values_follow_the_day_of_the_clock() {
        let read = |days_later: i64| {
            let ports = Ports::default()
                .with_gathering(4, 10, &[])
                .on(TODAY + Duration::days(days_later));
            let view = run(gathering(&ports, &ports, &ports, ID)).unwrap().unwrap();
            assert_eq!(view.last_day_to_answer, Some(TODAY + Duration::days(2)));
            (view.deadline_passed, view.begun, view.ended)
        };
        assert_eq!(read(2), (false, false, false));
        assert_eq!(read(3), (true, false, false));
        assert_eq!(read(10), (true, true, false));
        assert_eq!(read(11), (true, true, true));
    }

    #[test]
    fn every_list_of_gatherings_follows_the_given_day() {
        let ports = Ports::default().with_gathering(4, 10, &[2]);
        let day = TODAY + Duration::days(11);
        let mut connection = ports.connection();
        let all = run(all_gatherings_in(&ports, &mut *connection, day)).unwrap();
        let of_project = run(gatherings_of_project_in(
            &ports,
            &mut *connection,
            ProjectId(2),
            day,
        ))
        .unwrap();
        assert_eq!(all, of_project);
        assert!(all[0].ended);
    }

    fn joins(ports: &Ports, named: &[i64]) -> Result<Vec<ProjectId>, SaveRefusal> {
        let named: Vec<ProjectId> = named.iter().copied().map(ProjectId).collect();
        let mut connection = ports.connection();
        run(joining_projects_in(
            ports,
            &mut *connection,
            ID,
            &named,
            TODAY,
        ))
        .unwrap()
    }

    #[test]
    fn a_check_names_the_projects_a_save_would_join_or_refuses_like_the_save() {
        let open = Ports::default()
            .with_projects(&[1, 2, 3])
            .with_gathering(4, 0, &[1]);
        assert_eq!(
            joins(&open, &[3, 1, 2]),
            Ok(vec![ProjectId(2), ProjectId(3)])
        );
        assert_eq!(
            joins(&open, &[8]),
            Err(GatheringRefusal::ProjectGone(ProjectId(8)).into())
        );
        let ended = Ports::default().with_gathering(4, -1, &[1]);
        assert_eq!(joins(&ended, &[8]), Err(GatheringRefusal::Ended.into()));
        assert_eq!(joins(&Ports::default(), &[]), Err(SaveRefusal::NotFound));
    }
}
