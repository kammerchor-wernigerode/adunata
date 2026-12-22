use planning_domain::{GatheringDetails, GatheringId, ProjectDetails, ProjectId, ProjectStanding};
use time::{Date, OffsetDateTime};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NamedProject {
    pub id: ProjectId,
    pub name: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Revision {
    pub created_at: OffsetDateTime,
    pub changed_at: OffsetDateTime,
    pub version: i32,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringRecord {
    pub id: GatheringId,
    pub details: GatheringDetails,
    pub cancelled_at: Option<OffsetDateTime>,
    pub projects: Vec<NamedProject>,
    pub revision: Revision,
}

impl GatheringRecord {
    #[must_use]
    pub fn is_cancelled(&self) -> bool {
        self.cancelled_at.is_some()
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringView {
    pub record: GatheringRecord,
    pub last_day_to_answer: Option<Date>,
    pub deadline_passed: bool,
    pub begun: bool,
    pub ended: bool,
}

impl GatheringView {
    #[must_use]
    pub fn on(today: Date, record: GatheringRecord) -> Self {
        let details = &record.details;
        Self {
            last_day_to_answer: details.last_day_to_answer(),
            deadline_passed: details
                .deadline
                .is_some_and(|deadline| deadline.has_passed(details.days.first(), today)),
            begun: details.days.have_begun(today),
            ended: details.days.have_ended(today),
            record,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectRecord {
    pub details: ProjectDetails,
    pub standing: ProjectStanding,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectView {
    pub record: ProjectRecord,
    pub past: bool,
}

impl ProjectView {
    #[must_use]
    pub fn on(today: Date, record: ProjectRecord) -> Self {
        Self {
            past: record.standing.is_past(today),
            record,
        }
    }
}
