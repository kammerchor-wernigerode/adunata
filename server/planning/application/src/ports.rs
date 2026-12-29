use planning_domain::{
    Gathering, GatheringId, NewGathering, PlanningEvent, Project, ProjectDetails, ProjectId,
};
use time::Date;
use use_case::Failure;

use crate::{GatheringRecord, ProjectRecord};

pub trait GatheringRepository<C>: Sync {
    fn insert(
        &self,
        connection: &mut C,
        gathering: &NewGathering,
    ) -> impl Future<Output = Result<GatheringId, Failure>> + Send;

    fn load_for_change(
        &self,
        connection: &mut C,
        id: GatheringId,
    ) -> impl Future<Output = Result<Option<Gathering>, Failure>> + Send;

    fn load_for_change_with_unended_of(
        &self,
        connection: &mut C,
        id: GatheringId,
        projects: &[ProjectId],
        today: Date,
    ) -> impl Future<Output = Result<Option<Gathering>, Failure>> + Send;

    fn lock_unended_of(
        &self,
        connection: &mut C,
        projects: &[ProjectId],
        today: Date,
    ) -> impl Future<Output = Result<Vec<GatheringId>, Failure>> + Send;

    fn store(
        &self,
        connection: &mut C,
        gathering: &Gathering,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn store_cancellation(
        &self,
        connection: &mut C,
        gathering: &Gathering,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn delete(
        &self,
        connection: &mut C,
        id: GatheringId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub trait GatheringQueries<C>: Sync {
    fn gathering(
        &self,
        connection: &mut C,
        id: GatheringId,
    ) -> impl Future<Output = Result<Option<GatheringRecord>, Failure>> + Send;

    fn all_gatherings(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<GatheringRecord>, Failure>> + Send;

    fn gatherings_of_project(
        &self,
        connection: &mut C,
        project: ProjectId,
    ) -> impl Future<Output = Result<Vec<GatheringRecord>, Failure>> + Send;

    fn gatherings_by_id(
        &self,
        connection: &mut C,
        ids: &[GatheringId],
    ) -> impl Future<Output = Result<Vec<GatheringRecord>, Failure>> + Send;

    fn gatherings_ended_before(
        &self,
        connection: &mut C,
        day: Date,
    ) -> impl Future<Output = Result<Vec<GatheringId>, Failure>> + Send;
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NameTaken(pub String);

pub trait ProjectRepository<C>: Sync {
    fn lock_known(
        &self,
        connection: &mut C,
        ids: &[ProjectId],
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn lock_for_line_ups(
        &self,
        connection: &mut C,
        ids: &[ProjectId],
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn lock_of_gathering_against_change(
        &self,
        connection: &mut C,
        gathering: GatheringId,
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn insert(
        &self,
        connection: &mut C,
        details: &ProjectDetails,
    ) -> impl Future<Output = Result<Result<ProjectId, NameTaken>, Failure>> + Send;

    fn load_for_change(
        &self,
        connection: &mut C,
        id: ProjectId,
    ) -> impl Future<Output = Result<Option<Project>, Failure>> + Send;

    fn load_for_deletion(
        &self,
        connection: &mut C,
        id: ProjectId,
    ) -> impl Future<Output = Result<Option<Project>, Failure>> + Send;

    fn store(
        &self,
        connection: &mut C,
        project: &Project,
    ) -> impl Future<Output = Result<Result<(), NameTaken>, Failure>> + Send;

    fn delete(
        &self,
        connection: &mut C,
        id: ProjectId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub trait ProjectQueries<C>: Sync {
    fn project(
        &self,
        connection: &mut C,
        id: ProjectId,
        today: Date,
    ) -> impl Future<Output = Result<Option<ProjectRecord>, Failure>> + Send;

    fn all_projects(
        &self,
        connection: &mut C,
        today: Date,
    ) -> impl Future<Output = Result<Vec<ProjectRecord>, Failure>> + Send;

    fn projects_by_id(
        &self,
        connection: &mut C,
        ids: &[ProjectId],
        today: Date,
    ) -> impl Future<Output = Result<Vec<ProjectRecord>, Failure>> + Send;

    fn projects_past_on(
        &self,
        connection: &mut C,
        day: Date,
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn known_projects(
        &self,
        connection: &mut C,
        ids: &[ProjectId],
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Refused;

pub trait PlanningEvents<C>: Sync {
    fn announce(
        &self,
        connection: &mut C,
        event: PlanningEvent,
    ) -> impl Future<Output = Result<Result<(), Refused>, Failure>> + Send;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ChangeMail {
    pub count: usize,
    pub replaces: bool,
}

pub trait ChangeMails<C>: Sync {
    fn change_mail_about(
        &self,
        connection: &mut C,
        gathering: GatheringId,
    ) -> impl Future<Output = Result<ChangeMail, Failure>> + Send;
}

pub trait Clock: Sync {
    fn today(&self) -> Date;
}
