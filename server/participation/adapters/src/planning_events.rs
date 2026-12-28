use participation_application::{
    Instance, OutcomeChanged, Suppliers, gathering_about_to_be_deleted_in, gathering_cancelled_in,
    hold_recipients_of_cancellation_in, project_about_to_be_deleted_in,
    projects_of_gathering_changed_in,
};
use planning_application::{PlanningEvent, Refused};
use sqlx::{Acquire, PgConnection};
use use_case::Failure;

use crate::Tables;

pub struct PlanningEvents<P, I> {
    suppliers: P,
    instance: I,
}

impl<P, I> PlanningEvents<P, I> {
    pub fn new(suppliers: P, instance: I) -> Self {
        Self {
            suppliers,
            instance,
        }
    }
}

impl<P, I> planning_application::PlanningEvents<PgConnection> for PlanningEvents<P, I>
where
    P: Suppliers<PgConnection>,
    I: Instance,
{
    async fn announce(
        &self,
        connection: &mut PgConnection,
        event: PlanningEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        let (suppliers, instance) = (&self.suppliers, &self.instance);
        match event {
            PlanningEvent::GatheringAboutToBeCancelled(gathering) => loop {
                let mut savepoint = connection.begin().await?;
                if hold_recipients_of_cancellation_in(
                    &Tables,
                    suppliers,
                    &mut *savepoint,
                    gathering,
                )
                .await?
                {
                    savepoint.commit().await?;
                    break;
                }
                savepoint.rollback().await?;
            },
            PlanningEvent::GatheringCancelled(gathering) => {
                gathering_cancelled_in(&Tables, suppliers, instance, connection, gathering).await?;
            }
            PlanningEvent::GatheringAboutToBeDeleted {
                gathering,
                cancelled_by_deletion,
            } => {
                gathering_about_to_be_deleted_in(
                    &Tables,
                    suppliers,
                    instance,
                    connection,
                    gathering,
                    cancelled_by_deletion,
                )
                .await?;
            }
            PlanningEvent::ProjectsOfGatheringChanged {
                gathering,
                joined,
                confirmation,
                ..
            } => {
                let placed = projects_of_gathering_changed_in(
                    &Tables,
                    suppliers,
                    instance,
                    connection,
                    gathering,
                    &joined,
                    confirmation.as_deref(),
                )
                .await?;
                return Ok(placed.map_err(|OutcomeChanged| Refused));
            }
            PlanningEvent::ProjectAboutToBeDeleted(project) => {
                project_about_to_be_deleted_in(&Tables, suppliers, connection, project).await?;
            }
        }
        Ok(Ok(()))
    }
}
