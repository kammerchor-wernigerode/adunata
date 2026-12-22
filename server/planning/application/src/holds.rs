use planning_domain::{GatheringId, ProjectId};
use time::Date;
use use_case::Failure;

use crate::{GatheringRepository, ProjectRepository};

pub async fn hold_project_in<C: Send, R: ProjectRepository<C>>(
    projects: &R,
    connection: &mut C,
    id: ProjectId,
) -> Result<Option<ProjectId>, Failure> {
    Ok(projects.lock_for_line_ups(connection, &[id]).await?.pop())
}

pub async fn hold_projects_in<C: Send, R: ProjectRepository<C>>(
    projects: &R,
    connection: &mut C,
    ids: &[ProjectId],
) -> Result<Vec<ProjectId>, Failure> {
    projects.lock_for_line_ups(connection, ids).await
}

pub async fn hold_projects_of_gathering_in<C: Send, R: ProjectRepository<C>>(
    projects: &R,
    connection: &mut C,
    gathering: GatheringId,
) -> Result<Vec<ProjectId>, Failure> {
    projects
        .lock_of_gathering_against_change(connection, gathering)
        .await
}

pub async fn hold_gathering_in<C: Send, R: GatheringRepository<C>>(
    gatherings: &R,
    connection: &mut C,
    id: GatheringId,
) -> Result<Option<GatheringId>, Failure> {
    let held = gatherings.load_for_change(connection, id).await?;
    Ok(held.map(|gathering| gathering.id()))
}

pub async fn hold_unended_gatherings_in<C: Send, R: GatheringRepository<C>>(
    gatherings: &R,
    connection: &mut C,
    projects: &[ProjectId],
    today: Date,
) -> Result<Vec<GatheringId>, Failure> {
    gatherings
        .lock_unended_of(connection, projects, today)
        .await
}
