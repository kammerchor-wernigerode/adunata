use std::collections::BTreeMap;
use std::fmt::Write;

use axum::Json;
use axum::extract::{FromRequestParts, Path, State};
use axum::http::StatusCode;
use axum::http::request::Parts;
use axum::response::{IntoResponse, Response};
use fluent_bundle::FluentArgs;
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;
use time::Date;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::calendar;
use crate::configuration::PublicUrl;
use crate::delivery;
use crate::line_ups;
use crate::localization;
use crate::planning;
use crate::project_links;
use crate::responses::{self, InvitationStatus};
use crate::roster;
use crate::secret;
use crate::validation::{self, ErrorCode, field_error, invalid};
use delivery_application::NewMessage;
use planning_adapters::Gathering;
use roster_application::MemberView;

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

/// Whether a line-up of a project of the gathering of the invitation holds its member.
const IN_LINE_UP: &str = "EXISTS (SELECT 1 FROM gathering_projects JOIN line_ups ON line_ups.project_id = gathering_projects.project_id WHERE gathering_projects.gathering_id = invitations.gathering_id AND line_ups.member_id = invitations.member_id)";

/// An invitation opened through its personal link. The `responses` module takes it as an argument, so a request without a valid secret in `Authorization: Bearer` fails with status 404 before any handler runs. An unknown and a revoked secret fail alike and reveal no gathering or member.
pub struct PersonalLink {
    pub invitation_id: i64,
    pub gathering: Gathering,
    pub member: MemberView,
    /// Whether organizers took the member out at the gathering. The link still opens, but accepts no response.
    pub taken_out: bool,
    pub secret_hash: Vec<u8>,
}

impl FromRequestParts<AppState> for PersonalLink {
    type Rejection = StatusCode;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let secret = web::bearer_secret(&parts.headers).ok_or(StatusCode::NOT_FOUND)?;
        let mut connection = state
            .pool
            .acquire()
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        resolve(&mut connection, secret, state.time_zone.today())
            .await
            .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
            .ok_or(StatusCode::NOT_FOUND)
    }
}

async fn resolve(
    connection: &mut PgConnection,
    secret: &str,
    today: Date,
) -> Result<Option<PersonalLink>, sqlx::Error> {
    let secret_hash = secret::hash(secret);
    let found: Option<(i64, i64, i64, bool)> = sqlx::query_as(
        "SELECT id, gathering_id, member_id, taken_out IS NOT NULL FROM invitations WHERE secret_hash = $1",
    )
    .bind(&secret_hash)
    .fetch_optional(&mut *connection)
    .await?;
    let Some((invitation_id, gathering_id, member_id, taken_out)) = found else {
        return Ok(None);
    };
    let gathering = planning::gathering(connection, gathering_id, today).await?;
    let member = roster::member(connection, member_id).await?;
    Ok(gathering
        .zip(member)
        .map(|(gathering, member)| PersonalLink {
            invitation_id,
            gathering,
            member,
            taken_out,
            secret_hash,
        }))
}

/// Deletes the invitations of every gathering whose last day lies before the given date, together with their responses through the foreign key. The gatherings stay.
pub async fn delete_of_gatherings_ended_before(
    connection: &mut PgConnection,
    date: Date,
) -> Result<(), sqlx::Error> {
    let ids: Vec<i64> = sqlx::query_scalar("SELECT invitations.id FROM invitations JOIN gatherings ON gatherings.id = invitations.gathering_id WHERE gatherings.last_day < $1 ORDER BY invitations.id FOR UPDATE OF invitations")
        .bind(date)
        .fetch_all(&mut *connection)
        .await?;
    delete_with_mails(connection, &ids).await
}

/// Deletes the given invitations with their responses and all mail about them. Their links stop opening the invitations.
pub async fn delete(connection: &mut PgConnection, ids: &[i64]) -> Result<(), sqlx::Error> {
    sqlx::query("SELECT 1 FROM invitations WHERE id = ANY($1) ORDER BY id FOR UPDATE")
        .bind(ids)
        .execute(&mut *connection)
        .await?;
    delete_with_mails(connection, ids).await
}

async fn delete_with_mails(connection: &mut PgConnection, ids: &[i64]) -> Result<(), sqlx::Error> {
    delivery::remove_of_invitations(connection, ids).await?;
    sqlx::query("DELETE FROM invitations WHERE id = ANY($1)")
        .bind(ids)
        .execute(connection)
        .await
        .map(|_| ())
}

/// The gathering of an invitation whose member stands there, judged against the given date. `None` for an invitation whose member is taken out.
pub async fn gathering_of(
    connection: &mut PgConnection,
    invitation_id: i64,
    today: Date,
) -> Result<Option<Gathering>, sqlx::Error> {
    let gathering_id: Option<i64> = sqlx::query_scalar(
        "SELECT gathering_id FROM invitations WHERE id = $1 AND taken_out IS NULL",
    )
    .bind(invitation_id)
    .fetch_optional(&mut *connection)
    .await?;
    match gathering_id {
        Some(id) => planning::gathering(connection, id, today).await,
        None => Ok(None),
    }
}

/// The id of the invitation of a member at a gathering, if the member stands there.
pub async fn id_of(
    connection: &mut PgConnection,
    gathering_id: i64,
    member_id: i64,
) -> Result<Option<i64>, sqlx::Error> {
    sqlx::query_scalar(
        "SELECT id FROM invitations WHERE gathering_id = $1 AND member_id = $2 AND taken_out IS NULL",
    )
        .bind(gathering_id)
        .bind(member_id)
        .fetch_optional(connection)
        .await
}

/// Records that a member answered a gathering through a link to a project. Inserts the invitation when the member stands nowhere there yet and marks it notified, without a mail. An invitation that was not notified yet gets a personal link of its own when it has none. A notified invitation keeps its link as it is, so a link that an organizer revoked stays revoked. Returns its id, or `None` and changes nothing when the member is taken out there.
pub async fn answered_through_project_link(
    connection: &mut PgConnection,
    gathering_id: i64,
    member_id: i64,
) -> Result<Option<i64>, sqlx::Error> {
    sqlx::query_scalar("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, $3, true) ON CONFLICT (gathering_id, member_id) DO UPDATE SET notified = true, secret_hash = CASE WHEN invitations.notified THEN invitations.secret_hash ELSE COALESCE(invitations.secret_hash, EXCLUDED.secret_hash) END WHERE invitations.taken_out IS NULL RETURNING id")
        .bind(gathering_id)
        .bind(member_id)
        .bind(secret::hash(&secret::generate()))
        .fetch_optional(connection)
        .await
}

/// Marks the invitations of a member at the given gatherings notified, because a mail of a project named these gatherings to the member. Each one that was not notified gets a personal link of its own when it has none, without a mail. Leaves taken out invitations and notified ones as they are, so a link that an organizer revoked stays revoked.
pub async fn notified_by_project_mail(
    connection: &mut PgConnection,
    member_id: i64,
    gathering_ids: &[i64],
) -> Result<(), sqlx::Error> {
    let not_notified: Vec<i64> = sqlx::query_scalar("SELECT id FROM invitations WHERE member_id = $1 AND gathering_id = ANY($2) AND taken_out IS NULL AND NOT notified ORDER BY id")
        .bind(member_id)
        .bind(gathering_ids)
        .fetch_all(&mut *connection)
        .await?;
    for id in not_notified {
        sqlx::query("UPDATE invitations SET notified = true, secret_hash = COALESCE(secret_hash, $2) WHERE id = $1")
            .bind(id)
            .bind(secret::hash(&secret::generate()))
            .execute(&mut *connection)
            .await?;
    }
    Ok(())
}

/// The pairs of gathering and member at the given gatherings where an organizer took the member off by hand, as `taken_off_at` counts them.
pub async fn taken_off_at_any(
    connection: &mut PgConnection,
    gathering_ids: &[i64],
) -> Result<Vec<(i64, i64)>, sqlx::Error> {
    sqlx::query_as("SELECT gathering_id, member_id FROM invitations WHERE gathering_id = ANY($1) AND taken_out = 'gathering'")
        .bind(gathering_ids)
        .fetch_all(connection)
        .await
}

/// Whether an organizer took the member off the gathering by hand. Leaving a line-up does not count, because joining a line-up again brings the member back there.
pub async fn taken_off_at(
    connection: &mut PgConnection,
    gathering_id: i64,
    member_id: i64,
) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM invitations WHERE gathering_id = $1 AND member_id = $2 AND taken_out = 'gathering')")
        .bind(gathering_id)
        .bind(member_id)
        .fetch_one(connection)
        .await
}

/// Which members the action reaches. Without ids it reaches every member the route picks, such as every active member who is not invited yet or every recipient of the reminder of a project.
#[derive(Clone, Debug, Default, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct InvitationRequest {
    #[serde(default)]
    pub member_ids: Option<Vec<i64>>,
}

/// How many members the action reached. Each route that answers with it says which members it counts, such as the members invited, notified or placed from a line-up.
#[derive(Clone, Debug, Serialize, Deserialize, ToSchema)]
pub struct Invited {
    pub count: usize,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[serde(rename_all = "camelCase")]
#[sqlx(type_name = "text", rename_all = "lowercase")]
pub enum MailState {
    Waiting,
    Sent,
    Failed,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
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

/// A member whom a line-up of a project of the gathering holds, as the line-up at the gathering lists the member.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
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

/// The invitations of a gathering whose members to take off it and to take back.
#[derive(Clone, Debug, Default, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct GatheringLineUpChange {
    #[serde(default)]
    pub take_off: Vec<i64>,
    #[serde(default)]
    pub take_back: Vec<i64>,
}

/// How many members a change of the line-up at a gathering took off and took back.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct GatheringLineUpChanged {
    pub taken_off: usize,
    pub taken_back: usize,
}

/// A gathering of a project as one member of its line-up stands there or is taken out.
#[expect(
    clippy::struct_excessive_bools,
    reason = "each flag is a separate field of the API contract"
)]
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct MemberGathering {
    pub id: i64,
    pub title: String,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub first_day: Date,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub last_day: Date,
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

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(list_invitations, invite))
        .routes(routes!(list_line_up_at, change_line_up_at))
        .routes(routes!(resend))
        .routes(routes!(revoke))
        .routes(routes!(remind))
        .routes(routes!(notify))
}

/// Gives every active member of a line-up of a project of the given gatherings an invitation, not notified yet and without a link, at each of them that is neither cancelled nor ended on the given date. With member ids it places only those members. A member taken out there by leaving a line-up stands there again, not notified yet and without a link. Skips every other pair that has an invitation, so a member taken off a gathering by hand stays taken out. Then marks each invitation it placed notified where a mail of a project named its gathering to its member. Returns the ids of the members it placed and, apart, the pairs of gathering and member it placed. The caller holds the locks of the gatherings.
pub async fn place_line_ups(
    connection: &mut PgConnection,
    gathering_ids: &[i64],
    member_ids: Option<&[i64]>,
    today: Date,
) -> Result<(Vec<i64>, Vec<(i64, i64)>), sqlx::Error> {
    let placed: Vec<(i64, i64)> = sqlx::query_as(
        "INSERT INTO invitations (gathering_id, member_id, notified) SELECT DISTINCT gathering_projects.gathering_id, line_ups.member_id, false FROM gathering_projects JOIN gatherings ON gatherings.id = gathering_projects.gathering_id JOIN line_ups ON line_ups.project_id = gathering_projects.project_id JOIN members ON members.id = line_ups.member_id WHERE gathering_projects.gathering_id = ANY($1) AND gatherings.cancelled_at IS NULL AND gatherings.last_day >= $2 AND members.active AND ($3::bigint[] IS NULL OR line_ups.member_id = ANY($3)) ORDER BY 1, 2 ON CONFLICT (gathering_id, member_id) DO UPDATE SET taken_out = NULL, notified = false, secret_hash = NULL WHERE invitations.taken_out = 'line_up' RETURNING gathering_id, member_id",
    )
    .bind(gathering_ids)
    .bind(today)
    .bind(member_ids)
    .fetch_all(&mut *connection)
    .await?;
    let named_pairs = if placed.is_empty() {
        Vec::new()
    } else {
        project_links::named_at(connection, &placed).await?
    };
    let mut named: BTreeMap<i64, Vec<i64>> = BTreeMap::new();
    for &(gathering_id, member_id) in &named_pairs {
        named.entry(member_id).or_default().push(gathering_id);
    }
    for (member_id, named_gathering_ids) in named {
        notified_by_project_mail(connection, member_id, &named_gathering_ids).await?;
    }
    let mut members: Vec<i64> = placed.iter().map(|(_, member_id)| *member_id).collect();
    members.sort_unstable();
    members.dedup();
    Ok((members, placed))
}

pub async fn members_not_notified_at(
    connection: &mut PgConnection,
    pairs: &[(i64, i64)],
) -> Result<Vec<i64>, sqlx::Error> {
    let (gathering_ids, member_ids): (Vec<i64>, Vec<i64>) = pairs.iter().copied().unzip();
    sqlx::query_scalar("SELECT DISTINCT member_id FROM invitations WHERE (gathering_id, member_id) IN (SELECT * FROM unnest($1::bigint[], $2::bigint[])) AND NOT notified AND taken_out IS NULL ORDER BY member_id")
        .bind(gathering_ids)
        .bind(member_ids)
        .fetch_all(connection)
        .await
}

/// Takes the given members, who left the line-up of the project, out at every gathering of the project that has not ended, cancelled ones included, unless another line-up of a project of the gathering holds them. Deletes their responses there, cancelled gatherings included, and drops the mail about these invitations that waits in the outbox, except at a cancelled gathering, whose waiting mail tells of the cancellation. The caller has deleted the rows of the line-up and holds the locks of the gatherings.
pub async fn take_out_of_line_up(
    connection: &mut PgConnection,
    project_id: i64,
    member_ids: &[i64],
    today: Date,
) -> Result<(), sqlx::Error> {
    let query = format!(
        "UPDATE invitations SET taken_out = 'line_up' FROM gatherings WHERE gatherings.id = invitations.gathering_id AND gatherings.last_day >= $3 AND invitations.gathering_id IN (SELECT gathering_id FROM gathering_projects WHERE project_id = $1) AND invitations.member_id = ANY($2) AND invitations.taken_out IS NULL AND NOT {IN_LINE_UP} RETURNING invitations.id, gatherings.cancelled_at IS NOT NULL"
    );
    let taken_out: Vec<(i64, bool)> = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(project_id)
        .bind(member_ids)
        .bind(today)
        .fetch_all(&mut *connection)
        .await?;
    let all: Vec<i64> = taken_out.iter().map(|(id, _)| *id).collect();
    let open: Vec<i64> = taken_out
        .iter()
        .filter(|(_, cancelled)| !cancelled)
        .map(|(id, _)| *id)
        .collect();
    lapse(connection, &all, &open).await
}

/// Takes the members of the given invitations off their gathering where a line-up of a project of the gathering holds them and they stand there. Deletes their responses and drops the mail about these invitations that waits in the outbox. Returns how many it took off. The caller holds the lock of the gathering.
async fn take_off(
    connection: &mut PgConnection,
    gathering_id: i64,
    invitation_ids: &[i64],
) -> Result<usize, sqlx::Error> {
    let query = format!(
        "UPDATE invitations SET taken_out = 'gathering' WHERE gathering_id = $1 AND id = ANY($2) AND taken_out IS NULL AND {IN_LINE_UP} RETURNING id"
    );
    let taken_off: Vec<i64> = sqlx::query_scalar(sqlx::AssertSqlSafe(query))
        .bind(gathering_id)
        .bind(invitation_ids)
        .fetch_all(&mut *connection)
        .await?;
    lapse(connection, &taken_off, &taken_off).await?;
    Ok(taken_off.len())
}

/// Lets the members of the given invitations who are taken out at their gathering stand there again, not notified yet and without a link, where a line-up of a project of the gathering holds them. Returns how many it took back. The caller holds the lock of the gathering.
async fn take_back(
    connection: &mut PgConnection,
    gathering_id: i64,
    invitation_ids: &[i64],
) -> Result<usize, sqlx::Error> {
    let query = format!(
        "UPDATE invitations SET taken_out = NULL, notified = false, secret_hash = NULL WHERE gathering_id = $1 AND id = ANY($2) AND taken_out IS NOT NULL AND {IN_LINE_UP}"
    );
    sqlx::query(sqlx::AssertSqlSafe(query))
        .bind(gathering_id)
        .bind(invitation_ids)
        .execute(connection)
        .await
        .map(|result| usize::try_from(result.rows_affected()).unwrap_or(usize::MAX))
}

/// Deletes the responses of the given invitations, whose members were just taken out, and drops the waiting mail about the invitations of `mail_invitation_ids`.
async fn lapse(
    connection: &mut PgConnection,
    invitation_ids: &[i64],
    mail_invitation_ids: &[i64],
) -> Result<(), sqlx::Error> {
    responses::delete_of(connection, invitation_ids).await?;
    delivery::withdraw_of_invitations(connection, mail_invitation_ids).await
}

/// Per member, the accepted and tentative responses that lapse when the member leaves the line-up of the project: those at gatherings of the project that are neither cancelled nor ended, where the member stands and no other line-up of a project of the gathering holds the member. Leaving also deletes the responses at a cancelled gathering, which lapsed with the cancellation already.
pub async fn lapsing_acceptances(
    connection: &mut PgConnection,
    project_id: i64,
    today: Date,
) -> Result<Vec<(i64, i64)>, sqlx::Error> {
    sqlx::query_as("SELECT invitations.member_id, count(*) FROM invitations JOIN gatherings ON gatherings.id = invitations.gathering_id JOIN responses ON responses.invitation_id = invitations.id WHERE gatherings.last_day >= $2 AND gatherings.cancelled_at IS NULL AND invitations.gathering_id IN (SELECT gathering_id FROM gathering_projects WHERE project_id = $1) AND invitations.taken_out IS NULL AND responses.status IN ('accepted', 'tentative') AND NOT EXISTS (SELECT 1 FROM gathering_projects JOIN line_ups ON line_ups.project_id = gathering_projects.project_id WHERE gathering_projects.gathering_id = invitations.gathering_id AND gathering_projects.project_id <> $1 AND line_ups.member_id = invitations.member_id) GROUP BY invitations.member_id")
        .bind(project_id)
        .bind(today)
        .fetch_all(connection)
        .await
}

/// The gatherings of the project at which the member stands or is taken out, by first day, judged against the given date.
pub async fn gatherings_of_member(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
    today: Date,
) -> Result<Vec<MemberGathering>, sqlx::Error> {
    sqlx::query_as("SELECT gatherings.id, gatherings.title, gatherings.first_day, gatherings.last_day, gatherings.cancelled_at IS NOT NULL AS cancelled, gatherings.last_day < $3 AS ended, invitations.id AS invitation_id, COALESCE(responses.status, 'pending') AS status, invitations.notified, invitations.taken_out IS NOT NULL AS taken_out, ARRAY(SELECT projects.name FROM gathering_projects JOIN projects ON projects.id = gathering_projects.project_id JOIN line_ups ON line_ups.project_id = projects.id WHERE gathering_projects.gathering_id = gatherings.id AND projects.id <> $1 AND line_ups.member_id = $2 ORDER BY lower(projects.name), projects.id) AS kept_by FROM invitations JOIN gatherings ON gatherings.id = invitations.gathering_id LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.member_id = $2 AND invitations.gathering_id IN (SELECT gathering_id FROM gathering_projects WHERE project_id = $1) ORDER BY gatherings.first_day, gatherings.id")
        .bind(project_id)
        .bind(member_id)
        .bind(today)
        .fetch_all(connection)
        .await
}

/// The members whom a line-up of a project of the gathering holds and who stand or are taken out there, sorted by last name.
async fn line_up_at(
    connection: &mut PgConnection,
    gathering_id: i64,
) -> Result<Vec<GatheringLineUpMember>, sqlx::Error> {
    let query = format!(
        "SELECT invitations.id AS invitation_id, members.id AS member_id, members.first_name, members.last_name, members.section_id, members.active, COALESCE(responses.status, 'pending') AS status, invitations.notified, invitations.taken_out IS NOT NULL AS taken_out FROM invitations JOIN members ON members.id = invitations.member_id LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = $1 AND {IN_LINE_UP} ORDER BY lower(members.last_name), lower(members.first_name), invitations.id"
    );
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(gathering_id)
        .fetch_all(connection)
        .await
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
async fn list_line_up_at(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    match planning::gathering(&mut connection, id, state.time_zone.today()).await {
        Ok(Some(_)) => {}
        Ok(None) => return StatusCode::NOT_FOUND.into_response(),
        Err(_) => return StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
    match line_up_at(&mut connection, id).await {
        Ok(members) => Json(members).into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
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
        (status = 422, description = "The gathering is cancelled or has ended", body = validation::ValidationErrors),
    )
)]
async fn change_line_up_at(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(change): Json<GatheringLineUpChange>,
) -> Response {
    match change_line_up(&state, id, &change).await {
        Ok(Outcome::Done(changed)) => Json(changed).into_response(),
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::Closed(code)) => invalid(vec![field_error("gathering", code)]),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Takes members off a gathering and takes members back in one transaction. An id in both lists changes nothing. Locks the projects of the gathering for share before the gathering, so a change of one of their line-ups finishes first and a take off never acts on a membership that is being removed.
async fn change_line_up(
    state: &AppState,
    gathering_id: i64,
    change: &GatheringLineUpChange,
) -> Result<Outcome<GatheringLineUpChanged>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SELECT id FROM projects WHERE id IN (SELECT project_id FROM gathering_projects WHERE gathering_id = $1) ORDER BY id FOR SHARE")
        .bind(gathering_id)
        .execute(&mut *transaction)
        .await?;
    match open_gathering(&mut transaction, gathering_id, state).await? {
        Ok(_) => {}
        Err(Outcome::Closed(code)) => return Ok(Outcome::Closed(code)),
        Err(_) => return Ok(Outcome::NotFound),
    }
    let off = validation::only_in(&change.take_off, &change.take_back);
    let back = validation::only_in(&change.take_back, &change.take_off);
    let taken_off = take_off(&mut transaction, gathering_id, &off).await?;
    let taken_back = take_back(&mut transaction, gathering_id, &back).await?;
    transaction.commit().await?;
    Ok(Outcome::Done(GatheringLineUpChanged {
        taken_off,
        taken_back,
    }))
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/notifications",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 201, description = "A link created and the invitation mail queued for every active member who was not notified yet", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled or has ended", body = validation::ValidationErrors),
    )
)]
async fn notify(_: Organizer, State(state): State<AppState>, Path(id): Path<i64>) -> Response {
    match notify_members(&state, id).await {
        Ok(Outcome::Done(count)) => (StatusCode::CREATED, Json(Invited { count })).into_response(),
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::Closed(code)) => invalid(vec![field_error("gathering", code)]),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Sends the invitation mail with a new link to every active member at the gathering who is not notified yet, in one transaction.
async fn notify_members(
    state: &AppState,
    gathering_id: i64,
) -> Result<Outcome<usize>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    let outcome = notify_waiting(&mut transaction, state, gathering_id).await?;
    if matches!(outcome, Outcome::Done(_)) {
        transaction.commit().await?;
    }
    Ok(outcome)
}

async fn notify_waiting(
    transaction: &mut PgConnection,
    state: &AppState,
    gathering_id: i64,
) -> Result<Outcome<usize>, sqlx::Error> {
    let gathering = match open_gathering(&mut *transaction, gathering_id, state).await? {
        Ok(gathering) => gathering,
        Err(outcome) => return Ok(outcome),
    };
    let calendar = calendar_file(&mut *transaction, gathering_id, state.time_zone.today()).await?;
    let waiting: Vec<(i64, i64)> = sqlx::query_as(
        "SELECT invitations.id, invitations.member_id FROM invitations JOIN members ON members.id = invitations.member_id WHERE invitations.gathering_id = $1 AND NOT invitations.notified AND invitations.taken_out IS NULL AND members.active ORDER BY invitations.id FOR UPDATE OF invitations",
    )
    .bind(gathering_id)
    .fetch_all(&mut *transaction)
    .await?;
    let mut count = 0;
    for (invitation_id, member_id) in waiting {
        if let Some(member) = roster::member(&mut *transaction, member_id).await? {
            rotate_and_enqueue(
                &mut *transaction,
                state,
                invitation_id,
                &member,
                &gathering,
                &calendar,
                MailKind::Invitation,
            )
            .await?;
            count += 1;
        }
    }
    Ok(Outcome::Done(count))
}

#[deprecated(
    note = "transitional receiver of an event of Planning in the old code of Participation, removed by the change that moves Participation"
)]
pub async fn gathering_cancelled(
    connection: &mut PgConnection,
    gathering_id: i64,
    today: Date,
    instance: &delivery::Instance,
) -> Result<(), sqlx::Error> {
    queue_cancellation_mails(
        connection,
        gathering_id,
        today,
        instance,
        Belonging::Invitation,
    )
    .await
}

/// Queues the cancellation mail when the deletion cancelled the gathering, or detaches the waiting cancellation mails of a gathering cancelled earlier, and then deletes the invitations of the gathering.
#[deprecated(
    note = "transitional receiver of an event of Planning in the old code of Participation, removed by the change that moves Participation"
)]
pub async fn gathering_about_to_be_deleted(
    connection: &mut PgConnection,
    gathering_id: i64,
    cancelled_by_deletion: bool,
    today: Date,
    instance: &delivery::Instance,
) -> Result<(), sqlx::Error> {
    if cancelled_by_deletion {
        queue_cancellation_mails(connection, gathering_id, today, instance, Belonging::Member)
            .await?;
    } else {
        detach_cancellation_mails(connection, gathering_id).await?;
    }
    let ids: Vec<i64> = sqlx::query_scalar(
        "SELECT id FROM invitations WHERE gathering_id = $1 ORDER BY id FOR UPDATE",
    )
    .bind(gathering_id)
    .fetch_all(&mut *connection)
    .await?;
    delete_with_mails(connection, &ids).await
}

async fn detach_cancellation_mails(
    connection: &mut PgConnection,
    gathering_id: i64,
) -> Result<(), sqlx::Error> {
    let cancelled_at: Option<time::OffsetDateTime> =
        sqlx::query_scalar("SELECT cancelled_at FROM gatherings WHERE id = $1")
            .bind(gathering_id)
            .fetch_one(&mut *connection)
            .await?;
    let Some(cancelled_at) = cancelled_at else {
        return Ok(());
    };
    let invitation_ids: Vec<i64> = sqlx::query_scalar(
        "SELECT id FROM invitations WHERE gathering_id = $1 ORDER BY id FOR UPDATE",
    )
    .bind(gathering_id)
    .fetch_all(&mut *connection)
    .await?;
    delivery::release_of_invitations(connection, &invitation_ids, cancelled_at).await
}

/// Whether a cancellation mail belongs to the invitation it is about or to the member alone.
#[derive(Clone, Copy, PartialEq)]
enum Belonging {
    Invitation,
    Member,
}

/// The members who get the cancellation mail of the gathering, each once: those with a notified invitation, paired with its id, and those to whom a mail of a project named the gathering, unless taken out there.
pub async fn cancellation_recipients(
    connection: &mut PgConnection,
    gathering_id: i64,
) -> Result<Vec<(i64, Option<i64>)>, sqlx::Error> {
    let named = project_links::members_named(connection, gathering_id).await?;
    sqlx::query_as(
        "SELECT member_id, id FROM invitations WHERE gathering_id = $1 AND notified AND taken_out IS NULL UNION ALL SELECT named.member_id, NULL FROM unnest($2::bigint[]) AS named (member_id) WHERE NOT EXISTS (SELECT 1 FROM invitations WHERE gathering_id = $1 AND member_id = named.member_id AND (notified OR taken_out IS NOT NULL)) ORDER BY 1",
    )
    .bind(gathering_id)
    .bind(named)
    .fetch_all(connection)
    .await
}

async fn queue_cancellation_mails(
    connection: &mut PgConnection,
    gathering_id: i64,
    today: Date,
    instance: &delivery::Instance,
    belonging: Belonging,
) -> Result<(), sqlx::Error> {
    let recipients = cancellation_recipients(connection, gathering_id).await?;
    let (gathering, revision) = planning::gathering_with_revision(connection, gathering_id, today)
        .await?
        .ok_or(sqlx::Error::RowNotFound)?;
    let calendar = calendar::file(&gathering, &revision);
    for (member_id, invitation_id) in recipients {
        if let Some(member) = roster::member(connection, member_id).await? {
            let invitation_id = invitation_id.filter(|_| belonging == Belonging::Invitation);
            delivery::queue(
                connection,
                instance,
                &cancellation_mail(&member, &gathering, invitation_id, &calendar, instance),
            )
            .await?;
        }
    }
    Ok(())
}

/// The calendar file of a gathering as the response page serves it, read in the transaction that queues the mails about it.
async fn calendar_file(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<String, sqlx::Error> {
    let (gathering, revision) = planning::gathering_with_revision(connection, id, today)
        .await?
        .ok_or(sqlx::Error::RowNotFound)?;
    Ok(calendar::file(&gathering, &revision))
}

fn cancellation_mail(
    member: &MemberView,
    gathering: &Gathering,
    invitation_id: Option<i64>,
    calendar: &str,
    instance: &delivery::Instance,
) -> NewMessage {
    let localizer = localization::localizer();
    let language = member.language.as_str();
    let mut args = FluentArgs::new();
    args.set("firstName", member.first_name.clone());
    args.set("title", gathering.title.clone());
    args.set(
        "location",
        localization::joined_places(language, &gathering.places),
    );
    args.set(
        "span",
        localizer.date_span(language, gathering.first_day, gathering.last_day),
    );
    let heading = localizer.message(language, "invitation-cancelled-tab", &args);
    let greeting = localizer.message(language, "invitation-mail-greeting", &args);
    let body = localizer.message(language, "cancellation-mail-body", &args);
    let attached = localizer.message(language, "cancellation-mail-calendar", &args);
    let (footer_text, footer_html) = delivery::legal_footer(&instance.legal_links, language);
    NewMessage {
        recipient: delivery::recipient(member),
        reference: invitation_id.map(delivery::about_invitation),
        subject: localizer.message(language, "cancellation-mail-subject", &args),
        preheader: localizer.message(language, "cancellation-mail-preheader", &args),
        text: format!(
            "{}{greeting}\n\n{body}\n\n{attached}\n{footer_text}",
            text_head(gathering, &heading, language)
        ),
        html: format!(
            "{}<p style=\"margin: 20px 0 12px;\">{}</p><p style=\"margin: 0 0 12px;\">{}</p>{}{footer_html}",
            html_head(gathering, &heading, language, Strip::Cancelled),
            delivery_application::escape_html(&greeting),
            delivery_application::escape_html(&body),
            delivery_application::muted(&attached, "0")
        ),
        language: member.language.clone(),
        calendar: Some(calendar.to_owned()),
    }
}

/// Whether the day strip of a mail shows a gathering that takes place or one that is cancelled.
#[derive(Clone, Copy, PartialEq)]
enum Strip {
    Planned,
    Cancelled,
}

/// The head of the plain text part of a mail about a gathering: place, heading, full date and the projects of the gathering if any, one per line.
fn text_head(gathering: &Gathering, heading: &str, language: &str) -> String {
    let localizer = localization::localizer();
    let projects = part_of(gathering, language)
        .map(|line| format!("{line}\n"))
        .unwrap_or_default();
    format!(
        "{}\n{heading}\n{}\n{projects}\n",
        localizer.place(language, &gathering.places, gathering.first_day),
        localizer.full_date(language, gathering.first_day, gathering.last_day)
    )
}

/// The head of the HTML part of a mail about a gathering: place in italics, heading, day strip, full date and the projects of the gathering if any.
fn html_head(gathering: &Gathering, heading: &str, language: &str, strip: Strip) -> String {
    let localizer = localization::localizer();
    let place = localizer.place(language, &gathering.places, gathering.first_day);
    let full_date = localizer.full_date(language, gathering.first_day, gathering.last_day);
    let projects = part_of(gathering, language)
        .map(|line| delivery_application::muted(&line, "4px 0 0"))
        .unwrap_or_default();
    format!(
        "<p class=\"muted\" style=\"margin: 0 0 4px; color: {}; font-family: Georgia, serif; font-style: italic;\">{}</p>{}{}{}{projects}",
        delivery_application::MUTED.0,
        delivery_application::escape_html(&place),
        delivery_application::heading(heading),
        day_strip(gathering, language, strip),
        delivery_application::muted(&full_date, "6px 0 0")
    )
}

/// "Part of" with the names of the projects of the gathering, or `None` when it lies in no project.
fn part_of(gathering: &Gathering, language: &str) -> Option<String> {
    if gathering.projects.is_empty() {
        return None;
    }
    let names: Vec<String> = gathering
        .projects
        .iter()
        .map(|project| project.name.clone())
        .collect();
    let mut args = FluentArgs::new();
    args.set("names", localization::joined_places(language, &names));
    Some(localization::localizer().message(language, "gathering-part-of", &args))
}

/// The days of a gathering as a table of cells of equal width: one per day up to 7 days, else first day, number of days and last day. Screen readers skip it, because the full date follows as text.
fn day_strip(gathering: &Gathering, language: &str, strip: Strip) -> String {
    let localizer = localization::localizer();
    let (first, last) = (gathering.first_day, gathering.last_day);
    let days = (last - first).whole_days() + 1;
    let cells: Vec<String> = if days > 7 {
        let mut args = FluentArgs::new();
        args.set("count", days);
        let length = localizer.message(language, "day-strip-length", &args);
        vec![
            day_cell(first, language, strip),
            format!(
                "<span class=\"muted\" style=\"color: {};\">{}</span>",
                delivery_application::MUTED.0,
                delivery_application::escape_html(&length)
            ),
            day_cell(last, language, strip),
        ]
    } else {
        std::iter::successors(Some(first), |day| day.next_day())
            .take_while(|day| *day <= last)
            .map(|day| day_cell(day, language, strip))
            .collect()
    };
    let width = 100 / cells.len();
    let separator = delivery_application::SEPARATOR.0;
    let mut row = String::new();
    for (index, cell) in cells.iter().enumerate() {
        let border = if index == 0 {
            String::new()
        } else {
            format!(" border-left: 1px solid {separator};")
        };
        write!(
            row,
            "<td width=\"{width}%\" style=\"padding: 8px 0;{border}\">{cell}</td>"
        )
        .expect("writing to a string cannot fail");
    }
    let (class, edge, color) = match strip {
        Strip::Planned => ("strip", "solid", String::new()),
        Strip::Cancelled => (
            "strip muted",
            "dashed",
            format!(" color: {};", delivery_application::MUTED.0),
        ),
    };
    format!(
        "<table role=\"presentation\" aria-hidden=\"true\" class=\"{class}\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin-top: 16px; border: 1px {edge} {}; border-radius: 8px; table-layout: fixed; text-align: center;{color}\"><tr>{row}</tr></table>",
        delivery_application::STRIP_EDGE.0
    )
}

/// One day in the strip: the short weekday above the day of the month, each struck through on its own when the gathering is cancelled.
fn day_cell(day: Date, language: &str, strip: Strip) -> String {
    let localizer = localization::localizer();
    let mut args = FluentArgs::new();
    args.set("day", day.day());
    let number = localizer.message(language, "day-of-month", &args);
    let weekday = delivery_application::escape_html(&localizer.short_weekday(language, day));
    let strike = if strip == Strip::Cancelled {
        " text-decoration: line-through;"
    } else {
        ""
    };
    let weekday = format!("<span style=\"white-space: nowrap;{strike}\">{weekday}</span>");
    format!(
        "{weekday}<br><span style=\"font-family: Georgia, serif; font-weight: 700; font-size: 24px; line-height: 1.1; white-space: nowrap;{strike}\">{}</span>",
        delivery_application::escape_html(&number)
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
async fn list_invitations(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    match of_gathering(&mut connection, id).await {
        Ok(invitations) => Json(invitations).into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Every invitation of a gathering whose member stands there, with its member and the state of its newest mail.
pub async fn of_gathering(
    connection: &mut PgConnection,
    gathering_id: i64,
) -> Result<Vec<Invitation>, sqlx::Error> {
    sqlx::query_as(
        "SELECT invitations.id, members.id AS member_id, members.first_name, members.last_name, invitations.secret_hash IS NOT NULL AS link_active, invitations.notified, (SELECT CASE WHEN sent_at IS NOT NULL THEN 'sent' WHEN failed_at IS NOT NULL THEN 'failed' ELSE 'waiting' END FROM mail_outbox WHERE invitation_id = invitations.id ORDER BY id DESC LIMIT 1) AS mail FROM invitations JOIN members ON members.id = invitations.member_id WHERE gathering_id = $1 AND taken_out IS NULL ORDER BY lower(members.last_name), lower(members.first_name), invitations.id",
    )
    .bind(gathering_id)
    .fetch_all(connection)
    .await
}

#[utoipa::path(
    post,
    path = "/api/invitations/{id}/resend",
    params(("id" = i64, Path, description = "Id of the invitation")),
    responses(
        (status = 204, description = "New link created, the old one revoked and the mail queued"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such invitation, or its member is taken out at the gathering"),
        (status = 422, description = "The gathering is cancelled or has ended", body = validation::ValidationErrors),
    )
)]
async fn resend(_: Organizer, State(state): State<AppState>, Path(id): Path<i64>) -> Response {
    match resend_invitation(&state, id).await {
        Ok(Outcome::Done(())) => StatusCode::NO_CONTENT.into_response(),
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::Closed(code)) => invalid(vec![field_error("gathering", code)]),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Stores the hash of a new secret in place of the old one, so the old link stops working in the same transaction, and queues a mail with the new link. It locks the gathering before the invitation, in the order of a reminder, so the two never deadlock.
async fn resend_invitation(state: &AppState, id: i64) -> Result<Outcome<()>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    let gathering_id: Option<i64> = sqlx::query_scalar(
        "SELECT gathering_id FROM invitations WHERE id = $1 AND taken_out IS NULL",
    )
    .bind(id)
    .fetch_optional(&mut *transaction)
    .await?;
    let Some(gathering_id) = gathering_id else {
        return Ok(Outcome::NotFound);
    };
    let gathering = match open_gathering(&mut transaction, gathering_id, state).await? {
        Ok(gathering) => gathering,
        Err(Outcome::Closed(code)) => return Ok(Outcome::Closed(code)),
        Err(_) => return Ok(Outcome::NotFound),
    };
    let calendar = calendar_file(&mut transaction, gathering_id, state.time_zone.today()).await?;
    let member_id: Option<i64> = sqlx::query_scalar(
        "SELECT member_id FROM invitations WHERE id = $1 AND taken_out IS NULL FOR UPDATE",
    )
    .bind(id)
    .fetch_optional(&mut *transaction)
    .await?;
    let Some(member_id) = member_id else {
        return Ok(Outcome::NotFound);
    };
    let Some(member) = roster::member(&mut transaction, member_id).await? else {
        return Ok(Outcome::NotFound);
    };
    rotate_and_enqueue(
        &mut transaction,
        state,
        id,
        &member,
        &gathering,
        &calendar,
        MailKind::Invitation,
    )
    .await?;
    transaction.commit().await?;
    Ok(Outcome::Done(()))
}

/// Stores the hash of a new secret in place of the old one and queues a mail with the new link, which makes the invitation notified.
async fn rotate_and_enqueue(
    connection: &mut PgConnection,
    state: &AppState,
    invitation_id: i64,
    member: &MemberView,
    gathering: &Gathering,
    calendar: &str,
    kind: MailKind,
) -> Result<(), sqlx::Error> {
    let secret = secret::generate();
    sqlx::query("UPDATE invitations SET secret_hash = $2, notified = true WHERE id = $1")
        .bind(invitation_id)
        .bind(secret::hash(&secret))
        .execute(&mut *connection)
        .await?;
    let link = personal_link(&state.public_url, &secret);
    let instance = state.mail_instance();
    delivery::queue(
        connection,
        &instance,
        &invitation_mail(
            member,
            gathering,
            &link,
            &instance,
            invitation_id,
            calendar,
            kind,
        ),
    )
    .await
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/reminders",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 201, description = "A new link created and a reminder queued for every pending member with an active link", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled, has ended or has begun, or its deadline for responses has passed", body = validation::ValidationErrors),
    )
)]
async fn remind(_: Organizer, State(state): State<AppState>, Path(id): Path<i64>) -> Response {
    match remind_pending(&state, id).await {
        Ok(Outcome::Done(count)) => (StatusCode::CREATED, Json(Invited { count })).into_response(),
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::Closed(code)) => invalid(vec![field_error("gathering", code)]),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Gives every pending notified invitation with an active link a new secret and queues a reminder, in one transaction. In a gathering of a project it skips inactive members.
async fn remind_pending(
    state: &AppState,
    gathering_id: i64,
) -> Result<Outcome<usize>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    let gathering = match open_gathering(&mut transaction, gathering_id, state).await? {
        Ok(gathering) => gathering,
        Err(outcome) => return Ok(outcome),
    };
    if gathering.begun {
        return Ok(Outcome::Closed(ErrorCode::Begun));
    }
    if gathering.deadline_passed {
        return Ok(Outcome::Closed(ErrorCode::DeadlinePassed));
    }
    let calendar = calendar_file(&mut transaction, gathering_id, state.time_zone.today()).await?;
    let pending: Vec<(i64, i64)> = sqlx::query_as(
        "SELECT invitations.id, invitations.member_id FROM invitations JOIN members ON members.id = invitations.member_id WHERE invitations.gathering_id = $1 AND invitations.notified AND invitations.secret_hash IS NOT NULL AND invitations.taken_out IS NULL AND ($2 OR members.active) AND NOT EXISTS (SELECT 1 FROM responses WHERE responses.invitation_id = invitations.id) ORDER BY invitations.id FOR UPDATE OF invitations",
    )
    .bind(gathering_id)
    .bind(gathering.project_ids.is_empty())
    .fetch_all(&mut *transaction)
    .await?;
    let mut count = 0;
    for (invitation_id, member_id) in pending {
        if let Some(member) = roster::member(&mut transaction, member_id).await? {
            rotate_and_enqueue(
                &mut transaction,
                state,
                invitation_id,
                &member,
                &gathering,
                &calendar,
                MailKind::Reminder,
            )
            .await?;
            count += 1;
        }
    }
    transaction.commit().await?;
    Ok(Outcome::Done(count))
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
async fn revoke(_: Organizer, State(state): State<AppState>, Path(id): Path<i64>) -> StatusCode {
    match sqlx::query(
        "UPDATE invitations SET secret_hash = NULL WHERE id = $1 AND taken_out IS NULL",
    )
    .bind(id)
    .execute(&state.pool)
    .await
    {
        Ok(result) if result.rows_affected() == 0 => StatusCode::NOT_FOUND,
        Ok(_) => StatusCode::NO_CONTENT,
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR,
    }
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/invitations",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = InvitationRequest,
    responses(
        (status = 201, description = "Members invited and their mail queued", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled, has ended or lies in a project", body = validation::ValidationErrors),
    )
)]
async fn invite(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(request): Json<InvitationRequest>,
) -> Response {
    match invite_members(&state, id, request.member_ids.as_deref()).await {
        Ok(Outcome::Done(count)) => (StatusCode::CREATED, Json(Invited { count })).into_response(),
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::Closed(code)) => invalid(vec![field_error("gathering", code)]),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

enum Outcome<T> {
    Done(T),
    NotFound,
    Closed(ErrorCode),
}

async fn lock_gathering(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<Gathering>, sqlx::Error> {
    sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
        .bind(id)
        .execute(&mut *connection)
        .await?;
    planning::gathering(connection, id, today).await
}

/// Finds and locks a gathering that still takes invitations, or tells why it does not.
async fn open_gathering(
    connection: &mut PgConnection,
    id: i64,
    state: &AppState,
) -> Result<Result<Gathering, Outcome<usize>>, sqlx::Error> {
    let Some(gathering) = lock_gathering(connection, id, state.time_zone.today()).await? else {
        return Ok(Err(Outcome::NotFound));
    };
    if gathering.cancelled {
        return Ok(Err(Outcome::Closed(ErrorCode::Cancelled)));
    }
    if gathering.ended {
        return Ok(Err(Outcome::Closed(ErrorCode::Ended)));
    }
    Ok(Ok(gathering))
}

/// Invites the chosen active members who do not stand at the gathering yet, with a new link and the invitation mail. A member taken out there stands there again.
async fn invite_members(
    state: &AppState,
    gathering_id: i64,
    chosen: Option<&[i64]>,
) -> Result<Outcome<usize>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    let gathering = match open_gathering(&mut transaction, gathering_id, state).await? {
        Ok(gathering) => gathering,
        Err(outcome) => return Ok(outcome),
    };
    if !gathering.project_ids.is_empty() {
        return Ok(Outcome::Closed(ErrorCode::InProject));
    }
    let calendar = calendar_file(&mut transaction, gathering_id, state.time_zone.today()).await?;
    let candidates = roster::active_members(&mut transaction)
        .await?
        .into_iter()
        .filter(|member| chosen.is_none_or(|ids| ids.contains(&member.id.0)));
    let instance = state.mail_instance();
    let mut count = 0;
    for member in candidates {
        let secret = secret::generate();
        let invitation_id: Option<i64> = sqlx::query_scalar(
            "INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, $3, true) ON CONFLICT (gathering_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, notified = true, taken_out = NULL WHERE invitations.taken_out IS NOT NULL RETURNING id",
        )
        .bind(gathering.id)
        .bind(member.id.0)
        .bind(secret::hash(&secret))
        .fetch_optional(&mut *transaction)
        .await?;
        let Some(invitation_id) = invitation_id else {
            continue;
        };
        let link = personal_link(&state.public_url, &secret);
        let mail = invitation_mail(
            &member,
            &gathering,
            &link,
            &instance,
            invitation_id,
            &calendar,
            MailKind::Invitation,
        );
        delivery::queue(&mut transaction, &instance, &mail).await?;
        count += 1;
    }
    transaction.commit().await?;
    Ok(Outcome::Done(count))
}

fn personal_link(public_url: &PublicUrl, secret: &str) -> String {
    public_url.link(&format!("/invitation#{secret}"))
}

#[derive(Clone, Copy, PartialEq)]
enum MailKind {
    Invitation,
    Reminder,
}

fn invitation_mail(
    member: &MemberView,
    gathering: &Gathering,
    link: &str,
    instance: &delivery::Instance,
    invitation_id: i64,
    calendar: &str,
    kind: MailKind,
) -> NewMessage {
    let localizer = localization::localizer();
    let language = member.language.as_str();
    let mut args = FluentArgs::new();
    args.set("firstName", member.first_name.clone());
    args.set("title", gathering.title.clone());
    args.set(
        "span",
        localizer.date_span(language, gathering.first_day, gathering.last_day),
    );
    let subject_id = match kind {
        MailKind::Invitation => "invitation-mail-subject",
        MailKind::Reminder => "reminder-mail-subject",
    };
    let subject = localizer.message(language, subject_id, &args);
    let situation = situation(gathering, kind);
    let preheader = localizer.message(language, preheader_id(situation), &args);
    let greeting = localizer.message(language, "invitation-mail-greeting", &args);
    let request = request(language, situation);
    let button = localizer.message(language, button_label(situation), &args);
    let personal = localizer.message(language, "invitation-mail-personal", &args);
    let attached = localizer.message(language, calendar_sentence(situation), &args);
    let mut text = format!(
        "{}{greeting}\n\n{request}\n\n",
        text_head(gathering, &gathering.title, language)
    );
    let mut html = format!(
        "{}<p style=\"margin: 20px 0 12px;\">{}</p>",
        html_head(gathering, &gathering.title, language, Strip::Planned),
        delivery_application::escape_html(&greeting)
    );
    if kind == MailKind::Reminder {
        let suffix = if instance.ensemble_name.is_some() {
            "-ensemble"
        } else {
            ""
        };
        let by_button = localizer.message(
            language,
            &format!("reminder-mail-reply-button{suffix}"),
            &args,
        );
        let by_link = localizer.message(
            language,
            &format!("reminder-mail-reply-link{suffix}"),
            &args,
        );
        write!(text, "{by_link}\n\n").expect("writing to a string cannot fail");
        write!(
            html,
            "<p style=\"margin: 0 0 12px;\">{}</p><p style=\"margin: 0 0 20px;\">{}</p>",
            delivery_application::escape_html(&request),
            delivery_application::escape_html(&by_button)
        )
        .expect("writing to a string cannot fail");
    } else {
        write!(
            html,
            "<p style=\"margin: 0 0 20px;\">{}</p>",
            delivery_application::escape_html(&request)
        )
        .expect("writing to a string cannot fail");
    }
    write!(text, "{link}\n\n{personal}\n\n").expect("writing to a string cannot fail");
    write!(
        html,
        "{}{}<hr style=\"margin: 24px 0 16px;\">",
        delivery_application::button(link, &button),
        delivery_application::muted(&personal, "16px 0 0")
    )
    .expect("writing to a string cannot fail");
    if let Some(description) = &gathering.description {
        write!(text, "{description}\n\n").expect("writing to a string cannot fail");
        write!(
            html,
            "<p style=\"margin: 0 0 12px;\">{}</p>",
            delivery_application::escape_html(description).replace('\n', "<br>")
        )
        .expect("writing to a string cannot fail");
    }
    writeln!(text, "{attached}").expect("writing to a string cannot fail");
    html.push_str(&delivery_application::muted(&attached, "0"));
    let (footer_text, footer_html) = delivery::legal_footer(&instance.legal_links, language);
    text.push_str(&footer_text);
    html.push_str(&footer_html);
    NewMessage {
        recipient: delivery::recipient(member),
        reference: Some(delivery::about_invitation(invitation_id)),
        subject,
        preheader,
        text,
        html,
        language: member.language.clone(),
        calendar: Some(calendar.to_owned()),
    }
}

/// The label of the button: neutral once the gathering has begun, because the link then takes no response.
fn button_label(situation: Situation) -> &'static str {
    match situation {
        Situation::Begun => "invitation-mail-button-begun",
        Situation::Reminder(_) | Situation::DeadlinePassed(_) | Situation::Open(_) => {
            "invitation-mail-button"
        }
    }
}

/// The sentence about the calendar file: without the note that it does not answer once the gathering has begun, because the link then takes no response.
fn calendar_sentence(situation: Situation) -> &'static str {
    match situation {
        Situation::Begun => "invitation-mail-calendar-begun",
        Situation::Reminder(_) | Situation::DeadlinePassed(_) | Situation::Open(_) => {
            "invitation-mail-calendar"
        }
    }
}

/// The state of an invitation or reminder mail that its preheader, request, button and calendar sentence follow, with the last day to answer where the request names it.
#[derive(Clone, Copy)]
enum Situation {
    Reminder(Option<Date>),
    Begun,
    DeadlinePassed(Date),
    Open(Option<Date>),
}

/// A deadline too far back to represent counts as passed without a last day to answer, so the invitation then asks as if it had none.
fn situation(gathering: &Gathering, kind: MailKind) -> Situation {
    match (kind, gathering.last_day_to_answer) {
        (MailKind::Reminder, day) => Situation::Reminder(day),
        (MailKind::Invitation, _) if gathering.begun => Situation::Begun,
        (MailKind::Invitation, Some(day)) if gathering.deadline_passed => {
            Situation::DeadlinePassed(day)
        }
        (MailKind::Invitation, day) => Situation::Open(day),
    }
}

fn preheader_id(situation: Situation) -> &'static str {
    match situation {
        Situation::Reminder(_) => "reminder-mail-preheader",
        Situation::Begun => "invitation-mail-preheader-begun",
        Situation::DeadlinePassed(_) => "invitation-mail-preheader-deadline-passed",
        Situation::Open(_) => "invitation-mail-preheader",
    }
}

/// The sentence after the greeting: the request to answer with the last day to answer, the note that the gathering has begun or that the deadline passed, or in a reminder that no answer has arrived yet.
fn request(language: &str, situation: Situation) -> String {
    let localizer = localization::localizer();
    let mut args = FluentArgs::new();
    if let Situation::Reminder(Some(day))
    | Situation::DeadlinePassed(day)
    | Situation::Open(Some(day)) = situation
    {
        args.set("day", localizer.date_span(language, day, day));
    }
    let ask = |id: &str| localizer.message(language, id, &args);
    match situation {
        Situation::Reminder(Some(_)) => ask("reminder-mail-pending-deadline"),
        Situation::Reminder(None) => ask("reminder-mail-pending"),
        Situation::Begun => ask("invitation-mail-begun"),
        Situation::DeadlinePassed(_) => ask("invitation-mail-deadline-passed"),
        Situation::Open(Some(_)) => format!(
            "{} {}",
            ask("invitation-mail-ask"),
            ask("invitation-mail-deadline")
        ),
        Situation::Open(None) => ask("invitation-mail-ask"),
    }
}

#[deprecated(
    note = "transitional receiver of a Roster event in the old code of Participation, removed by the change that moves Participation"
)]
pub async fn delete_of_member(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM invitations WHERE member_id = $1")
        .bind(member_id)
        .execute(connection)
        .await
        .map(|_| ())
}

#[deprecated(
    note = "transitional receiver of a Roster event in the old code of Participation, removed by the change that moves Participation"
)]
pub async fn place_returned_member(
    connection: &mut PgConnection,
    member_id: i64,
    today: time::Date,
) -> Result<(), sqlx::Error> {
    let project_ids = line_ups::lock_of_line_up_member(connection, member_id).await?;
    let gathering_ids = line_ups::lock_unended_in_projects(connection, &project_ids, today).await?;
    place_line_ups(connection, &gathering_ids, Some(&[member_id]), today)
        .await
        .map(|_| ())
}

#[cfg(test)]
pub mod testing {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use serde_json::Value;
    use sqlx::PgPool;
    use tower::ServiceExt;

    use crate::api::{self, AppState};

    pub async fn store_mails_about(pool: &PgPool, invitation_id: i64) {
        for statement in [
            "INSERT INTO delivery.messages (reference, recipient, subject, text_body, html_body) VALUES ('invitation/' || $1::bigint, 'anna@example.org', 's', 't', 'h')",
            "INSERT INTO delivery.messages (reference, sent_at) VALUES ('invitation/' || $1::bigint, now())",
            "INSERT INTO delivery.messages (reference, failed_at) VALUES ('invitation/' || $1::bigint, now())",
        ] {
            sqlx::query(statement)
                .bind(invitation_id)
                .execute(pool)
                .await
                .unwrap();
        }
    }

    pub async fn invitations_with_mails(pool: &PgPool) -> Vec<(i64, i64)> {
        sqlx::query_as("SELECT invitation_id, count(*) FROM mail_outbox GROUP BY invitation_id ORDER BY invitation_id")
            .fetch_all(pool)
            .await
            .unwrap()
    }

    pub async fn take_off(
        connection: &mut sqlx::PgConnection,
        gathering_id: i64,
        invitation_ids: &[i64],
    ) -> usize {
        super::take_off(connection, gathering_id, invitation_ids)
            .await
            .unwrap()
    }

    pub async fn take_back(
        connection: &mut sqlx::PgConnection,
        gathering_id: i64,
        invitation_ids: &[i64],
    ) -> usize {
        super::take_back(connection, gathering_id, invitation_ids)
            .await
            .unwrap()
    }

    pub async fn notify(
        connection: &mut sqlx::PgConnection,
        state: &AppState,
        gathering_id: i64,
    ) -> usize {
        match super::notify_waiting(connection, state, gathering_id)
            .await
            .unwrap()
        {
            super::Outcome::Done(count) => count,
            _ => panic!("the gathering is open"),
        }
    }

    pub async fn send(
        state: AppState,
        cookie: &str,
        method: &str,
        path: &str,
        body: &Value,
    ) -> (StatusCode, Value) {
        let request = Request::builder()
            .method(method)
            .uri(path)
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::COOKIE, cookie)
            .body(Body::from(body.to_string()))
            .unwrap();
        let response = api::router(state).oneshot(request).await.unwrap();
        let status = response.status();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (
            status,
            serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        )
    }

    pub async fn member(pool: &PgPool, first_name: &str, language: &str) -> i64 {
        sqlx::query_scalar(
            "INSERT INTO members (first_name, last_name, mail, language) VALUES ($1, 'Tester', $1 || '@example.org', $2) RETURNING id",
        )
        .bind(first_name)
        .bind(language)
        .fetch_one(pool)
        .await
        .unwrap()
    }

    pub async fn named_by_project_mail(pool: &PgPool, gathering_id: i64, member_id: i64) -> i64 {
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO projects (name) VALUES (gen_random_uuid()::text) RETURNING id",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        for query in [
            "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($2, $1)",
            "INSERT INTO project_links (project_id, member_id, asked) VALUES ($1, $3, true)",
            "INSERT INTO project_mail_gatherings (project_id, gathering_id, member_id) VALUES ($1, $2, $3)",
        ] {
            sqlx::query(query)
                .bind(project)
                .bind(gathering_id)
                .bind(member_id)
                .execute(pool)
                .await
                .unwrap();
        }
        project
    }

    /// Stores a gathering whose days lie the given number of days from today and returns the id.
    pub async fn gathering(pool: &PgPool, title: &str, first: i32, last: i32) -> i64 {
        sqlx::query_scalar(
            "INSERT INTO gatherings (title, places, first_day, last_day) VALUES ($1, ARRAY['Drübeck Abbey'], $2, $3) RETURNING id",
        )
        .bind(title)
        .bind(api::testing::day(first))
        .bind(api::testing::day(last))
        .fetch_one(pool)
        .await
        .unwrap()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::configuration::LegalLinks;

    const CALENDAR: &str = "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n";

    const LINK: &str = "https://adunata.example.org/invitation#abc";

    fn links(legal: &LegalLinks) -> delivery::Instance {
        delivery::Instance {
            legal_links: legal.clone(),
            ensemble_name: None,
        }
    }

    fn named() -> delivery::Instance {
        delivery::Instance {
            ensemble_name: Some("Vocal Ensemble Lindenhall".to_owned()),
            ..delivery::Instance::default()
        }
    }

    #[test]
    fn reminder_with_the_name_of_the_ensemble() {
        let (member, gathering) = sample();
        let mail = invitation_mail(
            &member,
            &gathering,
            LINK,
            &named(),
            11,
            CALENDAR,
            MailKind::Reminder,
        );
        assert!(
            mail.html
                .contains("Antworte über den Knopf. Eine Antwort auf diese Mail kommt nicht an."),
            "{}",
            mail.html
        );
        assert!(
            mail.text
                .contains("Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an."),
            "{}",
            mail.text
        );
        assert!(!mail.html.contains("Adunata") && !mail.text.contains("Adunata"));
    }

    #[test]
    fn invitation_subject_with_the_name_of_the_ensemble() {
        let (member, gathering) = sample();
        let without = invitation(&member, &gathering, MailKind::Invitation);
        let with = invitation_mail(
            &member,
            &gathering,
            LINK,
            &named(),
            11,
            CALENDAR,
            MailKind::Invitation,
        );
        assert_eq!(with.subject, without.subject);
    }

    #[test]
    fn preheader_of_each_invitation_and_the_cancellation() {
        let (mut member, gathering) = sample();
        let deadline_passed = with_deadline(gathering.clone(), true);
        let mut begun = gathering.clone();
        begun.begun = true;
        let mut begun_after_deadline = deadline_passed.clone();
        begun_after_deadline.begun = true;
        let mut passed_without_deadline = with_deadline(gathering.clone(), true);
        passed_without_deadline.last_day_to_answer = None;
        let open_with_deadline = with_deadline(gathering.clone(), false);
        for (language, texts) in [
            (
                "en",
                [
                    "Tell us whether and when you come.",
                    "The deadline has passed. You can still decline.",
                    "The gathering has begun. Responses are closed.",
                    "We have no answer from you yet.",
                    "The gathering does not take place. There is nothing more for you to do.",
                ],
            ),
            (
                "de",
                [
                    "Sag uns, ob und wann du kommst.",
                    "Die Frist ist abgelaufen. Absagen kannst du noch.",
                    "Das Treffen hat begonnen. Antworten geht nicht mehr.",
                    "Von dir ist noch keine Antwort eingegangen.",
                    "Das Treffen findet nicht statt. Du musst nichts weiter tun.",
                ],
            ),
        ] {
            member.language = language.to_owned();
            let mails = [
                (
                    invitation(&member, &gathering, MailKind::Invitation),
                    texts[0],
                    1,
                ),
                (
                    invitation(&member, &deadline_passed, MailKind::Invitation),
                    texts[1],
                    0,
                ),
                (
                    invitation(&member, &begun, MailKind::Invitation),
                    texts[2],
                    0,
                ),
                (
                    invitation(&member, &begun_after_deadline, MailKind::Invitation),
                    texts[2],
                    0,
                ),
                (
                    invitation(&member, &passed_without_deadline, MailKind::Invitation),
                    texts[0],
                    1,
                ),
                (
                    invitation(&member, &open_with_deadline, MailKind::Invitation),
                    texts[0],
                    1,
                ),
                (
                    invitation(&member, &open_with_deadline, MailKind::Reminder),
                    texts[3],
                    1,
                ),
                (
                    invitation(&member, &gathering, MailKind::Reminder),
                    texts[3],
                    1,
                ),
                (
                    cancellation_mail(
                        &member,
                        &gathering,
                        Some(11),
                        CALENDAR,
                        &delivery::Instance::default(),
                    ),
                    texts[4],
                    0,
                ),
            ];
            for (case, (mail, text, body_repeats_preheader)) in mails.into_iter().enumerate() {
                assert_preheader(
                    &mail,
                    text,
                    body_repeats_preheader,
                    &format!("case {case} in {language}"),
                );
            }
        }
    }

    fn assert_preheader(mail: &NewMessage, text: &str, body_repeats_preheader: usize, case: &str) {
        assert_eq!(mail.preheader, text, "{case}");
        assert_ne!(mail.preheader, mail.subject, "{case}");
        for (part, preheader) in [
            (
                &mail.html,
                delivery_application::escape_html(&mail.preheader),
            ),
            (&mail.text, mail.preheader.clone()),
        ] {
            assert_eq!(
                part.to_lowercase()
                    .matches(&preheader.to_lowercase())
                    .count(),
                body_repeats_preheader,
                "{case}: {part}"
            );
        }
    }

    fn invitation(member: &MemberView, gathering: &Gathering, kind: MailKind) -> NewMessage {
        invitation_mail(
            member,
            gathering,
            LINK,
            &delivery::Instance::default(),
            11,
            CALENDAR,
            kind,
        )
    }

    fn lasting(mut gathering: Gathering, first: Date, last: Date) -> Gathering {
        gathering.first_day = first;
        gathering.last_day = last;
        gathering
    }

    fn strip_of(html: &str) -> &str {
        let start = html.find("<table").unwrap();
        let end = html.find("</table>").unwrap();
        &html[start..end]
    }

    #[test]
    fn cancellation_mail_in_german() {
        let (member, gathering) = sample();
        let mail = cancellation_mail(
            &member,
            &gathering,
            Some(11),
            CALENDAR,
            &delivery::Instance::default(),
        );
        assert_eq!(
            mail.subject,
            "Abgesagt: Rehearsal weekend, 12.–14. März 2027"
        );
        assert!(mail.text.contains("Hallo Clara"), "{}", mail.text);
        let sentence = "Rehearsal weekend in Drübeck Abbey, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun.";
        assert!(mail.text.contains(sentence), "{}", mail.text);
        assert!(mail.html.contains(sentence), "{}", mail.html);
    }

    #[test]
    fn cancellation_mail_ends_with_the_legal_links() {
        let (member, gathering) = sample();
        let legal = LegalLinks {
            privacy: Some("https://ensemble.example.org/privacy".to_owned()),
            imprint: Some("https://ensemble.example.org/imprint".to_owned()),
        };
        let mail = cancellation_mail(&member, &gathering, Some(11), CALENDAR, &links(&legal));
        let (footer_text, footer_html) = delivery::legal_footer(&legal, &member.language);
        assert!(footer_text.contains("Datenschutzerklärung: https://ensemble.example.org/privacy"));
        assert!(
            mail.text
                .ends_with(&format!("als abgesagt.\n{footer_text}")),
            "{}",
            mail.text
        );
        assert!(
            mail.html
                .ends_with(&format!("als abgesagt.</p>{footer_html}")),
            "{}",
            mail.html
        );
    }

    #[test]
    fn cancellation_mail_has_no_footer_without_legal_links() {
        let (member, gathering) = sample();
        let mail = cancellation_mail(
            &member,
            &gathering,
            Some(11),
            CALENDAR,
            &delivery::Instance::default(),
        );
        assert!(!mail.text.contains("\n--\n"), "{}", mail.text);
        assert!(!mail.html.contains("<hr>"), "{}", mail.html);
    }

    #[test]
    fn content_of_the_cancellation_mail() {
        let (member, gathering) = sample();
        let mail = cancellation_mail(
            &member,
            &gathering,
            Some(11),
            CALENDAR,
            &delivery::Instance::default(),
        );
        assert!(
            mail.html
                .contains("font-style: italic;\">Drübeck Abbey, März 2027</p>"),
            "{}",
            mail.html
        );
        assert!(mail.html.contains(">Abgesagt: Rehearsal weekend</h1>"));
        assert!(
            mail.html
                .contains(">Freitag, 12. bis Sonntag, 14. März 2027</p>")
        );
        let strip = strip_of(&mail.html);
        assert!(strip.contains("border: 1px dashed"), "{strip}");
        for weekday in ["Fr", "Sa", "So"] {
            assert!(
                strip.contains(&format!(
                    "<span style=\"white-space: nowrap; text-decoration: line-through;\">{weekday}</span>"
                )),
                "{strip}"
            );
        }
        for number in ["12.", "13.", "14."] {
            assert!(
                strip.contains(&format!("text-decoration: line-through;\">{number}</span>")),
                "{strip}"
            );
        }
        assert!(mail.text.starts_with(
            "Drübeck Abbey, März 2027\nAbgesagt: Rehearsal weekend\nFreitag, 12. bis Sonntag, 14. März 2027\n"
        ));
    }

    #[test]
    fn no_button_in_the_cancellation() {
        let (member, gathering) = sample();
        let mail = cancellation_mail(
            &member,
            &gathering,
            Some(11),
            CALENDAR,
            &delivery::Instance::default(),
        );
        assert!(!mail.html.contains("<a "), "{}", mail.html);
        assert!(!mail.html.contains("button"), "{}", mail.html);
    }

    #[test]
    fn calendar_sentence_after_the_description() {
        let (mut member, gathering) = sample();
        for (language, sentence) in [
            (
                "de",
                "Die angehängte Datei trägt das Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet.",
            ),
            (
                "en",
                "The attached file adds the gathering to your calendar. That does not answer the invitation yet.",
            ),
        ] {
            member.language = language.to_owned();
            for kind in [MailKind::Invitation, MailKind::Reminder] {
                let mail = invitation(&member, &gathering, kind);
                assert!(
                    mail.text.contains(&format!("for April.\n\n{sentence}\n")),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(
                        "for April.</p><p class=\"muted\" style=\"margin: 0; color: #55646d; font-size: 14px; line-height: 20px;\">{sentence}</p>"
                    )),
                    "{}",
                    mail.html
                );
                assert_eq!(mail.calendar.as_deref(), Some(CALENDAR));
            }
        }
    }

    #[test]
    fn short_calendar_sentence_once_the_gathering_has_begun() {
        let (mut member, mut gathering) = sample();
        gathering.begun = true;
        for (language, sentence, dropped) in [
            (
                "de",
                "Die angehängte Datei trägt das Treffen in deinen Kalender ein.",
                "Damit hast du noch nicht geantwortet.",
            ),
            (
                "en",
                "The attached file adds the gathering to your calendar.",
                "That does not answer the invitation yet.",
            ),
        ] {
            member.language = language.to_owned();
            let mail = invitation(&member, &gathering, MailKind::Invitation);
            assert!(
                mail.text.contains(&format!("for April.\n\n{sentence}\n")),
                "{}",
                mail.text
            );
            assert!(
                mail.html.contains(&format!(
                    "for April.</p><p class=\"muted\" style=\"margin: 0; color: #55646d; font-size: 14px; line-height: 20px;\">{sentence}</p>"
                )),
                "{}",
                mail.html
            );
            assert!(!mail.text.contains(dropped), "{}", mail.text);
            assert!(!mail.html.contains(dropped), "{}", mail.html);
        }
    }

    #[test]
    fn calendar_sentence_after_the_cancellation() {
        let (mut member, gathering) = sample();
        for (language, sentence) in [
            (
                "de",
                "Die angehängte Datei markiert den Eintrag in deinem Kalender als abgesagt.",
            ),
            (
                "en",
                "The attached file marks the entry in your calendar as cancelled.",
            ),
        ] {
            member.language = language.to_owned();
            let mail = cancellation_mail(
                &member,
                &gathering,
                Some(11),
                CALENDAR,
                &delivery::Instance::default(),
            );
            assert!(
                mail.text.ends_with(&format!("\n\n{sentence}\n")),
                "{}",
                mail.text
            );
            assert!(
                mail.html.ends_with(&format!("{sentence}</p>")),
                "{}",
                mail.html
            );
            assert!(!mail.text.contains("answer") && !mail.text.contains("beantwortet"));
            assert!(!mail.text.contains("antworte"), "{}", mail.text);
            assert_eq!(mail.calendar.as_deref(), Some(CALENDAR));
        }
    }

    fn sample() -> (MemberView, Gathering) {
        let member = MemberView {
            id: roster_application::MemberId(7),
            first_name: "Clara".to_owned(),
            last_name: "Schumann".to_owned(),
            mail: "clara@example.org".to_owned(),
            language: "de".to_owned(),
            active: true,
            section: None,
        };
        let gathering = Gathering {
            id: 3,
            title: "Rehearsal weekend".to_owned(),
            places: vec!["Drübeck Abbey".to_owned()],
            description: Some("We rehearse the programme\nfor April.".to_owned()),
            first_day: time::macros::date!(2027 - 03 - 12),
            last_day: time::macros::date!(2027 - 03 - 14),
            response_deadline_days: None,
            last_day_to_answer: None,
            deadline_passed: false,
            cancelled: false,
            begun: false,
            ended: false,
            project_ids: vec![],
            projects: vec![],
        };
        (member, gathering)
    }

    #[test]
    fn mail_content() {
        let (member, gathering) = sample();
        let legal = LegalLinks {
            privacy: Some("https://ensemble.example.org/privacy".to_owned()),
            imprint: Some("https://ensemble.example.org/imprint".to_owned()),
        };
        let mail = invitation_mail(
            &member,
            &gathering,
            LINK,
            &links(&legal),
            11,
            CALENDAR,
            MailKind::Invitation,
        );
        assert_eq!(
            mail.subject,
            "Einladung: Rehearsal weekend, 12.–14. März 2027"
        );
        for expected in [
            "Hallo Clara",
            "Rehearsal weekend",
            "Drübeck Abbey",
            "12. bis Sonntag, 14. März 2027",
            LINK,
            "Datenschutzerklärung: https://ensemble.example.org/privacy",
            "Impressum: https://ensemble.example.org/imprint",
        ] {
            assert!(
                mail.text.contains(expected),
                "text lacks {expected}: {}",
                mail.text
            );
        }
        assert!(mail.html.contains(&format!("href=\"{LINK}\"")));
        assert!(
            mail.html
                .contains("href=\"https://ensemble.example.org/imprint\"")
        );
        assert!(mail.text.ends_with(
            "\n\n--\nDatenschutzerklärung: https://ensemble.example.org/privacy\nImpressum: https://ensemble.example.org/imprint\n"
        ), "{}", mail.text);
        assert_eq!(mail.recipient.member.0, 7);
        assert_eq!(mail.reference, Some(delivery::about_invitation(11)));
    }

    #[test]
    fn head_and_button_of_the_html_part() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        let place = html.find(">Drübeck Abbey, März 2027</p>").unwrap();
        let heading = html.find(">Rehearsal weekend</h1>").unwrap();
        let strip = html.find("<table").unwrap();
        let date = html
            .find(">Freitag, 12. bis Sonntag, 14. März 2027</p>")
            .unwrap();
        let button = html
            .find(&format!("<a class=\"button\" href=\"{LINK}\""))
            .unwrap();
        assert!(place < heading && heading < strip && strip < date && date < button);
        assert!(html[..place].contains("font-style: italic;"));
        assert!(html[button..].contains(">Jetzt antworten</a>"));
        let strip = strip_of(&html);
        for (weekday, number) in [("Fr", "12."), ("Sa", "13."), ("So", "14.")] {
            assert!(
                strip.contains(&format!("nowrap;\">{weekday}</span><br><span"))
                    && strip.contains(&format!(">{number}</span>")),
                "{strip}"
            );
        }
    }

    /// The gathering of the scenarios about projects, lying in the given projects in that order, and the member Mehmet in the given language.
    fn in_projects(names: &[&str], language: &str) -> (MemberView, Gathering) {
        let (mut member, mut gathering) = sample();
        member.first_name = "Mehmet".to_owned();
        member.language = language.to_owned();
        gathering.title = "Probenwochenende Frühjahr".to_owned();
        gathering.places = vec!["Kloster Drübeck".to_owned()];
        gathering.projects = (1..)
            .zip(names)
            .map(|(id, name)| planning_adapters::GatheringProject {
                id,
                name: (*name).to_owned(),
            })
            .collect();
        (member, gathering)
    }

    /// The invitation, the reminder and the cancellation of a gathering, each with its heading.
    fn mails_about(member: &MemberView, gathering: &Gathering) -> [(NewMessage, String); 3] {
        let cancelled = if member.language == "de" {
            "Abgesagt"
        } else {
            "Cancelled"
        };
        [
            (
                invitation(member, gathering, MailKind::Invitation),
                gathering.title.clone(),
            ),
            (
                invitation(member, gathering, MailKind::Reminder),
                gathering.title.clone(),
            ),
            (
                cancellation_mail(
                    member,
                    gathering,
                    Some(11),
                    CALENDAR,
                    &delivery::Instance::default(),
                ),
                format!("{cancelled}: {}", gathering.title),
            ),
        ]
    }

    #[test]
    fn head_of_each_mail_about_a_gathering_in_a_project() {
        for (language, place, date, line, greeting) in [
            (
                "en",
                "Kloster Drübeck, March 2027",
                "Friday, March 12 to Sunday, March 14, 2027",
                "Part of Weihnachtsoratorium 2027",
                "Hello Mehmet,",
            ),
            (
                "de",
                "Kloster Drübeck, März 2027",
                "Freitag, 12. bis Sonntag, 14. März 2027",
                "Teil von Weihnachtsoratorium 2027",
                "Hallo Mehmet,",
            ),
        ] {
            let (member, gathering) = in_projects(&["Weihnachtsoratorium 2027"], language);
            for (mail, heading) in mails_about(&member, &gathering) {
                assert!(
                    mail.text.starts_with(&format!(
                        "{place}\n{heading}\n{date}\n{line}\n\n{greeting}\n"
                    )),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(
                        ">{date}</p><p class=\"muted\" style=\"margin: 4px 0 0; color: #55646d; font-size: 14px; line-height: 20px;\">{line}</p><p style=\"margin: 20px 0 12px;\">{greeting}</p>"
                    )),
                    "{}",
                    mail.html
                );
                assert!(!mail.html.contains("/projects"), "{}", mail.html);
                assert!(!mail.text.contains("/projects"), "{}", mail.text);
            }
        }
    }

    #[test]
    fn head_of_a_gathering_in_two_projects() {
        let long = ["A".repeat(100), "B".repeat(100)];
        for (language, and, part_of) in [("en", "and", "Part of"), ("de", "und", "Teil von")] {
            let (member, gathering) = in_projects(&[&long[0], &long[1]], language);
            let line = format!("{part_of} {} {and} {}", long[0], long[1]);
            for (mail, _) in mails_about(&member, &gathering) {
                assert_eq!(
                    mail.text.lines().nth(3),
                    Some(line.as_str()),
                    "{}",
                    mail.text
                );
                assert!(mail.html.contains(&format!(">{line}</p>")), "{}", mail.html);
            }
            let (member, gathering) =
                in_projects(&["Passion 2028", "Weihnachtsoratorium 2027"], language);
            let mail = invitation(&member, &gathering, MailKind::Invitation);
            assert_eq!(
                mail.text.lines().nth(3),
                Some(format!("{part_of} Passion 2028 {and} Weihnachtsoratorium 2027").as_str())
            );
        }
    }

    #[test]
    fn project_name_with_markup_in_the_head() {
        let (member, gathering) = in_projects(&["<b>Passion</b>"], "en");
        for (mail, _) in mails_about(&member, &gathering) {
            assert!(
                mail.html
                    .contains(">Part of &lt;b&gt;Passion&lt;/b&gt;</p>"),
                "{}",
                mail.html
            );
            assert!(!mail.html.contains("<b>"), "{}", mail.html);
            assert_eq!(mail.text.lines().nth(3), Some("Part of <b>Passion</b>"));
        }
    }

    #[test]
    fn head_of_a_gathering_without_a_project() {
        for (language, date, greeting) in [
            (
                "en",
                "Friday, March 12 to Sunday, March 14, 2027",
                "Hello Mehmet,",
            ),
            (
                "de",
                "Freitag, 12. bis Sonntag, 14. März 2027",
                "Hallo Mehmet,",
            ),
        ] {
            let (member, gathering) = in_projects(&[], language);
            for (mail, _) in mails_about(&member, &gathering) {
                for part in [&mail.text, &mail.html] {
                    assert!(
                        !part.contains("Part of") && !part.contains("Teil von"),
                        "{part}"
                    );
                }
                assert!(
                    mail.text.contains(&format!("\n{date}\n\n{greeting}\n")),
                    "{}",
                    mail.text
                );
                assert!(
                    mail.html.contains(&format!(
                        ">{date}</p><p style=\"margin: 20px 0 12px;\">{greeting}</p>"
                    )),
                    "{}",
                    mail.html
                );
            }
        }
    }

    #[test]
    fn projects_change_neither_subject_nor_preheader_nor_calendar_file() {
        let (member, without) = in_projects(&[], "en");
        let (_, with) = in_projects(&["Weihnachtsoratorium 2027"], "en");
        for ((mail, _), (plain, _)) in mails_about(&member, &with)
            .into_iter()
            .zip(mails_about(&member, &without))
        {
            assert_eq!(mail.subject, plain.subject);
            assert_eq!(mail.preheader, plain.preheader);
        }
        let revision = planning_application::Revision {
            created_at: time::macros::datetime!(2027-01-04 10:00 UTC),
            changed_at: time::macros::datetime!(2027-01-04 10:00 UTC),
            version: 0,
        };
        assert_eq!(
            calendar::file(&with, &revision),
            calendar::file(&without, &revision)
        );
    }

    #[test]
    fn order_of_the_invitation() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        let positions: Vec<usize> = [
            ">Hallo Clara,</p>",
            ">sag uns, ob und wann du kommst.</p>",
            ">Jetzt antworten</a>",
            ">Dieser Link ist persönlich.",
            "<hr",
            ">We rehearse the programme<br>for April.</p>",
            ">Die angehängte Datei",
        ]
        .iter()
        .map(|part| html.find(part).unwrap_or_else(|| panic!("{part}: {html}")))
        .collect();
        assert!(positions.is_sorted(), "{html}");
    }

    #[test]
    fn note_about_the_link() {
        let (member, gathering) = sample();
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        let note = "Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort.";
        assert!(mail.text.contains(note), "{}", mail.text);
        assert!(
            mail.html.contains(&format!("class=\"muted\" style=\"margin: 16px 0 0; color: #55646d; font-size: 14px; line-height: 20px;\">{note}</p>")),
            "{}",
            mail.html
        );
    }

    #[test]
    fn plain_text_part() {
        let (member, gathering) = sample();
        let text = invitation(&member, &gathering, MailKind::Invitation).text;
        assert!(
            text.starts_with("Drübeck Abbey, März 2027\nRehearsal weekend\nFreitag, 12. bis Sonntag, 14. März 2027\n\nHallo Clara,\n\nsag uns, ob und wann du kommst.\n\n"),
            "{text}"
        );
        assert!(text.contains(&format!("\n{LINK}\n")), "{text}");
    }

    #[test]
    fn two_places_in_the_head() {
        let (member, mut gathering) = sample();
        gathering.places = vec!["Köln".to_owned(), "Düsseldorf".to_owned()];
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        assert!(
            mail.text.starts_with("Köln und Düsseldorf, März 2027\n"),
            "{}",
            mail.text
        );
        assert!(
            mail.html
                .contains("font-style: italic;\">Köln und Düsseldorf, März 2027</p>"),
            "{}",
            mail.html
        );
        let cancellation = cancellation_mail(
            &member,
            &gathering,
            Some(11),
            CALENDAR,
            &delivery::Instance::default(),
        );
        let sentence = "Rehearsal weekend in Köln und Düsseldorf, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun.";
        assert!(
            cancellation.text.contains(sentence),
            "{}",
            cancellation.text
        );
        assert!(
            cancellation.html.contains(sentence),
            "{}",
            cancellation.html
        );
    }

    #[test]
    fn without_a_description() {
        let (member, mut gathering) = sample();
        gathering.description = None;
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        assert!(
            html.contains("<hr style=\"margin: 24px 0 16px;\"><p class=\"muted\" style=\"margin: 0; color: #55646d; font-size: 14px; line-height: 20px;\">Die angehängte Datei"),
            "{html}"
        );
    }

    #[test]
    fn entered_values_in_the_head() {
        let (member, mut gathering) = sample();
        gathering.title = "<b>Rehearsal</b>".to_owned();
        gathering.places = vec!["<i>Hall</i>".to_owned()];
        for mail in [
            invitation(&member, &gathering, MailKind::Invitation),
            invitation(&member, &gathering, MailKind::Reminder),
            cancellation_mail(
                &member,
                &gathering,
                Some(11),
                CALENDAR,
                &delivery::Instance::default(),
            ),
        ] {
            assert!(
                mail.html.contains("&lt;b&gt;Rehearsal&lt;/b&gt;</h1>"),
                "{}",
                mail.html
            );
            assert!(
                mail.html
                    .contains(">&lt;i&gt;Hall&lt;/i&gt;, März 2027</p>"),
                "{}",
                mail.html
            );
            assert!(!mail.html.contains("<b>"), "{}", mail.html);
            assert!(!mail.html.contains("<i>"), "{}", mail.html);
        }
    }

    #[test]
    fn strip_of_one_day() {
        let (member, gathering) = sample();
        let day = time::macros::date!(2027 - 03 - 12);
        let html = invitation(&member, &lasting(gathering, day, day), MailKind::Invitation).html;
        let strip = strip_of(&html);
        assert_eq!(strip.matches("<td width=\"100%\"").count(), 1, "{strip}");
        assert!(html.contains(">Freitag, 12. März 2027</p>"), "{html}");
    }

    #[test]
    fn strip_of_three_and_seven_days() {
        let (member, gathering) = sample();
        let first = time::macros::date!(2027 - 03 - 08);
        for (last, cells, width) in [
            (time::macros::date!(2027 - 03 - 10), 3, 33),
            (time::macros::date!(2027 - 03 - 14), 7, 14),
        ] {
            let html = invitation(
                &member,
                &lasting(gathering.clone(), first, last),
                MailKind::Invitation,
            )
            .html;
            let strip = strip_of(&html);
            assert_eq!(
                strip.matches(&format!("<td width=\"{width}%\"")).count(),
                cells,
                "{strip}"
            );
            assert_eq!(strip.matches("<td").count(), cells, "{strip}");
            assert_eq!(
                strip.matches("white-space: nowrap;").count(),
                2 * cells,
                "{strip}"
            );
        }
    }

    #[test]
    fn strip_of_fourteen_days() {
        let (member, gathering) = sample();
        let gathering = lasting(
            gathering,
            time::macros::date!(2027 - 07 - 05),
            time::macros::date!(2027 - 07 - 18),
        );
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        let strip = strip_of(&html);
        assert_eq!(strip.matches("<td width=\"33%\"").count(), 3, "{strip}");
        assert_eq!(strip.matches("<td").count(), 3, "{strip}");
        for part in [
            "nowrap;\">Mo</span><br>",
            ">5.</span>",
            ">14 Tage</span>",
            "nowrap;\">So</span><br>",
            ">18.</span>",
        ] {
            assert!(strip.contains(part), "{part}: {strip}");
        }
        assert!(
            html.contains(">Montag, 5. bis Sonntag, 18. Juli 2027</p>"),
            "{html}"
        );
    }

    #[test]
    fn screen_reader_skips_the_strip() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        assert!(
            strip_of(&html).starts_with("<table role=\"presentation\" aria-hidden=\"true\""),
            "{html}"
        );
        assert_eq!(
            html.matches("Freitag, 12. bis Sonntag, 14. März 2027")
                .count(),
            1
        );
    }

    #[test]
    fn weight_of_the_heading_and_the_numbers() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        assert_eq!(
            html.matches("font-weight: 700;").count(),
            4,
            "heading and three numbers: {html}"
        );
        assert!(html.contains("font-family: Georgia, 'Times New Roman', serif; font-size: 26px; line-height: 1.2; font-weight: 700;"));
        assert!(!html.contains("font-weight: 800") && !html.contains("font-weight: bold"));
    }

    #[test]
    fn reminder_subjects() {
        let (mut member, gathering) = sample();
        let mail = invitation(&member, &gathering, MailKind::Reminder);
        assert_eq!(
            mail.subject,
            "Erinnerung: Rehearsal weekend, 12.–14. März 2027"
        );
        member.language = "en".to_owned();
        let mail = invitation(&member, &gathering, MailKind::Reminder);
        assert!(
            mail.subject.starts_with("Reminder: Rehearsal weekend, "),
            "{}",
            mail.subject
        );
    }

    #[test]
    fn reminder_content() {
        let (member, gathering) = sample();
        let legal = LegalLinks {
            privacy: Some("https://ensemble.example.org/privacy".to_owned()),
            imprint: Some("https://ensemble.example.org/imprint".to_owned()),
        };
        let mail = invitation_mail(
            &member,
            &gathering,
            LINK,
            &links(&legal),
            11,
            CALENDAR,
            MailKind::Reminder,
        );
        for expected in [
            "noch keine Antwort",
            "Rehearsal weekend",
            "Drübeck Abbey",
            "12. bis Sonntag, 14. März 2027",
            LINK,
            "Datenschutzerklärung: https://ensemble.example.org/privacy",
            "Impressum: https://ensemble.example.org/imprint",
        ] {
            assert!(
                mail.text.contains(expected),
                "text lacks {expected}: {}",
                mail.text
            );
        }
        assert!(mail.html.contains(&format!("href=\"{LINK}\"")));
        assert!(mail.html.contains(">Jetzt antworten</a>"), "{}", mail.html);
    }

    #[test]
    fn reply_by_mail() {
        let (member, gathering) = sample();
        let mail = invitation(&member, &gathering, MailKind::Reminder);
        assert!(
            mail.html.contains(
                "Antworte über den Knopf. Eine Antwort auf diese Mail kommt bei Adunata nicht an."
            ),
            "{}",
            mail.html
        );
        assert!(
            mail.text.contains(&format!("Antworte über den Link. Eine Antwort auf diese Mail kommt bei Adunata nicht an.\n\n{LINK}\n")),
            "{}",
            mail.text
        );
        let invitation = invitation(&member, &gathering, MailKind::Invitation);
        assert!(
            !invitation.text.contains("Antworte über"),
            "{}",
            invitation.text
        );
    }

    #[test]
    fn reminder_without_a_deadline() {
        let (member, gathering) = sample();
        let mail = invitation(&member, &gathering, MailKind::Reminder);
        assert!(
            mail.text
                .contains("Hallo Clara,\n\nvon dir ist noch keine Antwort eingegangen.\n"),
            "{}",
            mail.text
        );
    }

    fn with_deadline(mut gathering: Gathering, passed: bool) -> Gathering {
        gathering.response_deadline_days = Some(7);
        gathering.last_day_to_answer = Some(time::macros::date!(2027 - 03 - 06));
        gathering.deadline_passed = passed;
        gathering
    }

    #[test]
    fn invitation_with_a_deadline() {
        let (member, gathering) = sample();
        let mail = invitation(
            &member,
            &with_deadline(gathering, false),
            MailKind::Invitation,
        );
        let sentence =
            "sag uns, ob und wann du kommst. Bitte antworte bis einschließlich 6. März 2027.";
        assert!(mail.text.contains(sentence), "{}", mail.text);
        assert!(mail.html.contains(sentence), "{}", mail.html);
        assert!(!mail.text.contains("bis zum") && !mail.html.contains("bis zum"));
    }

    #[test]
    fn reminder_with_a_deadline() {
        let (mut member, gathering) = sample();
        let mail = invitation(
            &member,
            &with_deadline(gathering.clone(), false),
            MailKind::Reminder,
        );
        assert!(
            mail.text.contains("bitte antworte bis einschließlich 6. März 2027. Von dir ist noch keine Antwort eingegangen."),
            "{}",
            mail.text
        );
        member.language = "en".to_owned();
        let mail = invitation(
            &member,
            &with_deadline(gathering, false),
            MailKind::Reminder,
        );
        assert!(
            mail.text.contains(
                "please answer by the end of March 6, 2027. We have no answer from you yet."
            ),
            "{}",
            mail.text
        );
    }

    #[test]
    fn invitation_after_the_deadline() {
        let (mut member, gathering) = sample();
        member.language = "en".to_owned();
        let mail = invitation(
            &member,
            &with_deadline(gathering.clone(), true),
            MailKind::Invitation,
        );
        assert!(
            mail.text
                .contains("Hello Clara,\n\nthe deadline for responses passed on March 6, 2027. You can still decline through your personal link."),
            "{}",
            mail.text
        );
        assert!(mail.html.contains(">Answer now</a>"), "{}", mail.html);
        member.language = "de".to_owned();
        let mail = invitation(
            &member,
            &with_deadline(gathering, true),
            MailKind::Invitation,
        );
        assert!(
            !mail.text.contains("ob und wann du kommst"),
            "{}",
            mail.text
        );
        assert!(mail.html.contains(">Jetzt antworten</a>"), "{}", mail.html);
    }

    #[test]
    fn invitation_without_a_deadline() {
        let (mut member, gathering) = sample();
        member.language = "en".to_owned();
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        assert!(!mail.text.contains("March 6"), "{}", mail.text);
        assert!(!mail.text.contains("deadline"), "{}", mail.text);
        assert!(!mail.text.contains("by the end of"), "{}", mail.text);
    }

    #[test]
    fn button_once_the_gathering_has_begun() {
        let (mut member, mut gathering) = sample();
        gathering.begun = true;
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        assert!(
            mail.html
                .contains(&delivery_application::button(LINK, "Treffen ansehen")),
            "{}",
            mail.html
        );
        assert!(!mail.html.contains("Jetzt antworten"), "{}", mail.html);
        member.language = "en".to_owned();
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        assert!(
            mail.html
                .contains(&delivery_application::button(LINK, "View gathering")),
            "{}",
            mail.html
        );
        assert!(!mail.html.contains("Answer now"), "{}", mail.html);
    }

    #[test]
    fn begun_gathering_without_a_deadline() {
        let (member, mut gathering) = sample();
        gathering.begun = true;
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        let sentence = "das Treffen hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Treffen planen.";
        for part in [&mail.text, &mail.html] {
            assert!(part.contains(sentence), "{part}");
            assert!(!part.contains("ob und wann du kommst"), "{part}");
        }
    }

    #[test]
    fn begun_gathering_with_a_passed_deadline() {
        let (mut member, gathering) = sample();
        member.language = "en".to_owned();
        let mut gathering = with_deadline(gathering, true);
        gathering.begun = true;
        let mail = invitation(&member, &gathering, MailKind::Invitation);
        let sentence = "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering.";
        for part in [&mail.text, &mail.html] {
            assert!(part.contains(sentence), "{part}");
            assert!(!part.contains("March 6"), "{part}");
            assert!(!part.contains("deadline"), "{part}");
            assert!(!part.contains("decline"), "{part}");
        }
    }

    #[test]
    fn links_keep_their_secret_in_the_fragment() {
        let (member, gathering) = sample();
        let html = invitation(&member, &gathering, MailKind::Invitation).html;
        assert!(!html.contains("src="), "{html}");
        assert!(!html.contains("url("), "{html}");
        assert_eq!(html.matches("href=").count(), 1, "{html}");
    }

    mod integration {
        use super::testing::{gathering, member, named_by_project_mail, send};
        use super::*;
        use crate::access::testing::signed_in_organizer;
        use crate::api;
        use crate::database::testing::{fresh_database, until_requests_wait};
        use serde_json::{Value, json};
        use sqlx::PgPool;

        async fn invitations(pool: &PgPool, gathering_id: i64) -> Vec<String> {
            sqlx::query_scalar(
                    "SELECT members.first_name FROM invitations JOIN members ON members.id = invitations.member_id WHERE gathering_id = $1 ORDER BY members.first_name",
                )
                .bind(gathering_id)
                .fetch_all(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn invitation_and_cancellation_carry_the_name_of_the_ensemble() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Probe", 3, 4).await;
            for action in ["invitations", "cancellation"] {
                let state = AppState {
                    ensemble_name: Some("Vocal Ensemble Lindenhall".to_owned()),
                    ..api::testing::state(pool.clone())
                };
                let path = format!("/api/gatherings/{weekend}/{action}");
                let (status, _) = send(state, &cookie, "POST", &path, &json!({})).await;
                assert!(status.is_success(), "{action}: {status}");
            }
            let mails: Vec<(String, String)> =
                sqlx::query_as("SELECT text_body, html_body FROM mail_outbox ORDER BY id")
                    .fetch_all(&pool)
                    .await
                    .unwrap();
            assert_eq!(mails.len(), 2);
            for (text, html) in mails {
                assert!(text.starts_with("Vocal Ensemble Lindenhall\n\n"), "{text}");
                assert!(html.contains(">Vocal Ensemble Lindenhall</p>"), "{html}");
            }
        }

        #[tokio::test]
        async fn deleted_invitations_take_every_mail_about_them_along() {
            let database = fresh_database().await;
            let pool = database.pool();
            let weekend = gathering(&pool, "Probe", 3, 4).await;
            let mut ids = Vec::new();
            for first_name in ["Clara", "Ben"] {
                let member = member(&pool, first_name, "de").await;
                let id: i64 = sqlx::query_scalar("INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id")
                    .bind(weekend)
                    .bind(member)
                    .fetch_one(&pool)
                    .await
                    .unwrap();
                testing::store_mails_about(&pool, id).await;
                ids.push(id);
            }
            let mut connection = pool.acquire().await.unwrap();
            delete(&mut connection, &ids[..1]).await.unwrap();
            assert_eq!(testing::invitations_with_mails(&pool).await, [(ids[1], 3)]);
            assert_eq!(invitations(&pool, weekend).await, ["Ben"]);
        }

        async fn mails(pool: &PgPool) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM mail_outbox WHERE invitation_id IS NOT NULL")
                .fetch_one(pool)
                .await
                .unwrap()
        }

        async fn invite(
            pool: &PgPool,
            cookie: &str,
            gathering_id: i64,
            body: Value,
        ) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/invitations"),
                &body,
            )
            .await
        }

        #[tokio::test]
        async fn invite_everyone() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            member(&pool, "Johannes", "en").await;
            sqlx::query("INSERT INTO members (first_name, last_name, mail, language, active) VALUES ('Robert', 'Tester', 'robert@example.org', 'de', false)")
                    .execute(&pool)
                    .await
                    .unwrap();
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let (status, body) = invite(&pool, &cookie, weekend, json!({})).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 3 }));
            assert_eq!(
                invitations(&pool, weekend).await,
                vec!["Clara", "Johannes", "Root"]
            );
            assert_eq!(mails(&pool).await, 3);
        }

        #[tokio::test]
        async fn invitation_succeeds_while_the_mail_server_is_down() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let (status, _) = invite(&pool, &cookie, weekend, json!({})).await;
            assert_eq!(status, StatusCode::CREATED);
            let unreachable = delivery::testing::delivery(1);
            delivery::deliver_due(&pool, &unreachable).await.unwrap();
            let waiting: i64 = sqlx::query_scalar("SELECT count(*) FROM mail_outbox WHERE sent_at IS NULL AND failed_at IS NULL AND recipient IS NOT NULL")
                    .fetch_one(&pool)
                    .await
                    .unwrap();
            assert_eq!(
                waiting, 2,
                "the mail waits in the outbox until the server is reachable again"
            );
            assert_eq!(invitations(&pool, weekend).await, vec!["Clara", "Root"]);
        }

        #[tokio::test]
        async fn invite_a_subset() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            member(&pool, "Robert", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let (status, body) = invite(
                &pool,
                &cookie,
                weekend,
                json!({ "memberIds": [clara, johannes] }),
            )
            .await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 2 }));
            assert_eq!(invitations(&pool, weekend).await, vec!["Clara", "Johannes"]);
            assert_eq!(mails(&pool).await, 2);
        }

        #[tokio::test]
        async fn member_added_later() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            member(&pool, "Johannes", "en").await;
            let (_, body) = invite(&pool, &cookie, weekend, json!({})).await;
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(
                invitations(&pool, weekend).await,
                vec!["Clara", "Johannes", "Root"]
            );
            assert_eq!(mails(&pool).await, 3);
        }

        async fn invitation_secret(pool: &PgPool) -> String {
            let text: String = sqlx::query_scalar("SELECT text_body FROM mail_outbox WHERE invitation_id IS NOT NULL ORDER BY id DESC LIMIT 1")
                    .fetch_one(pool)
                    .await
                    .unwrap();
            let start = text.find("/invitation#").unwrap() + "/invitation#".len();
            text[start..start + 64].to_owned()
        }

        async fn opens(pool: &PgPool, secret: &str) -> bool {
            let mut connection = pool.acquire().await.unwrap();
            resolve(
                &mut connection,
                secret,
                time::OffsetDateTime::now_utc().date(),
            )
            .await
            .unwrap()
            .is_some()
        }

        async fn one_invitation(pool: &PgPool, cookie: &str) -> (i64, Value) {
            let clara = member(pool, "Clara", "de").await;
            let weekend = gathering(pool, "Rehearsal weekend", 10, 12).await;
            invite(pool, cookie, weekend, json!({ "memberIds": [clara] })).await;
            let (_, list) = send(
                api::testing::state(pool.clone()),
                cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            (weekend, list[0].clone())
        }

        #[tokio::test]
        async fn resend() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, invitation) = one_invitation(&pool, &cookie).await;
            assert_eq!(invitation["firstName"], "Clara");
            assert_eq!(invitation["linkActive"], true);
            assert_eq!(invitation["mail"], "waiting");
            let old = invitation_secret(&pool).await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", invitation["id"]),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            let new = invitation_secret(&pool).await;
            assert_ne!(old, new);
            assert_eq!(mails(&pool).await, 2);
            assert!(opens(&pool, &new).await);
        }

        async fn texts_in_outbox(pool: &PgPool) -> Vec<String> {
            sqlx::query_scalar("SELECT text_body FROM mail_outbox ORDER BY id")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn mail_keeps_the_names_it_was_stored_with() {
            for (method, body, resent) in [
                (
                    "PUT",
                    json!({ "name": "Passion 2029" }),
                    Some("Teil von Passion 2029"),
                ),
                ("DELETE", Value::Null, None),
            ] {
                let database = fresh_database().await;
                let pool = database.pool();
                let (_, cookie) = signed_in_organizer(&pool).await;
                let state = || api::testing::state(pool.clone());
                let (_, project) = send(
                    state(),
                    &cookie,
                    "POST",
                    "/api/projects",
                    &json!({ "name": "Passion 2028" }),
                )
                .await;
                let clara = member(&pool, "Clara", "de").await;
                let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
                sqlx::query(
                    "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
                )
                .bind(weekend)
                .bind(project["id"].as_i64().unwrap())
                .execute(&pool)
                .await
                .unwrap();
                line_up(&pool, &cookie, project["id"].as_i64().unwrap(), &[clara]).await;
                notify(&pool, &cookie, weekend).await;
                let stored = texts_in_outbox(&pool).await;
                assert_eq!(stored.len(), 1);
                assert_eq!(stored[0].lines().nth(3), Some("Teil von Passion 2028"));
                let (status, _) = send(
                    state(),
                    &cookie,
                    method,
                    &format!("/api/projects/{}", project["id"]),
                    &body,
                )
                .await;
                assert!(status.is_success(), "{method}");
                assert_eq!(texts_in_outbox(&pool).await, stored, "{method}");
                let (_, list) = send(
                    state(),
                    &cookie,
                    "GET",
                    &format!("/api/gatherings/{weekend}/invitations"),
                    &Value::Null,
                )
                .await;
                send(
                    state(),
                    &cookie,
                    "POST",
                    &format!("/api/invitations/{}/resend", list[0]["id"]),
                    &Value::Null,
                )
                .await;
                let texts = texts_in_outbox(&pool).await;
                assert_eq!(texts.len(), 2, "{method}");
                assert_eq!(texts[0], stored[0], "{method}");
                match resent {
                    Some(line) => assert_eq!(texts[1].lines().nth(3), Some(line)),
                    None => assert!(!texts[1].contains("Teil von"), "{}", texts[1]),
                }
            }
        }

        #[tokio::test]
        async fn old_link_after_resend() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, invitation) = one_invitation(&pool, &cookie).await;
            let old = invitation_secret(&pool).await;
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", invitation["id"]),
                &Value::Null,
            )
            .await;
            assert!(!opens(&pool, &old).await);
        }

        #[tokio::test]
        async fn revoke_without_resend() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            let secret = invitation_secret(&pool).await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/revocation", invitation["id"]),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert!(!opens(&pool, &secret).await);
            assert_eq!(mails(&pool).await, 1);
            let (_, list) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            assert_eq!(list[0]["linkActive"], false);
        }

        #[tokio::test]
        async fn no_resend_after_the_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            sqlx::query("UPDATE gatherings SET first_day = $2, last_day = $3 WHERE id = $1")
                .bind(weekend)
                .bind(api::testing::day(-3))
                .bind(api::testing::day(-1))
                .execute(&pool)
                .await
                .unwrap();
            let (status, body) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", invitation["id"]),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
            );
            assert_eq!(mails(&pool).await, 1);
        }

        async fn expected_calendar(pool: &PgPool, gathering_id: i64) -> String {
            let mut connection = pool.acquire().await.unwrap();
            let (gathering, revision) = planning::gathering_with_revision(
                &mut connection,
                gathering_id,
                api::testing::day(0),
            )
            .await
            .unwrap()
            .unwrap();
            calendar::file(&gathering, &revision)
        }

        async fn newest_calendar(pool: &PgPool, recipient: &str) -> String {
            sqlx::query_scalar(
                "SELECT calendar FROM mail_outbox WHERE recipient = $1 ORDER BY id DESC LIMIT 1",
            )
            .bind(recipient)
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn change_twice(pool: &PgPool, gathering_id: i64) {
            for _ in 0..2 {
                sqlx::query(
                    "UPDATE gatherings SET version = version + 1, changed_at = now() WHERE id = $1",
                )
                .bind(gathering_id)
                .execute(pool)
                .await
                .unwrap();
            }
        }

        #[tokio::test]
        async fn invitation_carries_the_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            change_twice(&pool, weekend).await;
            invite(&pool, &cookie, weekend, json!({ "memberIds": [clara] })).await;
            let attached = newest_calendar(&pool, "Clara@example.org").await;
            assert_eq!(attached, expected_calendar(&pool, weekend).await);
            for line in ["SEQUENCE:2", "STATUS:CONFIRMED"] {
                assert!(attached.contains(line), "{attached}");
            }
            for name in ["METHOD", "ORGANIZER", "ATTENDEE"] {
                assert!(!attached.contains(name), "{attached}");
            }
        }

        #[tokio::test]
        async fn reminder_and_resend_carry_the_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, invitation) = one_invitation(&pool, &cookie).await;
            change_twice(&pool, weekend).await;
            remind(&pool, &cookie, weekend).await;
            let expected = expected_calendar(&pool, weekend).await;
            assert!(expected.contains("SEQUENCE:2"), "{expected}");
            assert_eq!(reminded(&pool).await, vec!["Clara@example.org"]);
            assert_eq!(newest_calendar(&pool, "Clara@example.org").await, expected);
            change_twice(&pool, weekend).await;
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", invitation["id"]),
                &Value::Null,
            )
            .await;
            let expected = expected_calendar(&pool, weekend).await;
            assert!(expected.contains("SEQUENCE:4"), "{expected}");
            assert_eq!(newest_calendar(&pool, "Clara@example.org").await, expected);
        }

        #[tokio::test]
        async fn cancellation_carries_the_cancelled_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, _) = one_invitation(&pool, &cookie).await;
            let invited = newest_calendar(&pool, "Clara@example.org").await;
            assert!(invited.contains("SEQUENCE:0"), "{invited}");
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            let cancelled = newest_calendar(&pool, "Clara@example.org").await;
            assert_eq!(cancelled, expected_calendar(&pool, weekend).await);
            for line in ["STATUS:CANCELLED", "SEQUENCE:1"] {
                assert!(cancelled.contains(line), "{cancelled}");
            }
            let uid = |file: &str| {
                file.lines()
                    .find(|line| line.starts_with("UID:"))
                    .map(str::to_owned)
            };
            assert_eq!(uid(&cancelled), uid(&invited));
        }

        #[tokio::test]
        async fn cancel_with_mail_to_every_invited_member() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            let span = localization::localizer().date_span(
                "en",
                api::testing::day(10),
                api::testing::day(12),
            );
            let subject = format!("Cancelled: Rehearsal weekend, {span}");
            let cancellations: Vec<(String, String)> = sqlx::query_as(
                    "SELECT recipient, subject FROM mail_outbox WHERE subject NOT LIKE 'Invitation%' AND subject NOT LIKE 'Einladung%' ORDER BY recipient",
                )
                .fetch_all(&pool)
                .await
                .unwrap();
            assert_eq!(
                cancellations,
                vec![
                    ("Johannes@example.org".to_owned(), subject.clone()),
                    ("root@example.org".to_owned(), subject),
                ]
            );
            let (status, body) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
            );
        }

        #[tokio::test]
        async fn cancellation_waits_for_an_invitation_in_progress() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let state = api::testing::state(pool.clone());

            let mut transaction = pool.begin().await.unwrap();
            assert!(
                open_gathering(&mut transaction, weekend, &state)
                    .await
                    .unwrap()
                    .is_ok()
            );
            let cancellation = tokio::spawn({
                let state = state.clone();
                let path = format!("/api/gatherings/{weekend}/cancellation");
                async move { send(state, &cookie, "POST", &path, &Value::Null).await.0 }
            });
            until_requests_wait(&pool, 1).await;
            sqlx::query(
                "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true)",
            )
            .bind(weekend)
            .bind(clara)
            .execute(&mut *transaction)
            .await
            .unwrap();
            transaction.commit().await.unwrap();
            assert_eq!(cancellation.await.unwrap(), StatusCode::NO_CONTENT);

            let cancellation_mails: i64 = sqlx::query_scalar(
                "SELECT count(*) FROM mail_outbox WHERE subject LIKE 'Abgesagt%'",
            )
            .fetch_one(&pool)
            .await
            .unwrap();
            assert_eq!(
                cancellation_mails, 1,
                "the member invited meanwhile hears of the cancellation"
            );
        }

        #[tokio::test]
        async fn cancelled_gathering_takes_no_invitations() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            let (status, body) = invite(&pool, &cookie, weekend, json!({})).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
            );
            assert_eq!(invitations(&pool, weekend).await, Vec::<String>::new());
        }

        #[tokio::test]
        async fn ended_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let past = gathering(&pool, "Herbstcamp", -10, -8).await;
            let (status, body) = invite(&pool, &cookie, past, json!({})).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
            );
            assert_eq!(invitations(&pool, past).await, Vec::<String>::new());
        }

        async fn remind(pool: &PgPool, cookie: &str, gathering_id: i64) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/reminders"),
                &Value::Null,
            )
            .await
        }

        async fn reminded(pool: &PgPool) -> Vec<String> {
            sqlx::query_scalar("SELECT recipient FROM mail_outbox WHERE subject LIKE 'Erinnerung%' OR subject LIKE 'Reminder%' ORDER BY recipient")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        async fn answer(pool: &PgPool, gathering_id: i64, first_name: &str, status: &str) {
            sqlx::query("INSERT INTO responses (invitation_id, status, beds, changed_by) SELECT invitations.id, $3, 'none', 'member' FROM invitations JOIN members ON members.id = invitations.member_id WHERE gathering_id = $1 AND members.first_name = $2")
                .bind(gathering_id)
                .bind(first_name)
                .bind(status)
                .execute(pool)
                .await
                .unwrap();
        }

        async fn secret_hash(
            pool: &PgPool,
            gathering_id: i64,
            first_name: &str,
        ) -> Option<Vec<u8>> {
            sqlx::query_scalar("SELECT invitations.secret_hash FROM invitations JOIN members ON members.id = invitations.member_id WHERE gathering_id = $1 AND members.first_name = $2")
                .bind(gathering_id)
                .bind(first_name)
                .fetch_one(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn outbox_starts_each_mail_with_its_preheader() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            remind(&pool, &cookie, weekend).await;
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            let mails: Vec<(String, String)> = sqlx::query_as(
                    "SELECT subject, html_body FROM mail_outbox WHERE recipient IN ('Clara@example.org', 'Johannes@example.org') ORDER BY recipient, id",
                )
                .fetch_all(&pool)
                .await
                .unwrap();
            let preheaders: Vec<&str> = mails
                .iter()
                .map(|(subject, html)| {
                    assert!(
                        html.contains(&format!("<title>{subject}</title>")),
                        "{html}"
                    );
                    let (_, body) = html.split_once("<body").unwrap_or_else(|| panic!("{html}"));
                    let (_, body) = body.split_once('>').unwrap_or_else(|| panic!("{html}"));
                    let body = body
                        .strip_prefix("<div style=\"display:none; mso-hide:all;\">")
                        .unwrap_or_else(|| panic!("{html}"));
                    body.split_once("</div><table role=\"presentation\" class=\"page\"")
                        .unwrap_or_else(|| panic!("{html}"))
                        .0
                })
                .collect();
            assert_eq!(
                preheaders,
                vec![
                    "Sag uns, ob und wann du kommst.",
                    "Von dir ist noch keine Antwort eingegangen.",
                    "Das Treffen findet nicht statt. Du musst nichts weiter tun.",
                    "Tell us whether and when you come.",
                    "We have no answer from you yet.",
                    "The gathering does not take place. There is nothing more for you to do.",
                ]
            );
        }

        #[tokio::test]
        async fn remind_pending_members() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            member(&pool, "Johannes", "en").await;
            member(&pool, "Robert", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            answer(&pool, weekend, "Root", "accepted").await;
            answer(&pool, weekend, "Robert", "tentative").await;
            sqlx::query("UPDATE members SET active = false WHERE first_name = 'Johannes'")
                .execute(&pool)
                .await
                .unwrap();
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 2 }));
            assert_eq!(
                reminded(&pool).await,
                vec!["Clara@example.org", "Johannes@example.org"]
            );
            let (_, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(
                body,
                json!({ "count": 2 }),
                "a second reminder goes out too"
            );
            assert_eq!(reminded(&pool).await.len(), 4);
        }

        #[tokio::test]
        async fn old_link_after_reminder() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, _) = one_invitation(&pool, &cookie).await;
            answer(&pool, weekend, "Root", "accepted").await;
            let old = invitation_secret(&pool).await;
            remind(&pool, &cookie, weekend).await;
            let new = invitation_secret(&pool).await;
            assert!(!opens(&pool, &old).await);
            assert!(opens(&pool, &new).await);
        }

        #[tokio::test]
        async fn reminder_skips_revoked_and_includes_failed() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            member(&pool, "Clara", "de").await;
            member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            answer(&pool, weekend, "Root", "accepted").await;
            sqlx::query("UPDATE invitations SET secret_hash = NULL WHERE member_id = (SELECT id FROM members WHERE first_name = 'Clara')")
                .execute(&pool)
                .await
                .unwrap();
            sqlx::query(
                "UPDATE delivery.messages SET failed_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL WHERE member_id = (SELECT id FROM members WHERE first_name = 'Johannes')",
            )
            .execute(&pool)
            .await
            .unwrap();
            let (_, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(reminded(&pool).await, vec!["Johannes@example.org"]);
            assert_eq!(secret_hash(&pool, weekend, "Clara").await, None);
        }

        #[tokio::test]
        async fn nobody_to_remind() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            answer(&pool, weekend, "Root", "accepted").await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 0 }));
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn no_reminder_for_a_closed_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            let before = secret_hash(&pool, weekend, "Root").await;
            sqlx::query("UPDATE gatherings SET first_day = $2, last_day = $3 WHERE id = $1")
                .bind(weekend)
                .bind(api::testing::day(-3))
                .bind(api::testing::day(-1))
                .execute(&pool)
                .await
                .unwrap();
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
            );
            sqlx::query("UPDATE gatherings SET first_day = $2, last_day = $3, cancelled_at = now() WHERE id = $1")
                .bind(weekend)
                .bind(api::testing::day(10))
                .bind(api::testing::day(12))
                .execute(&pool)
                .await
                .unwrap();
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
            );
            assert_eq!(secret_hash(&pool, weekend, "Root").await, before);
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn no_reminder_once_the_gathering_has_begun() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 0, 2).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            let before = secret_hash(&pool, weekend, "Root").await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "begun" }] })
            );
            assert_eq!(secret_hash(&pool, weekend, "Root").await, before);
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn reminder_on_the_day_before_the_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 1, 2).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
        }

        async fn set_deadline(pool: &PgPool, gathering_id: i64, days: i32) {
            sqlx::query("UPDATE gatherings SET response_deadline_days = $2 WHERE id = $1")
                .bind(gathering_id)
                .bind(days)
                .execute(pool)
                .await
                .unwrap();
        }

        #[tokio::test]
        async fn remind_after_the_deadline() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            set_deadline(&pool, weekend, 10).await;
            let before = secret_hash(&pool, weekend, "Root").await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "deadlinePassed" }] })
            );
            assert_eq!(secret_hash(&pool, weekend, "Root").await, before);
            assert_eq!(mails(&pool).await, 1);
        }

        #[tokio::test]
        async fn remind_on_the_last_day_to_answer() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            invite(&pool, &cookie, weekend, json!({})).await;
            set_deadline(&pool, weekend, 9).await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
        }

        #[tokio::test]
        async fn invite_and_resend_after_the_deadline() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            set_deadline(&pool, weekend, 10).await;
            let (status, _) = invite(&pool, &cookie, weekend, json!({})).await;
            assert_eq!(status, StatusCode::CREATED);
            let (_, list) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", list[0]["id"]),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(mails(&pool).await, 2);
        }

        #[tokio::test]
        async fn invite_and_resend_once_the_gathering_has_begun() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Rehearsal weekend", 0, 2).await;
            let (status, _) = invite(&pool, &cookie, weekend, json!({})).await;
            assert_eq!(status, StatusCode::CREATED);
            let (_, list) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{}/resend", list[0]["id"]),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(mails(&pool).await, 2);
        }

        async fn project_of(pool: &PgPool, gathering_id: i64) -> i64 {
            let project: i64 = sqlx::query_scalar(
                "INSERT INTO projects (name) VALUES ('Weihnachtsoratorium') RETURNING id",
            )
            .fetch_one(pool)
            .await
            .unwrap();
            sqlx::query(
                "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(gathering_id)
            .bind(project)
            .execute(pool)
            .await
            .unwrap();
            project
        }

        async fn line_up(pool: &PgPool, cookie: &str, project: i64, members: &[i64]) -> Value {
            let (status, body) = send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": members }),
            )
            .await;
            assert_eq!(status, StatusCode::CREATED, "{body}");
            body
        }

        async fn set_active(pool: &PgPool, member_id: i64, active: bool) {
            sqlx::query("UPDATE members SET active = $2 WHERE id = $1")
                .bind(member_id)
                .bind(active)
                .execute(pool)
                .await
                .unwrap();
        }

        async fn notified(pool: &PgPool, gathering_id: i64, first_name: &str) -> bool {
            sqlx::query_scalar("SELECT invitations.notified FROM invitations JOIN members ON members.id = invitations.member_id WHERE gathering_id = $1 AND members.first_name = $2")
                .bind(gathering_id)
                .bind(first_name)
                .fetch_one(pool)
                .await
                .unwrap()
        }

        async fn notify(pool: &PgPool, cookie: &str, gathering_id: i64) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/notifications"),
                &Value::Null,
            )
            .await
        }

        async fn insert_notified(pool: &PgPool, gathering_id: i64, member_id: i64) {
            sqlx::query("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, gen_random_uuid()::text::bytea, true)")
                .bind(gathering_id)
                .bind(member_id)
                .execute(pool)
                .await
                .unwrap();
        }

        #[tokio::test]
        async fn no_plain_invitation_in_a_project() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            project_of(&pool, weekend).await;
            let (status, body) =
                invite(&pool, &cookie, weekend, json!({ "memberIds": [clara] })).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "inProject" }] })
            );
            assert_eq!(invitations(&pool, weekend).await, Vec::<String>::new());
            assert_eq!(mails(&pool).await, 0);
        }

        #[tokio::test]
        async fn line_up_creates_invitations_without_a_link() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            assert!(!notified(&pool, weekend, "Clara").await);
            assert_eq!(secret_hash(&pool, weekend, "Clara").await, None);
            assert_eq!(mails(&pool).await, 0);
            let (_, list) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            assert_eq!(list[0]["notified"], false);
            assert_eq!(list[0]["linkActive"], false);
            assert!(!opens(&pool, &"0".repeat(64)).await);
            assert!(!opens(&pool, "").await);
        }

        #[tokio::test]
        async fn invitation_through_the_action_to_invite_is_notified() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (weekend, _) = one_invitation(&pool, &cookie).await;
            assert!(notified(&pool, weekend, "Clara").await);
            sqlx::query("UPDATE delivery.messages SET failed_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL")
                .execute(&pool)
                .await
                .unwrap();
            assert!(notified(&pool, weekend, "Clara").await);
        }

        #[tokio::test]
        async fn notify_the_line_up() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let robert = member(&pool, "Robert", "de").await;
            let dora = member(&pool, "Dora", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            insert_notified(&pool, weekend, dora).await;
            line_up(&pool, &cookie, project, &[clara, johannes, robert]).await;
            set_active(&pool, robert, false).await;
            let (status, body) = notify(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 2 }));
            let notices: Vec<(String, bool)> = sqlx::query_as(
                "SELECT recipient, calendar IS NOT NULL FROM mail_outbox ORDER BY recipient",
            )
            .fetch_all(&pool)
            .await
            .unwrap();
            assert_eq!(
                notices,
                vec![
                    ("Clara@example.org".to_owned(), true),
                    ("Johannes@example.org".to_owned(), true)
                ]
            );
            assert!(notified(&pool, weekend, "Clara").await);
            assert!(notified(&pool, weekend, "Johannes").await);
            assert!(!notified(&pool, weekend, "Robert").await);
            assert!(opens(&pool, &invitation_secret(&pool).await).await);
            let (status, body) = notify(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 0 }));
            assert_eq!(mails(&pool).await, 2);
        }

        #[tokio::test]
        async fn notify_refuses_a_closed_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let cancelled = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let ended = gathering(&pool, "Herbstcamp", -10, -8).await;
            let running = gathering(&pool, "Chorfahrt", -1, 1).await;
            for id in [cancelled, ended, running] {
                let project = project_of(&pool, id).await;
                sqlx::query("UPDATE projects SET name = $2 WHERE id = $1")
                    .bind(project)
                    .bind(format!("Project {id}"))
                    .execute(&pool)
                    .await
                    .unwrap();
                sqlx::query("INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, false)")
                    .bind(id)
                    .bind(clara)
                    .execute(&pool)
                    .await
                    .unwrap();
            }
            send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{cancelled}/cancellation"),
                &Value::Null,
            )
            .await;
            for (id, code) in [(cancelled, "cancelled"), (ended, "ended")] {
                let (status, body) = notify(&pool, &cookie, id).await;
                assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
                assert_eq!(
                    body,
                    json!({ "errors": [{ "field": "gathering", "code": code }] })
                );
            }
            assert_eq!(mails(&pool).await, 0);
            let (status, body) = notify(&pool, &cookie, running).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
            let (status, _) = notify(&pool, &cookie, 999).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
        }

        #[tokio::test]
        async fn notify_without_a_session() {
            let database = fresh_database().await;
            let pool = database.pool();
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            sqlx::query("INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, false)")
                .bind(weekend)
                .bind(clara)
                .execute(&pool)
                .await
                .unwrap();
            let (status, _) = notify(&pool, "", weekend).await;
            assert_eq!(status, StatusCode::UNAUTHORIZED);
            assert_eq!(mails(&pool).await, 0);
        }

        #[tokio::test]
        async fn reminder_skips_not_notified_and_inactive_members_in_a_project() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let robert = member(&pool, "Robert", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            insert_notified(&pool, weekend, clara).await;
            insert_notified(&pool, weekend, robert).await;
            line_up(&pool, &cookie, project, &[johannes]).await;
            set_active(&pool, robert, false).await;
            let (status, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(reminded(&pool).await, vec!["Clara@example.org"]);
            assert!(!notified(&pool, weekend, "Johannes").await);
        }

        #[tokio::test]
        async fn reminder_reaches_inactive_members_without_a_project() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let robert = member(&pool, "Robert", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            insert_notified(&pool, weekend, robert).await;
            set_active(&pool, robert, false).await;
            let (_, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(reminded(&pool).await, vec!["Robert@example.org"]);
        }

        #[tokio::test]
        async fn cancellation_reaches_only_notified_members() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            insert_notified(&pool, weekend, clara).await;
            line_up(&pool, &cookie, project, &[johannes]).await;
            set_active(&pool, clara, false).await;
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            let recipients: Vec<String> =
                sqlx::query_scalar("SELECT recipient FROM mail_outbox ORDER BY recipient")
                    .fetch_all(&pool)
                    .await
                    .unwrap();
            assert_eq!(recipients, vec!["Clara@example.org"]);
        }

        async fn insert_taken_out(pool: &PgPool, gathering_id: i64, member_id: i64, by: &str) {
            sqlx::query("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified, taken_out) VALUES ($1, $2, gen_random_uuid()::text::bytea, true, $3)")
                .bind(gathering_id)
                .bind(member_id)
                .bind(by)
                .execute(pool)
                .await
                .unwrap();
        }

        async fn cancel_weekend(pool: &PgPool, cookie: &str, gathering_id: i64) {
            let (status, _) = send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
        }

        async fn queued(
            pool: &PgPool,
        ) -> Vec<(i64, Option<i64>, Option<i64>, String, Option<String>)> {
            sqlx::query_as(
                "SELECT member_id, invitation_id, project_id, subject, calendar FROM mail_outbox ORDER BY id",
            )
            .fetch_all(pool)
            .await
            .unwrap()
        }

        #[tokio::test]
        async fn asked_member_gets_the_cancellation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let mia = member(&pool, "Mia", "en").await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            insert_notified(&pool, weekend, mia).await;
            named_by_project_mail(&pool, weekend, clara).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            let span = localization::localizer().date_span(
                "de",
                api::testing::day(10),
                api::testing::day(12),
            );
            let mails = queued(&pool).await;
            assert_eq!(mails.len(), 2);
            let (mia_id, mia_invitation, _, _, mia_calendar) = &mails[0];
            assert_eq!(*mia_id, mia);
            assert_eq!(
                *mia_invitation,
                Some(invitation_of(&pool, weekend, mia).await)
            );
            let (clara_id, invitation, project, subject, calendar) = &mails[1];
            assert_eq!(
                (*clara_id, *invitation, *project, subject.as_str()),
                (
                    clara,
                    None,
                    None,
                    format!("Abgesagt: Probenwochenende, {span}").as_str()
                )
            );
            assert_eq!(calendar, mia_calendar);
            assert!(calendar.as_deref().unwrap().contains("STATUS:CANCELLED"));
        }

        #[tokio::test]
        async fn named_member_with_a_not_notified_invitation_gets_the_cancellation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            sqlx::query(
                "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, false)",
            )
            .bind(weekend)
            .bind(clara)
            .execute(&pool)
            .await
            .unwrap();
            cancel_weekend(&pool, &cookie, weekend).await;
            let mails: Vec<_> = queued(&pool)
                .await
                .into_iter()
                .map(|(member, invitation, ..)| (member, invitation))
                .collect();
            assert_eq!(mails, vec![(clara, None)]);
        }

        #[tokio::test]
        async fn one_cancellation_mail_per_member() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let mia = member(&pool, "Mia", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            named_by_project_mail(&pool, weekend, clara).await;
            named_by_project_mail(&pool, weekend, mia).await;
            insert_notified(&pool, weekend, mia).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            let mails: Vec<_> = queued(&pool)
                .await
                .into_iter()
                .map(|(member, invitation, ..)| (member, invitation))
                .collect();
            assert_eq!(
                mails,
                vec![
                    (clara, None),
                    (mia, Some(invitation_of(&pool, weekend, mia).await))
                ]
            );
        }

        #[tokio::test]
        async fn taken_out_named_members_get_no_cancellation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let johannes = member(&pool, "Johannes", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            named_by_project_mail(&pool, weekend, johannes).await;
            insert_taken_out(&pool, weekend, clara, "gathering").await;
            insert_taken_out(&pool, weekend, johannes, "line_up").await;
            cancel_weekend(&pool, &cookie, weekend).await;
            assert_eq!(queued(&pool).await, vec![]);
        }

        #[tokio::test]
        async fn inactive_asked_member_gets_the_cancellation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            set_active(&pool, clara, false).await;
            cancel_weekend(&pool, &cookie, weekend).await;
            assert_eq!(queued(&pool).await.len(), 1);
            assert_eq!(queued(&pool).await[0].0, clara);
        }

        #[tokio::test]
        async fn gathering_left_the_project_after_the_mail() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "en").await;
            let weekend = gathering(&pool, "Probenwochenende", 10, 12).await;
            named_by_project_mail(&pool, weekend, clara).await;
            sqlx::query("DELETE FROM gathering_projects WHERE gathering_id = $1")
                .bind(weekend)
                .execute(&pool)
                .await
                .unwrap();
            cancel_weekend(&pool, &cookie, weekend).await;
            assert_eq!(queued(&pool).await.len(), 1);
            assert_eq!(queued(&pool).await[0].0, clara);
        }

        #[tokio::test]
        async fn resend_and_revocation_of_a_not_notified_invitation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            let id: i64 = sqlx::query_scalar("SELECT id FROM invitations")
                .fetch_one(&pool)
                .await
                .unwrap();
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{id}/revocation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert!(!notified(&pool, weekend, "Clara").await);
            assert_eq!(mails(&pool).await, 0);
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "POST",
                &format!("/api/invitations/{id}/resend"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert!(notified(&pool, weekend, "Clara").await);
            assert_eq!(mails(&pool).await, 1);
            assert!(opens(&pool, &invitation_secret(&pool).await).await);
        }

        async fn change_at(
            pool: &PgPool,
            cookie: &str,
            gathering_id: i64,
            body: Value,
        ) -> (StatusCode, Value) {
            send(
                api::testing::state(pool.clone()),
                cookie,
                "POST",
                &format!("/api/gatherings/{gathering_id}/line-up"),
                &body,
            )
            .await
        }

        async fn invitation_of(pool: &PgPool, gathering_id: i64, member_id: i64) -> i64 {
            sqlx::query_scalar(
                "SELECT id FROM invitations WHERE gathering_id = $1 AND member_id = $2",
            )
            .bind(gathering_id)
            .bind(member_id)
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn taken_out(pool: &PgPool, gathering_id: i64, member_id: i64) -> Option<String> {
            sqlx::query_scalar(
                "SELECT taken_out FROM invitations WHERE gathering_id = $1 AND member_id = $2",
            )
            .bind(gathering_id)
            .bind(member_id)
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn responses_of(pool: &PgPool, member_id: i64) -> Vec<i64> {
            sqlx::query_scalar("SELECT invitations.gathering_id FROM responses JOIN invitations ON invitations.id = responses.invitation_id WHERE invitations.member_id = $1 ORDER BY 1")
                .bind(member_id)
                .fetch_all(pool)
                .await
                .unwrap()
        }

        async fn secret_of(pool: &PgPool, first_name: &str) -> String {
            let text: String = sqlx::query_scalar("SELECT text_body FROM mail_outbox WHERE recipient = $1 || '@example.org' ORDER BY id DESC LIMIT 1")
                .bind(first_name)
                .fetch_one(pool)
                .await
                .unwrap();
            let start = text.find("/invitation#").unwrap() + "/invitation#".len();
            text[start..start + 64].to_owned()
        }

        async fn outbox(pool: &PgPool) -> Vec<String> {
            sqlx::query_scalar("SELECT recipient FROM mail_outbox ORDER BY id")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        async fn put_gathering(pool: &PgPool, cookie: &str, gathering_id: i64, project: i64) {
            let (status, body) = send(
                api::testing::state(pool.clone()),
                cookie,
                "PUT",
                &format!("/api/gatherings/{gathering_id}"),
                &json!({ "title": "Stimmprobe", "places": ["Wernigerode"], "firstDay": api::testing::day(10).to_string(), "lastDay": api::testing::day(12).to_string(), "projectIds": [project] }),
            )
            .await;
            assert_eq!(status, StatusCode::OK, "{body}");
        }

        #[tokio::test]
        async fn take_off_one_gathering_and_back() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let ben = member(&pool, "Ben", "de").await;
            let voice_test = gathering(&pool, "Stimmprobe", 10, 12).await;
            let project = project_of(&pool, voice_test).await;
            let rehearsal = gathering(&pool, "Probe", 14, 15).await;
            sqlx::query(
                "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(rehearsal)
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
            line_up(&pool, &cookie, project, &[clara, ben]).await;
            notify(&pool, &cookie, voice_test).await;
            let old_secret = secret_of(&pool, "Clara").await;
            answer(&pool, voice_test, "Clara", "accepted").await;
            answer(&pool, rehearsal, "Clara", "accepted").await;
            let off = invitation_of(&pool, voice_test, clara).await;
            let (status, body) =
                change_at(&pool, &cookie, voice_test, json!({ "takeOff": [off] })).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(body, json!({ "takenOff": 1, "takenBack": 0 }));
            assert_eq!(
                taken_out(&pool, voice_test, clara).await.as_deref(),
                Some("gathering")
            );
            assert_eq!(taken_out(&pool, rehearsal, clara).await, None);
            assert_eq!(responses_of(&pool, clara).await, vec![rehearsal]);
            assert_eq!(outbox(&pool).await, vec!["Ben@example.org"]);
            assert!(opens(&pool, &old_secret).await);

            let dora = member(&pool, "Dora", "de").await;
            line_up(&pool, &cookie, project, &[dora]).await;
            put_gathering(&pool, &cookie, voice_test, project).await;
            set_active(&pool, clara, false).await;
            crate::access::testing::make_organizer(
                &pool,
                "Clara@example.org",
                "Clara",
                "Tester",
                "de",
            )
            .await;
            assert_eq!(
                taken_out(&pool, voice_test, clara).await.as_deref(),
                Some("gathering")
            );

            let (_, body) =
                change_at(&pool, &cookie, voice_test, json!({ "takeBack": [off] })).await;
            assert_eq!(body, json!({ "takenOff": 0, "takenBack": 1 }));
            assert_eq!(taken_out(&pool, voice_test, clara).await, None);
            assert!(!notified(&pool, voice_test, "Clara").await);
            assert_eq!(secret_hash(&pool, voice_test, "Clara").await, None);
            assert!(!opens(&pool, &old_secret).await);
            assert_eq!(outbox(&pool).await, vec!["Ben@example.org"]);
            let (_, body) = notify(&pool, &cookie, voice_test).await;
            assert_eq!(body, json!({ "count": 2 }));
            assert!(opens(&pool, &secret_of(&pool, "Clara").await).await);
        }

        async fn csv_of(pool: &PgPool, cookie: &str, gathering_id: i64) -> String {
            use axum::body::{Body, to_bytes};
            use axum::http::{Request, header};
            use tower::ServiceExt;
            let request = Request::get(format!("/api/gatherings/{gathering_id}/overview.csv"))
                .header(header::COOKIE, cookie)
                .body(Body::empty())
                .unwrap();
            let response = api::router(api::testing::state(pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
            String::from_utf8(bytes.to_vec()).unwrap()
        }

        #[tokio::test]
        async fn taken_out_member_counts_nowhere() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let ben = member(&pool, "Ben", "de").await;
            let dora = member(&pool, "Dora", "de").await;
            let erik = member(&pool, "Erik", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara, ben, dora]).await;
            notify(&pool, &cookie, weekend).await;
            line_up(&pool, &cookie, project, &[erik]).await;
            answer(&pool, weekend, "Clara", "accepted").await;
            let mut off = Vec::new();
            for member_id in [clara, ben, erik] {
                off.push(invitation_of(&pool, weekend, member_id).await);
            }
            sqlx::query("DELETE FROM mail_outbox")
                .execute(&pool)
                .await
                .unwrap();
            let (_, body) = change_at(&pool, &cookie, weekend, json!({ "takeOff": off })).await;
            assert_eq!(body, json!({ "takenOff": 3, "takenBack": 0 }));

            let state = api::testing::state(pool.clone());
            let (_, list) = send(
                state.clone(),
                &cookie,
                "GET",
                "/api/gatherings",
                &Value::Null,
            )
            .await;
            assert_eq!(
                list["upcoming"][0]["counts"],
                json!({ "accepted": 0, "tentative": 0, "declined": 0, "pending": 1, "notified": 1 })
            );
            let (_, listed) = send(
                state.clone(),
                &cookie,
                "GET",
                &format!("/api/projects/{project}/gatherings"),
                &Value::Null,
            )
            .await;
            assert_eq!(listed["upcoming"][0]["counts"]["pending"], 1);
            let (_, overview) = send(
                state.clone(),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/overview"),
                &Value::Null,
            )
            .await;
            assert_eq!(overview["rows"].as_array().unwrap().len(), 1);
            assert_eq!(overview["rows"][0]["firstName"], "Dora");
            assert_eq!(overview["totals"]["accepted"], 0);
            assert_eq!(overview["totals"]["pending"], 1);
            let csv = csv_of(&pool, &cookie, weekend).await;
            assert!(csv.contains("Dora"), "{csv}");
            assert!(!csv.contains("Clara") && !csv.contains("Ben"), "{csv}");
            let (_, invited) = send(
                state.clone(),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/invitations"),
                &Value::Null,
            )
            .await;
            assert_eq!(invited.as_array().unwrap().len(), 1);

            let (_, body) = notify(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 0 }));
            let (_, body) = remind(&pool, &cookie, weekend).await;
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(reminded(&pool).await, vec!["Dora@example.org"]);
            sqlx::query("DELETE FROM mail_outbox")
                .execute(&pool)
                .await
                .unwrap();
            let (status, _) = send(
                state,
                &cookie,
                "POST",
                &format!("/api/gatherings/{weekend}/cancellation"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(outbox(&pool).await, vec!["Dora@example.org"]);
        }

        #[tokio::test]
        async fn organizer_routes_refuse_a_taken_out_invitation() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            notify(&pool, &cookie, weekend).await;
            let secret = secret_of(&pool, "Clara").await;
            let id = invitation_of(&pool, weekend, clara).await;
            change_at(&pool, &cookie, weekend, json!({ "takeOff": [id] })).await;
            let state = api::testing::state(pool.clone());
            for (method, path, body) in [
                ("POST", format!("/api/invitations/{id}/resend"), Value::Null),
                (
                    "POST",
                    format!("/api/invitations/{id}/revocation"),
                    Value::Null,
                ),
                (
                    "PUT",
                    format!("/api/invitations/{id}/response"),
                    json!({ "status": "declined" }),
                ),
            ] {
                let (status, _) = send(state.clone(), &cookie, method, &path, &body).await;
                assert_eq!(status, StatusCode::NOT_FOUND, "{method} {path}");
            }
            assert!(opens(&pool, &secret).await);
            assert_eq!(responses_of(&pool, clara).await, Vec::<i64>::new());
            assert_eq!(mails(&pool).await, 0);
        }

        #[tokio::test]
        async fn taken_out_member_is_invited_once_the_project_is_gone() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let weekend = gathering(&pool, "Stimmprobe", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            let id = invitation_of(&pool, weekend, clara).await;
            change_at(&pool, &cookie, weekend, json!({ "takeOff": [id] })).await;
            let path = format!("/api/projects/{project}");
            let state = api::testing::state(pool.clone());
            let (deleted, _) = send(state, &cookie, "DELETE", &path, &Value::Null).await;
            assert_eq!(deleted, StatusCode::NO_CONTENT);
            let (status, body) =
                invite(&pool, &cookie, weekend, json!({ "memberIds": [clara] })).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(body, json!({ "count": 1 }));
            assert_eq!(taken_out(&pool, weekend, clara).await, None);
            assert!(notified(&pool, weekend, "Clara").await);
            assert_eq!(outbox(&pool).await, vec!["Clara@example.org"]);
            assert!(opens(&pool, &secret_of(&pool, "Clara").await).await);
            let (_, stored) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/counts"),
                &Value::Null,
            )
            .await;
            assert_eq!(stored["pending"], 1);
        }

        #[tokio::test]
        async fn sectional_rehearsal_of_18_out_of_25() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Stimmprobe", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            let mut members = Vec::new();
            for index in 0..25 {
                members.push(member(&pool, &format!("Member{index:02}"), "de").await);
            }
            line_up(&pool, &cookie, project, &members).await;
            for index in 7..18 {
                answer(&pool, weekend, &format!("Member{index:02}"), "accepted").await;
            }
            let (status, listed) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/line-up"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::OK);
            let listed = listed.as_array().unwrap();
            assert_eq!(listed.len(), 25);
            assert_eq!(listed[7]["status"], "accepted");
            assert_eq!(listed[0]["status"], "pending");
            assert_eq!(listed[0]["notified"], false);
            assert_eq!(listed[0]["takenOut"], false);
            let off: Vec<Value> = listed[7..]
                .iter()
                .map(|member| member["invitationId"].clone())
                .collect();
            let (status, body) =
                change_at(&pool, &cookie, weekend, json!({ "takeOff": off })).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(body, json!({ "takenOff": 18, "takenBack": 0 }));
            let (_, overview) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/overview"),
                &Value::Null,
            )
            .await;
            assert_eq!(overview["rows"].as_array().unwrap().len(), 7);
            let left: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
                .fetch_one(&pool)
                .await
                .unwrap();
            assert_eq!(left, 0);
            assert_eq!(mails(&pool).await, 0);
            let (_, listed) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/line-up"),
                &Value::Null,
            )
            .await;
            assert_eq!(listed[24]["takenOut"], true);
            assert_eq!(listed[24]["status"], "pending");
        }

        #[tokio::test]
        async fn line_up_at_a_gathering_ignores_what_does_not_fit() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let dora = member(&pool, "Dora", "de").await;
            let weekend = gathering(&pool, "Stimmprobe", 10, 12).await;
            let elsewhere = gathering(&pool, "Probe", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara]).await;
            insert_notified(&pool, weekend, dora).await;
            insert_notified(&pool, elsewhere, clara).await;
            sqlx::query(
                "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(elsewhere)
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
            let outside = invitation_of(&pool, weekend, dora).await;
            let other = invitation_of(&pool, elsewhere, clara).await;
            let (_, body) = change_at(
                &pool,
                &cookie,
                weekend,
                json!({ "takeOff": [outside, other, 999] }),
            )
            .await;
            assert_eq!(body, json!({ "takenOff": 0, "takenBack": 0 }));
            assert_eq!(taken_out(&pool, weekend, dora).await, None);
            assert_eq!(taken_out(&pool, elsewhere, clara).await, None);
            sqlx::query("UPDATE invitations SET taken_out = 'gathering' WHERE id = ANY($1)")
                .bind([other, outside])
                .execute(&pool)
                .await
                .unwrap();
            let standing = invitation_of(&pool, weekend, clara).await;
            let (_, body) = change_at(
                &pool,
                &cookie,
                weekend,
                json!({ "takeBack": [other, outside, standing, 999] }),
            )
            .await;
            assert_eq!(body, json!({ "takenOff": 0, "takenBack": 0 }));
            assert_eq!(
                taken_out(&pool, elsewhere, clara).await.as_deref(),
                Some("gathering")
            );
            assert_eq!(
                taken_out(&pool, weekend, dora).await.as_deref(),
                Some("gathering")
            );
            assert_eq!(taken_out(&pool, weekend, clara).await, None);
            let (_, listed) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{weekend}/line-up"),
                &Value::Null,
            )
            .await;
            assert_eq!(listed.as_array().unwrap().len(), 1);
            assert_eq!(listed[0]["firstName"], "Clara");
        }

        #[tokio::test]
        async fn invitation_in_both_lists_stays_as_is() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let ben = member(&pool, "Ben", "de").await;
            let weekend = gathering(&pool, "Stimmprobe", 10, 12).await;
            let project = project_of(&pool, weekend).await;
            line_up(&pool, &cookie, project, &[clara, ben]).await;
            answer(&pool, weekend, "Ben", "accepted").await;
            let off = invitation_of(&pool, weekend, clara).await;
            let both = invitation_of(&pool, weekend, ben).await;
            let (status, body) = change_at(
                &pool,
                &cookie,
                weekend,
                json!({ "takeOff": [off, both], "takeBack": [both] }),
            )
            .await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(body, json!({ "takenOff": 1, "takenBack": 0 }));
            assert_eq!(
                taken_out(&pool, weekend, clara).await.as_deref(),
                Some("gathering")
            );
            assert_eq!(taken_out(&pool, weekend, ben).await, None);
            assert_eq!(responses_of(&pool, ben).await, vec![weekend]);
        }

        #[tokio::test]
        async fn line_up_at_a_closed_or_unknown_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let clara = member(&pool, "Clara", "de").await;
            let cancelled = gathering(&pool, "Stimmprobe", 10, 12).await;
            let ended = gathering(&pool, "Herbstcamp", 13, 14).await;
            let project = project_of(&pool, cancelled).await;
            sqlx::query(
                "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(ended)
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
            line_up(&pool, &cookie, project, &[clara]).await;
            sqlx::query("UPDATE gatherings SET cancelled_at = now() WHERE id = $1")
                .bind(cancelled)
                .execute(&pool)
                .await
                .unwrap();
            sqlx::query("UPDATE gatherings SET first_day = $2, last_day = $2 WHERE id = $1")
                .bind(ended)
                .bind(api::testing::day(-3))
                .execute(&pool)
                .await
                .unwrap();
            for (id, code) in [(cancelled, "cancelled"), (ended, "ended")] {
                let invitation = invitation_of(&pool, id, clara).await;
                let (status, body) =
                    change_at(&pool, &cookie, id, json!({ "takeOff": [invitation] })).await;
                assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
                assert_eq!(
                    body,
                    json!({ "errors": [{ "field": "gathering", "code": code }] })
                );
                assert_eq!(taken_out(&pool, id, clara).await, None);
            }
            let (status, _) = change_at(&pool, &cookie, 999, json!({ "takeOff": [] })).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                "/api/gatherings/999/line-up",
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            let invitation = invitation_of(&pool, ended, clara).await;
            for method in ["GET", "POST"] {
                let (status, _) = send(
                    api::testing::state(pool.clone()),
                    "",
                    method,
                    &format!("/api/gatherings/{ended}/line-up"),
                    &json!({ "takeOff": [invitation] }),
                )
                .await;
                assert_eq!(status, StatusCode::UNAUTHORIZED, "{method}");
            }
        }
    }
}
