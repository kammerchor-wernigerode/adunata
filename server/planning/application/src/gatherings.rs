use std::error::Error;
use std::fmt;

use planning_domain::{
    GatheringId, GatheringProposal, GatheringRefusal, NewGathering, PlanningEvent, ProjectId,
    join_refusals, joining,
};
use time::Date;
use use_case::{Failure, Transactions, finish};

use crate::time_zones::known_zones;
use crate::{
    ChangeMail, ChangeMails, Clock, GatheringQueries, GatheringRepository, GatheringView,
    OrganizerProof, PlanningEvents, ProjectQueries, ProjectRepository, Refused, TimeZones,
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SaveRefusal {
    NotFound,
    Invalid(Vec<GatheringRefusal>),
    Refused,
    TellsMembers(ChangeMail),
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
    K: Clock + TimeZones,
{
    let mut transaction = transactions.begin().await?;
    let created = create(store, events, clock, &mut *transaction, proposal).await?;
    finish(transactions, transaction, created).await
}

async fn create<C, S, E, K>(
    store: &S,
    events: &E,
    clock: &K,
    connection: &mut C,
    proposal: GatheringProposal,
) -> Outcome<GatheringView>
where
    C: Send,
    S: GatheringRepository<C> + GatheringQueries<C> + ProjectRepository<C>,
    E: PlanningEvents<C>,
    K: Clock + TimeZones,
{
    let today = clock.today();
    let zones = known_zones(clock, &proposal);
    let known = store.lock_known(connection, &proposal.projects).await?;
    let gathering = match NewGathering::planned(proposal, &zones, &known, today) {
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
    saved(store, clock, connection, id, today).await.map(Ok)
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
    E: PlanningEvents<T::Connection> + ChangeMails<T::Connection>,
    K: Clock + TimeZones,
{
    let mut transaction = transactions.begin().await?;
    let changed = change(store, events, clock, &mut *transaction, id, proposal).await?;
    finish(transactions, transaction, changed).await
}

async fn change<C, S, E, K>(
    store: &S,
    events: &E,
    clock: &K,
    connection: &mut C,
    id: GatheringId,
    proposal: GatheringProposal,
) -> Outcome<GatheringView>
where
    C: Send,
    S: GatheringRepository<C> + GatheringQueries<C> + ProjectRepository<C>,
    E: PlanningEvents<C> + ChangeMails<C>,
    K: Clock + TimeZones,
{
    let today = clock.today();
    let zones = known_zones(clock, &proposal);
    let known = store.lock_known(connection, &proposal.projects).await?;
    let Some(mut gathering) = store
        .load_for_change_with_unended_of(connection, id, &proposal.projects, today)
        .await?
    else {
        return Ok(Err(SaveRefusal::NotFound));
    };
    let decision = proposal.notify_members;
    let expects_waiting_mail = decision == Some(false) && proposal.replaces_waiting_mail;
    let events_of_change = match gathering.revise(proposal, &zones, &known, today) {
        Ok(announced) => announced,
        Err(refusals) => return Ok(Err(refusals.into())),
    };
    GatheringRepository::store(store, connection, &gathering).await?;
    for event in events_of_change {
        if (decision.is_none() || expects_waiting_mail)
            && matches!(event, PlanningEvent::ScheduleOfGatheringChanged { .. })
        {
            let mail = events.change_mail_about(connection, id).await?;
            if mail.count > 0 && (decision.is_none() || !mail.replaces) {
                return Ok(Err(SaveRefusal::TellsMembers(mail)));
            }
        }
        if let Err(refused) = events.announce(connection, event).await? {
            return Ok(Err(refused.into()));
        }
    }
    saved(store, clock, connection, id, today).await.map(Ok)
}

async fn saved<C: Send, S: GatheringQueries<C>, Z: TimeZones>(
    store: &S,
    zones: &Z,
    connection: &mut C,
    id: GatheringId,
    today: Date,
) -> Result<GatheringView, Failure> {
    gathering_in(store, zones, connection, id, today)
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
    let coming = PlanningEvent::GatheringAboutToBeCancelled(id);
    if let Err(refused) = events.announce(connection, coming).await? {
        return Ok(Err(refused.into()));
    }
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
    let coming = PlanningEvent::GatheringAboutToBeCancelled(id);
    if let Err(refused) = events.announce(connection, coming).await? {
        return Ok(Err(refused.into()));
    }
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
    K: Clock + TimeZones,
{
    let mut transaction = transactions.begin().await?;
    let found = gathering_in(store, clock, &mut *transaction, id, clock.today()).await?;
    transactions.commit(transaction).await?;
    Ok(found)
}

pub async fn gathering_in<C: Send, Q: GatheringQueries<C>, Z: TimeZones>(
    queries: &Q,
    zones: &Z,
    connection: &mut C,
    id: GatheringId,
    today: Date,
) -> Result<Option<GatheringView>, Failure> {
    let found = queries.gathering(connection, id).await?;
    found
        .map(|record| GatheringView::on(today, zones, record))
        .transpose()
}

pub async fn all_gatherings_in<C: Send, Q: GatheringQueries<C>, Z: TimeZones>(
    queries: &Q,
    zones: &Z,
    connection: &mut C,
    today: Date,
) -> Result<Vec<GatheringView>, Failure> {
    let found = queries.all_gatherings(connection).await?;
    found
        .into_iter()
        .map(|record| GatheringView::on(today, zones, record))
        .collect()
}

pub async fn gatherings_of_project_in<C: Send, Q: GatheringQueries<C>, Z: TimeZones>(
    queries: &Q,
    zones: &Z,
    connection: &mut C,
    project: ProjectId,
    today: Date,
) -> Result<Vec<GatheringView>, Failure> {
    let found = queries.gatherings_of_project(connection, project).await?;
    found
        .into_iter()
        .map(|record| GatheringView::on(today, zones, record))
        .collect()
}

pub async fn gatherings_in<C: Send, Q: GatheringQueries<C>, Z: TimeZones>(
    queries: &Q,
    zones: &Z,
    connection: &mut C,
    ids: &[GatheringId],
    today: Date,
) -> Result<Vec<GatheringView>, Failure> {
    let found = queries.gatherings_by_id(connection, ids).await?;
    found
        .into_iter()
        .map(|record| GatheringView::on(today, zones, record))
        .collect()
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
    let Some(gathering) = queries.gathering(connection, id).await? else {
        return Ok(Err(SaveRefusal::NotFound));
    };
    if gathering.details.days.have_ended(today) {
        return Ok(Err(GatheringRefusal::Ended.into()));
    }
    let current: Vec<ProjectId> = gathering
        .projects
        .iter()
        .map(|project| project.id)
        .collect();
    let refusals = join_refusals(named, &current, gathering.is_cancelled(), &known);
    if refusals.is_empty() {
        Ok(Ok(joining(named, &current)))
    } else {
        Ok(Err(refusals.into()))
    }
}

#[cfg(test)]
mod tests {
    use planning_domain::{Edge, ProposedTime};
    use time::macros::{offset, time};
    use time::{Duration, Time};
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

    fn moved(ports: &Ports, notify_members: Option<bool>) -> Result<(), SaveRefusal> {
        let proposal = GatheringProposal {
            notify_members,
            ..proposal(&[])
        };
        run(change_gathering(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            ID,
            proposal,
        ))
        .unwrap()
        .map(|_| ())
    }

    #[test]
    fn an_undecided_change_of_the_schedule_names_who_it_would_tell_and_commits_nothing() {
        let mail = ChangeMail {
            count: 3,
            replaces: true,
        };
        let ports = Ports::default()
            .with_gathering(4, 7, &[])
            .with_change_mail(mail);
        assert_eq!(moved(&ports, None), Err(SaveRefusal::TellsMembers(mail)));
        assert!(!ports.journal().holds("commit"));
        assert!(
            !ports
                .journal()
                .holds("announce schedule of 4 with a mail: false")
        );
    }

    #[test]
    fn a_change_that_tells_nobody_is_saved_as_one_without_a_mail() {
        let ports = Ports::default().with_gathering(4, 7, &[]);
        assert_eq!(moved(&ports, None), Ok(()));
        assert!(
            ports
                .journal()
                .holds("announce schedule of 4 with a mail: false")
        );
        assert!(ports.journal().holds("commit"));
    }

    #[test]
    fn a_decided_change_is_saved_without_a_question() {
        let mail = ChangeMail {
            count: 3,
            replaces: false,
        };
        for decision in [true, false] {
            let ports = Ports::default()
                .with_gathering(4, 7, &[])
                .with_change_mail(mail);
            assert_eq!(moved(&ports, Some(decision)), Ok(()));
            let announced = format!("announce schedule of 4 with a mail: {decision}");
            assert!(ports.journal().holds(&announced));
        }
    }

    #[test]
    fn a_decision_that_counts_on_a_waiting_mail_is_asked_again_once_that_mail_left() {
        for (replaces, saved) in [(true, true), (false, false)] {
            let mail = ChangeMail { count: 3, replaces };
            let ports = Ports::default()
                .with_gathering(4, 7, &[])
                .with_change_mail(mail);
            let proposal = GatheringProposal {
                notify_members: Some(false),
                replaces_waiting_mail: true,
                ..proposal(&[])
            };
            let changed = run(change_gathering(
                &ports,
                &ports,
                &ports,
                &ports,
                &proof(),
                ID,
                proposal,
            ));
            let expected = if saved {
                Ok(())
            } else {
                Err(SaveRefusal::TellsMembers(mail))
            };
            assert_eq!(changed.unwrap().map(|_| ()), expected);
        }
    }

    #[test]
    fn a_refused_join_comes_before_the_question_about_the_mail() {
        let mail = ChangeMail {
            count: 3,
            replaces: false,
        };
        let ports = Ports::default()
            .with_gathering(4, 7, &[])
            .with_change_mail(mail)
            .refusing_events();
        assert_eq!(moved(&ports, None), Err(SaveRefusal::Refused));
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
    fn an_unknown_gathering_is_not_found() {
        let ports = Ports::default();
        assert_eq!(changed(&ports, &[]).unwrap(), Err(SaveRefusal::NotFound));
        assert_eq!(cancelled(&ports).unwrap(), Err(SaveRefusal::NotFound));
        assert_eq!(deleted(&ports).unwrap(), Err(SaveRefusal::NotFound));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "lock projects ",
                "load 4 with unended of ",
                "announce GatheringAboutToBeCancelled(GatheringId(4))",
                "load 4",
                "announce GatheringAboutToBeCancelled(GatheringId(4))",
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
    fn cancelling_announces_before_the_lock_and_after_the_write() {
        let ports = Ports::default().with_gathering(4, 0, &[]);
        assert_eq!(cancelled(&ports).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "announce GatheringAboutToBeCancelled(GatheringId(4))",
                "load 4",
                "store cancellation of 4",
                "announce GatheringCancelled(GatheringId(4))",
                "commit",
            ])
        );
    }

    #[test]
    fn deleting_an_open_gathering_announces_before_the_lock_and_before_the_delete() {
        let ports = Ports::default().with_gathering(4, 0, &[]);
        assert_eq!(deleted(&ports).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "announce GatheringAboutToBeCancelled(GatheringId(4))",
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
                "announce GatheringAboutToBeCancelled(GatheringId(4))",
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
            assert_eq!(view.last_day_to_answer, Some(TODAY + Duration::days(3)));
            (view.deadline_passed, view.begun, view.ended)
        };
        assert_eq!(read(3), (false, false, false));
        assert_eq!(read(4), (true, false, false));
        assert_eq!(read(10), (true, true, false));
        assert_eq!(read(11), (true, true, true));
    }

    #[test]
    fn every_list_of_gatherings_follows_the_given_day() {
        let ports = Ports::default().with_gathering(4, 10, &[2]);
        let day = TODAY + Duration::days(11);
        let mut connection = ports.connection();
        let all = run(all_gatherings_in(&ports, &ports, &mut *connection, day)).unwrap();
        let of_project = run(gatherings_of_project_in(
            &ports,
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

    fn at(time: Time, zone: &str) -> ProposedTime {
        ProposedTime {
            time,
            zone: zone.to_owned(),
            offset: None,
        }
    }

    #[test]
    fn a_saved_gathering_with_times_is_checked_against_the_zones() {
        let ports = Ports::default().with_gathering(99, 0, &[]);
        let created = |start: ProposedTime, end: ProposedTime| {
            let proposal = GatheringProposal {
                start: Some(start),
                end: Some(end),
                ..proposal(&[])
            };
            run(create_gathering(
                &ports,
                &ports,
                &ports,
                &ports,
                &proof(),
                proposal,
            ))
            .unwrap()
            .map(|_| ())
        };
        assert_eq!(
            created(at(time!(18:00), "Berlin"), at(time!(17:30), "Lisbon")),
            Ok(())
        );
        assert_eq!(
            created(at(time!(18:00), "Lisbon"), at(time!(18:30), "Berlin")),
            Err(GatheringRefusal::NotAfterStart.into())
        );
        assert_eq!(
            created(at(time!(18:00), "Berlin"), at(time!(18:30), "Atlantis")),
            Err(GatheringRefusal::UnknownTimeZone(Edge::End).into())
        );
    }

    #[test]
    fn a_read_gathering_carries_offset_and_rules_of_each_time() {
        let ports = Ports::default().with_times(4, "Berlin", "Lisbon");
        let view = run(gathering(&ports, &ports, &ports, ID)).unwrap().unwrap();
        let times = view.times.unwrap();
        assert_eq!(times.start.offset, offset!(+1));
        assert_eq!(times.start.rules.len(), 1);
        assert_eq!(times.end.offset, offset!(+0));
        let unknown = Ports::default().with_times(4, "Berlin", "Atlantis");
        assert!(run(gathering(&unknown, &unknown, &unknown, ID)).is_err());
    }
}
