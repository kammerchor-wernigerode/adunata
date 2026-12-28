use participation_domain::{
    GatheringId, Invitation, InvitationId, LineUp, MemberId, ProjectId, ResponseCounts, SecretHash,
    Standing,
};
use use_case::Failure;

use crate::{StoredInvitation, StoredProjectLink};

pub trait InvitationRepository<C>: Sync {
    fn load_for_change(
        &self,
        connection: &mut C,
        id: InvitationId,
    ) -> impl Future<Output = Result<Option<Invitation>, Failure>> + Send;

    fn load_for_change_by_link(
        &self,
        connection: &mut C,
        link: &SecretHash,
    ) -> impl Future<Output = Result<Option<Invitation>, Failure>> + Send;

    fn load_for_change_at(
        &self,
        connection: &mut C,
        gatherings: &[GatheringId],
        members: &[MemberId],
    ) -> impl Future<Output = Result<Vec<Invitation>, Failure>> + Send;

    fn store_invitations(
        &self,
        connection: &mut C,
        invitations: &[Invitation],
    ) -> impl Future<Output = Result<Vec<Invitation>, Failure>> + Send;

    fn lock_invitations_at(
        &self,
        connection: &mut C,
        gatherings: &[GatheringId],
    ) -> impl Future<Output = Result<Vec<InvitationId>, Failure>> + Send;

    fn delete_invitations(
        &self,
        connection: &mut C,
        ids: &[InvitationId],
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_invitations_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn clear_comments_of_responses_at(
        &self,
        connection: &mut C,
        gatherings: &[GatheringId],
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub trait InvitationQueries<C>: Sync {
    fn standing(
        &self,
        connection: &mut C,
        id: InvitationId,
    ) -> impl Future<Output = Result<Option<Standing>, Failure>> + Send;

    fn standing_by_link(
        &self,
        connection: &mut C,
        link: &SecretHash,
    ) -> impl Future<Output = Result<Option<Standing>, Failure>> + Send;

    fn standings_at(
        &self,
        connection: &mut C,
        gatherings: &[GatheringId],
    ) -> impl Future<Output = Result<Vec<Standing>, Failure>> + Send;

    fn standings_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<Vec<Standing>, Failure>> + Send;

    fn counts_at(
        &self,
        connection: &mut C,
        gatherings: &[GatheringId],
    ) -> impl Future<Output = Result<Vec<(GatheringId, ResponseCounts)>, Failure>> + Send;
}

pub trait LineUpRepository<C>: Sync {
    fn line_ups(
        &self,
        connection: &mut C,
        projects: &[ProjectId],
    ) -> impl Future<Output = Result<Vec<LineUp>, Failure>> + Send;

    fn store_line_up(
        &self,
        connection: &mut C,
        line_up: &LineUp,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_line_ups(
        &self,
        connection: &mut C,
        projects: &[ProjectId],
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_from_line_ups(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete_traces_of_gatherings(
        &self,
        connection: &mut C,
        gatherings: &[GatheringId],
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn clear_comments_of_declines_at(
        &self,
        connection: &mut C,
        gatherings: &[GatheringId],
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub trait LineUpQueries<C>: Sync {
    fn project_of_link(
        &self,
        connection: &mut C,
        link: &SecretHash,
    ) -> impl Future<Output = Result<Option<ProjectId>, Failure>> + Send;

    fn projects_with(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn projects_with_link_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn projects_with_line_up_or_links(
        &self,
        connection: &mut C,
        among: &[ProjectId],
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn members_named(
        &self,
        connection: &mut C,
        gathering: GatheringId,
    ) -> impl Future<Output = Result<Vec<MemberId>, Failure>> + Send;

    fn members_of_line_ups(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<(ProjectId, MemberId)>, Failure>> + Send;
}

pub trait RecordQueries<C>: Sync {
    fn stored_invitations_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<Vec<StoredInvitation>, Failure>> + Send;

    fn stored_project_links_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<Vec<StoredProjectLink>, Failure>> + Send;
}

pub trait Store<C>:
    InvitationRepository<C> + InvitationQueries<C> + LineUpRepository<C> + LineUpQueries<C>
{
}

impl<C, T> Store<C> for T where
    T: InvitationRepository<C> + InvitationQueries<C> + LineUpRepository<C> + LineUpQueries<C>
{
}
