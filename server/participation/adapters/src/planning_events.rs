use participation_application::{
    HeardSchedule, HeardTime, HeardTimes, Instance, OutcomeChanged, Suppliers,
    change_mail_about_in, gathering_about_to_be_deleted_in, gathering_cancelled_in,
    hold_recipients_of_cancellation_in, project_about_to_be_deleted_in,
    projects_of_gathering_changed_in, schedule_of_gathering_changed_in,
};
use planning_application::{
    ChangeMail, ChangeMails, GatheringId, GatheringSchedule, PlanningEvent, Refused, ZonedTime,
};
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

fn heard(schedule: &GatheringSchedule) -> HeardSchedule {
    let time = |zoned: &ZonedTime| HeardTime {
        time: zoned.time,
        zone: zoned.zone.clone(),
    };
    HeardSchedule {
        first_day: schedule.days.first(),
        last_day: schedule.days.last(),
        times: schedule.days.times().map(|times| HeardTimes {
            start: time(&times.start),
            end: time(&times.end),
        }),
        days_probable: schedule.days_probable,
        places: schedule.places.as_slice().to_vec(),
        places_probable: schedule.places_probable,
    }
}

impl<P, I> ChangeMails<PgConnection> for PlanningEvents<P, I>
where
    P: Suppliers<PgConnection>,
    I: Instance,
{
    async fn change_mail_about(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<ChangeMail, Failure> {
        let mail = change_mail_about_in(
            &Tables,
            &self.suppliers,
            &self.instance,
            connection,
            gathering,
        )
        .await?;
        Ok(ChangeMail {
            count: mail.count,
            replaces: mail.replaces,
        })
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
            PlanningEvent::ScheduleOfGatheringChanged {
                gathering,
                before,
                notify_members,
            } => {
                schedule_of_gathering_changed_in(
                    &Tables,
                    suppliers,
                    instance,
                    connection,
                    gathering,
                    &heard(&before),
                    notify_members,
                )
                .await?;
            }
            PlanningEvent::ProjectAboutToBeDeleted(project) => {
                project_about_to_be_deleted_in(&Tables, suppliers, connection, project).await?;
            }
        }
        Ok(Ok(()))
    }
}
