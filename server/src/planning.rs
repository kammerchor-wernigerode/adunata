use axum::http::request::Parts;
use axum::response::Response;
use planning_adapters::{Gathering, OrganizerCheck, Project, Tables, Wiring};
use planning_application::{
    Clock, GatheringId, GatheringView, OrganizerProof, PlanningEvent, PlanningEvents, ProjectId,
    Refused, Revision, SaveRefusal,
};
use sqlx::PgConnection;
use time::Date;
use use_case::Failure;

use crate::api::AppState;
use crate::database::sqlx_error;
use crate::validation::FieldError;
use crate::{delivery, invitations, joins, line_ups, project_links};

#[derive(Clone, Copy)]
pub struct Today(Date);

impl Clock for Today {
    fn today(&self) -> Date {
        self.0
    }
}

#[deprecated(
    note = "adapter that hands events of Planning to receivers in the old code, removed by the change that moves Participation"
)]
pub struct Receivers {
    today: Date,
    instance: delivery::Instance,
}

#[expect(deprecated, reason = "the transitional adapter builds itself")]
impl Receivers {
    pub fn on(today: Date, instance: delivery::Instance) -> Self {
        Self { today, instance }
    }
}

impl Wiring for AppState {
    type Transactions = roster_adapters::Database;
    type Clock = Today;
    type Events = Receivers;

    fn transactions(&self) -> roster_adapters::Database {
        roster_adapters::Database::new(self.pool.clone())
    }

    fn clock(&self) -> Today {
        Today(self.time_zone.today())
    }

    fn events(&self, clock: &Today) -> Receivers {
        Receivers::on(clock.today(), self.mail_instance())
    }
}

impl OrganizerCheck for AppState {
    async fn organizer(&self, parts: &mut Parts) -> Result<OrganizerProof, Response> {
        access_adapters::check(parts, self)
            .await
            .map(|_| OrganizerProof::issued_by_access())
    }
}

#[expect(deprecated, reason = "the transitional adapter implements its port")]
impl PlanningEvents<PgConnection> for Receivers {
    async fn announce(
        &self,
        connection: &mut PgConnection,
        event: PlanningEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        match event {
            PlanningEvent::GatheringCancelled(GatheringId(id)) => {
                invitations::gathering_cancelled(connection, id, self.today, &self.instance)
                    .await?;
            }
            PlanningEvent::GatheringAboutToBeDeleted {
                gathering: GatheringId(id),
                cancelled_by_deletion,
            } => {
                invitations::gathering_about_to_be_deleted(
                    connection,
                    id,
                    cancelled_by_deletion,
                    self.today,
                    &self.instance,
                )
                .await?;
                project_links::delete_of_gathering(connection, id).await?;
            }
            PlanningEvent::ProjectsOfGatheringChanged {
                gathering: GatheringId(id),
                joined,
                confirmation,
                ..
            } => {
                let joined: Vec<i64> = joined.into_iter().map(|ProjectId(id)| id).collect();
                let confirmation = confirmation.as_deref();
                let changed =
                    joins::projects_changed(connection, id, &joined, confirmation, self.today)
                        .await?;
                return Ok(changed.map_err(|_| Refused));
            }
            PlanningEvent::ProjectAboutToBeDeleted(ProjectId(id)) => {
                line_ups::project_about_to_be_deleted(connection, id).await?;
            }
        }
        Ok(Ok(()))
    }
}

pub async fn gathering(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<Gathering>, sqlx::Error> {
    let found = gathering_with_revision(connection, id, today).await?;
    Ok(found.map(|(gathering, _)| gathering))
}

pub async fn gathering_with_revision(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<(Gathering, Revision)>, sqlx::Error> {
    let found = planning_application::gathering_in(&Tables, connection, GatheringId(id), today)
        .await
        .map_err(sqlx_error)?;
    Ok(found.map(|view| {
        let revision = view.record.revision;
        (view.into(), revision)
    }))
}

pub async fn gatherings(
    connection: &mut PgConnection,
    today: Date,
) -> Result<Vec<Gathering>, sqlx::Error> {
    listed(planning_application::all_gatherings_in(&Tables, connection, today).await)
}

pub async fn gatherings_of_project(
    connection: &mut PgConnection,
    project_id: i64,
    today: Date,
) -> Result<Vec<Gathering>, sqlx::Error> {
    let project = ProjectId(project_id);
    listed(
        planning_application::gatherings_of_project_in(&Tables, connection, project, today).await,
    )
}

fn listed(found: Result<Vec<GatheringView>, Failure>) -> Result<Vec<Gathering>, sqlx::Error> {
    found
        .map(|views| views.into_iter().map(Gathering::from).collect())
        .map_err(sqlx_error)
}

pub async fn project(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<Project>, sqlx::Error> {
    planning_application::project_in(&Tables, connection, ProjectId(id), today)
        .await
        .map(|found| found.map(Project::from))
        .map_err(sqlx_error)
}

pub async fn projects(
    connection: &mut PgConnection,
    today: Date,
) -> Result<Vec<Project>, sqlx::Error> {
    planning_application::all_projects_in(&Tables, connection, today)
        .await
        .map(|found| found.into_iter().map(Project::from).collect())
        .map_err(sqlx_error)
}

pub async fn projects_to_join(
    connection: &mut PgConnection,
    id: i64,
    project_ids: &[i64],
    today: Date,
) -> Result<Option<Result<Vec<i64>, Vec<FieldError>>>, sqlx::Error> {
    let named: Vec<ProjectId> = project_ids.iter().copied().map(ProjectId).collect();
    let checked = planning_application::joining_projects_in(
        &Tables,
        connection,
        GatheringId(id),
        &named,
        today,
    )
    .await
    .map_err(sqlx_error)?;
    Ok(match checked {
        Ok(joining) => Some(Ok(joining.into_iter().map(|ProjectId(id)| id).collect())),
        Err(SaveRefusal::Invalid(refusals)) => Some(Err(planning_adapters::field_errors(refusals))),
        Err(SaveRefusal::NotFound | SaveRefusal::Refused) => None,
    })
}

#[cfg(test)]
mod integration {
    use planning_application::{
        Days, GatheringQueries, ProjectQueries, gatherings_ended_before_in, gatherings_in,
        hold_gathering_in, hold_project_in, hold_projects_in, hold_projects_of_gathering_in,
        hold_unended_gatherings_in, projects_in, projects_past_on_in,
    };
    use sqlx::PgPool;
    use time::Duration;
    use time::macros::date;

    use super::*;
    use crate::database::testing::{fresh_database, until_requests_wait};

    const TODAY: Date = date!(2027 - 03 - 14);

    async fn projects(pool: &PgPool, names: &[&str]) -> Vec<ProjectId> {
        let ids: Vec<i64> = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) SELECT unnest($1::text[]) RETURNING id",
        )
        .bind(names)
        .fetch_all(pool)
        .await
        .unwrap();
        ids.into_iter().map(ProjectId).collect()
    }

    async fn gathering_on(
        pool: &PgPool,
        last_day: Date,
        cancelled: bool,
        projects: &[ProjectId],
    ) -> GatheringId {
        let id: i64 = sqlx::query_scalar("INSERT INTO planning.gatherings (title, places, first_day, last_day, cancelled_at) VALUES ('Probe', '{Köln}', $1, $1, CASE WHEN $2 THEN now() END) RETURNING id")
            .bind(last_day)
            .bind(cancelled)
            .fetch_one(pool)
            .await
            .unwrap();
        for project in projects {
            sqlx::query("INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)")
                .bind(id)
                .bind(project.0)
                .execute(pool)
                .await
                .unwrap();
        }
        GatheringId(id)
    }

    async fn waits_until_the_end_of(
        holder: sqlx::Transaction<'static, sqlx::Postgres>,
        pool: &PgPool,
        statement: &'static str,
        id: i64,
    ) {
        let request = tokio::spawn({
            let pool = pool.clone();
            async move { sqlx::query(statement).bind(id).execute(&pool).await }
        });
        until_requests_wait(pool, 1).await;
        assert!(!request.is_finished(), "{statement} must wait");
        holder.rollback().await.unwrap();
        request.await.unwrap().unwrap();
    }

    const SHARE_PROJECT: &str = "SELECT 1 FROM planning.projects WHERE id = $1 FOR SHARE";
    const CHANGE_PROJECT: &str = "UPDATE planning.projects SET description = 'x' WHERE id = $1";
    const CHANGE_GATHERING: &str = "UPDATE planning.gatherings SET title = 'x' WHERE id = $1";

    #[tokio::test]
    async fn held_projects_come_in_ascending_order_and_keep_a_second_writer_of_a_line_up_out() {
        let database = fresh_database().await;
        let pool = database.pool();
        let ids = projects(&pool, &["Passion", "Requiem"]).await;

        let mut holder = pool.begin().await.unwrap();
        let named = [ids[1], ProjectId(999), ids[0]];
        let held = hold_projects_in(&Tables, &mut *holder, &named).await;
        assert_eq!(held.unwrap(), ids);
        waits_until_the_end_of(holder, &pool, SHARE_PROJECT, ids[1].0).await;

        let mut holder = pool.begin().await.unwrap();
        let held = hold_project_in(&Tables, &mut *holder, ids[0]).await;
        assert_eq!(held.unwrap(), Some(ids[0]));
        let unknown = hold_project_in(&Tables, &mut *holder, ProjectId(999)).await;
        assert_eq!(unknown.unwrap(), None);
        waits_until_the_end_of(holder, &pool, SHARE_PROJECT, ids[0].0).await;
    }

    #[tokio::test]
    async fn projects_of_a_gathering_are_shared_among_readers_and_closed_to_a_change() {
        let database = fresh_database().await;
        let pool = database.pool();
        let ids = projects(&pool, &["Passion", "Requiem", "Motetten"]).await;
        let gathering = gathering_on(&pool, TODAY, false, &[ids[1], ids[0]]).await;

        let mut holder = pool.begin().await.unwrap();
        let held = hold_projects_of_gathering_in(&Tables, &mut *holder, gathering).await;
        assert_eq!(held.unwrap(), ids[..2]);
        let mut reader = pool.begin().await.unwrap();
        let shared = hold_projects_of_gathering_in(&Tables, &mut *reader, gathering);
        let shared = tokio::time::timeout(std::time::Duration::from_secs(5), shared)
            .await
            .expect("a second reader must not wait");
        assert_eq!(shared.unwrap(), ids[..2]);
        reader.rollback().await.unwrap();
        waits_until_the_end_of(holder, &pool, CHANGE_PROJECT, ids[0].0).await;
    }

    #[tokio::test]
    async fn a_held_gathering_waits_with_its_change() {
        let database = fresh_database().await;
        let pool = database.pool();
        let gathering = gathering_on(&pool, TODAY, false, &[]).await;

        let mut holder = pool.begin().await.unwrap();
        let held = hold_gathering_in(&Tables, &mut *holder, gathering).await;
        assert_eq!(held.unwrap(), Some(gathering));
        let unknown = hold_gathering_in(&Tables, &mut *holder, GatheringId(999)).await;
        assert_eq!(unknown.unwrap(), None);
        waits_until_the_end_of(holder, &pool, CHANGE_GATHERING, gathering.0).await;
    }

    #[tokio::test]
    async fn unended_gatherings_are_held_with_cancelled_ones_and_without_ended_ones() {
        let database = fresh_database().await;
        let pool = database.pool();
        let ids = projects(&pool, &["Passion", "Requiem", "Motetten"]).await;
        let in_both = gathering_on(&pool, TODAY, false, &ids[..2]).await;
        let cancelled = gathering_on(&pool, TODAY, true, &[ids[1]]).await;
        gathering_on(&pool, TODAY - Duration::days(1), false, &[ids[0]]).await;
        gathering_on(&pool, TODAY, false, &[ids[2]]).await;

        let mut holder = pool.begin().await.unwrap();
        let named = [ids[1], ids[0]];
        let held = hold_unended_gatherings_in(&Tables, &mut *holder, &named, TODAY).await;
        assert_eq!(held.unwrap(), [in_both, cancelled]);
        waits_until_the_end_of(holder, &pool, CHANGE_GATHERING, cancelled.0).await;
    }

    #[tokio::test]
    async fn gatherings_ended_before_a_day_follow_the_rule_of_the_domain() {
        let database = fresh_database().await;
        let pool = database.pool();
        let the_day_before = gathering_on(&pool, TODAY - Duration::days(1), true, &[]).await;
        gathering_on(&pool, TODAY, false, &[]).await;
        let mut connection = pool.acquire().await.unwrap();

        let ended = gatherings_ended_before_in(&Tables, &mut *connection, TODAY)
            .await
            .unwrap();
        assert_eq!(ended, [the_day_before]);
        for record in Tables.all_gatherings(&mut connection).await.unwrap() {
            let days: Days = record.details.days;
            assert_eq!(ended.contains(&record.id), days.have_ended(TODAY));
        }
    }

    #[tokio::test]
    async fn projects_past_on_a_day_follow_the_rule_of_the_domain() {
        let database = fresh_database().await;
        let pool = database.pool();
        let ids = projects(
            &pool,
            &["Past", "Today", "Empty", "Past and cancelled", "Cancelled"],
        )
        .await;
        let yesterday = TODAY - Duration::days(1);
        gathering_on(&pool, yesterday, false, &[ids[0], ids[1], ids[4]]).await;
        gathering_on(&pool, TODAY, false, &[ids[1]]).await;
        gathering_on(&pool, yesterday, true, &[ids[3]]).await;
        gathering_on(&pool, TODAY, true, &[ids[4]]).await;
        let mut connection = pool.acquire().await.unwrap();

        let past = projects_past_on_in(&Tables, &mut *connection, TODAY)
            .await
            .unwrap();
        assert_eq!(past, [ids[0], ids[3]]);
        for record in Tables.all_projects(&mut connection, TODAY).await.unwrap() {
            let standing = record.standing;
            assert_eq!(past.contains(&standing.id), standing.is_past(TODAY));
        }
    }

    #[tokio::test]
    async fn many_gatherings_come_by_first_day_and_many_projects_by_name_ignoring_case() {
        let database = fresh_database().await;
        let pool = database.pool();
        let ids = projects(&pool, &["requiem", "Zauberflöte", "Passion"]).await;
        let later = gathering_on(&pool, TODAY + Duration::days(1), true, &[ids[0]]).await;
        let sooner = gathering_on(&pool, TODAY, false, &[]).await;
        gathering_on(&pool, TODAY, false, &[]).await;
        let mut connection = pool.acquire().await.unwrap();

        let named = [later, sooner, GatheringId(999)];
        let found: Vec<(GatheringId, bool)> =
            gatherings_in(&Tables, &mut *connection, &named, TODAY)
                .await
                .unwrap()
                .into_iter()
                .map(|view| (view.record.id, view.record.is_cancelled()))
                .collect();
        assert_eq!(found, [(sooner, false), (later, true)]);

        let found: Vec<ProjectId> = projects_in(&Tables, &mut *connection, &ids, TODAY)
            .await
            .unwrap()
            .into_iter()
            .map(|view| view.record.standing.id)
            .collect();
        assert_eq!(found, [ids[2], ids[0], ids[1]]);
    }
}
