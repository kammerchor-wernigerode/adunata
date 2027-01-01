#![allow(
    clippy::unused_async_trait_impl,
    reason = "mocks implement ports whose futures are ready at once"
)]

use std::collections::BTreeMap;
use std::sync::Mutex;

use participation_domain::{
    Beds, Car, ChangedBy, Decline, Gathering, GatheringId, HeardSchedule, Invitation, InvitationId,
    LineUp, LinkStatus, MailState, MemberId, Period, Phase, ProjectId, Response, ResponseCounts,
    ResponseStatus, SecretHash, Standing, TakenOut,
};
use time::macros::{date, datetime};
use time::{Date, Duration, OffsetDateTime};
use use_case::testing::{Connection, Journal, Recorder, Transaction};
use use_case::{Failure, Transactions};

use crate::{
    ChangeRepository, Clock, InvitationMailKind, InvitationQueries, InvitationRepository,
    JoinObstacle, JoinRefusal, LineUpQueries, LineUpRepository, Mail, MailSubject, Mails, Member,
    MemberOrder, Members, Messages, NamedProject, NewestMail, OrganizerProof, PlannedGathering,
    PlannedProject, PlannedTimes, ProjectMailKind, RecordQueries, Revision, Schedule, Secret,
    Secrets, Section, SectionId, StoredChange, StoredInvitation, StoredProjectLink,
};

pub const TODAY: Date = date!(2027 - 03 - 14);
pub const NOW: OffsetDateTime = datetime!(2027-03-14 12:00 UTC);
pub const CANCELLED_AT: OffsetDateTime = datetime!(2027-03-13 12:00 UTC);

#[derive(Default)]
struct Stored {
    invitations: Vec<Invitation>,
    line_ups: BTreeMap<ProjectId, LineUp>,
    heard: BTreeMap<(GatheringId, MemberId), HeardSchedule>,
    due: BTreeMap<GatheringId, OffsetDateTime>,
    waiting: Vec<(GatheringId, MemberId)>,
    secrets: u32,
    clock_reads: i32,
    calls: Vec<String>,
}

pub struct Ports {
    recorder: Recorder,
    stored: Mutex<Stored>,
    members: Vec<Member>,
    gatherings: Vec<PlannedGathering>,
    projects: Vec<PlannedProject>,
    mails: Vec<NewestMail>,
    revived: Vec<ProjectId>,
    deleted_meanwhile: Option<MemberId>,
    invited_meanwhile: Option<Invitation>,
    time_between_reads: Duration,
}

pub fn proof() -> OrganizerProof {
    OrganizerProof::issued_by_access()
}

pub fn members(ids: &[i64]) -> Vec<MemberId> {
    ids.iter().copied().map(MemberId).collect()
}

pub fn accepted() -> Response {
    Response::restored(
        ResponseStatus::Accepted,
        Period::default(),
        Some(Beds::Need(2)),
        Some(Car::Drive { free_seats: 3 }),
        None,
    )
}

pub fn declined(comment: &str) -> Response {
    Response::declined(Some(comment.to_owned()))
}

pub fn gathering(id: i64, projects: &[i64]) -> PlannedGathering {
    let projects: Vec<ProjectId> = projects.iter().copied().map(ProjectId).collect();
    PlannedGathering {
        times: None,
        days_probable: false,
        title: format!("Gathering {id}"),
        places: vec!["Köln".to_owned()],
        places_probable: false,
        description: None,
        deadline_days: None,
        last_day_to_answer: None,
        deadline_passed: false,
        projects_by_name: projects
            .iter()
            .map(|id| NamedProject {
                id: *id,
                name: format!("Project {}", id.0),
            })
            .collect(),
        cancelled_at: None,
        revision: Revision {
            created_at: CANCELLED_AT,
            changed_at: CANCELLED_AT,
            version: 0,
        },
        gathering: Gathering {
            id: GatheringId(id),
            first_day: TODAY,
            last_day: TODAY,
            cancelled: false,
            phase: Phase::Open,
            projects,
        },
    }
}

pub fn in_phase(phase: Phase, mut planned: PlannedGathering) -> PlannedGathering {
    planned.gathering.phase = phase;
    if phase == Phase::Ended {
        planned.gathering.last_day = date!(2027 - 03 - 01);
    }
    planned
}

pub fn cancelled(mut planned: PlannedGathering) -> PlannedGathering {
    planned.gathering.cancelled = true;
    planned.cancelled_at = Some(CANCELLED_AT);
    planned
}

fn joined<T: Copy>(items: &[T], text: impl Fn(T) -> String) -> String {
    let texts: Vec<String> = items.iter().map(|item| text(*item)).collect();
    texts.join(",")
}

fn members_text(ids: &[MemberId]) -> String {
    joined(ids, |id| id.0.to_string())
}

fn projects_text(ids: &[ProjectId]) -> String {
    joined(ids, |id| id.0.to_string())
}

fn gatherings_text(ids: &[GatheringId]) -> String {
    joined(ids, |id| id.0.to_string())
}

fn invitations_text(ids: &[InvitationId]) -> String {
    joined(ids, |id| id.0.to_string())
}

fn subjects_text(about: &[MailSubject]) -> String {
    joined(about, |subject| match subject {
        MailSubject::Invitation(id) => format!("invitation {}", id.0),
        MailSubject::Project(id) => format!("project {}", id.0),
    })
}

fn hash(text: &str) -> SecretHash {
    SecretHash(text.as_bytes().to_vec())
}

impl Ports {
    pub fn with_members(active: &[i64]) -> Self {
        let ports = Self {
            recorder: Recorder::default(),
            stored: Mutex::default(),
            members: Vec::new(),
            gatherings: Vec::new(),
            projects: Vec::new(),
            mails: Vec::new(),
            revived: Vec::new(),
            deleted_meanwhile: None,
            invited_meanwhile: None,
            time_between_reads: Duration::ZERO,
        };
        active
            .iter()
            .fold(ports, |ports, id| ports.with_member(*id, true))
    }

    pub fn with_member(mut self, id: i64, active: bool) -> Self {
        self.members.push(Member {
            id: MemberId(id),
            first_name: format!("First{}", 100 - id),
            last_name: format!("Last{}", 100 - id),
            mail: format!("{id}@example.org"),
            language: "de".to_owned(),
            section: Some(SectionId(1)),
            sheet_music_form: None,
            active,
        });
        self
    }

    pub fn with_gathering(mut self, planned: PlannedGathering) -> Self {
        self.gatherings.push(planned);
        self
    }

    pub fn with_places(mut self, id: i64, places: &[&str]) -> Self {
        let mut gatherings = self.gatherings.iter_mut();
        let changed = gatherings.find(|known| known.id().0 == id).unwrap();
        changed.places = places.iter().map(|&place| place.to_owned()).collect();
        self
    }

    pub fn with_project(self, id: i64, line_up: &[i64]) -> Self {
        self.with_project_that_is(false, id, line_up)
    }

    pub fn with_past_project(self, id: i64, line_up: &[i64]) -> Self {
        self.with_project_that_is(true, id, line_up)
    }

    fn with_project_that_is(mut self, past: bool, id: i64, line_up: &[i64]) -> Self {
        self.projects.push(PlannedProject {
            id: ProjectId(id),
            name: format!("Project {id}"),
            description: None,
            first_day: None,
            last_day: past.then_some(date!(2020 - 01 - 01)),
            gathering_count: 0,
            past,
        });
        let mut stored = LineUp::empty(ProjectId(id));
        stored.join(&members(line_up));
        self.with_line_up(&stored)
    }

    fn with_line_up(self, line_up: &LineUp) -> Self {
        let restored = LineUp::restored(
            line_up.project(),
            line_up.members().clone(),
            line_up.shortlisted().clone(),
            line_up.links().clone(),
        );
        self.write(|stored| stored.line_ups.insert(line_up.project(), restored));
        self
    }

    pub fn with_asked(self, project: i64, member: i64, named: &[i64]) -> Self {
        let mut line_up = self.line_up(project);
        let named: Vec<GatheringId> = named.iter().copied().map(GatheringId).collect();
        let secret = hash(&format!("project-{project}-{member}"));
        line_up.ask(MemberId(member), secret, &named).unwrap();
        self.with_line_up(&line_up)
    }

    pub fn with_shortlisted(self, project: i64, ids: &[i64]) -> Self {
        let mut line_up = self.line_up(project);
        line_up.shortlist(&members(ids), &[], &members(ids));
        self.with_line_up(&line_up)
    }

    pub fn with_link(self, project: i64, member: i64) -> Self {
        self.with_link_naming(project, member, &[])
    }

    pub fn with_link_naming(self, project: i64, member: i64, named: &[i64]) -> Self {
        let mut line_up = self.line_up(project);
        let named: Vec<GatheringId> = named.iter().copied().map(GatheringId).collect();
        let secret = hash(&format!("project-{project}-{member}"));
        line_up.remind(MemberId(member), secret, &named);
        self.with_line_up(&line_up)
    }

    pub fn with_asked_through_join(self, project: i64, member: i64, gathering: i64) -> Self {
        let mut line_up = self.line_up(project);
        let own_link = hash(&format!("project-{project}-{member}"));
        let old_link = (GatheringId(gathering), hash("old"));
        line_up.ask_through_join(MemberId(member), own_link, Some(old_link));
        self.with_line_up(&line_up)
    }

    pub fn with_decline(self, project: i64, member: i64, gathering: i64) -> Self {
        let mut line_up = self.line_up(project);
        let comment = Some("ill".to_owned());
        line_up.decline(MemberId(member), GatheringId(gathering), comment, NOW);
        self.with_line_up(&line_up)
    }

    pub fn with_placed(self, gathering: i64, member: i64) -> Self {
        let standing = Standing {
            id: Some(InvitationId(gathering * 100 + member)),
            ..Invitation::placed(GatheringId(gathering), MemberId(member)).standing()
        };
        self.write(|stored| {
            stored
                .invitations
                .push(Invitation::restored(standing, None));
        });
        self
    }

    pub fn with_notified(self, gathering: i64, member: i64) -> Self {
        let ports = self.with_placed(gathering, member);
        ports.write(|stored| {
            let secret = hash(&format!("link-{gathering}-{member}"));
            stored.invitations.last_mut().unwrap().mailed(secret);
        });
        ports
    }

    pub fn with_answer(self, gathering: i64, member: i64, response: Response) -> Self {
        let ports = self.with_notified(gathering, member);
        ports.write(|stored| {
            let invitation = stored.invitations.last_mut().unwrap();
            invitation.respond(response, ChangedBy::Member, NOW);
        });
        ports
    }

    pub fn answering_anew(self, gathering: i64, member: i64, response: Response) -> Self {
        let place = (GatheringId(gathering), MemberId(member));
        self.write(|stored| {
            let mut invitations = stored.invitations.iter_mut();
            let own = invitations.find(|known| (known.gathering(), known.member()) == place);
            own.unwrap().respond(response, ChangedBy::Member, NOW);
        });
        self
    }

    pub fn with_taken_out(self, gathering: i64, member: i64, reason: TakenOut) -> Self {
        let ports = self.with_notified(gathering, member);
        ports.write(|stored| stored.invitations.last_mut().unwrap().take_out(reason));
        ports
    }

    pub fn with_mail(self, about: MailSubject, member: i64, state: MailState) -> Self {
        let queued_at = CANCELLED_AT - Duration::HOUR;
        self.with_mail_queued_at(queued_at, about, member, state)
    }

    pub fn with_cancellation_mail(self, about: MailSubject, member: i64, state: MailState) -> Self {
        self.with_mail_queued_at(CANCELLED_AT, about, member, state)
    }

    fn with_mail_queued_at(
        mut self,
        queued_at: OffsetDateTime,
        about: MailSubject,
        member: i64,
        state: MailState,
    ) -> Self {
        self.mails.push(NewestMail {
            about,
            member: MemberId(member),
            state,
            first_left_queued_at: (state != MailState::Waiting).then_some(queued_at),
        });
        self
    }

    pub fn with_project_revived_under_the_lock(mut self, id: i64) -> Self {
        self.revived.push(ProjectId(id));
        self
    }

    pub fn with_deletion_while_members_are_held(self, id: i64) -> Self {
        Self {
            deleted_meanwhile: Some(MemberId(id)),
            ..self
        }
    }

    pub fn with_last_invitation_arriving_while_members_are_addressed(self) -> Self {
        let invited = self.write(|stored| stored.invitations.pop());
        Self {
            invited_meanwhile: invited,
            ..self
        }
    }

    pub fn with_heard(self, member: i64, planned: &PlannedGathering) -> Self {
        let place = (planned.id(), MemberId(member));
        self.write(|stored| stored.heard.insert(place, planned.schedule()));
        self
    }

    pub fn with_change_mails_due_at(self, gathering: i64, due_at: OffsetDateTime) -> Self {
        self.write(|stored| {
            let heard = stored.heard.keys();
            let waiting = heard.filter(|place| place.0 == GatheringId(gathering));
            stored.waiting.extend(waiting.copied());
        });
        self.with_time_of_change_mails(gathering, due_at)
    }

    pub fn with_time_of_change_mails(self, gathering: i64, due_at: OffsetDateTime) -> Self {
        self.write(|stored| stored.due.insert(GatheringId(gathering), due_at));
        self
    }

    pub fn heard(&self, gathering: i64, member: i64) -> Option<HeardSchedule> {
        let place = (GatheringId(gathering), MemberId(member));
        self.write(|stored| stored.heard.get(&place).cloned())
    }

    pub fn change_mails_due_at(&self, gathering: i64) -> Option<OffsetDateTime> {
        self.write(|stored| stored.due.get(&GatheringId(gathering)).copied())
    }

    pub fn with_time_between_reads(self, time_between_reads: Duration) -> Self {
        Self {
            time_between_reads,
            ..self
        }
    }

    pub fn failing_at(self, step: &str) -> Self {
        Self {
            recorder: self.recorder.failing_at(step),
            ..self
        }
    }

    pub fn journal(&self) -> Journal {
        self.recorder.journal()
    }

    pub fn connection(&self) -> Transaction {
        self.recorder.begin()
    }

    fn write<T>(&self, change: impl FnOnce(&mut Stored) -> T) -> T {
        change(&mut self.stored.lock().unwrap())
    }

    pub fn calls(&self) -> Vec<String> {
        self.write(|stored| std::mem::take(&mut stored.calls))
    }

    fn called(&self, call: &str) {
        self.write(|stored| stored.calls.push(call.to_owned()));
    }

    pub fn line_up(&self, project: i64) -> LineUp {
        let project = ProjectId(project);
        self.write(|stored| stored.line_ups.get(&project).cloned())
            .unwrap_or_else(|| LineUp::empty(project))
    }

    pub fn invitation(&self, gathering: i64, member: i64) -> Option<Invitation> {
        let place = (GatheringId(gathering), MemberId(member));
        self.write(|stored| {
            let mut invitations = stored.invitations.iter();
            invitations
                .find(|known| (known.gathering(), known.member()) == place)
                .cloned()
        })
    }

    pub fn declines(&self, project: i64, member: i64) -> Vec<Decline> {
        self.line_up(project).declines(MemberId(member)).to_vec()
    }

    fn selected(&self, wanted: impl Fn(&Invitation) -> bool) -> Vec<Invitation> {
        let mut found: Vec<Invitation> = self.write(|stored| {
            let known = stored.invitations.iter();
            known.filter(|known| wanted(known)).cloned().collect()
        });
        found.sort_by_key(Invitation::id);
        found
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

impl Clock for Ports {
    fn today(&self) -> Date {
        TODAY
    }

    fn now(&self) -> OffsetDateTime {
        let earlier_reads = self.write(|stored| {
            stored.clock_reads += 1;
            stored.clock_reads - 1
        });
        NOW + self.time_between_reads * earlier_reads
    }
}

impl Secrets for Ports {
    fn create(&self) -> Result<Secret, Failure> {
        let text = self.write(|stored| {
            stored.secrets += 1;
            format!("secret-{}", stored.secrets)
        });
        Ok(Secret {
            hash: hash(&text),
            text,
        })
    }

    fn hash(&self, text: &str) -> SecretHash {
        hash(text)
    }
}

impl InvitationRepository<Connection> for Ports {
    async fn load_for_change(
        &self,
        connection: &mut Connection,
        id: InvitationId,
    ) -> Result<Option<Invitation>, Failure> {
        connection.write(format!("lock invitation {}", id.0))?;
        Ok(self.selected(|known| known.id() == Some(id)).pop())
    }

    async fn load_for_change_by_link(
        &self,
        connection: &mut Connection,
        link: &SecretHash,
    ) -> Result<Option<Invitation>, Failure> {
        connection.write("lock invitation by link".to_owned())?;
        Ok(self.selected(|known| known.link() == Some(link)).pop())
    }

    async fn load_for_change_at(
        &self,
        connection: &mut Connection,
        gatherings: &[GatheringId],
        members: &[MemberId],
    ) -> Result<Vec<Invitation>, Failure> {
        connection.write(format!(
            "lock invitations of {} at {}",
            members_text(members),
            gatherings_text(gatherings)
        ))?;
        Ok(self.selected(|known| {
            gatherings.contains(&known.gathering()) && members.contains(&known.member())
        }))
    }

    async fn store_invitations(
        &self,
        connection: &mut Connection,
        invitations: &[Invitation],
    ) -> Result<Vec<Invitation>, Failure> {
        let places: Vec<String> = invitations
            .iter()
            .map(|known| format!("{}@{}", known.member().0, known.gathering().0))
            .collect();
        connection.write(format!("store invitations {}", places.join(",")))?;
        let mut all = Vec::new();
        for invitation in invitations.iter().rev() {
            let place = (invitation.gathering(), invitation.member());
            let id = InvitationId(place.0.0 * 100 + place.1.0);
            let standing = Standing {
                id: Some(id),
                ..invitation.standing()
            };
            let written = Invitation::restored(standing, invitation.link().cloned());
            self.write(|stored| {
                stored
                    .invitations
                    .retain(|known| (known.gathering(), known.member()) != place);
                stored.invitations.push(written.clone());
            });
            all.push(written);
        }
        Ok(all)
    }

    async fn lock_invitations_at(
        &self,
        connection: &mut Connection,
        gatherings: &[GatheringId],
    ) -> Result<Vec<InvitationId>, Failure> {
        connection.write(format!(
            "lock invitations at {}",
            gatherings_text(gatherings)
        ))?;
        let found = self.selected(|known| gatherings.contains(&known.gathering()));
        Ok(found.iter().filter_map(Invitation::id).collect())
    }

    async fn delete_invitations(
        &self,
        connection: &mut Connection,
        ids: &[InvitationId],
    ) -> Result<u64, Failure> {
        connection.write(format!("delete invitations {}", invitations_text(ids)))?;
        self.write(|stored| {
            stored
                .invitations
                .retain(|known| known.id().is_none_or(|id| !ids.contains(&id)));
        });
        Ok(0)
    }

    async fn delete_invitations_of(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<(), Failure> {
        connection.write(format!("delete invitations of {}", member.0))
    }

    async fn clear_comments_of_responses_at(
        &self,
        connection: &mut Connection,
        gatherings: &[GatheringId],
    ) -> Result<u64, Failure> {
        connection.write(format!(
            "clear comments of responses at {}",
            gatherings_text(gatherings)
        ))?;
        Ok(0)
    }
}

impl InvitationQueries<Connection> for Ports {
    async fn standing(
        &self,
        _: &mut Connection,
        id: InvitationId,
    ) -> Result<Option<Standing>, Failure> {
        let found = self.selected(|known| known.id() == Some(id)).pop();
        Ok(found.map(|found| found.standing()))
    }

    async fn standing_by_link(
        &self,
        _: &mut Connection,
        link: &SecretHash,
    ) -> Result<Option<Standing>, Failure> {
        let found = self.selected(|known| known.link() == Some(link)).pop();
        Ok(found.map(|found| found.standing()))
    }

    async fn standings_at(
        &self,
        _: &mut Connection,
        gatherings: &[GatheringId],
    ) -> Result<Vec<Standing>, Failure> {
        let found = self.selected(|known| gatherings.contains(&known.gathering()));
        Ok(found.iter().map(Invitation::standing).collect())
    }

    async fn standings_of(
        &self,
        _: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<Standing>, Failure> {
        let found = self.selected(|known| known.member() == member);
        Ok(found.iter().map(Invitation::standing).collect())
    }

    async fn counts_at(
        &self,
        _: &mut Connection,
        gatherings: &[GatheringId],
    ) -> Result<Vec<(GatheringId, ResponseCounts)>, Failure> {
        self.called("counts");
        Ok(gatherings
            .iter()
            .map(|id| {
                let found = self.selected(|known| known.gathering() == *id);
                let standings = found.iter().map(Invitation::standing);
                (*id, ResponseCounts::of(standings))
            })
            .collect())
    }
}

impl LineUpRepository<Connection> for Ports {
    async fn line_ups(
        &self,
        _: &mut Connection,
        projects: &[ProjectId],
    ) -> Result<Vec<LineUp>, Failure> {
        Ok(projects.iter().map(|id| self.line_up(id.0)).collect())
    }

    async fn store_line_up(
        &self,
        connection: &mut Connection,
        line_up: &LineUp,
    ) -> Result<(), Failure> {
        let changed: Vec<MemberId> = line_up.changed_members().iter().copied().collect();
        let project = line_up.project();
        connection.write(format!(
            "store line-up {} with {}",
            project.0,
            members_text(&changed)
        ))?;
        self.write(|stored| stored.line_ups.insert(project, line_up.clone()));
        Ok(())
    }

    async fn lock_line_ups(
        &self,
        connection: &mut Connection,
        projects: &[ProjectId],
    ) -> Result<(), Failure> {
        connection.write(format!("lock line-ups {}", projects_text(projects)))
    }

    async fn delete_line_ups(
        &self,
        connection: &mut Connection,
        projects: &[ProjectId],
    ) -> Result<u64, Failure> {
        connection.write(format!("delete line-ups {}", projects_text(projects)))?;
        Ok(0)
    }

    async fn delete_from_line_ups(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<(), Failure> {
        connection.write(format!("delete {} from line-ups", member.0))
    }

    async fn delete_traces_of_gatherings(
        &self,
        connection: &mut Connection,
        gatherings: &[GatheringId],
    ) -> Result<u64, Failure> {
        connection.write(format!("delete traces of {}", gatherings_text(gatherings)))?;
        Ok(0)
    }

    async fn clear_comments_of_declines_at(
        &self,
        connection: &mut Connection,
        gatherings: &[GatheringId],
    ) -> Result<u64, Failure> {
        connection.write(format!(
            "clear comments of declines at {}",
            gatherings_text(gatherings)
        ))?;
        Ok(0)
    }
}

impl RecordQueries<Connection> for Ports {
    async fn stored_invitations_of(
        &self,
        _: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<StoredInvitation>, Failure> {
        let found = self.selected(|known| known.member() == member);
        let stored = found.iter().filter_map(|invitation| {
            let standing = invitation.standing();
            Some(StoredInvitation {
                id: standing.id?,
                gathering: standing.gathering,
                created_at: NOW,
                notified: standing.notified,
                taken_out: standing.taken_out,
                link_stored: standing.link_active,
                answer: standing.answer,
            })
        });
        Ok(stored.collect())
    }

    async fn stored_project_links_of(
        &self,
        _: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<StoredProjectLink>, Failure> {
        Ok(self.write(|stored| {
            let line_ups = stored.line_ups.values();
            line_ups
                .filter_map(|line_up| {
                    let link = line_up.links().get(&member)?;
                    Some(StoredProjectLink {
                        project: line_up.project(),
                        asked: link.asked,
                        link_stored: link.secret.is_some(),
                        created_at: NOW,
                        declines: link.declines.clone(),
                        named: link.named.iter().copied().collect(),
                        with_old_link: link.old_links.iter().map(|old| old.gathering).collect(),
                    })
                })
                .collect()
        }))
    }

    async fn heard_schedules_of(
        &self,
        _: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<StoredChange>, Failure> {
        Ok(self.write(|stored| {
            let heard = stored.heard.iter();
            heard
                .filter(|((_, known), _)| *known == member)
                .map(|(place, heard)| StoredChange {
                    gathering: place.0,
                    heard: heard.clone(),
                    mail_waits: stored.waiting.contains(place),
                })
                .collect()
        }))
    }
}

impl ChangeRepository<Connection> for Ports {
    async fn heard_schedules_at(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
    ) -> Result<BTreeMap<MemberId, HeardSchedule>, Failure> {
        Ok(self.write(|stored| {
            let heard = stored.heard.iter();
            heard
                .filter(|((known, _), _)| *known == gathering)
                .map(|((_, member), heard)| (*member, heard.clone()))
                .collect()
        }))
    }

    async fn keep_heard_schedule(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
        members: &[MemberId],
        heard: &HeardSchedule,
    ) -> Result<(), Failure> {
        self.write(|stored| {
            for member in members {
                let place = (gathering, *member);
                stored.heard.entry(place).or_insert_with(|| heard.clone());
            }
        });
        Ok(())
    }

    async fn delete_heard_schedules(
        &self,
        _: &mut Connection,
        told: &[(GatheringId, MemberId)],
    ) -> Result<(), Failure> {
        self.write(|stored| {
            stored.heard.retain(|place, _| !told.contains(place));
            stored.waiting.retain(|place| !told.contains(place));
        });
        Ok(())
    }

    async fn delete_heard_schedules_of(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<(), Failure> {
        connection.write(format!("delete what {} has yet to hear", member.0))
    }

    async fn delete_changes_at(
        &self,
        connection: &mut Connection,
        gatherings: &[GatheringId],
    ) -> Result<u64, Failure> {
        connection.write(format!("delete changes of {}", gatherings_text(gatherings)))?;
        Ok(0)
    }

    async fn members_with_waiting_mail(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
    ) -> Result<Vec<MemberId>, Failure> {
        Ok(self.write(|stored| {
            let waits = |place: &&(GatheringId, MemberId)| {
                place.0 == gathering
                    && stored.due.contains_key(&gathering)
                    && stored.heard.contains_key(*place)
            };
            let waiting = stored.waiting.iter().filter(waits);
            waiting.map(|(_, member)| *member).collect()
        }))
    }

    async fn let_mails_wait(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
        members: &[MemberId],
    ) -> Result<(), Failure> {
        self.write(|stored| {
            let places = members.iter().map(|member| (gathering, *member));
            let kept = places.filter(|place| stored.heard.contains_key(place));
            stored.waiting.extend(kept);
        });
        Ok(())
    }

    async fn plan_change_mails(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
        due_at: OffsetDateTime,
    ) -> Result<(), Failure> {
        self.write(|stored| stored.due.insert(gathering, due_at));
        Ok(())
    }

    async fn postpone_change_mails(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
        due_at: OffsetDateTime,
    ) -> Result<(), Failure> {
        self.write(|stored| {
            if let Some(due) = stored.due.get_mut(&gathering) {
                *due = due_at.max(*due);
            }
        });
        Ok(())
    }

    async fn drop_change_mails(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
    ) -> Result<(), Failure> {
        self.write(|stored| {
            stored.due.remove(&gathering);
            stored.waiting.retain(|place| place.0 != gathering);
        });
        Ok(())
    }

    async fn gatherings_with_due_change_mails(
        &self,
        _: &mut Connection,
        now: OffsetDateTime,
    ) -> Result<Vec<GatheringId>, Failure> {
        Ok(self.write(|stored| {
            let due = stored.due.iter().filter(|(_, due_at)| **due_at <= now);
            due.map(|(gathering, _)| *gathering).collect()
        }))
    }

    async fn lock_due_change_mails(
        &self,
        connection: &mut Connection,
        gathering: GatheringId,
        now: OffsetDateTime,
    ) -> Result<bool, Failure> {
        connection.write(format!("lock change mails of {}", gathering.0))?;
        Ok(self.write(|stored| stored.due.get(&gathering).is_some_and(|due| *due <= now)))
    }
}

impl LineUpQueries<Connection> for Ports {
    async fn project_of_link(
        &self,
        _: &mut Connection,
        link: &SecretHash,
    ) -> Result<Option<ProjectId>, Failure> {
        Ok(self.write(|stored| {
            let leads_to = |line_up: &&LineUp| {
                line_up.links().values().any(|known| {
                    known.secret.as_ref() == Some(link)
                        || known.old_links.iter().any(|old| old.secret == *link)
                })
            };
            stored.line_ups.values().find(leads_to).map(LineUp::project)
        }))
    }

    async fn projects_with(
        &self,
        _: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<ProjectId>, Failure> {
        Ok(self.write(|stored| {
            let line_ups = stored.line_ups.values();
            line_ups
                .filter(|line_up| line_up.holds(member))
                .map(LineUp::project)
                .collect()
        }))
    }

    async fn projects_shortlisting(
        &self,
        _: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<ProjectId>, Failure> {
        Ok(self.write(|stored| {
            let line_ups = stored.line_ups.values();
            line_ups
                .filter(|line_up| line_up.shortlisted().contains(&member))
                .map(LineUp::project)
                .collect()
        }))
    }

    async fn projects_with_link_of(
        &self,
        _: &mut Connection,
        member: MemberId,
    ) -> Result<Vec<ProjectId>, Failure> {
        Ok(self.write(|stored| {
            let line_ups = stored.line_ups.values();
            line_ups
                .filter(|line_up| line_up.link_status(member, false) == Some(LinkStatus::Active))
                .map(LineUp::project)
                .collect()
        }))
    }

    async fn projects_with_rows(
        &self,
        _: &mut Connection,
        among: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        let has_rows = |id: &ProjectId| {
            let line_up = self.line_up(id.0);
            !line_up.members().is_empty()
                || !line_up.links().is_empty()
                || !line_up.shortlisted().is_empty()
        };
        Ok(among.iter().copied().filter(has_rows).collect())
    }

    async fn members_named(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
    ) -> Result<Vec<MemberId>, Failure> {
        Ok(self.write(|stored| {
            stored
                .line_ups
                .values()
                .flat_map(|line_up| {
                    line_up
                        .links()
                        .keys()
                        .copied()
                        .filter(move |member| line_up.has_named(gathering, *member))
                })
                .collect()
        }))
    }

    async fn members_with_old_link(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
    ) -> Result<Vec<MemberId>, Failure> {
        Ok(self.write(|stored| {
            let line_ups = stored.line_ups.values();
            line_ups
                .flat_map(|line_up| {
                    let links = line_up.links().iter();
                    links.filter(move |(_, link)| {
                        let mut old_links = link.old_links.iter();
                        old_links.any(|old| {
                            old.gathering == gathering
                                && line_up.opened_by(&old.secret, false).is_some()
                        })
                    })
                })
                .map(|(member, _)| *member)
                .collect()
        }))
    }

    async fn members_who_declined_when_asked(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
    ) -> Result<Vec<MemberId>, Failure> {
        let declined = |member: &Member| {
            self.write(|stored| {
                stored.line_ups.values().any(|line_up| {
                    let mut declines = line_up.declines(member.id).iter();
                    declines.any(|decline| decline.gathering == gathering)
                })
            })
        };
        let known = self.members.iter().filter(|member| declined(member));
        Ok(known.map(|member| member.id).collect())
    }

    async fn members_of_line_ups(
        &self,
        _: &mut Connection,
    ) -> Result<Vec<(ProjectId, MemberId)>, Failure> {
        Ok(self.write(|stored| {
            let line_ups = stored.line_ups.values();
            line_ups
                .flat_map(|line_up| {
                    let members = line_up.members().iter();
                    members.map(|member| (line_up.project(), *member))
                })
                .collect()
        }))
    }
}

impl Members<Connection> for Ports {
    async fn members(
        &self,
        _: &mut Connection,
        ids: &[MemberId],
        order: MemberOrder,
    ) -> Result<Vec<Member>, Failure> {
        self.called(match order {
            MemberOrder::Identifier => "members by identifier",
            MemberOrder::LastNameFirst => "members by last name",
            MemberOrder::FirstNameFirst => "members by first name",
        });
        let named = self.members.iter().rev();
        let mut found: Vec<Member> = named
            .filter(|member| ids.contains(&member.id))
            .cloned()
            .collect();
        if order == MemberOrder::Identifier {
            found.sort_unstable_by_key(|member| member.id);
        }
        Ok(found)
    }

    async fn active_members(&self, _: &mut Connection) -> Result<Vec<Member>, Failure> {
        self.called("active members");
        let active = self.members.iter().filter(|member| member.active);
        Ok(active.cloned().collect())
    }

    async fn sections(&self, _: &mut Connection) -> Result<Vec<Section>, Failure> {
        self.called("sections");
        Ok(vec![Section {
            id: SectionId(1),
            name: "Alto".to_owned(),
        }])
    }

    async fn hold_members_against_deletion(
        &self,
        connection: &mut Connection,
        ids: &[MemberId],
    ) -> Result<Vec<MemberId>, Failure> {
        connection.write(format!("hold members {}", members_text(ids)))?;
        if let Some(deleted) = self.deleted_meanwhile {
            self.write(|stored| {
                for line_up in stored.line_ups.values_mut() {
                    let mut members = line_up.members().clone();
                    members.remove(&deleted);
                    let mut shortlisted = line_up.shortlisted().clone();
                    shortlisted.remove(&deleted);
                    let links = line_up.links().clone();
                    *line_up = LineUp::restored(line_up.project(), members, shortlisted, links);
                }
            });
        }
        let known = |id: &MemberId| self.members.iter().any(|member| member.id == *id);
        Ok(ids.iter().copied().filter(known).collect())
    }

    async fn address_members(
        &self,
        connection: &mut Connection,
        ids: &[MemberId],
    ) -> Result<Vec<Member>, Failure> {
        connection.write(format!("address members {}", members_text(ids)))?;
        if let Some(invited) = &self.invited_meanwhile {
            self.write(|stored| stored.invitations.push(invited.clone()));
        }
        let mut found: Vec<Member> = self
            .members
            .iter()
            .filter(|member| ids.contains(&member.id))
            .cloned()
            .collect();
        found.sort_unstable_by_key(|member| member.id);
        Ok(found)
    }
}

impl Schedule<Connection> for Ports {
    fn times_of(&self, _: &HeardSchedule) -> Result<Option<PlannedTimes>, Failure> {
        Ok(None)
    }

    async fn gathering(
        &self,
        _: &mut Connection,
        id: GatheringId,
        _: Date,
    ) -> Result<Option<PlannedGathering>, Failure> {
        self.called("gathering");
        let known = self.gatherings.iter().find(|known| known.id() == id);
        Ok(known.cloned())
    }

    async fn gatherings_by_first_day(
        &self,
        _: &mut Connection,
        ids: &[GatheringId],
        _: Date,
    ) -> Result<Vec<PlannedGathering>, Failure> {
        self.called("gatherings");
        let known = self.gatherings.iter();
        Ok(known
            .filter(|known| ids.contains(&known.id()))
            .cloned()
            .collect())
    }

    async fn gatherings_of_project_by_first_day(
        &self,
        _: &mut Connection,
        project: ProjectId,
        _: Date,
    ) -> Result<Vec<PlannedGathering>, Failure> {
        self.called("gatherings of project");
        let known = self.gatherings.iter();
        Ok(known
            .filter(|known| known.gathering.lies_in(project))
            .cloned()
            .collect())
    }

    async fn all_gatherings_by_first_day(
        &self,
        _: &mut Connection,
        _: Date,
    ) -> Result<Vec<PlannedGathering>, Failure> {
        self.called("all gatherings");
        Ok(self.gatherings.clone())
    }

    async fn project(
        &self,
        _: &mut Connection,
        id: ProjectId,
        _: Date,
    ) -> Result<Option<PlannedProject>, Failure> {
        self.called("project");
        let known = self.projects.iter().find(|known| known.id == id);
        Ok(known.cloned())
    }

    async fn projects_by_name(
        &self,
        _: &mut Connection,
        ids: &[ProjectId],
        _: Date,
    ) -> Result<Vec<PlannedProject>, Failure> {
        self.called("projects");
        let known = self.projects.iter();
        Ok(known
            .filter(|known| ids.contains(&known.id))
            .cloned()
            .collect())
    }

    async fn all_projects(
        &self,
        _: &mut Connection,
        _: Date,
    ) -> Result<Vec<PlannedProject>, Failure> {
        self.called("all projects");
        Ok(self.projects.clone())
    }

    async fn joining_projects(
        &self,
        _: &mut Connection,
        gathering: GatheringId,
        named: &[ProjectId],
        _: Date,
    ) -> Result<Result<Vec<ProjectId>, JoinRefusal>, Failure> {
        self.called("joining projects");
        let Some(known) = self.gatherings.iter().find(|known| known.id() == gathering) else {
            return Ok(Err(JoinRefusal::NotFound));
        };
        let gone = |id: &&ProjectId| self.projects.iter().all(|project| project.id != **id);
        if let Some(gone) = named.iter().find(gone) {
            let obstacle = JoinObstacle::ProjectGone(*gone);
            return Ok(Err(JoinRefusal::Refused(vec![obstacle])));
        }
        let joining = |id: &ProjectId| !known.gathering.lies_in(*id);
        Ok(Ok(named.iter().copied().filter(joining).collect()))
    }

    async fn gatherings_ended_before(
        &self,
        _: &mut Connection,
        day: Date,
    ) -> Result<Vec<GatheringId>, Failure> {
        let ended = self
            .gatherings
            .iter()
            .filter(|known| known.gathering.last_day < day);
        Ok(ended.map(PlannedGathering::id).collect())
    }

    async fn projects_ended_before(
        &self,
        _: &mut Connection,
        day: Date,
    ) -> Result<Vec<ProjectId>, Failure> {
        let held = self.journal() != Journal::default();
        let ended = |project: &&PlannedProject| {
            project.last_day.is_some_and(|last_day| last_day < day)
                && !(held && self.revived.contains(&project.id))
        };
        Ok(self
            .projects
            .iter()
            .filter(ended)
            .map(|project| project.id)
            .collect())
    }

    async fn hold_project(
        &self,
        connection: &mut Connection,
        id: ProjectId,
    ) -> Result<bool, Failure> {
        connection.write(format!("hold project {}", id.0))?;
        Ok(self.projects.iter().any(|known| known.id == id))
    }

    async fn hold_projects(
        &self,
        connection: &mut Connection,
        ids: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        connection.write(format!("hold projects {}", projects_text(ids)))?;
        Ok(ids.to_vec())
    }

    async fn hold_projects_of(
        &self,
        connection: &mut Connection,
        gathering: GatheringId,
    ) -> Result<(), Failure> {
        connection.write(format!("hold projects of {}", gathering.0))
    }

    async fn hold_gathering(
        &self,
        connection: &mut Connection,
        id: GatheringId,
    ) -> Result<bool, Failure> {
        connection.write(format!("hold gathering {}", id.0))?;
        Ok(self.gatherings.iter().any(|known| known.id() == id))
    }

    async fn hold_unended_gatherings(
        &self,
        connection: &mut Connection,
        projects: &[ProjectId],
        _: Date,
    ) -> Result<Vec<GatheringId>, Failure> {
        connection.write(format!("hold gatherings of {}", projects_text(projects)))?;
        let held = self.gatherings.iter().filter(|known| {
            !known.gathering.has_ended()
                && projects
                    .iter()
                    .any(|project| known.gathering.lies_in(*project))
        });
        Ok(held.map(PlannedGathering::id).collect())
    }
}

impl Messages<Connection> for Ports {
    async fn hold_waiting(
        &self,
        connection: &mut Connection,
        member: MemberId,
    ) -> Result<(), Failure> {
        connection.write(format!("hold waiting mails of {}", member.0))
    }

    async fn newest(
        &self,
        _: &mut Connection,
        about: &[MailSubject],
    ) -> Result<Vec<NewestMail>, Failure> {
        self.called("newest mails");
        let found = self.mails.iter().copied();
        Ok(found.filter(|mail| about.contains(&mail.about)).collect())
    }

    async fn withdraw(
        &self,
        connection: &mut Connection,
        about: &[MailSubject],
    ) -> Result<(), Failure> {
        connection.write(format!("withdraw mails about {}", subjects_text(about)))
    }

    async fn withdraw_for_member(
        &self,
        connection: &mut Connection,
        member: MemberId,
        about: &[MailSubject],
    ) -> Result<(), Failure> {
        let about = subjects_text(about);
        connection.write(format!("withdraw mails about {about} for {}", member.0))
    }

    async fn release(
        &self,
        connection: &mut Connection,
        about: &[MailSubject],
        queued_since: OffsetDateTime,
    ) -> Result<(), Failure> {
        assert_eq!(queued_since, CANCELLED_AT);
        connection.write(format!("release mails about {}", subjects_text(about)))
    }

    async fn remove(
        &self,
        connection: &mut Connection,
        about: &[MailSubject],
    ) -> Result<u64, Failure> {
        connection.write(format!("remove mails about {}", subjects_text(about)))?;
        Ok(0)
    }
}

fn titles(gatherings: &[PlannedGathering]) -> String {
    let ids: Vec<GatheringId> = gatherings.iter().map(PlannedGathering::id).collect();
    gatherings_text(&ids)
}

impl Mails<Connection> for Ports {
    async fn queue(
        &self,
        connection: &mut Connection,
        recipient: &Member,
        mail: Mail,
    ) -> Result<(), Failure> {
        let text = match mail {
            Mail::Invitation {
                kind,
                invitation,
                secret,
                ..
            } => {
                let kind = match kind {
                    InvitationMailKind::Invitation => "invitation",
                    InvitationMailKind::Reminder => "reminder",
                };
                format!("{kind} {} with {secret}", invitation.0)
            }
            Mail::Cancellation {
                invitation,
                gathering,
            } => {
                let about = invitation.map_or("nothing".to_owned(), |id| id.0.to_string());
                format!("cancellation of {} about {about}", gathering.id().0)
            }
            Mail::Change {
                invitation,
                gathering,
                changed,
                answer,
                secret,
                ..
            } => {
                let about = invitation.map_or("nothing".to_owned(), |id| id.0.to_string());
                let answered = if answer.is_some() { "answered" } else { "open" };
                let link = secret.unwrap_or_else(|| "no link".to_owned());
                let id = gathering.id().0;
                format!("change of {id} about {about} in {changed:?} {answered} with {link}")
            }
            Mail::Project {
                kind,
                project,
                gatherings,
                secret,
                ..
            } => {
                let kind = match kind {
                    ProjectMailKind::First => "first mail",
                    ProjectMailKind::Again => "second mail",
                    ProjectMailKind::Notification => "notification",
                    ProjectMailKind::Reminder => "reminder",
                };
                let named = titles(&gatherings);
                format!(
                    "{kind} of project {} naming {named} with {secret}",
                    project.0
                )
            }
        };
        connection.write(format!("queue {text} for {}", recipient.id.0))
    }
}
