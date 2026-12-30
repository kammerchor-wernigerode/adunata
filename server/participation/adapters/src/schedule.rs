use std::error::Error;
use std::fmt;

use participation_application::{
    Gathering, GatheringId, HeardSchedule, HeardTime, JoinObstacle, JoinRefusal, NamedProject,
    Phase, PlannedGathering, PlannedProject, PlannedTime, PlannedTimes, ProjectId, Revision,
    Schedule, ZoneRule,
};
use planning_application as planning;
use planning_application::{
    Days, GatheringQueries, GatheringRefusal, GatheringRepository, GatheringView, ProjectQueries,
    ProjectRepository, ProjectView, SaveRefusal, TimeZones, all_gatherings_in, all_projects_in,
    gathering_in, gatherings_ended_before_in, gatherings_in, gatherings_of_project_in,
    hold_gathering_in, hold_project_in, hold_projects_in, hold_projects_of_gathering_in,
    hold_unended_gatherings_in, joining_projects_in, planned_times, project_in, projects_in,
    projects_past_on_in,
};
use sqlx::PgConnection;
use time::Date;
use use_case::Failure;

use crate::Contexts;

#[derive(Debug)]
struct UnexpectedRefusal(SaveRefusal);

impl fmt::Display for UnexpectedRefusal {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            formatter,
            "Planning refused to name joining projects for {:?}",
            self.0
        )
    }
}

impl Error for UnexpectedRefusal {}

fn phase_of(view: &GatheringView) -> Phase {
    if view.ended {
        Phase::Ended
    } else if view.begun {
        Phase::Begun
    } else if view.deadline_passed {
        Phase::DeadlinePassed
    } else {
        Phase::Open
    }
}

fn rule(rule: &planning::ZoneRule) -> ZoneRule {
    ZoneRule {
        began: rule.began,
        offset_before: rule.offset_before,
        offset: rule.offset,
        daylight: rule.daylight,
    }
}

fn time(planned: planning::PlannedTime) -> PlannedTime {
    PlannedTime {
        time: planned.time.time,
        zone: planned.time.zone,
        offset: planned.offset,
        rules: planned.rules.iter().map(rule).collect(),
    }
}

fn times(planned: planning::PlannedTimes) -> PlannedTimes {
    PlannedTimes {
        start: time(planned.start),
        end: time(planned.end),
    }
}

fn planned(view: GatheringView) -> PlannedGathering {
    let phase = phase_of(&view);
    let record = view.record;
    let mut projects: Vec<ProjectId> = record.projects.iter().map(|project| project.id).collect();
    projects.sort_unstable();
    PlannedGathering {
        gathering: Gathering {
            id: record.id,
            first_day: record.details.days.first(),
            last_day: record.details.days.last(),
            cancelled: record.is_cancelled(),
            phase,
            projects,
        },
        title: record.details.title.as_str().to_owned(),
        places: record.details.places.as_slice().to_vec(),
        places_probable: record.details.places_probable,
        description: record
            .details
            .description
            .map(|description| description.as_str().to_owned()),
        times: view.times.map(times),
        days_probable: record.details.days_probable,
        deadline_days: record.details.deadline.map(|deadline| deadline.days()),
        last_day_to_answer: view.last_day_to_answer,
        deadline_passed: view.deadline_passed,
        projects_by_name: record
            .projects
            .into_iter()
            .map(|project| NamedProject {
                id: project.id,
                name: project.name,
            })
            .collect(),
        cancelled_at: record.cancelled_at,
        revision: Revision {
            created_at: record.revision.created_at,
            changed_at: record.revision.changed_at,
            version: record.revision.version,
        },
    }
}

fn all_planned(views: Vec<GatheringView>) -> Vec<PlannedGathering> {
    views.into_iter().map(planned).collect()
}

fn planned_project(view: ProjectView) -> PlannedProject {
    let details = view.record.details;
    let standing = view.record.standing;
    PlannedProject {
        id: standing.id,
        name: details.name.as_str().to_owned(),
        description: details
            .description
            .map(|description| description.as_str().to_owned()),
        first_day: standing.first_day,
        last_day: standing.last_day,
        gathering_count: standing.gathering_count,
        past: view.past,
    }
}

fn all_planned_projects(views: Vec<ProjectView>) -> Vec<PlannedProject> {
    views.into_iter().map(planned_project).collect()
}

fn obstacle(refusal: &GatheringRefusal) -> Option<JoinObstacle> {
    match refusal {
        GatheringRefusal::JoinOfCancelled => Some(JoinObstacle::GatheringCancelled),
        GatheringRefusal::Ended => Some(JoinObstacle::GatheringEnded),
        GatheringRefusal::ProjectGone(project) => Some(JoinObstacle::ProjectGone(*project)),
        _ => None,
    }
}

fn join_refusal(refusal: SaveRefusal) -> Result<JoinRefusal, Failure> {
    let obstacles = match &refusal {
        SaveRefusal::NotFound => return Ok(JoinRefusal::NotFound),
        SaveRefusal::Invalid(refusals) => refusals.iter().map(obstacle).collect(),
        SaveRefusal::Refused | SaveRefusal::TellsMembers(_) => None,
    };
    obstacles
        .map(JoinRefusal::Refused)
        .ok_or_else(|| Failure::new(UnexpectedRefusal(refusal)))
}

impl<R, P, Z, D, T> Schedule<PgConnection> for Contexts<R, P, Z, D, T>
where
    R: Sync,
    P: GatheringQueries<PgConnection>
        + GatheringRepository<PgConnection>
        + ProjectQueries<PgConnection>
        + ProjectRepository<PgConnection>,
    Z: TimeZones,
    D: Sync,
    T: Sync,
{
    fn times_of(&self, heard: &HeardSchedule) -> Result<Option<PlannedTimes>, Failure> {
        let zoned = |heard: &HeardTime| planning::ZonedTime {
            time: heard.time,
            zone: heard.zone.clone(),
        };
        let stored = heard.times.as_ref().map(|times| planning::Times {
            start: zoned(&times.start),
            end: zoned(&times.end),
        });
        let days = Days::restored(heard.first_day, heard.last_day, stored);
        Ok(planned_times(&self.zones, &days)?.map(times))
    }

    async fn gathering(
        &self,
        connection: &mut PgConnection,
        id: GatheringId,
        today: Date,
    ) -> Result<Option<PlannedGathering>, Failure> {
        let found = gathering_in(&self.planning, &self.zones, connection, id, today).await?;
        Ok(found.map(planned))
    }

    async fn gatherings_by_first_day(
        &self,
        connection: &mut PgConnection,
        ids: &[GatheringId],
        today: Date,
    ) -> Result<Vec<PlannedGathering>, Failure> {
        gatherings_in(&self.planning, &self.zones, connection, ids, today)
            .await
            .map(all_planned)
    }

    async fn gatherings_of_project_by_first_day(
        &self,
        connection: &mut PgConnection,
        project: ProjectId,
        today: Date,
    ) -> Result<Vec<PlannedGathering>, Failure> {
        gatherings_of_project_in(&self.planning, &self.zones, connection, project, today)
            .await
            .map(all_planned)
    }

    async fn all_gatherings_by_first_day(
        &self,
        connection: &mut PgConnection,
        today: Date,
    ) -> Result<Vec<PlannedGathering>, Failure> {
        all_gatherings_in(&self.planning, &self.zones, connection, today)
            .await
            .map(all_planned)
    }

    async fn project(
        &self,
        connection: &mut PgConnection,
        id: ProjectId,
        today: Date,
    ) -> Result<Option<PlannedProject>, Failure> {
        let found = project_in(&self.planning, connection, id, today).await?;
        Ok(found.map(planned_project))
    }

    async fn projects_by_name(
        &self,
        connection: &mut PgConnection,
        ids: &[ProjectId],
        today: Date,
    ) -> Result<Vec<PlannedProject>, Failure> {
        projects_in(&self.planning, connection, ids, today)
            .await
            .map(all_planned_projects)
    }

    async fn all_projects(
        &self,
        connection: &mut PgConnection,
        today: Date,
    ) -> Result<Vec<PlannedProject>, Failure> {
        all_projects_in(&self.planning, connection, today)
            .await
            .map(all_planned_projects)
    }

    async fn joining_projects(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
        named: &[ProjectId],
        today: Date,
    ) -> Result<Result<Vec<ProjectId>, JoinRefusal>, Failure> {
        match joining_projects_in(&self.planning, connection, gathering, named, today).await? {
            Ok(joining) => Ok(Ok(joining)),
            Err(refusal) => join_refusal(refusal).map(Err),
        }
    }

    async fn gatherings_ended_before(
        &self,
        connection: &mut PgConnection,
        day: Date,
    ) -> Result<Vec<GatheringId>, Failure> {
        gatherings_ended_before_in(&self.planning, connection, day).await
    }

    async fn projects_ended_before(
        &self,
        connection: &mut PgConnection,
        day: Date,
    ) -> Result<Vec<ProjectId>, Failure> {
        projects_past_on_in(&self.planning, connection, day).await
    }

    async fn hold_project(
        &self,
        connection: &mut PgConnection,
        id: ProjectId,
    ) -> Result<bool, Failure> {
        let held = hold_project_in(&self.planning, connection, id).await?;
        Ok(held.is_some())
    }

    async fn hold_projects(
        &self,
        connection: &mut PgConnection,
        ids: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        hold_projects_in(&self.planning, connection, ids).await
    }

    async fn hold_projects_of(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<(), Failure> {
        hold_projects_of_gathering_in(&self.planning, connection, gathering)
            .await
            .map(|_| ())
    }

    async fn hold_gathering(
        &self,
        connection: &mut PgConnection,
        id: GatheringId,
    ) -> Result<bool, Failure> {
        let held = hold_gathering_in(&self.planning, connection, id).await?;
        Ok(held.is_some())
    }

    async fn hold_unended_gatherings(
        &self,
        connection: &mut PgConnection,
        projects: &[ProjectId],
        today: Date,
    ) -> Result<Vec<GatheringId>, Failure> {
        hold_unended_gatherings_in(&self.planning, connection, projects, today).await
    }
}
