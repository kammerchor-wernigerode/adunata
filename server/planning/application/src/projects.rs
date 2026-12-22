use std::error::Error;
use std::fmt;

use planning_domain::{ProjectDetails, ProjectId, compare_projects};
use time::Date;
use use_case::{Failure, Transactions, finish};

use crate::{
    Clock, NameTaken, OrganizerProof, PlanningEvents, ProjectQueries, ProjectRepository,
    ProjectView, Refused,
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ProjectRefusal {
    NotFound,
    NameTaken(String),
    Refused,
}

impl From<NameTaken> for ProjectRefusal {
    fn from(NameTaken(stored): NameTaken) -> Self {
        Self::NameTaken(stored)
    }
}

impl From<Refused> for ProjectRefusal {
    fn from(_: Refused) -> Self {
        Self::Refused
    }
}

type Outcome<T> = Result<Result<T, ProjectRefusal>, Failure>;

#[derive(Debug)]
struct SavedProjectIsGone;

impl fmt::Display for SavedProjectIsGone {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("a project was gone in the transaction that saved it")
    }
}

impl Error for SavedProjectIsGone {}

pub async fn create_project<T, S, K>(
    transactions: &T,
    store: &S,
    clock: &K,
    _: &OrganizerProof,
    details: ProjectDetails,
) -> Outcome<ProjectView>
where
    T: Transactions,
    S: ProjectRepository<T::Connection> + ProjectQueries<T::Connection>,
    K: Clock,
{
    let mut transaction = transactions.begin().await?;
    let created = match store.insert(&mut *transaction, &details).await? {
        Ok(id) => Ok(saved(store, &mut *transaction, id, clock.today()).await?),
        Err(taken) => Err(taken.into()),
    };
    finish(transactions, transaction, created).await
}

pub async fn change_project<T, S, K>(
    transactions: &T,
    store: &S,
    clock: &K,
    _: &OrganizerProof,
    id: ProjectId,
    details: ProjectDetails,
) -> Outcome<ProjectView>
where
    T: Transactions,
    S: ProjectRepository<T::Connection> + ProjectQueries<T::Connection>,
    K: Clock,
{
    let mut transaction = transactions.begin().await?;
    let changed = change(store, &mut *transaction, id, details, clock.today()).await?;
    finish(transactions, transaction, changed).await
}

async fn change<C, S>(
    store: &S,
    connection: &mut C,
    id: ProjectId,
    details: ProjectDetails,
    today: Date,
) -> Outcome<ProjectView>
where
    C: Send,
    S: ProjectRepository<C> + ProjectQueries<C>,
{
    let Some(mut project) = store.load_for_change(connection, id).await? else {
        return Ok(Err(ProjectRefusal::NotFound));
    };
    project.revise(details);
    if let Err(taken) = store.store(connection, &project).await? {
        return Ok(Err(taken.into()));
    }
    saved(store, connection, id, today).await.map(Ok)
}

async fn saved<C: Send, Q: ProjectQueries<C>>(
    queries: &Q,
    connection: &mut C,
    id: ProjectId,
    today: Date,
) -> Result<ProjectView, Failure> {
    project_in(queries, connection, id, today)
        .await?
        .ok_or_else(|| Failure::new(SavedProjectIsGone))
}

pub async fn delete_project<T, S, E>(
    transactions: &T,
    store: &S,
    events: &E,
    _: &OrganizerProof,
    id: ProjectId,
) -> Outcome<()>
where
    T: Transactions,
    S: ProjectRepository<T::Connection>,
    E: PlanningEvents<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let deleted = delete(store, events, &mut *transaction, id).await?;
    finish(transactions, transaction, deleted).await
}

async fn delete<C: Send, S: ProjectRepository<C>, E: PlanningEvents<C>>(
    store: &S,
    events: &E,
    connection: &mut C,
    id: ProjectId,
) -> Outcome<()> {
    let Some(project) = store.load_for_deletion(connection, id).await? else {
        return Ok(Err(ProjectRefusal::NotFound));
    };
    if let Err(refused) = events.announce(connection, project.delete()).await? {
        return Ok(Err(refused.into()));
    }
    store.delete(connection, id).await?;
    Ok(Ok(()))
}

pub async fn project<T, S, K>(
    transactions: &T,
    store: &S,
    clock: &K,
    id: ProjectId,
) -> Result<Option<ProjectView>, Failure>
where
    T: Transactions,
    S: ProjectQueries<T::Connection>,
    K: Clock,
{
    let mut transaction = transactions.begin().await?;
    let found = project_in(store, &mut *transaction, id, clock.today()).await?;
    transactions.commit(transaction).await?;
    Ok(found)
}

pub async fn project_in<C: Send, Q: ProjectQueries<C>>(
    queries: &Q,
    connection: &mut C,
    id: ProjectId,
    today: Date,
) -> Result<Option<ProjectView>, Failure> {
    let found = queries.project(connection, id, today).await?;
    Ok(found.map(|record| ProjectView::on(today, record)))
}

pub async fn all_projects_in<C: Send, Q: ProjectQueries<C>>(
    queries: &Q,
    connection: &mut C,
    today: Date,
) -> Result<Vec<ProjectView>, Failure> {
    let mut found = queries.all_projects(connection, today).await?;
    found.sort_by(|a, b| compare_projects(&a.standing, &b.standing, today));
    Ok(found
        .into_iter()
        .map(|record| ProjectView::on(today, record))
        .collect())
}

pub async fn projects_in<C: Send, Q: ProjectQueries<C>>(
    queries: &Q,
    connection: &mut C,
    ids: &[ProjectId],
    today: Date,
) -> Result<Vec<ProjectView>, Failure> {
    let found = queries.projects_by_id(connection, ids, today).await?;
    Ok(found
        .into_iter()
        .map(|record| ProjectView::on(today, record))
        .collect())
}

pub async fn projects_past_on_in<C: Send, Q: ProjectQueries<C>>(
    queries: &Q,
    connection: &mut C,
    day: Date,
) -> Result<Vec<ProjectId>, Failure> {
    queries.projects_past_on(connection, day).await
}

#[cfg(test)]
mod tests {
    use planning_domain::ProjectName;
    use time::Duration;
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, TODAY};

    const ID: ProjectId = ProjectId(2);

    fn proof() -> OrganizerProof {
        OrganizerProof::issued_by_access()
    }

    fn details() -> ProjectDetails {
        ProjectDetails {
            name: ProjectName::new("Passion").unwrap(),
            description: None,
        }
    }

    fn changed(ports: &Ports) -> Outcome<ProjectView> {
        run(change_project(ports, ports, ports, &proof(), ID, details()))
    }

    fn deleted(ports: &Ports) -> Outcome<()> {
        run(delete_project(ports, ports, ports, &proof(), ID))
    }

    #[test]
    fn a_taken_name_commits_nothing_and_names_the_stored_one() {
        let ports = Ports::default()
            .with_projects(&[2])
            .with_name_taken("PASSION");
        let taken = ProjectRefusal::NameTaken("PASSION".to_owned());
        let created = run(create_project(&ports, &ports, &ports, &proof(), details()));
        assert_eq!(created.unwrap(), Err(taken.clone()));
        assert_eq!(changed(&ports).unwrap(), Err(taken));
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_change_locks_the_project_before_it_writes() {
        let ports = Ports::default().with_projects(&[2]);
        assert!(changed(&ports).unwrap().is_ok());
        assert_eq!(
            ports.journal(),
            Journal::of(&["load project 2", "store project Passion", "commit"])
        );
    }

    #[test]
    fn an_unknown_project_is_neither_changed_nor_deleted() {
        let ports = Ports::default();
        assert_eq!(changed(&ports).unwrap(), Err(ProjectRefusal::NotFound));
        assert_eq!(deleted(&ports).unwrap(), Err(ProjectRefusal::NotFound));
        assert_eq!(
            ports.journal(),
            Journal::of(&["load project 2", "load project 2 for deletion"])
        );
    }

    #[test]
    fn a_deletion_is_announced_before_the_delete() {
        let ports = Ports::default().with_projects(&[2]);
        assert_eq!(deleted(&ports).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "load project 2 for deletion",
                "announce ProjectAboutToBeDeleted(ProjectId(2))",
                "delete project 2",
                "commit",
            ])
        );
    }

    #[test]
    fn a_refused_or_failed_deletion_commits_nothing() {
        let refusing = Ports::default().with_projects(&[2]).refusing_events();
        assert_eq!(deleted(&refusing).unwrap(), Err(ProjectRefusal::Refused));
        assert_eq!(
            refusing.journal(),
            Journal::of(&["load project 2 for deletion"])
        );
        let failing = Ports::default()
            .with_projects(&[2])
            .failing_at("delete project 2");
        assert!(deleted(&failing).is_err());
        assert!(!failing.journal().holds("commit"));
    }

    #[test]
    fn a_project_is_past_by_the_day_of_the_clock() {
        let ports = Ports::default().with_projects(&[2]);
        let past = |ports: &Ports| run(project(ports, ports, ports, ID)).unwrap().unwrap().past;
        assert!(!past(&ports));
        assert!(past(&ports.on(TODAY + Duration::days(1))));
    }

    #[test]
    fn projects_come_in_the_order_of_the_domain() {
        let ports = Ports::default()
            .with_projects(&[2, 1])
            .with_empty_project(3);
        let mut connection = ports.connection();
        let ids: Vec<i64> = run(all_projects_in(&ports, &mut *connection, TODAY))
            .unwrap()
            .into_iter()
            .map(|project| project.record.standing.id.0)
            .collect();
        assert_eq!(ids, [3, 1, 2]);
    }
}
