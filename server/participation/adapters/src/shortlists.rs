use axum::Json;
use axum::extract::Path;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use participation_application as application;
use participation_application::{MemberId, ProjectId};
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{Wired, action, invalid};

use crate::line_ups::{invited, refused};
use crate::representation::{InvitationRequest, Invited};
use crate::wiring::{answered, found};
use crate::{Organizer, Tables, Wiring};

/// A member whom organizers shortlisted for a project, without having asked the member.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ShortlistedMember {
    pub member_id: i64,
    pub first_name: String,
    pub last_name: String,
    pub section_id: Option<i64>,
    pub active: bool,
    pub taken_off_everywhere: bool,
}

impl From<application::ShortlistedMember> for ShortlistedMember {
    fn from(shortlisted: application::ShortlistedMember) -> Self {
        let member = shortlisted.member;
        Self {
            member_id: member.id.0,
            first_name: member.first_name,
            last_name: member.last_name,
            section_id: member.section.map(|section| section.0),
            active: member.active,
            taken_off_everywhere: shortlisted.taken_off_everywhere,
        }
    }
}

#[derive(Clone, Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ShortlistChange {
    #[serde(default)]
    pub member_ids: Vec<i64>,
    #[serde(default)]
    pub removed_member_ids: Vec<i64>,
}

impl From<ShortlistChange> for application::ShortlistChange {
    fn from(change: ShortlistChange) -> Self {
        let ids = |ids: Vec<i64>| ids.into_iter().map(MemberId).collect();
        Self {
            adding: ids(change.member_ids),
            removing: ids(change.removed_member_ids),
        }
    }
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(list_shortlist, change_shortlist))
        .routes(routes!(invite_from_shortlist))
}

#[utoipa::path(
    get,
    path = "/api/projects/{id}/shortlist",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 200, description = "The shortlisted members of the project, sorted by last name, then first name. `takenOffEverywhere` is true when the project has a gathering that is neither cancelled nor ended and an organizer took the member off each of these by hand, so that a mail of the project would name no gathering to the member", body = Vec<ShortlistedMember>),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn list_shortlist<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let listed = application::shortlisted_members(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        &organizer,
        ProjectId(id),
    )
    .await;
    let response = found(listed, |members| {
        let members = members.into_iter().map(ShortlistedMember::from);
        Json(members.collect::<Vec<_>>()).into_response()
    });
    action("list the shortlist of a project", response)
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/shortlist",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = ShortlistChange,
    responses(
        (status = 204, description = "The members of `memberIds` are shortlisted and those of `removedMemberIds` are not. Leaves out members to add who are unknown, inactive, asked for the project or in its line-up. A member in both lists stays as before. No mail goes out"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn change_shortlist<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(change): Json<ShortlistChange>,
) -> Response {
    let changed = application::change_shortlist(
        &state.transactions(),
        &Tables,
        &state.suppliers(),
        &organizer,
        ProjectId(id),
        &change.into(),
    )
    .await;
    let response = answered(changed, refused, |()| {
        StatusCode::NO_CONTENT.into_response()
    });
    action("change the shortlist of a project", response)
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/shortlist/invitations",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = InvitationRequest,
    responses(
        (status = 201, description = "Members of `memberIds` who are on the shortlist when the request takes effect asked for the project, with the same mail as from `POST /api/projects/{id}/invitations` queued. They leave the shortlist. Skips members who are no longer shortlisted or inactive, and members taken off by hand at every gathering the mail would name. A skipped member keeps the state and the link the member has. The answer counts only the invited members and is 0 with nobody left to invite", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
        (status = 422, description = "`memberIds` is missing or empty, or no gathering of the project takes responses", body = web::ValidationErrors),
    )
)]
async fn invite_from_shortlist<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(request): Json<InvitationRequest>,
) -> Response {
    let use_case = "invite members from the shortlist of a project";
    let chosen = match request.chosen() {
        Ok(chosen) => chosen,
        Err(error) => return action(use_case, invalid(vec![error])),
    };
    let asked = application::ask_shortlisted_members(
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
