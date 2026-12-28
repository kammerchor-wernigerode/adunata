use participation_application as application;
use participation_application::{
    Answer, InvitationRecord, ParticipationRecord, PlannedGathering, PlannedProject,
    ProjectLinkRecord, ProjectRecord, TakenOut,
};
use serde::Serialize;
use time::serde::rfc3339;
use time::{Date, OffsetDateTime};
use utoipa::ToSchema;

use crate::overview::ChangedBy;
use crate::representation::ResponseValues;

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedGathering {
    id: i64,
    title: String,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    first_day: Date,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    last_day: Date,
}

#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedResponse {
    #[serde(flatten)]
    values: ResponseValues,
    #[serde(with = "rfc3339")]
    changed_at: OffsetDateTime,
    changed_by: ChangedBy,
}

/// Whether an organizer took the member off the gathering or the member left it with a line-up.
#[derive(Clone, Copy, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum ExportedRemoval {
    Gathering,
    LineUp,
}

#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedInvitation {
    id: i64,
    gathering: ExportedGathering,
    #[serde(with = "rfc3339")]
    created_at: OffsetDateTime,
    notified: bool,
    taken_out: Option<ExportedRemoval>,
    /// Whether the hash of a personal link is stored.
    link_stored: bool,
    response: Option<ExportedResponse>,
}

#[derive(Clone, Debug, Serialize, ToSchema)]
pub struct ExportedProjectName {
    id: i64,
    name: String,
}

#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedDecline {
    gathering: ExportedGathering,
    comment: Option<String>,
    #[serde(with = "rfc3339")]
    changed_at: OffsetDateTime,
}

#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedProjectLink {
    asked: bool,
    /// Whether the hash of a personal link is stored.
    link_stored: bool,
    #[serde(with = "rfc3339")]
    created_at: OffsetDateTime,
    declines: Vec<ExportedDecline>,
    gatherings_named_in_mail: Vec<ExportedGathering>,
    gatherings_with_old_link: Vec<ExportedGathering>,
}

/// A project whose line-up holds the member or that has a record of a link for the member.
#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedProject {
    project: ExportedProjectName,
    in_line_up: bool,
    link: Option<ExportedProjectLink>,
}

#[derive(Clone, Debug, Serialize, ToSchema)]
pub struct ExportedParticipation {
    /// Every stored invitation, by the first day of its gathering.
    invitations: Vec<ExportedInvitation>,
    /// The projects by name.
    projects: Vec<ExportedProject>,
}

impl From<PlannedGathering> for ExportedGathering {
    fn from(planned: PlannedGathering) -> Self {
        Self {
            id: planned.gathering.id.0,
            title: planned.title,
            first_day: planned.gathering.first_day,
            last_day: planned.gathering.last_day,
        }
    }
}

fn exported_gatherings(planned: Vec<PlannedGathering>) -> Vec<ExportedGathering> {
    planned.into_iter().map(ExportedGathering::from).collect()
}

impl From<Answer> for ExportedResponse {
    fn from(answer: Answer) -> Self {
        Self {
            values: ResponseValues::from(&answer.response),
            changed_at: answer.changed_at,
            changed_by: answer.changed_by.into(),
        }
    }
}

impl From<TakenOut> for ExportedRemoval {
    fn from(taken_out: TakenOut) -> Self {
        match taken_out {
            TakenOut::ByHand => Self::Gathering,
            TakenOut::WithLineUp => Self::LineUp,
        }
    }
}

impl From<InvitationRecord> for ExportedInvitation {
    fn from(record: InvitationRecord) -> Self {
        let invitation = record.invitation;
        Self {
            id: invitation.id.0,
            gathering: record.gathering.into(),
            created_at: invitation.created_at,
            notified: invitation.notified,
            taken_out: invitation.taken_out.map(ExportedRemoval::from),
            link_stored: invitation.link_stored,
            response: invitation.answer.map(ExportedResponse::from),
        }
    }
}

impl From<PlannedProject> for ExportedProjectName {
    fn from(planned: PlannedProject) -> Self {
        Self {
            id: planned.id.0,
            name: planned.name,
        }
    }
}

impl From<(PlannedGathering, application::Decline)> for ExportedDecline {
    fn from((gathering, decline): (PlannedGathering, application::Decline)) -> Self {
        Self {
            gathering: gathering.into(),
            comment: decline.comment,
            changed_at: decline.changed_at,
        }
    }
}

impl From<ProjectLinkRecord> for ExportedProjectLink {
    fn from(link: ProjectLinkRecord) -> Self {
        Self {
            asked: link.asked,
            link_stored: link.link_stored,
            created_at: link.created_at,
            declines: link.declines.into_iter().map(Into::into).collect(),
            gatherings_named_in_mail: exported_gatherings(link.named),
            gatherings_with_old_link: exported_gatherings(link.with_old_link),
        }
    }
}

impl From<ProjectRecord> for ExportedProject {
    fn from(record: ProjectRecord) -> Self {
        Self {
            project: record.project.into(),
            in_line_up: record.in_line_up,
            link: record.link.map(ExportedProjectLink::from),
        }
    }
}

impl From<ParticipationRecord> for ExportedParticipation {
    fn from(record: ParticipationRecord) -> Self {
        Self {
            invitations: record.invitations.into_iter().map(Into::into).collect(),
            projects: record.projects.into_iter().map(Into::into).collect(),
        }
    }
}
