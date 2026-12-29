use kernel::{GatheringId, ProjectId};

use crate::GatheringSchedule;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PlanningEvent {
    GatheringAboutToBeCancelled(GatheringId),
    GatheringCancelled(GatheringId),
    GatheringAboutToBeDeleted {
        gathering: GatheringId,
        cancelled_by_deletion: bool,
    },
    ProjectsOfGatheringChanged {
        gathering: GatheringId,
        joined: Vec<ProjectId>,
        left: Vec<ProjectId>,
        confirmation: Option<String>,
    },
    ScheduleOfGatheringChanged {
        gathering: GatheringId,
        before: GatheringSchedule,
        notify_members: bool,
    },
    ProjectAboutToBeDeleted(ProjectId),
}
