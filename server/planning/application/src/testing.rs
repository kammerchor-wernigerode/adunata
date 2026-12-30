#![allow(
    clippy::unused_async_trait_impl,
    reason = "mocks implement ports whose futures are ready at once"
)]

use planning_domain::{
    Days, Gathering, GatheringDetails, GatheringId, GatheringProposal, NewGathering, Places,
    PlanningEvent, Project, ProjectDetails, ProjectId, ProjectName, ProjectStanding,
    ResponseDeadline, Times, Title, ZonedTime,
};
use time::macros::{date, datetime, offset, time};
use time::{Date, Duration, PrimitiveDateTime, Time};
use use_case::testing::{Connection, Journal, Recorder, Transaction};
use use_case::{Failure, Transactions};

use crate::{
    ChangeMail, ChangeMails, Clock, GatheringQueries, GatheringRecord, GatheringRepository,
    NameTaken, NamedProject, PlanningEvents, ProjectQueries, ProjectRecord, ProjectRepository,
    Refused, Revision, TimeZones, ZoneAtTime, ZoneRule,
};

pub const TODAY: Date = date!(2027 - 03 - 14);

pub struct Ports {
    recorder: Recorder,
    today: Date,
    gatherings: Vec<Gathering>,
    projects: Vec<ProjectStanding>,
    refusing: bool,
    change_mail: ChangeMail,
    name_taken: Option<String>,
}

impl Default for Ports {
    fn default() -> Self {
        Self {
            recorder: Recorder::default(),
            today: TODAY,
            gatherings: Vec::new(),
            projects: Vec::new(),
            refusing: false,
            change_mail: ChangeMail {
                count: 0,
                replaces: false,
            },
            name_taken: None,
        }
    }
}

pub fn proposal(projects: &[i64]) -> GatheringProposal {
    GatheringProposal {
        title: "Probe".to_owned(),
        places: vec!["Köln".to_owned()],
        places_probable: false,
        description: None,
        first_day: TODAY,
        last_day: TODAY,
        days_probable: false,
        start: None,
        end: None,
        response_deadline_days: None,
        projects: projects.iter().copied().map(ProjectId).collect(),
        join_confirmation: Some("abc".to_owned()),
        notify_members: None,
        replaces_waiting_mail: false,
    }
}

fn listed(ids: &[ProjectId]) -> String {
    ids.iter()
        .map(|id| id.0.to_string())
        .collect::<Vec<_>>()
        .join(",")
}

fn standing(id: i64, last_day: Option<Date>) -> ProjectStanding {
    ProjectStanding {
        id: ProjectId(id),
        created_at: datetime!(2027-01-01 0:00 UTC),
        first_day: last_day,
        last_day,
        gathering_count: i64::from(last_day.is_some()),
        next_day: last_day,
    }
}

fn record(gathering: &Gathering) -> GatheringRecord {
    GatheringRecord {
        id: gathering.id(),
        details: gathering.details().clone(),
        cancelled_at: gathering
            .is_cancelled()
            .then_some(datetime!(2027-01-01 0:00 UTC)),
        projects: gathering
            .projects()
            .iter()
            .map(|id| NamedProject {
                id: *id,
                name: format!("Project {}", id.0),
            })
            .collect(),
        revision: Revision {
            created_at: datetime!(2027-01-01 0:00 UTC),
            changed_at: datetime!(2027-01-01 0:00 UTC),
            version: 0,
        },
    }
}

fn project_details() -> ProjectDetails {
    ProjectDetails {
        name: ProjectName::restored("Requiem"),
        description: None,
    }
}

impl Ports {
    pub fn on(self, today: Date) -> Self {
        Self { today, ..self }
    }

    pub fn failing_at(self, step: &str) -> Self {
        Self {
            recorder: self.recorder.failing_at(step),
            ..self
        }
    }

    pub fn with_gathering(self, id: i64, days_ahead: i64, projects: &[i64]) -> Self {
        let day = TODAY + Duration::days(days_ahead);
        self.with(id, Days::restored(day, day, None), projects)
    }

    pub fn with_times(self, id: i64, start_zone: &str, end_zone: &str) -> Self {
        let at = |time: Time, zone: &str| ZonedTime {
            time,
            zone: zone.to_owned(),
        };
        let times = Times {
            start: at(time!(18:00), start_zone),
            end: at(time!(21:00), end_zone),
        };
        self.with(id, Days::restored(TODAY, TODAY, Some(times)), &[])
    }

    fn with(mut self, id: i64, days: Days, projects: &[i64]) -> Self {
        let details = GatheringDetails {
            title: Title::restored("Probe"),
            places: Places::restored(vec!["Köln".to_owned()]),
            places_probable: false,
            description: None,
            days,
            days_probable: false,
            deadline: Some(ResponseDeadline::restored(7)),
        };
        self.gatherings.push(Gathering::restored(
            GatheringId(id),
            details,
            false,
            projects.iter().copied().map(ProjectId).collect(),
        ));
        self
    }

    pub fn with_projects(mut self, ids: &[i64]) -> Self {
        self.projects
            .extend(ids.iter().map(|id| standing(*id, Some(TODAY))));
        self
    }

    pub fn with_empty_project(mut self, id: i64) -> Self {
        self.projects.push(standing(id, None));
        self
    }

    pub fn with_name_taken(self, stored: &str) -> Self {
        Self {
            name_taken: Some(stored.to_owned()),
            ..self
        }
    }

    pub fn refusing_events(self) -> Self {
        Self {
            refusing: true,
            ..self
        }
    }

    pub fn with_change_mail(self, change_mail: ChangeMail) -> Self {
        Self {
            change_mail,
            ..self
        }
    }

    pub fn journal(&self) -> Journal {
        self.recorder.journal()
    }

    pub fn connection(&self) -> Transaction {
        self.recorder.begin()
    }

    fn gathering(&self, id: GatheringId) -> Option<Gathering> {
        self.gatherings
            .iter()
            .find(|gathering| gathering.id() == id)
            .cloned()
    }

    fn known(&self, ids: &[ProjectId]) -> Vec<ProjectId> {
        self.projects
            .iter()
            .map(|project| project.id)
            .filter(|id| ids.contains(id))
            .collect()
    }

    fn written_name(&self) -> Result<(), NameTaken> {
        self.name_taken
            .as_ref()
            .map_or(Ok(()), |stored| Err(NameTaken(stored.clone())))
    }
}

impl Clock for Ports {
    fn today(&self) -> Date {
        self.today
    }
}

impl TimeZones for Ports {
    fn at(&self, zone: &str, time: PrimitiveDateTime) -> Option<ZoneAtTime> {
        let offset = match zone {
            "Berlin" => offset!(+1),
            "Lisbon" => offset!(+0),
            _ => return None,
        };
        Some(ZoneAtTime {
            name: zone.to_owned(),
            offset,
            rules: vec![ZoneRule {
                began: time,
                offset_before: offset,
                offset,
                daylight: false,
            }],
        })
    }
}

impl Transactions for Ports {
    type Connection = Connection;
    type Transaction = Transaction;

    async fn begin(&self) -> Result<Transaction, Failure> {
        Ok(self.recorder.begin())
    }

    async fn commit(&self, mut transaction: Transaction) -> Result<(), Failure> {
        transaction.write("commit".to_owned())
    }
}

impl GatheringRepository<Connection> for Ports {
    async fn insert(
        &self,
        connection: &mut Connection,
        gathering: &NewGathering,
    ) -> Result<GatheringId, Failure> {
        connection.write(format!(
            "insert {} in {}",
            gathering.details().title.as_str(),
            listed(gathering.projects())
        ))?;
        Ok(GatheringId(99))
    }

    async fn load_for_change(
        &self,
        connection: &mut Connection,
        id: GatheringId,
    ) -> Result<Option<Gathering>, Failure> {
        connection.write(format!("load {}", id.0))?;
        Ok(self.gathering(id))
    }

    async fn load_for_change_with_unended_of(
        &self,
        connection: &mut Connection,
        id: GatheringId,
        projects: &[ProjectId],
        _: Date,
    ) -> Result<Option<Gathering>, Failure> {
        connection.write(format!(
            "load {} with unended of {}",
            id.0,
            listed(projects)
        ))?;
        Ok(self.gathering(id))
    }

    async fn lock_unended_of(
        &self,
        connection: &mut Connection,
        projects: &[ProjectId],
        _: Date,
    ) -> Result<Vec<GatheringId>, Failure> {
        connection.write(format!("lock unended of {}", listed(projects)))?;
        Ok(Vec::new())
    }

    async fn store(
        &self,
        connection: &mut Connection,
        gathering: &Gathering,
    ) -> Result<(), Failure> {
        connection.write(format!(
            "store {} in {}",
            gathering.id().0,
            listed(gathering.projects())
        ))
    }

    async fn store_cancellation(
        &self,
        connection: &mut Connection,
        gathering: &Gathering,
    ) -> Result<(), Failure> {
        connection.write(format!("store cancellation of {}", gathering.id().0))
    }

    async fn delete(&self, connection: &mut Connection, id: GatheringId) -> Result<(), Failure> {
        connection.write(format!("delete gathering {}", id.0))
    }
}

impl GatheringQueries<Connection> for Ports {
    async fn gathering(
        &self,
        connection: &mut Connection,
        id: GatheringId,
    ) -> Result<Option<GatheringRecord>, Failure> {
        connection.write(format!("read {}", id.0))?;
        Ok(self.gathering(id).as_ref().map(record))
    }

    async fn all_gatherings(&self, _: &mut Connection) -> Result<Vec<GatheringRecord>, Failure> {
        Ok(self.gatherings.iter().map(record).collect())
    }

    async fn gatherings_of_project(
        &self,
        _: &mut Connection,
        project: ProjectId,
    ) -> Result<Vec<GatheringRecord>, Failure> {
        Ok(self
            .gatherings
            .iter()
            .filter(|gathering| gathering.projects().contains(&project))
            .map(record)
            .collect())
    }

    async fn gatherings_by_id(
        &self,
        _: &mut Connection,
        ids: &[GatheringId],
    ) -> Result<Vec<GatheringRecord>, Failure> {
        Ok(self
            .gatherings
            .iter()
            .filter(|gathering| ids.contains(&gathering.id()))
            .map(record)
            .collect())
    }

    async fn gatherings_ended_before(
        &self,
        _: &mut Connection,
        day: Date,
    ) -> Result<Vec<GatheringId>, Failure> {
        Ok(self
            .gatherings
            .iter()
            .filter(|gathering| gathering.details().days.have_ended(day))
            .map(Gathering::id)
            .collect())
    }
}

impl ProjectRepository<Connection> for Ports {
    async fn lock_known(
        &self,
        connection: &mut Connection,
        ids: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        connection.write(format!("lock projects {}", listed(ids)))?;
        Ok(self.known(ids))
    }

    async fn lock_for_line_ups(
        &self,
        connection: &mut Connection,
        ids: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        connection.write(format!("lock projects {} for line-ups", listed(ids)))?;
        Ok(self.known(ids))
    }

    async fn lock_of_gathering_against_change(
        &self,
        connection: &mut Connection,
        gathering: GatheringId,
    ) -> Result<Vec<ProjectId>, Failure> {
        connection.write(format!("lock projects of {} against change", gathering.0))?;
        Ok(self
            .gathering(gathering)
            .map(|gathering| gathering.projects().to_vec())
            .unwrap_or_default())
    }

    async fn insert(
        &self,
        connection: &mut Connection,
        details: &ProjectDetails,
    ) -> Result<Result<ProjectId, NameTaken>, Failure> {
        if let Err(taken) = self.written_name() {
            return Ok(Err(taken));
        }
        connection.write(format!("insert project {}", details.name.as_str()))?;
        Ok(Ok(ProjectId(99)))
    }

    async fn load_for_change(
        &self,
        connection: &mut Connection,
        id: ProjectId,
    ) -> Result<Option<Project>, Failure> {
        connection.write(format!("load project {}", id.0))?;
        Ok(self
            .known(&[id])
            .first()
            .map(|id| Project::new(*id, project_details())))
    }

    async fn load_for_deletion(
        &self,
        connection: &mut Connection,
        id: ProjectId,
    ) -> Result<Option<Project>, Failure> {
        connection.write(format!("load project {} for deletion", id.0))?;
        Ok(self
            .known(&[id])
            .first()
            .map(|id| Project::new(*id, project_details())))
    }

    async fn store(
        &self,
        connection: &mut Connection,
        project: &Project,
    ) -> Result<Result<(), NameTaken>, Failure> {
        if let Err(taken) = self.written_name() {
            return Ok(Err(taken));
        }
        connection
            .write(format!("store project {}", project.details().name.as_str()))
            .map(Ok)
    }

    async fn delete(&self, connection: &mut Connection, id: ProjectId) -> Result<(), Failure> {
        connection.write(format!("delete project {}", id.0))
    }
}

impl ProjectQueries<Connection> for Ports {
    async fn project(
        &self,
        connection: &mut Connection,
        id: ProjectId,
        today: Date,
    ) -> Result<Option<ProjectRecord>, Failure> {
        let all = self.all_projects(connection, today).await?;
        Ok(all.into_iter().find(|project| project.standing.id == id))
    }

    async fn all_projects(
        &self,
        _: &mut Connection,
        _: Date,
    ) -> Result<Vec<ProjectRecord>, Failure> {
        Ok(self
            .projects
            .iter()
            .map(|standing| ProjectRecord {
                details: project_details(),
                standing: standing.clone(),
            })
            .collect())
    }

    async fn projects_by_id(
        &self,
        connection: &mut Connection,
        ids: &[ProjectId],
        today: Date,
    ) -> Result<Vec<ProjectRecord>, Failure> {
        let mut found = self.all_projects(connection, today).await?;
        found.retain(|project| ids.contains(&project.standing.id));
        Ok(found)
    }

    async fn projects_past_on(
        &self,
        _: &mut Connection,
        day: Date,
    ) -> Result<Vec<ProjectId>, Failure> {
        Ok(self
            .projects
            .iter()
            .filter(|project| project.is_past(day))
            .map(|project| project.id)
            .collect())
    }

    async fn known_projects(
        &self,
        _: &mut Connection,
        ids: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        Ok(self.known(ids))
    }
}

impl PlanningEvents<Connection> for Ports {
    async fn announce(
        &self,
        connection: &mut Connection,
        event: PlanningEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        if self.refusing {
            return Ok(Err(Refused));
        }
        let step = match event {
            PlanningEvent::ProjectsOfGatheringChanged {
                gathering,
                joined,
                left,
                confirmation,
            } => format!(
                "projects of {} joined {} left {} confirmed by {confirmation:?}",
                gathering.0,
                listed(&joined),
                listed(&left)
            ),
            PlanningEvent::GatheringAboutToBeDeleted {
                gathering,
                cancelled_by_deletion,
            } => format!(
                "deletion of {} that cancelled it: {cancelled_by_deletion}",
                gathering.0
            ),
            PlanningEvent::ScheduleOfGatheringChanged {
                gathering,
                notify_members,
                ..
            } => format!("schedule of {} with a mail: {notify_members}", gathering.0),
            event => format!("{event:?}"),
        };
        connection.write(format!("announce {step}")).map(Ok)
    }
}

impl ChangeMails<Connection> for Ports {
    async fn change_mail_about(
        &self,
        _: &mut Connection,
        _: GatheringId,
    ) -> Result<ChangeMail, Failure> {
        Ok(self.change_mail)
    }
}
