use axum::Json;
use axum::extract::Path;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use participation_application as application;
use participation_application::{LineUpRefusal, LinkStatus, MemberId, ProjectId};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{DayOrTime, ErrorCode, Wired, action, field_error, invalid};

use crate::representation::{
    InvitationRequest, InvitationStatus, Invited, LineUpMailRequest, MailState, ResponseCounts,
    SheetMusicForm, edges,
};
use crate::wiring::{answered, found};
use crate::{Organizer, Tables, Wiring};

#[expect(
    clippy::struct_excessive_bools,
    reason = "each flag is a separate field of the API contract"
)]
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LineUpMember {
    pub member_id: i64,
    pub first_name: String,
    pub last_name: String,
    pub section_id: Option<i64>,
    pub sheet_music_form: Option<SheetMusicForm>,
    pub active: bool,
    /// The answers of the member at the gatherings of the project that are neither cancelled nor ended and where the member stands.
    pub counts: ResponseCounts,
    /// The accepted and tentative responses that lapse when the member leaves the line-up: those at gatherings of the project that are neither cancelled nor ended and lie in no other project whose line-up holds the member. Leaving also deletes the responses at a cancelled gathering, which lapsed with the cancellation already.
    pub lapsing_acceptances: i64,
    /// Whether the member receives the notification of the project: the member is active, was notified at no gathering of the project and stands at one or more that are neither cancelled nor ended.
    pub notifiable: bool,
    /// Whether the member receives the reminder of the project: the member is active, was notified at a gathering of the project and has no response at one or more gatherings of the project that take responses, without being taken out there.
    pub remindable: bool,
    /// Whether the link of the member to the project works now.
    pub link_active: bool,
}

impl From<application::LineUpMember> for LineUpMember {
    fn from(listed: application::LineUpMember) -> Self {
        Self {
            member_id: listed.member.id.0,
            first_name: listed.member.first_name,
            last_name: listed.member.last_name,
            section_id: listed.member.section.map(|section| section.0),
            sheet_music_form: listed.member.sheet_music_form.map(SheetMusicForm::from),
            active: listed.member.active,
            counts: listed.counts.into(),
            lapsing_acceptances: listed.lapsing_acceptances,
            notifiable: listed.notifiable,
            remindable: listed.remindable,
            link_active: listed.link_active,
        }
    }
}

/// How many members saving the line-up of a project placed and left not notified at one gathering or more, and how many it took out.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LineUpSaved {
    /// The added members who gained an invitation that is not notified, at one gathering or more.
    pub count: usize,
    pub removed: usize,
}

#[derive(Clone, Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LineUpChange {
    #[serde(default)]
    pub member_ids: Vec<i64>,
    #[serde(default)]
    pub removed_member_ids: Vec<i64>,
}

impl From<LineUpChange> for application::LineUpChange {
    fn from(change: LineUpChange) -> Self {
        let ids = |ids: Vec<i64>| ids.into_iter().map(MemberId).collect();
        Self {
            joining: ids(change.member_ids),
            leaving: ids(change.removed_member_ids),
        }
    }
}

/// Whether a link to a project works.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum ProjectLinkStatus {
    /// The link opens the project.
    Active,
    /// Revoking, stopping to ask and taking out of the line-up ended the link until the next mail of the project.
    Revoked,
    /// The last day of the last gathering of the project, cancelled or not, has passed. A project without a gathering never expires a link.
    Expired,
}

impl From<LinkStatus> for ProjectLinkStatus {
    fn from(status: LinkStatus) -> Self {
        match status {
            LinkStatus::Active => Self::Active,
            LinkStatus::Revoked => Self::Revoked,
            LinkStatus::Expired => Self::Expired,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectLinkState {
    pub state: ProjectLinkStatus,
    /// Where the newest mail of the project to the member stands, if any.
    pub mail: Option<MailState>,
}

/// A gathering of a project as one member of its line-up stands there or is taken out.
#[expect(
    clippy::struct_excessive_bools,
    reason = "each flag is a separate field of the API contract"
)]
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct MemberGathering {
    pub id: i64,
    pub title: String,
    /// The first day, with the start time for a gathering that has times.
    pub start: DayOrTime,
    /// The last day itself, with the end time for a gathering that has times.
    pub end: DayOrTime,
    /// Whether start and end are not fixed yet.
    pub days_probable: bool,
    pub cancelled: bool,
    /// Whether the last day has passed in the time zone of the instance.
    pub ended: bool,
    pub invitation_id: i64,
    /// The response at the gathering. A member taken out there has none.
    pub status: InvitationStatus,
    pub notified: bool,
    pub taken_out: bool,
    /// The names of the other projects of the gathering whose line-up holds the member, by name.
    pub kept_by: Vec<String>,
}

impl From<application::MemberGathering> for MemberGathering {
    fn from(own: application::MemberGathering) -> Self {
        let (planned, standing) = (own.gathering, own.standing);
        let (start, end) = edges(&planned);
        Self {
            id: planned.gathering.id.0,
            start,
            end,
            days_probable: planned.days_probable,
            cancelled: planned.gathering.cancelled,
            ended: planned.gathering.has_ended(),
            title: planned.title,
            invitation_id: standing.id.map(|id| id.0).unwrap_or_default(),
            status: standing.status().into(),
            notified: standing.notified,
            taken_out: !standing.stands(),
            kept_by: own.kept_by,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct AskedDecline {
    pub gathering_id: i64,
    pub title: String,
    /// The first day, with the start time for a gathering that has times.
    pub start: DayOrTime,
    /// The last day itself, with the end time for a gathering that has times.
    pub end: DayOrTime,
    /// Whether start and end are not fixed yet.
    pub days_probable: bool,
    pub comment: Option<String>,
}

impl From<application::AskedDecline> for AskedDecline {
    fn from(decline: application::AskedDecline) -> Self {
        let planned = decline.gathering;
        let (start, end) = edges(&planned);
        Self {
            gathering_id: planned.gathering.id.0,
            start,
            end,
            days_probable: planned.days_probable,
            title: planned.title,
            comment: decline.comment,
        }
    }
}

/// One member of the line-up of a project, or one member asked for it, with the link of the member to the project. A member of the line-up has the gatherings of the project at which the member stands or is taken out, an asked member the stored declines at gatherings that still lie in the project.
#[expect(
    clippy::struct_excessive_bools,
    reason = "each flag is a separate field of the API contract"
)]
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LineUpEntry {
    pub member_id: i64,
    pub first_name: String,
    pub last_name: String,
    pub active: bool,
    pub asked: bool,
    pub link: Option<ProjectLinkState>,
    pub gatherings: Vec<MemberGathering>,
    pub declines: Vec<AskedDecline>,
    /// Whether the member receives the notification of the project, as in the line-up.
    pub notifiable: bool,
    /// Whether the member receives the reminder of the project, as in the line-up.
    pub remindable: bool,
}

impl From<application::LineUpEntry> for LineUpEntry {
    fn from(entry: application::LineUpEntry) -> Self {
        Self {
            member_id: entry.member.id.0,
            first_name: entry.member.first_name,
            last_name: entry.member.last_name,
            active: entry.member.active,
            asked: entry.asked,
            link: entry.link.map(|link| ProjectLinkState {
                state: link.status.into(),
                mail: link.mail.map(MailState::from),
            }),
            gatherings: entry
                .gatherings
                .into_iter()
                .map(MemberGathering::from)
                .collect(),
            declines: entry.declines.into_iter().map(AskedDecline::from).collect(),
            notifiable: entry.notifiable,
            remindable: entry.remindable,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct AskedMember {
    pub member_id: i64,
    pub first_name: String,
    pub last_name: String,
    pub active: bool,
    /// The number of gatherings that still lie in the project and that the member declined as an asked member.
    pub decline_count: i64,
    /// Where the newest mail of the project to the member stands, if any.
    pub mail: Option<MailState>,
}

impl From<application::AskedMember> for AskedMember {
    fn from(asked: application::AskedMember) -> Self {
        Self {
            member_id: asked.member.id.0,
            first_name: asked.member.first_name,
            last_name: asked.member.last_name,
            active: asked.member.active,
            decline_count: i64::try_from(asked.decline_count).unwrap_or(i64::MAX),
            mail: asked.mail.map(MailState::from),
        }
    }
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(list_line_up, change_line_up))
        .routes(routes!(get_line_up_entry))
        .routes(routes!(list_asked))
        .routes(routes!(invite_to_project))
        .routes(routes!(revoke_link))
        .routes(routes!(stop_asking))
        .routes(routes!(notify_line_up))
        .routes(routes!(remind_line_up))
}

pub fn refused(refusal: LineUpRefusal) -> Response {
    match refusal {
        LineUpRefusal::NotFound => StatusCode::NOT_FOUND.into_response(),
        LineUpRefusal::NoOpenGathering => {
            invalid(vec![field_error("project", ErrorCode::NoOpenGathering)])
        }
    }
}

pub fn invited(count: usize) -> Response {
    (StatusCode::CREATED, Json(Invited { count })).into_response()
}

#[utoipa::path(
    get,
    path = "/api/projects/{id}/line-up",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 200, description = "The line-up of the project, sorted by last name", body = Vec<LineUpMember>),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn list_line_up<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let listed = application::line_up_of_project(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        ProjectId(id),
    )
    .await;
    let response = found(listed, |members| {
        let members = members.into_iter().map(LineUpMember::from);
        Json(members.collect::<Vec<_>>()).into_response()
    });
    action("list the line-up of a project", response)
}

#[utoipa::path(
    get,
    path = "/api/projects/{id}/line-up/{memberId}",
    params(
        ("id" = i64, Path, description = "Id of the project"),
        ("memberId" = i64, Path, description = "Id of the member"),
    ),
    responses(
        (status = 200, description = "The member of the line-up or the asked member with the link to the project, which is null when the member never had one. A member of the line-up has the gatherings of the project at which the member stands or is taken out, by first day, and no declines. An asked member has the stored declines at gatherings that still lie in the project, with title and days of each gathering, by first day, and no gatherings", body = LineUpEntry),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project, or the member is neither in its line-up nor asked for it"),
    )
)]
async fn get_line_up_entry<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path((id, member_id)): Path<(i64, i64)>,
) -> Response {
    let entry = application::member_of_project(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        ProjectId(id),
        MemberId(member_id),
    )
    .await;
    let response = found(entry, |entry| {
        Json(LineUpEntry::from(entry)).into_response()
    });
    action("read a member of a project", response)
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/line-up",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = LineUpChange,
    responses(
        (status = 201, description = "Active members added to the line-up and placed at every gathering of the project that is neither cancelled nor ended, not notified yet unless a mail of a project named the gathering to the member. Each invitation at a gathering that a mail of a project named to the member is notified at once, without a mail. So is each invitation at a gathering that the member declined through the link of the project before joining, and the decline becomes the response there. Removed members taken out of the line-up and taken out at every gathering of the project that has not ended, unless another line-up of a project of the gathering holds them, with their responses there deleted. A member in both lists is neither added nor taken out. No mail goes out. The answer counts the added members who gained an invitation that is not notified at one gathering or more and the members taken out of the line-up", body = LineUpSaved),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn change_line_up<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(change): Json<LineUpChange>,
) -> Response {
    let changed = application::change_line_up(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        ProjectId(id),
        &change.into(),
    )
    .await;
    let response = answered(changed, refused, |saved| {
        let saved = LineUpSaved {
            count: saved.not_notified,
            removed: saved.removed,
        };
        (StatusCode::CREATED, Json(saved)).into_response()
    });
    action("change the line-up of a project", response)
}

#[utoipa::path(
    get,
    path = "/api/projects/{id}/asked",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 200, description = "The asked members of the project with the count of their stored declines at gatherings that still lie in the project and the state of the newest mail of the project, sorted by last name, then first name", body = Vec<AskedMember>),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn list_asked<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let asked = application::asked_members(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        ProjectId(id),
    )
    .await;
    let response = found(asked, |members| {
        let members = members.into_iter().map(AskedMember::from);
        Json(members.collect::<Vec<_>>()).into_response()
    });
    action("list the asked members of a project", response)
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/members/{memberId}/revocation",
    params(
        ("id" = i64, Path, description = "Id of the project"),
        ("memberId" = i64, Path, description = "Id of the member"),
    ),
    responses(
        (status = 204, description = "The link of the member to the project stopped working. The member stays asked or in the line-up, and no mail goes out"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project, or the member is neither asked nor in the line-up or never had a link to the project"),
    )
)]
async fn revoke_link<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path((id, member_id)): Path<(i64, i64)>,
) -> Response {
    let revoked = application::revoke_project_link(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &organizer,
        ProjectId(id),
        MemberId(member_id),
    )
    .await;
    let response = answered(revoked, refused, |()| {
        StatusCode::NO_CONTENT.into_response()
    });
    action("revoke a link to a project", response)
}

#[utoipa::path(
    delete,
    path = "/api/projects/{id}/asked/{memberId}",
    params(
        ("id" = i64, Path, description = "Id of the project"),
        ("memberId" = i64, Path, description = "Id of the member"),
    ),
    responses(
        (status = 204, description = "The member is no longer asked, the link to the project stopped working and the declines the member stored as an asked member are deleted. No mail goes out"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project, or the member is not asked for it"),
    )
)]
async fn stop_asking<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path((id, member_id)): Path<(i64, i64)>,
) -> Response {
    let stopped = application::stop_asking(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &organizer,
        ProjectId(id),
        MemberId(member_id),
    )
    .await;
    let response = answered(stopped, refused, |()| {
        StatusCode::NO_CONTENT.into_response()
    });
    action("stop asking a member for a project", response)
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/invitations",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = InvitationRequest,
    responses(
        (status = 201, description = "Members asked for the project with a new link in place of an old one and their mail queued. An asked member gets the mail \"Invite again\", any other member the first mail of the project. Skips members who are inactive or in the line-up, and members taken off by hand at every gathering the mail would name. The answer counts the invited members of both kinds", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
        (status = 422, description = "`memberIds` is missing or empty, or no gathering of the project takes responses", body = web::ValidationErrors),
    )
)]
async fn invite_to_project<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(request): Json<InvitationRequest>,
) -> Response {
    let use_case = "invite members to a project";
    let chosen = match request.chosen() {
        Ok(chosen) => chosen,
        Err(error) => return action(use_case, invalid(vec![error])),
    };
    let asked = application::ask_members(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        ProjectId(id),
        &chosen,
    )
    .await;
    action(use_case, answered(asked, refused, invited))
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/notifications",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = LineUpMailRequest,
    responses(
        (status = 201, description = "The notification of the project queued for each active member of the line-up who was notified at no gathering of the project and stands at one or more that are neither cancelled nor ended, with a new link to the project in place of an old one. It names those gatherings and notifies the member at each of them. With `memberIds` only those members among them. The answer counts the queued mails and is 0 with nobody to notify", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn notify_line_up<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(request): Json<LineUpMailRequest>,
) -> Response {
    let notified = application::notify_line_up(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        ProjectId(id),
        request.chosen().as_deref(),
    )
    .await;
    action(
        "notify the line-up of a project",
        answered(notified, refused, invited),
    )
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/reminders",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = LineUpMailRequest,
    responses(
        (status = 201, description = "The reminder of the project queued for each active member of the line-up who was notified at a gathering of the project and has no response at one or more gatherings of the project that take responses, with a new link to the project in place of an old one. A member whose newest mail of the project was not sent gets the notification of the project instead if the reminder would drop a gathering that this mail named. With `memberIds` only those members among them. The answer counts the queued mails, notifications in place of a reminder included, and is 0 with nobody to remind", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn remind_line_up<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(request): Json<LineUpMailRequest>,
) -> Response {
    let reminded = application::remind_line_up(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        ProjectId(id),
        request.chosen().as_deref(),
    )
    .await;
    action(
        "remind the line-up of a project",
        answered(reminded, refused, invited),
    )
}
