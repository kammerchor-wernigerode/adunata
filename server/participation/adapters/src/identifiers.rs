use participation_application::{GatheringId, InvitationId, MemberId, ProjectId};

pub fn gatherings(ids: &[GatheringId]) -> Vec<i64> {
    ids.iter().map(|id| id.0).collect()
}

pub fn projects(ids: &[ProjectId]) -> Vec<i64> {
    ids.iter().map(|id| id.0).collect()
}

pub fn members(ids: &[MemberId]) -> Vec<i64> {
    ids.iter().map(|id| id.0).collect()
}

pub fn invitations(ids: &[InvitationId]) -> Vec<i64> {
    ids.iter().map(|id| id.0).collect()
}
