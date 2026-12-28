use access_adapters::{ExportedOrganizer, SignedIn, failed};
use axum::Json;
use axum::extract::{Path, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use delivery_adapters::ExportedMail;
use participation_adapters::{ExportedParticipation, Wiring};
use roster_adapters::ExportedMember;
use serde::Serialize;
use use_case::{Failure, Transactions};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::action;

use crate::api::AppState;

/// Everything Adunata stores about one member, without hashes of secrets and without the text of a mail.
#[derive(Serialize, ToSchema)]
struct MemberExport {
    member: ExportedMember,
    #[serde(flatten)]
    participation: ExportedParticipation,
    /// Every stored mail to the member, by the time it was queued.
    mails: Vec<ExportedMail>,
    organizer: ExportedOrganizer,
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new().routes(routes!(export_member))
}

async fn export_of(
    state: &AppState,
    organizer: &access_application::Organizer,
    id: i64,
) -> Result<Option<MemberExport>, Failure> {
    let snapshots = state.snapshots();
    let mut snapshot = snapshots.begin().await?;
    let Some(member) = roster_application::record_of_member_in(
        &roster_adapters::Tables,
        &mut *snapshot,
        &roster_application::OrganizerProof::issued_by_access(),
        roster_application::MemberId(id),
    )
    .await?
    else {
        return Ok(None);
    };
    let participation = participation_application::record_of_member_in(
        &participation_adapters::Tables,
        &state.suppliers(),
        &state.instance(),
        &mut *snapshot,
        &participation_application::OrganizerProof::issued_by_access(),
        participation_application::MemberId(id),
    )
    .await?;
    let mails = delivery_application::records_of_member_in(
        &delivery_adapters::Tables,
        &mut *snapshot,
        delivery_application::MemberId(id),
    )
    .await?;
    let access = access_application::record_of_member_in(
        &access_adapters::Tables,
        &mut *snapshot,
        organizer,
        access_application::MemberId(id),
    )
    .await?;
    snapshots.commit(snapshot).await?;
    Ok(Some(MemberExport {
        member: member.into(),
        participation: participation.into(),
        mails: mails.into_iter().map(ExportedMail::from).collect(),
        organizer: access.into(),
    }))
}

#[utoipa::path(
    get,
    path = "/api/members/{id}/export",
    params(("id" = i64, Path, description = "Id of the member")),
    responses(
        (status = 200, description = "The stored data of the member as JSON file", body = MemberExport),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such member"),
    )
)]
async fn export_member(
    SignedIn(organizer): SignedIn,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    let response = match export_of(&state, &organizer, id).await {
        Ok(Some(export)) => {
            let file = format!("attachment; filename=\"member-{id}.json\"");
            ([(header::CONTENT_DISPOSITION, file)], Json(export)).into_response()
        }
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(failure) => failed(failure),
    };
    action("export the data of a member", response)
}
