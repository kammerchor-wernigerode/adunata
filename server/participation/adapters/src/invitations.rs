use axum::Json;
use axum::extract::Path;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use participation_application as application;
use participation_application::{
    Closed, GatheringId, InvitationEntry, InvitationId, InvitationRefusal,
};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{ErrorCode, Wired, action, field_error, invalid};

use crate::representation::{InvitationRequest, InvitationStatus, Invited, MailState};
use crate::wiring::{answered, failed, found};
use crate::{Organizer, Tables, Wiring};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Invitation {
    pub id: i64,
    pub member_id: i64,
    pub first_name: String,
    pub last_name: String,
    /// Whether the personal link works. Revoking clears it until the next resend.
    pub link_active: bool,
    /// Whether the member was notified, by a mail about the gathering, by a mail of a project that named it or by answering it through a link to a project. An invitation from a line-up has none of these and no link until the members are notified.
    pub notified: bool,
    pub mail: Option<MailState>,
}

impl From<InvitationEntry> for Invitation {
    fn from(entry: InvitationEntry) -> Self {
        Self {
            id: entry.standing.id.map(|id| id.0).unwrap_or_default(),
            member_id: entry.member.id.0,
            first_name: entry.member.first_name,
            last_name: entry.member.last_name,
            link_active: entry.standing.link_active,
            notified: entry.standing.notified,
            mail: entry.mail.map(MailState::from),
        }
    }
}

/// A member whom a line-up of a project of the gathering holds, as the line-up at the gathering lists the member.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct GatheringLineUpMember {
    pub invitation_id: i64,
    pub member_id: i64,
    pub first_name: String,
    pub last_name: String,
    pub section_id: Option<i64>,
    pub active: bool,
    /// The response at the gathering. A member taken out there has none.
    pub status: InvitationStatus,
    pub notified: bool,
    pub taken_out: bool,
}

impl From<application::GatheringLineUpMember> for GatheringLineUpMember {
    fn from(listed: application::GatheringLineUpMember) -> Self {
        let (member, standing) = (listed.member, listed.standing);
        Self {
            invitation_id: standing.id.map(|id| id.0).unwrap_or_default(),
            member_id: member.id.0,
            first_name: member.first_name,
            last_name: member.last_name,
            section_id: member.section.map(|section| section.0),
            active: member.active,
            status: standing.status().into(),
            notified: standing.notified,
            taken_out: !standing.stands(),
        }
    }
}

/// The invitations of a gathering whose members to take off it and to take back.
#[derive(Clone, Debug, Default, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct GatheringLineUpChange {
    #[serde(default)]
    pub take_off: Vec<i64>,
    #[serde(default)]
    pub take_back: Vec<i64>,
}

impl From<GatheringLineUpChange> for application::GatheringLineUpChange {
    fn from(change: GatheringLineUpChange) -> Self {
        let ids = |ids: Vec<i64>| ids.into_iter().map(InvitationId).collect();
        Self {
            take_off: ids(change.take_off),
            take_back: ids(change.take_back),
        }
    }
}

/// How many members a change of the line-up at a gathering took off and took back.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct GatheringLineUpChanged {
    pub taken_off: usize,
    pub taken_back: usize,
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(list_invitations, invite))
        .routes(routes!(list_line_up_at, change_line_up_at))
        .routes(routes!(resend))
        .routes(routes!(resend_cancellation))
        .routes(routes!(revoke))
        .routes(routes!(remind))
        .routes(routes!(notify))
}

fn code_of(closed: Closed) -> ErrorCode {
    match closed {
        Closed::Cancelled => ErrorCode::Cancelled,
        Closed::NotCancelled => ErrorCode::NotCancelled,
        Closed::Ended => ErrorCode::Ended,
        Closed::Begun => ErrorCode::Begun,
        Closed::DeadlinePassed => ErrorCode::DeadlinePassed,
        Closed::InProject => ErrorCode::InProject,
    }
}

fn refused(refusal: InvitationRefusal) -> Response {
    match refusal {
        InvitationRefusal::NotFound => StatusCode::NOT_FOUND.into_response(),
        InvitationRefusal::Closed(closed) => {
            invalid(vec![field_error("gathering", code_of(closed))])
        }
    }
}

fn invited(count: usize) -> Response {
    (StatusCode::CREATED, Json(Invited { count })).into_response()
}

#[utoipa::path(
    get,
    path = "/api/gatherings/{id}/line-up",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 200, description = "The members whom a line-up of a project of the gathering holds and who stand or are taken out there, sorted by last name", body = Vec<GatheringLineUpMember>),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
    )
)]
async fn list_line_up_at<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let listed = application::line_up_at_gathering(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        GatheringId(id),
    )
    .await;
    let response = found(listed, |members| {
        let members = members.into_iter().map(GatheringLineUpMember::from);
        Json(members.collect::<Vec<_>>()).into_response()
    });
    action("list the line-up at a gathering", response)
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/line-up",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = GatheringLineUpChange,
    responses(
        (status = 200, description = "Members taken off the gathering, their responses deleted, and members taken back, not notified yet, without any mail. Ids of invitations that do not fit and ids in both lists are ignored", body = GatheringLineUpChanged),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled or has ended", body = web::ValidationErrors),
    )
)]
async fn change_line_up_at<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(change): Json<GatheringLineUpChange>,
) -> Response {
    let changed = application::change_line_up_at_gathering(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        GatheringId(id),
        &change.into(),
    )
    .await;
    let response = answered(changed, refused, |changed| {
        Json(GatheringLineUpChanged {
            taken_off: changed.taken_off,
            taken_back: changed.taken_back,
        })
        .into_response()
    });
    action("change the line-up at a gathering", response)
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/notifications",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 201, description = "A link created and the invitation mail queued for every active member who was not notified yet", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled or has ended", body = web::ValidationErrors),
    )
)]
async fn notify<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let notified = application::notify_members(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        GatheringId(id),
    )
    .await;
    action(
        "notify the members of a gathering",
        answered(notified, refused, invited),
    )
}

#[utoipa::path(
    get,
    path = "/api/gatherings/{id}/invitations",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 200, description = "Every invitation of the gathering, sorted by last name", body = Vec<Invitation>),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_invitations<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let listed = application::invitations_of_gathering(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        GatheringId(id),
    )
    .await;
    let response = match listed {
        Ok(entries) => {
            let entries = entries.into_iter().map(Invitation::from);
            Json(entries.collect::<Vec<_>>()).into_response()
        }
        Err(failure) => failed(failure),
    };
    action("list the invitations of a gathering", response)
}

#[utoipa::path(
    post,
    path = "/api/invitations/{id}/resend",
    params(("id" = i64, Path, description = "Id of the invitation")),
    responses(
        (status = 204, description = "New link created, the old one revoked and the mail queued"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such invitation, or its member is taken out at the gathering"),
        (status = 422, description = "The gathering is cancelled or has ended", body = web::ValidationErrors),
    )
)]
async fn resend<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let resent = application::resend_invitation(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        InvitationId(id),
    )
    .await;
    let response = answered(resent, refused, |()| StatusCode::NO_CONTENT.into_response());
    action("resend an invitation", response)
}

#[utoipa::path(
    post,
    path = "/api/invitations/{id}/cancellation-mail",
    params(("id" = i64, Path, description = "Id of the invitation")),
    responses(
        (status = 204, description = "The cancellation queued again for the member, the link unchanged"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such invitation, or its member is not notified or taken out at the gathering"),
        (status = 422, description = "The gathering is not cancelled or has ended", body = web::ValidationErrors),
    )
)]
async fn resend_cancellation<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let resent = application::resend_cancellation(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        InvitationId(id),
    )
    .await;
    let response = answered(resent, refused, |()| StatusCode::NO_CONTENT.into_response());
    action("resend a cancellation", response)
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/reminders",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 201, description = "A new link created and a reminder queued for every pending member with an active link", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled, has ended or has begun, or its deadline for responses has passed", body = web::ValidationErrors),
    )
)]
async fn remind<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let reminded = application::remind_members(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        GatheringId(id),
    )
    .await;
    action(
        "remind the members of a gathering",
        answered(reminded, refused, invited),
    )
}

#[utoipa::path(
    post,
    path = "/api/invitations/{id}/revocation",
    params(("id" = i64, Path, description = "Id of the invitation")),
    responses(
        (status = 204, description = "The link no longer works, and no mail goes out"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such invitation, or its member is taken out at the gathering"),
    )
)]
async fn revoke<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let revoked = application::revoke_invitation(
        &state.transactions(),
        &Tables,
        &organizer,
        InvitationId(id),
    )
    .await;
    let response = answered(revoked, refused, |()| {
        StatusCode::NO_CONTENT.into_response()
    });
    action("revoke the link of an invitation", response)
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/invitations",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = InvitationRequest,
    responses(
        (status = 201, description = "Members invited and their mail queued. Skips members who are inactive or already invited", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "`memberIds` is missing or empty, or the gathering is cancelled, has ended or lies in a project", body = web::ValidationErrors),
    )
)]
async fn invite<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(request): Json<InvitationRequest>,
) -> Response {
    let use_case = "invite members to a gathering";
    let chosen = match request.chosen() {
        Ok(chosen) => chosen,
        Err(error) => return action(use_case, invalid(vec![error])),
    };
    let sent = application::invite_members(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        GatheringId(id),
        &chosen,
    )
    .await;
    action(use_case, answered(sent, refused, invited))
}
