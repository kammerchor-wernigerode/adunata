use participation_domain::{
    ChangedParts, Gathering, GatheringId, HeardSchedule, HeardTime, HeardTimes, InvitationId,
    MailState, MemberId, ProjectId, SecretHash,
};
use time::{Date, OffsetDateTime, PrimitiveDateTime, Time, UtcOffset};
use use_case::Failure;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct SectionId(pub i64);

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Section {
    pub id: SectionId,
    pub name: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SheetMusicForm {
    Paper,
    Digital,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Member {
    pub id: MemberId,
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    pub language: String,
    pub section: Option<SectionId>,
    pub sheet_music_form: Option<SheetMusicForm>,
    pub active: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MemberOrder {
    Identifier,
    LastNameFirst,
    FirstNameFirst,
}

pub trait Members<C>: Sync {
    fn members(
        &self,
        connection: &mut C,
        ids: &[MemberId],
        order: MemberOrder,
    ) -> impl Future<Output = Result<Vec<Member>, Failure>> + Send;

    fn active_members(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<Member>, Failure>> + Send;

    fn sections(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<Section>, Failure>> + Send;

    fn hold_members_against_deletion(
        &self,
        connection: &mut C,
        ids: &[MemberId],
    ) -> impl Future<Output = Result<Vec<MemberId>, Failure>> + Send;

    fn address_members(
        &self,
        connection: &mut C,
        ids: &[MemberId],
    ) -> impl Future<Output = Result<Vec<Member>, Failure>> + Send;
}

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
pub struct ZoneRule {
    pub began: PrimitiveDateTime,
    pub offset_before: UtcOffset,
    pub offset: UtcOffset,
    pub daylight: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PlannedTime {
    pub time: Time,
    pub zone: String,
    pub offset: UtcOffset,
    pub rules: Vec<ZoneRule>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PlannedTimes {
    pub start: PlannedTime,
    pub end: PlannedTime,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PlannedGathering {
    pub gathering: Gathering,
    pub times: Option<PlannedTimes>,
    pub days_probable: bool,
    pub title: String,
    pub places: Vec<String>,
    pub places_probable: bool,
    pub description: Option<String>,
    pub deadline_days: Option<i32>,
    pub last_day_to_answer: Option<Date>,
    pub deadline_passed: bool,
    pub projects_by_name: Vec<NamedProject>,
    pub cancelled_at: Option<OffsetDateTime>,
    pub revision: Revision,
}

impl PlannedGathering {
    #[must_use]
    pub fn schedule(&self) -> HeardSchedule {
        let heard = |planned: &PlannedTime| HeardTime {
            time: planned.time,
            zone: planned.zone.clone(),
        };
        HeardSchedule {
            first_day: self.gathering.first_day,
            last_day: self.gathering.last_day,
            times: self.times.as_ref().map(|times| HeardTimes {
                start: heard(&times.start),
                end: heard(&times.end),
            }),
            days_probable: self.days_probable,
            places: self.places.clone(),
            places_probable: self.places_probable,
        }
    }

    #[must_use]
    pub fn as_heard(&self, heard: &HeardSchedule, times: Option<PlannedTimes>) -> Self {
        let mut earlier = self.clone();
        earlier.gathering.first_day = heard.first_day;
        earlier.gathering.last_day = heard.last_day;
        earlier.times = times;
        earlier.days_probable = heard.days_probable;
        earlier.places.clone_from(&heard.places);
        earlier.places_probable = heard.places_probable;
        earlier
    }

    #[must_use]
    pub fn id(&self) -> GatheringId {
        self.gathering.id
    }

    #[must_use]
    pub fn names_of_other_projects(&self, project: ProjectId) -> Vec<String> {
        self.projects_by_name
            .iter()
            .filter(|other| other.id != project)
            .map(|other| other.name.clone())
            .collect()
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PlannedProject {
    pub id: ProjectId,
    pub name: String,
    pub description: Option<String>,
    pub first_day: Option<Date>,
    pub last_day: Option<Date>,
    pub gathering_count: i64,
    pub past: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum JoinObstacle {
    GatheringCancelled,
    GatheringEnded,
    ProjectGone(ProjectId),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum JoinRefusal {
    NotFound,
    Refused(Vec<JoinObstacle>),
}

pub trait Schedule<C>: Sync {
    fn times_of(&self, heard: &HeardSchedule) -> Result<Option<PlannedTimes>, Failure>;

    fn gathering(
        &self,
        connection: &mut C,
        id: GatheringId,
        today: Date,
    ) -> impl Future<Output = Result<Option<PlannedGathering>, Failure>> + Send;

    fn gatherings_by_first_day(
        &self,
        connection: &mut C,
        ids: &[GatheringId],
        today: Date,
    ) -> impl Future<Output = Result<Vec<PlannedGathering>, Failure>> + Send;

    fn gatherings_of_project_by_first_day(
        &self,
        connection: &mut C,
        project: ProjectId,
        today: Date,
    ) -> impl Future<Output = Result<Vec<PlannedGathering>, Failure>> + Send;

    fn all_gatherings_by_first_day(
        &self,
        connection: &mut C,
        today: Date,
    ) -> impl Future<Output = Result<Vec<PlannedGathering>, Failure>> + Send;

    fn project(
        &self,
        connection: &mut C,
        id: ProjectId,
        today: Date,
    ) -> impl Future<Output = Result<Option<PlannedProject>, Failure>> + Send;

    fn projects_by_name(
        &self,
        connection: &mut C,
        ids: &[ProjectId],
        today: Date,
    ) -> impl Future<Output = Result<Vec<PlannedProject>, Failure>> + Send;

    fn all_projects(
        &self,
        connection: &mut C,
        today: Date,
    ) -> impl Future<Output = Result<Vec<PlannedProject>, Failure>> + Send;

    fn joining_projects(
        &self,
        connection: &mut C,
        gathering: GatheringId,
        named: &[ProjectId],
        today: Date,
    ) -> impl Future<Output = Result<Result<Vec<ProjectId>, JoinRefusal>, Failure>> + Send;

    fn gatherings_ended_before(
        &self,
        connection: &mut C,
        day: Date,
    ) -> impl Future<Output = Result<Vec<GatheringId>, Failure>> + Send;

    fn projects_ended_before(
        &self,
        connection: &mut C,
        day: Date,
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn hold_project(
        &self,
        connection: &mut C,
        id: ProjectId,
    ) -> impl Future<Output = Result<bool, Failure>> + Send;

    fn hold_projects(
        &self,
        connection: &mut C,
        ids: &[ProjectId],
    ) -> impl Future<Output = Result<Vec<ProjectId>, Failure>> + Send;

    fn hold_projects_of(
        &self,
        connection: &mut C,
        gathering: GatheringId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn hold_gathering(
        &self,
        connection: &mut C,
        id: GatheringId,
    ) -> impl Future<Output = Result<bool, Failure>> + Send;

    fn hold_unended_gatherings(
        &self,
        connection: &mut C,
        projects: &[ProjectId],
        today: Date,
    ) -> impl Future<Output = Result<Vec<GatheringId>, Failure>> + Send;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MailSubject {
    Invitation(InvitationId),
    Project(ProjectId),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct NewestMail {
    pub about: MailSubject,
    pub member: MemberId,
    pub state: MailState,
    pub first_left_queued_at: Option<OffsetDateTime>,
}

pub trait Messages<C>: Sync {
    fn hold_waiting(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn newest(
        &self,
        connection: &mut C,
        about: &[MailSubject],
    ) -> impl Future<Output = Result<Vec<NewestMail>, Failure>> + Send;

    fn withdraw(
        &self,
        connection: &mut C,
        about: &[MailSubject],
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn withdraw_for_member(
        &self,
        connection: &mut C,
        member: MemberId,
        about: &[MailSubject],
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn release(
        &self,
        connection: &mut C,
        about: &[MailSubject],
        queued_since: OffsetDateTime,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn remove(
        &self,
        connection: &mut C,
        about: &[MailSubject],
    ) -> impl Future<Output = Result<u64, Failure>> + Send;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum InvitationMailKind {
    Invitation,
    Reminder,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ProjectMailKind {
    First,
    Again,
    Notification,
    Reminder,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct KeptAnswer {
    pub arrives_too_early: bool,
    pub departs_too_late: bool,
}

#[derive(Clone, PartialEq, Eq)]
pub enum Mail {
    Invitation {
        kind: InvitationMailKind,
        invitation: InvitationId,
        gathering: PlannedGathering,
        secret: String,
    },
    Cancellation {
        invitation: Option<InvitationId>,
        gathering: PlannedGathering,
    },
    Change {
        invitation: Option<InvitationId>,
        gathering: PlannedGathering,
        earlier: Box<PlannedGathering>,
        changed: ChangedParts,
        answer: Option<KeptAnswer>,
        secret: Option<String>,
    },
    Project {
        kind: ProjectMailKind,
        project: ProjectId,
        name: String,
        gatherings: Vec<PlannedGathering>,
        secret: String,
    },
}

pub trait Mails<C>: Sync {
    fn queue(
        &self,
        connection: &mut C,
        recipient: &Member,
        mail: Mail,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub trait Suppliers<C>: Members<C> + Schedule<C> + Messages<C> + Mails<C> {}

impl<C, T: Members<C> + Schedule<C> + Messages<C> + Mails<C>> Suppliers<C> for T {}

#[derive(Clone)]
pub struct Secret {
    pub text: String,
    pub hash: SecretHash,
}

pub trait Secrets: Sync {
    fn create(&self) -> Result<Secret, Failure>;

    fn hash(&self, text: &str) -> SecretHash;
}

pub trait Clock: Sync {
    fn today(&self) -> Date;

    fn now(&self) -> OffsetDateTime;
}

pub trait Instance: Secrets + Clock {}

impl<T: Secrets + Clock> Instance for T {}
