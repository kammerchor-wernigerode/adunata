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
use crate::{invitations, joins, line_ups, mail, project_links};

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
    instance: mail::Instance,
}

#[expect(deprecated, reason = "the transitional adapter builds itself")]
impl Receivers {
    pub fn on(today: Date, instance: mail::Instance) -> Self {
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
        .map_err(|failure| sqlx_error(&failure))?;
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
        .map_err(|failure| sqlx_error(&failure))
}

pub async fn project(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<Project>, sqlx::Error> {
    planning_application::project_in(&Tables, connection, ProjectId(id), today)
        .await
        .map(|found| found.map(Project::from))
        .map_err(|failure| sqlx_error(&failure))
}

pub async fn projects(
    connection: &mut PgConnection,
    today: Date,
) -> Result<Vec<Project>, sqlx::Error> {
    planning_application::all_projects_in(&Tables, connection, today)
        .await
        .map(|found| found.into_iter().map(Project::from).collect())
        .map_err(|failure| sqlx_error(&failure))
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
    .map_err(|failure| sqlx_error(&failure))?;
    Ok(match checked {
        Ok(joining) => Some(Ok(joining.into_iter().map(|ProjectId(id)| id).collect())),
        Err(SaveRefusal::Invalid(refusals)) => Some(Err(planning_adapters::field_errors(refusals))),
        Err(SaveRefusal::NotFound | SaveRefusal::Refused) => None,
    })
}
