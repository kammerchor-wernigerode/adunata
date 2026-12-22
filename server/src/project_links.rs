use std::collections::HashSet;
use std::fmt::Write;

use axum::Json;
use axum::extract::{FromRequestParts, Path, State};
use axum::http::StatusCode;
use axum::http::request::Parts;
use axum::response::{IntoResponse, Response};
use fluent_bundle::FluentArgs;
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;
use time::{Date, OffsetDateTime};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::calendar;
use crate::gatherings::{self, Gathering, Revision};
use crate::invitations::{self, InvitationRequest, Invited, MailState};
use crate::line_ups;
use crate::localization;
use crate::mail::{self, Mail};
use crate::projects;
use crate::roster;
use crate::secret;
use crate::validation::{ErrorCode, field_error, invalid};
use roster_application::MemberView;

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

/// A member who opened a project through the link to it. The `responses` module takes it as an argument, so a request fails with status 404 before any handler runs unless its secret in `Authorization: Bearer` matches a link whose member is asked or in the line-up of a project that is not past. Every such case fails alike and reveals no project or member.
pub struct ProjectLink {
    pub project_id: i64,
    pub member: MemberView,
    /// Whether the member is in the line-up of the project. Otherwise the member is asked.
    pub in_line_up: bool,
    /// The gathering whose old link opened the project, when the secret was the link of the member to a gathering that joined the project.
    pub old_gathering_id: Option<i64>,
    secret_hash: Vec<u8>,
}

impl FromRequestParts<AppState> for ProjectLink {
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
        resolve(
            &mut connection,
            secret::hash(secret),
            state.time_zone.today(),
        )
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
        .ok_or(StatusCode::NOT_FOUND)
    }
}

impl ProjectLink {
    /// The link as it stands now, or `None` once it stopped working. A caller that holds the lock of the project reads with it the state that the previous holder of the lock committed.
    pub async fn current(
        &self,
        connection: &mut PgConnection,
        today: Date,
    ) -> Result<Option<Self>, sqlx::Error> {
        resolve(connection, self.secret_hash.clone(), today).await
    }
}

#[derive(sqlx::FromRow)]
struct Found {
    project_id: i64,
    member_id: i64,
    asked: bool,
    in_line_up: bool,
    works: bool,
    old_gathering_id: Option<i64>,
}

async fn resolve(
    connection: &mut PgConnection,
    secret_hash: Vec<u8>,
    today: Date,
) -> Result<Option<ProjectLink>, sqlx::Error> {
    let query = format!(
        "WITH found AS (SELECT project_id, member_id, NULL::bigint AS old_gathering_id FROM project_links WHERE secret_hash = $1 UNION ALL SELECT old.project_id, old.member_id, old.gathering_id FROM project_link_old_links old JOIN project_links ON project_links.project_id = old.project_id AND project_links.member_id = old.member_id AND project_links.secret_hash = old.link_hash WHERE old.secret_hash = $1) SELECT project_links.project_id, project_links.member_id, project_links.asked, EXISTS (SELECT 1 FROM line_ups WHERE line_ups.project_id = project_links.project_id AND line_ups.member_id = project_links.member_id) AS in_line_up, {LINK_WORKS} AS works, found.old_gathering_id FROM found JOIN project_links ON project_links.project_id = found.project_id AND project_links.member_id = found.member_id"
    );
    let found: Option<Found> = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(&secret_hash)
        .bind(today)
        .fetch_optional(&mut *connection)
        .await?;
    let Some(found) = found.filter(|found| (found.asked || found.in_line_up) && found.works) else {
        return Ok(None);
    };
    Ok(roster::member(connection, found.member_id)
        .await?
        .map(|member| ProjectLink {
            project_id: found.project_id,
            member,
            in_line_up: found.in_line_up,
            old_gathering_id: found.old_gathering_id,
            secret_hash,
        }))
}

#[derive(Clone, Debug, PartialEq, Eq, sqlx::FromRow)]
pub struct Decline {
    pub member_id: i64,
    pub gathering_id: i64,
    pub comment: Option<String>,
    pub changed_at: OffsetDateTime,
}

pub async fn declines(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
) -> Result<Vec<Decline>, sqlx::Error> {
    sqlx::query_as("SELECT member_id, gathering_id, comment, changed_at FROM asked_declines WHERE project_id = $1 AND member_id = $2")
        .bind(project_id)
        .bind(member_id)
        .fetch_all(connection)
        .await
}

/// Stores the decline of an asked member in place of an earlier one at the same gathering.
pub async fn store_decline(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
    gathering_id: i64,
    comment: Option<&str>,
) -> Result<(), sqlx::Error> {
    sqlx::query("INSERT INTO asked_declines (project_id, member_id, gathering_id, comment) VALUES ($1, $2, $3, $4) ON CONFLICT (project_id, member_id, gathering_id) DO UPDATE SET comment = $4, changed_at = now()")
        .bind(project_id)
        .bind(member_id)
        .bind(gathering_id)
        .bind(comment)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Ends the asked state of the given members in a project and deletes their stored declines. Returns the declines at gatherings of the project that are neither cancelled nor ended on the given date, which become responses. The link of each member keeps working.
pub async fn leave_asked(
    connection: &mut PgConnection,
    project_id: i64,
    member_ids: &[i64],
    today: Date,
) -> Result<Vec<Decline>, sqlx::Error> {
    sqlx::query("UPDATE project_links SET asked = false WHERE project_id = $1 AND member_id = ANY($2) AND asked")
        .bind(project_id)
        .bind(member_ids)
        .execute(&mut *connection)
        .await?;
    sqlx::query_as("WITH gone AS (DELETE FROM asked_declines WHERE project_id = $1 AND member_id = ANY($2) RETURNING member_id, gathering_id, comment, changed_at) SELECT gone.member_id, gone.gathering_id, gone.comment, gone.changed_at FROM gone JOIN gatherings ON gatherings.id = gone.gathering_id JOIN gathering_projects ON gathering_projects.gathering_id = gone.gathering_id AND gathering_projects.project_id = $1 WHERE gatherings.cancelled_at IS NULL AND gatherings.last_day >= $3 ORDER BY gone.member_id, gone.gathering_id")
        .bind(project_id)
        .bind(member_ids)
        .bind(today)
        .fetch_all(connection)
        .await
}

/// Ends the asked state of the given members in a project and makes their links to it stop working, keeping the rows, their declines and the record of named gatherings. The caller holds the lock of the project.
pub async fn end_links(
    connection: &mut PgConnection,
    project_id: i64,
    member_ids: &[i64],
) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE project_links SET asked = false, secret_hash = NULL WHERE project_id = $1 AND member_id = ANY($2)")
        .bind(project_id)
        .bind(member_ids)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Whether a link to a project works.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[serde(rename_all = "camelCase")]
#[sqlx(type_name = "text", rename_all = "lowercase")]
pub enum ProjectLinkStatus {
    /// The link opens the project.
    Active,
    /// Revoking, stopping to ask and taking out of the line-up ended the link until the next mail of the project.
    Revoked,
    /// The last day of the last gathering of the project, cancelled or not, has passed. A project without a gathering never expires a link.
    Expired,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ProjectLinkState {
    pub state: ProjectLinkStatus,
    /// Where the newest mail of the project to the member stands, if any.
    pub mail: Option<MailState>,
}

/// The state of the link of a member to a project on the given date, or `None` when the member never had one.
pub async fn link_state(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
    today: Date,
) -> Result<Option<ProjectLinkState>, sqlx::Error> {
    let query = format!(
        "SELECT CASE WHEN secret_hash IS NULL THEN 'revoked' WHEN {LINK_WORKS} THEN 'active' ELSE 'expired' END AS state, {NEWEST_MAIL} AS mail FROM project_links WHERE project_id = $1 AND member_id = $3"
    );
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(project_id)
        .bind(today)
        .bind(member_id)
        .fetch_optional(connection)
        .await
}

pub async fn working_links(
    connection: &mut PgConnection,
    project_id: i64,
    today: Date,
) -> Result<Vec<i64>, sqlx::Error> {
    let query =
        format!("SELECT member_id FROM project_links WHERE project_id = $1 AND {LINK_WORKS}");
    sqlx::query_scalar(sqlx::AssertSqlSafe(query))
        .bind(project_id)
        .bind(today)
        .fetch_all(connection)
        .await
}

const LINK_WORKS: &str = "(project_links.secret_hash IS NOT NULL AND COALESCE((SELECT max(gatherings.last_day) FROM gathering_projects JOIN gatherings ON gatherings.id = gathering_projects.gathering_id WHERE gathering_projects.project_id = project_links.project_id) >= $2, true))";

/// The state of the newest mail of the project `$1` to the member of the row of `project_links`.
const NEWEST_MAIL: &str = "(SELECT CASE WHEN sent_at IS NOT NULL THEN 'sent' WHEN failed_at IS NOT NULL THEN 'failed' ELSE 'waiting' END FROM mail_outbox WHERE mail_outbox.project_id = $1 AND mail_outbox.member_id = project_links.member_id ORDER BY mail_outbox.id DESC LIMIT 1)";

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct AskedDecline {
    pub gathering_id: i64,
    pub title: String,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub first_day: Date,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub last_day: Date,
    pub comment: Option<String>,
}

/// The stored declines of a member asked for a project at gatherings that still lie in it, with the title and days of each gathering, by first day.
pub async fn declines_with_gatherings(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
) -> Result<Vec<AskedDecline>, sqlx::Error> {
    sqlx::query_as("SELECT gatherings.id AS gathering_id, gatherings.title, gatherings.first_day, gatherings.last_day, asked_declines.comment FROM asked_declines JOIN gatherings ON gatherings.id = asked_declines.gathering_id JOIN gathering_projects ON gathering_projects.gathering_id = asked_declines.gathering_id AND gathering_projects.project_id = asked_declines.project_id WHERE asked_declines.project_id = $1 AND asked_declines.member_id = $2 ORDER BY gatherings.first_day, gatherings.id")
        .bind(project_id)
        .bind(member_id)
        .fetch_all(connection)
        .await
}

pub async fn clear_comments_ended_before(
    connection: &mut PgConnection,
    date: Date,
) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE asked_declines SET comment = NULL FROM gatherings WHERE gatherings.id = asked_declines.gathering_id AND asked_declines.comment IS NOT NULL AND gatherings.last_day < $1")
        .bind(date)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Deletes the stored declines at every gathering whose last day lies before the given date.
pub async fn delete_declines_ended_before(
    connection: &mut PgConnection,
    date: Date,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM asked_declines USING gatherings WHERE gatherings.id = asked_declines.gathering_id AND gatherings.last_day < $1")
        .bind(date)
        .execute(connection)
        .await
        .map(|_| ())
}

pub async fn delete_old_links_ended_before(
    connection: &mut PgConnection,
    date: Date,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM project_link_old_links USING gatherings WHERE gatherings.id = project_link_old_links.gathering_id AND gatherings.last_day < $1")
        .bind(date)
        .execute(connection)
        .await
        .map(|_| ())
}

pub async fn delete_of_projects(
    connection: &mut PgConnection,
    project_ids: &[i64],
) -> Result<(), sqlx::Error> {
    mail::delete_of_projects(&mut *connection, project_ids).await?;
    line_ups::delete_line_ups(&mut *connection, project_ids).await?;
    sqlx::query("DELETE FROM project_links WHERE project_id = ANY($1)")
        .bind(project_ids)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Makes a member asked for a project with the hash of a new secret in place of an old one and returns the secret. Revives a member whose row says the member is no longer asked. The caller holds the lock of the project and has checked that its line-up does not hold the member.
pub async fn ask(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
) -> Result<String, sqlx::Error> {
    let secret = secret::generate();
    sqlx::query("INSERT INTO project_links (project_id, member_id, secret_hash, asked) VALUES ($1, $2, $3, true) ON CONFLICT (project_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, asked = true")
        .bind(project_id)
        .bind(member_id)
        .bind(secret::hash(&secret))
        .execute(connection)
        .await?;
    Ok(secret)
}

/// Makes a member asked for a project because a gathering with an invitation of the member joins it. A member asked with a link keeps it, and a member asked whose link was revoked stays without one. Any other member gets the hash of a new secret that no mail carries. With the hash of the link of the invitation, the link to the gathering then opens the project for as long as the link to the project stays as it is now. The caller holds the lock of the project and has checked that its line-up does not hold the member.
pub async fn ask_through_join(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
    old_link: Option<(i64, &[u8])>,
) -> Result<(), sqlx::Error> {
    sqlx::query("INSERT INTO project_links (project_id, member_id, secret_hash, asked) VALUES ($1, $2, $3, true) ON CONFLICT (project_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, asked = true WHERE NOT project_links.asked")
        .bind(project_id)
        .bind(member_id)
        .bind(secret::hash(&secret::generate()))
        .execute(&mut *connection)
        .await?;
    let Some((gathering_id, secret_hash)) = old_link else {
        return Ok(());
    };
    sqlx::query("INSERT INTO project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) SELECT project_id, member_id, $3, $4, secret_hash FROM project_links WHERE project_id = $1 AND member_id = $2 AND secret_hash IS NOT NULL ON CONFLICT (project_id, member_id, gathering_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, link_hash = EXCLUDED.link_hash")
        .bind(project_id)
        .bind(member_id)
        .bind(gathering_id)
        .bind(secret_hash)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Records that a mail of the project named the given gatherings to the member. The member has a link to the project.
pub async fn record_named(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
    gathering_ids: &[i64],
) -> Result<(), sqlx::Error> {
    sqlx::query("INSERT INTO project_mail_gatherings (project_id, member_id, gathering_id) SELECT $1, $2, unnest($3::bigint[]) ON CONFLICT DO NOTHING")
        .bind(project_id)
        .bind(member_id)
        .bind(gathering_ids)
        .execute(connection)
        .await
        .map(|_| ())
}

/// The given pairs of gathering and member where a mail of a project named the gathering to the member and the gathering still lies in that project. A mail of any project counts, so the outcome does not depend on the order in which a member was mailed and placed. The caller passes only pairs at gatherings that are neither cancelled nor ended, as the insert of `invitations::place_line_ups` guarantees.
pub async fn named_at(
    connection: &mut PgConnection,
    pairs: &[(i64, i64)],
) -> Result<Vec<(i64, i64)>, sqlx::Error> {
    let (gathering_ids, member_ids): (Vec<i64>, Vec<i64>) = pairs.iter().copied().unzip();
    sqlx::query_as("SELECT DISTINCT named.gathering_id, named.member_id FROM project_mail_gatherings named JOIN gathering_projects ON gathering_projects.gathering_id = named.gathering_id AND gathering_projects.project_id = named.project_id WHERE (named.gathering_id, named.member_id) IN (SELECT * FROM unnest($1::bigint[], $2::bigint[])) ORDER BY 1, 2")
        .bind(gathering_ids)
        .bind(member_ids)
        .fetch_all(connection)
        .await
}

pub async fn members_named(
    connection: &mut PgConnection,
    gathering_id: i64,
) -> Result<Vec<i64>, sqlx::Error> {
    sqlx::query_scalar("SELECT DISTINCT member_id FROM project_mail_gatherings WHERE gathering_id = $1 ORDER BY member_id")
        .bind(gathering_id)
        .fetch_all(connection)
        .await
}

/// Deletes the record of every gathering whose last day lies before the given date, which mails of projects named.
pub async fn delete_named_ended_before(
    connection: &mut PgConnection,
    date: Date,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM project_mail_gatherings USING gatherings WHERE gatherings.id = project_mail_gatherings.gathering_id AND gatherings.last_day < $1")
        .bind(date)
        .execute(connection)
        .await
        .map(|_| ())
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(list_asked))
        .routes(routes!(invite_to_project))
        .routes(routes!(revoke_link))
        .routes(routes!(stop_asking))
        .routes(routes!(remind_line_up))
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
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
async fn list_asked(_: Organizer, State(state): State<AppState>, Path(id): Path<i64>) -> Response {
    match asked_members(&state, id).await {
        Ok(Some(members)) => Json(members).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// The asked members of the project, read from one snapshot, or `None` without such a project.
async fn asked_members(state: &AppState, id: i64) -> Result<Option<Vec<AskedMember>>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    if projects::name_and_description(&mut transaction, id)
        .await?
        .is_none()
    {
        transaction.rollback().await?;
        return Ok(None);
    }
    let query = format!(
        "SELECT members.id AS member_id, members.first_name, members.last_name, members.active, (SELECT count(*) FROM asked_declines JOIN gathering_projects ON gathering_projects.gathering_id = asked_declines.gathering_id AND gathering_projects.project_id = asked_declines.project_id WHERE asked_declines.project_id = $1 AND asked_declines.member_id = members.id) AS decline_count, {NEWEST_MAIL} AS mail FROM project_links JOIN members ON members.id = project_links.member_id WHERE project_links.project_id = $1 AND project_links.asked ORDER BY lower(members.last_name), lower(members.first_name), members.id"
    );
    let members = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(id)
        .fetch_all(&mut *transaction)
        .await?;
    transaction.commit().await?;
    Ok(Some(members))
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
async fn revoke_link(
    _: Organizer,
    State(state): State<AppState>,
    Path((id, member_id)): Path<(i64, i64)>,
) -> Response {
    match revoke(&state, id, member_id).await {
        Ok(true) => StatusCode::NO_CONTENT.into_response(),
        Ok(false) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Clears the hash of the link of a member who is asked or in the line-up of the project, under the lock of the project. Tells whether such a link existed.
async fn revoke(state: &AppState, project_id: i64, member_id: i64) -> Result<bool, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    if !projects::lock(&mut transaction, project_id).await? {
        return Ok(false);
    }
    let revoked = sqlx::query("UPDATE project_links SET secret_hash = NULL WHERE project_id = $1 AND member_id = $2 AND (asked OR EXISTS (SELECT 1 FROM line_ups WHERE line_ups.project_id = $1 AND line_ups.member_id = $2))")
        .bind(project_id)
        .bind(member_id)
        .execute(&mut *transaction)
        .await?
        .rows_affected()
        > 0;
    transaction.commit().await?;
    Ok(revoked)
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
async fn stop_asking(
    _: Organizer,
    State(state): State<AppState>,
    Path((id, member_id)): Path<(i64, i64)>,
) -> Response {
    match stop(&state, id, member_id).await {
        Ok(true) => StatusCode::NO_CONTENT.into_response(),
        Ok(false) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Ends the asked state of a member, clears the link and deletes the stored declines, under the lock of the project. Keeps the record of named gatherings. Tells whether the member was asked.
async fn stop(state: &AppState, project_id: i64, member_id: i64) -> Result<bool, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    if !projects::lock(&mut transaction, project_id).await? {
        return Ok(false);
    }
    let stopped = sqlx::query("UPDATE project_links SET asked = false, secret_hash = NULL WHERE project_id = $1 AND member_id = $2 AND asked")
        .bind(project_id)
        .bind(member_id)
        .execute(&mut *transaction)
        .await?
        .rows_affected()
        > 0;
    if stopped {
        sqlx::query("DELETE FROM asked_declines WHERE project_id = $1 AND member_id = $2")
            .bind(project_id)
            .bind(member_id)
            .execute(&mut *transaction)
            .await?;
    }
    transaction.commit().await?;
    Ok(stopped)
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/invitations",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = InvitationRequest,
    responses(
        (status = 201, description = "Members asked for the project with a new link in place of an old one and their mail queued. An asked member gets the mail \"Invite again\", any other member the first mail of the project. Skips members who are inactive or in the line-up, and members taken off by hand at every gathering the mail would name. Without `memberIds` it also skips asked members. The answer counts the invited members of both kinds", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
        (status = 422, description = "No gathering of the project takes responses", body = crate::validation::ValidationErrors),
    )
)]
async fn invite_to_project(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(request): Json<InvitationRequest>,
) -> Response {
    match invite_members(&state, id, request.member_ids.as_deref()).await {
        Ok(Outcome::Invited(count)) => {
            (StatusCode::CREATED, Json(Invited { count })).into_response()
        }
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::NoOpenGathering) => {
            invalid(vec![field_error("project", ErrorCode::NoOpenGathering)])
        }
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

enum Outcome {
    Invited(usize),
    NotFound,
    NoOpenGathering,
}

/// Whether a gathering takes responses: it is not cancelled, has not begun and its deadline has not passed.
fn takes_responses(gathering: &Gathering) -> bool {
    !gathering.cancelled && !gathering.begun && !gathering.deadline_passed
}

/// Asks the chosen active members who are not in the line-up, with a new link and one mail each that names the gatherings of the project that have neither ended nor been cancelled, without those where the member was taken off by hand. An asked member gets the mail "Invite again". Without a choice it asks every active member who is neither asked nor in the line-up. Locks the project, then its gatherings that have not ended, in the order of every writer of a line-up, so a join and a save of the line-up wait until the commit.
async fn invite_members(
    state: &AppState,
    project_id: i64,
    chosen: Option<&[i64]>,
) -> Result<Outcome, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    if !projects::lock(&mut transaction, project_id).await? {
        return Ok(Outcome::NotFound);
    }
    let Some((name, _)) = projects::name_and_description(&mut transaction, project_id).await?
    else {
        return Ok(Outcome::NotFound);
    };
    let mut open = Vec::new();
    for id in gatherings::lock_unended_in_projects(&mut transaction, &[project_id], today).await? {
        if let Some((gathering, revision)) =
            gatherings::find_with_revision(&mut transaction, id, today).await?
            && !gathering.cancelled
        {
            open.push((gathering, revision));
        }
    }
    open.sort_by_key(|(gathering, _)| (gathering.first_day, gathering.id));
    if !open.iter().any(|(gathering, _)| takes_responses(gathering)) {
        return Ok(Outcome::NoOpenGathering);
    }
    let in_line_up: Vec<i64> =
        sqlx::query_scalar("SELECT member_id FROM line_ups WHERE project_id = $1")
            .bind(project_id)
            .fetch_all(&mut *transaction)
            .await?;
    let asked: Vec<i64> =
        sqlx::query_scalar("SELECT member_id FROM project_links WHERE project_id = $1 AND asked")
            .bind(project_id)
            .fetch_all(&mut *transaction)
            .await?;
    let candidates = roster::active_members(&mut transaction)
        .await?
        .into_iter()
        .filter(|member| !in_line_up.contains(&member.id.0))
        .filter(|member| match chosen {
            Some(ids) => ids.contains(&member.id.0),
            None => !asked.contains(&member.id.0),
        });
    let open_ids: Vec<i64> = open.iter().map(|(gathering, _)| gathering.id).collect();
    let taken_off: HashSet<(i64, i64)> = invitations::taken_off_at_any(&mut transaction, &open_ids)
        .await?
        .into_iter()
        .collect();
    let instance = state.mail_instance();
    let mut count = 0;
    for member in candidates {
        let named: Vec<(Gathering, Revision)> = open
            .iter()
            .filter(|(gathering, _)| !taken_off.contains(&(gathering.id, member.id.0)))
            .cloned()
            .collect();
        if named.is_empty() {
            continue;
        }
        let gathering_ids: Vec<i64> = named.iter().map(|(gathering, _)| gathering.id).collect();
        let secret = ask(&mut transaction, project_id, member.id.0).await?;
        record_named(&mut transaction, project_id, member.id.0, &gathering_ids).await?;
        invitations::notified_by_project_mail(&mut transaction, member.id.0, &gathering_ids)
            .await?;
        let link = state.public_url.link(&format!("/project#{secret}"));
        let kind = if asked.contains(&member.id.0) {
            MailKind::Again
        } else {
            MailKind::First
        };
        let mail = project_mail(&member, project_id, &name, &named, &link, &instance, kind);
        mail::enqueue(&mut transaction, &mail).await?;
        count += 1;
    }
    transaction.commit().await?;
    Ok(Outcome::Invited(count))
}

pub async fn reminder_recipients(
    connection: &mut PgConnection,
    project_id: i64,
    today: Date,
) -> Result<Vec<(i64, Vec<(Gathering, Revision)>)>, sqlx::Error> {
    let unended: Vec<i64> = sqlx::query_scalar("SELECT gatherings.id FROM gatherings JOIN gathering_projects ON gathering_projects.gathering_id = gatherings.id WHERE gathering_projects.project_id = $1 AND gatherings.last_day >= $2 ORDER BY gatherings.id")
        .bind(project_id)
        .bind(today)
        .fetch_all(&mut *connection)
        .await?;
    let mut open = Vec::new();
    for id in unended {
        if let Some(found) = gatherings::find_with_revision(connection, id, today).await?
            && takes_responses(&found.0)
        {
            open.push(found);
        }
    }
    open.sort_by_key(|(gathering, _)| (gathering.first_day, gathering.id));
    let open_ids: Vec<i64> = open.iter().map(|(gathering, _)| gathering.id).collect();
    let unanswered: HashSet<(i64, i64)> = sqlx::query_as("SELECT invitations.member_id, invitations.gathering_id FROM invitations JOIN line_ups ON line_ups.project_id = $1 AND line_ups.member_id = invitations.member_id JOIN members ON members.id = invitations.member_id WHERE invitations.gathering_id = ANY($2) AND invitations.taken_out IS NULL AND members.active AND NOT EXISTS (SELECT 1 FROM responses WHERE responses.invitation_id = invitations.id)")
        .bind(project_id)
        .bind(&open_ids)
        .fetch_all(&mut *connection)
        .await?
        .into_iter()
        .collect();
    let mut member_ids: Vec<i64> = unanswered.iter().map(|(member_id, _)| *member_id).collect();
    member_ids.sort_unstable();
    member_ids.dedup();
    Ok(member_ids
        .into_iter()
        .map(|member_id| {
            let named = open
                .iter()
                .filter(|(gathering, _)| unanswered.contains(&(member_id, gathering.id)))
                .cloned()
                .collect();
            (member_id, named)
        })
        .collect())
}

async fn renew_link(
    connection: &mut PgConnection,
    project_id: i64,
    member_id: i64,
) -> Result<String, sqlx::Error> {
    let secret = secret::generate();
    sqlx::query("INSERT INTO project_links (project_id, member_id, secret_hash, asked) VALUES ($1, $2, $3, false) ON CONFLICT (project_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash")
        .bind(project_id)
        .bind(member_id)
        .bind(secret::hash(&secret))
        .execute(connection)
        .await?;
    Ok(secret)
}

#[utoipa::path(
    post,
    path = "/api/projects/{id}/reminders",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = InvitationRequest,
    responses(
        (status = 201, description = "The reminder of the project queued for each active member of the line-up who has no response at one or more gatherings of the project that take responses, with a new link to the project in place of an old one. With `memberIds` only those members among them. The answer counts the queued reminders and is 0 with nobody to remind", body = Invited),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn remind_line_up(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(request): Json<InvitationRequest>,
) -> Response {
    match remind_members(&state, id, request.member_ids.as_deref()).await {
        Ok(Some(count)) => (StatusCode::CREATED, Json(Invited { count })).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

async fn remind_members(
    state: &AppState,
    project_id: i64,
    chosen: Option<&[i64]>,
) -> Result<Option<usize>, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    if !projects::lock(&mut transaction, project_id).await? {
        return Ok(None);
    }
    let Some((name, _)) = projects::name_and_description(&mut transaction, project_id).await?
    else {
        return Ok(None);
    };
    gatherings::lock_unended_in_projects(&mut transaction, &[project_id], today).await?;
    let instance = state.mail_instance();
    let mut count = 0;
    for (member_id, named) in reminder_recipients(&mut transaction, project_id, today).await? {
        if chosen.is_some_and(|ids| !ids.contains(&member_id)) {
            continue;
        }
        let Some(member) = roster::member(&mut transaction, member_id).await? else {
            continue;
        };
        let gathering_ids: Vec<i64> = named.iter().map(|(gathering, _)| gathering.id).collect();
        let secret = renew_link(&mut transaction, project_id, member_id).await?;
        record_named(&mut transaction, project_id, member_id, &gathering_ids).await?;
        invitations::notified_by_project_mail(&mut transaction, member_id, &gathering_ids).await?;
        let link = state.public_url.link(&format!("/project#{secret}"));
        let mail = project_mail(
            &member,
            project_id,
            &name,
            &named,
            &link,
            &instance,
            MailKind::Reminder,
        );
        mail::enqueue(&mut transaction, &mail).await?;
        count += 1;
    }
    transaction.commit().await?;
    Ok(Some(count))
}

/// Which mail of a project goes to a member: the first one, "Invite again" to a member who is asked already, or the reminder of the project to a member of the line-up.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum MailKind {
    First,
    Again,
    Reminder,
}

/// The mail of a project to a member, naming the given gatherings in their order with a calendar file of all of them. Its span runs from the earliest first day to the latest last day of the gatherings. The mail "Invite again" has its own subject, preheader and request and appends the reply sentence of the reminder after the sentence about joining, in its ensemble variant when the instance has an ensemble name. The reminder of the project counts its gatherings in place of the span, names their titles in its preheader and has the reply sentence alone before the button.
fn project_mail(
    member: &MemberView,
    project_id: i64,
    name: &str,
    gatherings: &[(Gathering, Revision)],
    link: &str,
    instance: &mail::Instance,
    kind: MailKind,
) -> Mail {
    let localizer = localization::localizer();
    let language = member.language.as_str();
    let mut args = FluentArgs::new();
    args.set("firstName", member.first_name.clone());
    args.set("name", name.to_owned());
    args.set("count", gatherings.len());
    if kind == MailKind::Reminder {
        args.set("titles", titles(language, gatherings));
    }
    let message = |id: &str| localizer.message(language, id, &args);
    let prefix = match kind {
        MailKind::First => "project-mail",
        MailKind::Again => "project-mail-again",
        MailKind::Reminder => "project-mail-reminder",
    };
    let span = match kind {
        MailKind::Reminder => message("project-mail-reminder-line"),
        MailKind::First | MailKind::Again => format!(
            "{}, {}",
            date_span(language, gatherings),
            message("gatherings-count")
        ),
    };
    let greeting = message("invitation-mail-greeting");
    let request = message(&format!("{prefix}-request"));
    let suffix = if instance.ensemble_name.is_some() {
        "-ensemble"
    } else {
        ""
    };
    let before_link = |key: &str| match kind {
        MailKind::First => message("project-mail-join"),
        MailKind::Again => format!(
            "{} {}",
            message("project-mail-join"),
            message(&format!("{key}{suffix}"))
        ),
        MailKind::Reminder => message(&format!("{key}{suffix}")),
    };
    let join_text = before_link("reminder-mail-reply-link");
    let join_html = before_link("reminder-mail-reply-button");
    let personal = message("invitation-mail-personal");
    let attached = message("project-mail-calendar");
    let mut text = format!(
        "{name}\n{span}\n\n{greeting}\n\n{request}\n\n{join_text}\n\n{link}\n\n{personal}\n\n---\n\n"
    );
    let mut html = format!(
        "{}{}<p style=\"margin: 20px 0 12px;\">{}</p><p style=\"margin: 0 0 20px;\">{}</p><p style=\"margin: 0 0 20px;\">{}</p>{}{}<hr style=\"margin: 24px 0 16px;\">",
        mail::heading(name),
        mail::muted(&span, "6px 0 0"),
        mail::escape_html(&greeting),
        mail::escape_html(&request),
        mail::escape_html(&join_html),
        mail::button(link, &message("invitation-mail-button")),
        mail::muted(&personal, "16px 0 0")
    );
    html.push_str("<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">");
    for (gathering, _) in gatherings {
        let place = localizer.place(language, &gathering.places, gathering.first_day);
        let full_date = localizer.full_date(language, gathering.first_day, gathering.last_day);
        let deadline = deadline_line(gathering, language);
        let mut lines = vec![place.clone(), gathering.title.clone(), full_date.clone()];
        lines.extend(deadline.clone());
        write!(text, "{}\n\n", lines.join("\n")).expect("writing to a string cannot fail");
        write!(
            html,
            "<tr><td style=\"padding: 0 0 16px;\"><p class=\"muted\" style=\"margin: 0; color: {}; font-size: 14px; line-height: 20px; font-family: Georgia, serif; font-style: italic;\">{}</p><p style=\"margin: 2px 0 0; font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">{}</strong></p><p style=\"margin: 2px 0 0;\">{}</p>{}</td></tr>",
            mail::MUTED.0,
            mail::escape_html(&place),
            mail::escape_html(&gathering.title),
            mail::escape_html(&full_date),
            deadline
                .map(|line| mail::muted(&line, "2px 0 0"))
                .unwrap_or_default()
        )
        .expect("writing to a string cannot fail");
    }
    html.push_str("</table>");
    writeln!(text, "{attached}").expect("writing to a string cannot fail");
    html.push_str(&mail::muted(&attached, "0"));
    let (footer_text, footer_html) = mail::legal_footer(&instance.legal_links, language);
    text.push_str(&footer_text);
    html.push_str(&footer_html);
    Mail {
        recipient: member.mail.clone(),
        member_id: Some(member.id.0),
        invitation_id: None,
        project_id: Some(project_id),
        subject: message(&format!("{prefix}-subject")),
        preheader: message(&format!("{prefix}-preheader")),
        text,
        html,
        language: member.language.clone(),
        calendar: Some(calendar::file_of_all(gatherings)),
        ensemble_name: instance.ensemble_name.clone(),
    }
}

fn date_span(language: &str, gatherings: &[(Gathering, Revision)]) -> String {
    let (Some(first_day), Some(last_day)) = (
        gatherings
            .iter()
            .map(|(gathering, _)| gathering.first_day)
            .min(),
        gatherings
            .iter()
            .map(|(gathering, _)| gathering.last_day)
            .max(),
    ) else {
        unreachable!("a mail of a project names at least one gathering");
    };
    localization::localizer().date_span(language, first_day, last_day)
}

fn titles(language: &str, gatherings: &[(Gathering, Revision)]) -> String {
    let localizer = localization::localizer();
    let mut args = FluentArgs::new();
    match gatherings {
        [(only, _)] => only.title.clone(),
        [(first, _), (second, _)] => {
            args.set("first", first.title.clone());
            args.set("second", second.title.clone());
            localizer.message(language, "project-mail-reminder-titles-two", &args)
        }
        [(first, _), others @ ..] => {
            args.set("first", first.title.clone());
            args.set("others", others.len());
            localizer.message(language, "project-mail-reminder-titles-more", &args)
        }
        [] => String::new(),
    }
}

/// The line below a gathering in the mail of a project: that it has begun, that its deadline passed or until when it takes answers. `None` for a gathering without a deadline that has not begun.
fn deadline_line(gathering: &Gathering, language: &str) -> Option<String> {
    let localizer = localization::localizer();
    let mut args = FluentArgs::new();
    if gathering.begun {
        return Some(localizer.message(language, "project-mail-begun", &args));
    }
    if gathering.deadline_passed {
        return Some(localizer.message(language, "project-mail-deadline-passed", &args));
    }
    let day = gathering.last_day_to_answer?;
    args.set("day", localizer.date_span(language, day, day));
    Some(localizer.message(language, "project-mail-deadline", &args))
}

#[deprecated(
    note = "transitional receiver of a Roster event in the old code of Participation, removed by the change that moves Participation"
)]
pub async fn delete_of_member(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM project_links WHERE member_id = $1")
        .bind(member_id)
        .execute(connection)
        .await
        .map(|_| ())
}

#[cfg(test)]
mod tests {
    use time::macros::{date, datetime};

    use super::*;

    fn gathering(id: i64, title: &str, place: &str, days: (Date, Date)) -> (Gathering, Revision) {
        (
            Gathering {
                id,
                title: title.to_owned(),
                places: vec![place.to_owned()],
                description: Some("Bitte Noten mitbringen.".to_owned()),
                first_day: days.0,
                last_day: days.1,
                response_deadline_days: None,
                last_day_to_answer: None,
                deadline_passed: false,
                cancelled: false,
                begun: false,
                ended: false,
                project_ids: vec![1],
                projects: vec![],
                invited: false,
                invitation_count: 0,
            },
            Revision {
                created_at: datetime!(2027-01-10 09:00:00 UTC),
                changed_at: datetime!(2027-01-10 09:00:00 UTC),
                version: 0,
            },
        )
    }

    fn with_deadline(mut named: (Gathering, Revision), day: Date) -> (Gathering, Revision) {
        named.0.response_deadline_days = Some(1);
        named.0.last_day_to_answer = Some(day);
        named
    }

    fn oratorio() -> Vec<(Gathering, Revision)> {
        vec![
            with_deadline(
                gathering(
                    1,
                    "Probenwochenende Frühjahr",
                    "Kloster Drübeck",
                    (date!(2027 - 03 - 12), date!(2027 - 03 - 14)),
                ),
                date!(2027 - 02 - 25),
            ),
            with_deadline(
                gathering(
                    2,
                    "Generalprobe",
                    "St. Sylvestri",
                    (date!(2027 - 12 - 17), date!(2027 - 12 - 17)),
                ),
                date!(2027 - 12 - 01),
            ),
        ]
    }

    fn mehmet(language: &str) -> MemberView {
        MemberView {
            id: roster_application::MemberId(3),
            first_name: "Mehmet".to_owned(),
            last_name: "Yilmaz".to_owned(),
            mail: "mehmet@example.org".to_owned(),
            language: language.to_owned(),
            active: true,
            section: None,
        }
    }

    fn mail_of(language: &str, gatherings: &[(Gathering, Revision)]) -> Mail {
        project_mail(
            &mehmet(language),
            1,
            "Weihnachtsoratorium 2027",
            gatherings,
            "https://adunata.example.org/project#secret",
            &mail::Instance::default(),
            MailKind::First,
        )
    }

    #[test]
    fn english_plain_text_with_two_gatherings() {
        let mail = mail_of("en", &oratorio());
        let lines = [
            "Weihnachtsoratorium 2027",
            "March 12 – December 17, 2027, 2 gatherings",
            "",
            "Hello Mehmet,",
            "",
            "we are asking whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.",
            "",
            "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do.",
            "",
            "https://adunata.example.org/project#secret",
            "",
            "This link is personal. Please do not forward this mail, because it works without a password.",
            "",
            "---",
            "",
            "Kloster Drübeck, March 2027",
            "Probenwochenende Frühjahr",
            "Friday, March 12 to Sunday, March 14, 2027",
            "Answers until the end of February 25, 2027",
            "",
            "St. Sylvestri, December 2027",
            "Generalprobe",
            "Friday, December 17, 2027",
            "Answers until the end of December 1, 2027",
            "",
            "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.",
            "",
        ];
        assert_eq!(mail.text, lines.join("\n"));
        assert_eq!(
            mail.subject,
            "Invitation: Weihnachtsoratorium 2027, 2 gatherings"
        );
        assert_eq!(
            mail.preheader,
            "Will you take part? Tell us for each gathering whether you come."
        );
        assert_eq!(mail.project_id, Some(1));
        assert_eq!(mail.invitation_id, None);
    }

    #[test]
    fn german_texts() {
        let mail = mail_of("de", &oratorio());
        for expected in [
            "wir fragen dich, ob du bei Weihnachtsoratorium 2027 mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.",
            "Sagst du ein Treffen mit Ja oder Vielleicht zu, wirkst du mit. Wirkst du nicht mit, musst du nichts tun.",
            "Antworten bis einschließlich 25. Februar 2027",
            "Die angehängte Datei trägt die Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet.",
        ] {
            assert!(mail.text.contains(expected), "{expected} in {}", mail.text);
            assert!(
                mail.html.contains(&mail::escape_html(expected)),
                "{expected} in {}",
                mail.html
            );
        }
        assert_eq!(
            mail.subject,
            "Einladung: Weihnachtsoratorium 2027, 2 Treffen"
        );
        assert_eq!(
            mail.preheader,
            "Wirkst du mit? Sag uns zu jedem Treffen, ob du kommst."
        );
    }

    #[test]
    fn one_gathering() {
        let one = &oratorio()[..1];
        let english = mail_of("en", one);
        assert_eq!(
            english.subject,
            "Invitation: Weihnachtsoratorium 2027, one gathering"
        );
        assert!(
            english.text.contains("March 12–14, 2027, 1 gathering\n"),
            "{}",
            english.text
        );
        assert!(english.text.contains("The attached file adds the gathering to your calendar. That does not answer the invitation yet.\n"));
        let german = mail_of("de", one);
        assert_eq!(
            german.subject,
            "Einladung: Weihnachtsoratorium 2027, ein Treffen"
        );
        assert!(german.text.contains("Die angehängte Datei trägt das Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet.\n"));
    }

    #[test]
    fn span_ends_at_the_latest_last_day() {
        let mail = mail_of(
            "en",
            &[
                gathering(
                    1,
                    "Chorlager",
                    "Kloster Drübeck",
                    (date!(2027 - 03 - 01), date!(2027 - 03 - 30)),
                ),
                gathering(
                    2,
                    "Konzert",
                    "St. Sylvestri",
                    (date!(2027 - 03 - 10), date!(2027 - 03 - 12)),
                ),
            ],
        );
        assert!(
            mail.text.contains("March 1–30, 2027, 2 gatherings\n"),
            "{}",
            mail.text
        );
    }

    #[test]
    fn span_starts_at_the_earliest_first_day() {
        let mail = mail_of(
            "en",
            &[
                gathering(
                    2,
                    "Konzert",
                    "St. Sylvestri",
                    (date!(2027 - 03 - 10), date!(2027 - 03 - 12)),
                ),
                gathering(
                    1,
                    "Probe",
                    "Gemeindehaus",
                    (date!(2027 - 03 - 01), date!(2027 - 03 - 01)),
                ),
            ],
        );
        assert!(
            mail.text.contains("March 1–12, 2027, 2 gatherings\n"),
            "{}",
            mail.text
        );
    }

    #[test]
    fn order_of_the_html_part() {
        let mail = mail_of("en", &oratorio());
        let parts = [
            "<h1",
            "Weihnachtsoratorium 2027</h1>",
            "March 12 – December 17, 2027, 2 gatherings",
            "Hello Mehmet,",
            "we are asking whether you take part",
            "If you answer Yes or Maybe",
            "href=\"https://adunata.example.org/project#secret\"",
            "Answer now",
            "This link is personal.",
            "<hr style=\"margin: 24px 0 16px;\">",
            "Kloster Drübeck, March 2027",
            "font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">Probenwochenende Frühjahr</strong>",
            "Friday, March 12 to Sunday, March 14, 2027",
            "Answers until the end of February 25, 2027",
            "font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">Generalprobe</strong>",
            "The attached file adds the gatherings to your calendar.",
        ];
        let mut from = 0;
        for part in parts {
            let found = mail.html[from..]
                .find(part)
                .unwrap_or_else(|| panic!("{part} after {from} in {}", mail.html));
            from += found + part.len();
        }
        assert_eq!(mail.html.matches("<h1").count(), 1);
        assert_eq!(mail.html.matches("font-weight: 700").count(), 1);
        for absent in ["<h2", "<h3", "Bitte Noten", "strip"] {
            assert!(!mail.html.contains(absent), "{absent}");
            assert!(!mail.text.contains(absent), "{absent}");
        }
        for absent in ["tentative", "Tentative"] {
            assert!(!mail.html.contains(absent) && !mail.text.contains(absent));
        }
    }

    #[test]
    fn lines_of_the_deadline() {
        let mut gatherings = oratorio();
        gatherings[0].0.deadline_passed = true;
        gatherings[1].0.response_deadline_days = None;
        gatherings[1].0.last_day_to_answer = None;
        let mut begun = gathering(
            3,
            "Konzert",
            "St. Sylvestri",
            (date!(2027 - 12 - 18), date!(2027 - 12 - 19)),
        );
        begun.0.begun = true;
        begun = with_deadline(begun, date!(2027 - 12 - 01));
        gatherings.push(begun);
        let mail = mail_of("en", &gatherings);
        for part in [&mail.text, &mail.html] {
            assert!(part.contains("The deadline has passed."), "{part}");
            assert!(part.contains("The gathering has begun."), "{part}");
            assert!(!part.contains("Answers until"), "{part}");
        }
        assert!(
            mail.text
                .contains("Generalprobe\nFriday, December 17, 2027\n\n"),
            "{}",
            mail.text
        );
        let german = mail_of("de", &gatherings);
        assert!(german.text.contains("Die Frist ist abgelaufen."));
        assert!(german.text.contains("Das Treffen hat begonnen."));
    }

    #[test]
    fn calendar_file_holds_every_gathering() {
        let gatherings = oratorio();
        let mail = mail_of("en", &gatherings);
        assert_eq!(mail.calendar, Some(calendar::file_of_all(&gatherings)));
    }

    fn again_of(
        language: &str,
        gatherings: &[(Gathering, Revision)],
        ensemble_name: Option<&str>,
    ) -> Mail {
        project_mail(
            &mehmet(language),
            1,
            "Weihnachtsoratorium 2027",
            gatherings,
            "https://adunata.example.org/project#secret",
            &mail::Instance {
                ensemble_name: ensemble_name.map(str::to_owned),
                ..mail::Instance::default()
            },
            MailKind::Again,
        )
    }

    #[test]
    fn invite_again_subjects() {
        let one = &oratorio()[..1];
        for (language, gatherings, subject) in [
            (
                "en",
                &oratorio()[..],
                "Once more: Weihnachtsoratorium 2027, 2 gatherings",
            ),
            (
                "de",
                &oratorio()[..],
                "Noch einmal: Weihnachtsoratorium 2027, 2 Treffen",
            ),
            (
                "en",
                one,
                "Once more: Weihnachtsoratorium 2027, one gathering",
            ),
            (
                "de",
                one,
                "Noch einmal: Weihnachtsoratorium 2027, ein Treffen",
            ),
        ] {
            assert_eq!(again_of(language, gatherings, None).subject, subject);
        }
    }

    #[test]
    fn invite_again_html_with_the_name_of_the_ensemble() {
        let mail = again_of("en", &oratorio(), Some("Kammerchor"));
        assert_eq!(
            mail.preheader,
            "We are asking once more whether you take part."
        );
        let parts = [
            "<h1",
            "Weihnachtsoratorium 2027</h1>",
            "Hello Mehmet,",
            "we are asking once more whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.",
            "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button. A reply to this mail does not arrive.",
            "href=\"https://adunata.example.org/project#secret\"",
            "Answer now",
            "This link is personal.",
            "<hr style=\"margin: 24px 0 16px;\">",
            "Probenwochenende Frühjahr",
            "Generalprobe",
            "The attached file adds the gatherings to your calendar.",
        ];
        let mut from = 0;
        for part in parts {
            let found = mail.html[from..]
                .find(part)
                .unwrap_or_else(|| panic!("{part} after {from} in {}", mail.html));
            from += found + part.len();
        }
        assert_eq!(mail.html.matches("<h1").count(), 1);
        for absent in ["Bitte Noten", "tentative", "through the link"] {
            assert!(!mail.html.contains(absent), "{absent}");
        }
        assert!(
            mail.text
                .contains("Answer through the link. A reply to this mail does not arrive.")
        );
        assert_eq!(mail.calendar, Some(calendar::file_of_all(&oratorio())));
    }

    #[test]
    fn invite_again_german_plain_text_without_the_name_of_the_ensemble() {
        let mail = again_of("de", &oratorio(), None);
        let english = again_of("en", &oratorio(), None);
        assert!(english.text.contains("there is nothing to do. Answer through the link. A reply to this mail does not reach Adunata.\n"), "{}", english.text);
        assert!(
            mail.text.contains("wir fragen dich noch einmal, ob du bei Weihnachtsoratorium 2027 mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.\n"),
            "{}",
            mail.text
        );
        let localizer = localization::localizer();
        let args = FluentArgs::new();
        let join = format!(
            "{} {}\n\nhttps://adunata.example.org/project#secret\n",
            localizer.message("de", "project-mail-join", &args),
            localizer.message("de", "reminder-mail-reply-link", &args)
        );
        assert!(mail.text.contains(&join), "{}", mail.text);
        assert!(mail.text.contains("\n---\n"));
        assert!(!mail.text.contains(&mail.preheader));
    }

    fn reminder_of(
        language: &str,
        gatherings: &[(Gathering, Revision)],
        ensemble_name: Option<&str>,
    ) -> Mail {
        project_mail(
            &mehmet(language),
            1,
            "Weihnachtsoratorium 2027",
            gatherings,
            "https://adunata.example.org/project#secret",
            &mail::Instance {
                ensemble_name: ensemble_name.map(str::to_owned),
                ..mail::Instance::default()
            },
            MailKind::Reminder,
        )
    }

    fn three_gatherings() -> Vec<(Gathering, Revision)> {
        let mut gatherings = oratorio();
        gatherings.push(gathering(
            3,
            "Konzert",
            "St. Sylvestri",
            (date!(2027 - 12 - 18), date!(2027 - 12 - 18)),
        ));
        gatherings
    }

    #[test]
    fn reminder_subjects_and_preheaders() {
        let all = three_gatherings();
        for (language, count, subject, preheader) in [
            (
                "en",
                1,
                "Your gatherings in Weihnachtsoratorium 2027: one open",
                "Tell us whether you come to Probenwochenende Frühjahr.",
            ),
            (
                "en",
                2,
                "Your gatherings in Weihnachtsoratorium 2027: 2 open",
                "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe.",
            ),
            (
                "en",
                3,
                "Your gatherings in Weihnachtsoratorium 2027: 3 open",
                "Tell us whether you come to Probenwochenende Frühjahr and 2 more gatherings.",
            ),
            (
                "de",
                1,
                "Deine Treffen in Weihnachtsoratorium 2027: eines offen",
                "Sag uns zu Probenwochenende Frühjahr, ob du kommst.",
            ),
            (
                "de",
                2,
                "Deine Treffen in Weihnachtsoratorium 2027: 2 offen",
                "Sag uns zu Probenwochenende Frühjahr und Generalprobe, ob du kommst.",
            ),
            (
                "de",
                3,
                "Deine Treffen in Weihnachtsoratorium 2027: 3 offen",
                "Sag uns zu Probenwochenende Frühjahr und 2 weiteren Treffen, ob du kommst.",
            ),
        ] {
            let mail = reminder_of(language, &all[..count], None);
            assert_eq!(mail.subject, subject);
            assert_eq!(mail.preheader, preheader);
            assert!(!mail.text.contains(preheader), "{}", mail.text);
        }
    }

    #[test]
    fn reminder_english_plain_text_with_one_gathering() {
        let mail = reminder_of("en", &oratorio()[1..], None);
        let lines = [
            "Weihnachtsoratorium 2027",
            "one open gathering",
            "",
            "Hello Mehmet,",
            "",
            "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.",
            "",
            "Answer through the link. A reply to this mail does not reach Adunata.",
            "",
            "https://adunata.example.org/project#secret",
            "",
            "This link is personal. Please do not forward this mail, because it works without a password.",
            "",
            "---",
            "",
            "St. Sylvestri, December 2027",
            "Generalprobe",
            "Friday, December 17, 2027",
            "Answers until the end of December 1, 2027",
            "",
            "The attached file adds the gathering to your calendar. That does not answer the invitation yet.",
            "",
        ];
        assert_eq!(mail.text, lines.join("\n"));
        assert!(
            mail.html
                .contains("Answer with the button. A reply to this mail does not reach Adunata.")
        );
        assert_eq!(mail.calendar, Some(calendar::file_of_all(&oratorio()[1..])));
    }

    #[test]
    fn reminder_html_with_the_name_of_the_ensemble() {
        let mail = reminder_of("en", &oratorio(), Some("Kammerchor"));
        let parts = [
            "<h1",
            "Weihnachtsoratorium 2027</h1>",
            "2 open gatherings",
            "Hello Mehmet,",
            "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.",
            "Answer with the button. A reply to this mail does not arrive.",
            "href=\"https://adunata.example.org/project#secret\"",
            "Answer now",
            "This link is personal.",
            "<hr style=\"margin: 24px 0 16px;\">",
            "font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">Probenwochenende Frühjahr</strong>",
            "font-size: 18px; line-height: 24px;\"><strong style=\"font-weight: 600;\">Generalprobe</strong>",
            "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.",
        ];
        let mut from = 0;
        for part in parts {
            let found = mail.html[from..]
                .find(part)
                .unwrap_or_else(|| panic!("{part} after {from} in {}", mail.html));
            from += found + part.len();
        }
        assert_eq!(mail.html.matches("<h1").count(), 1);
        assert!(
            mail.text
                .contains("Answer through the link. A reply to this mail does not arrive.\n")
        );
    }

    #[test]
    fn reminder_leaves_out_description_span_and_earlier_asking() {
        for language in ["en", "de"] {
            for ensemble_name in [None, Some("Kammerchor")] {
                let mail = reminder_of(language, &oratorio(), ensemble_name);
                for absent in [
                    "Bitte Noten",
                    "tentative",
                    "Tentative",
                    "vorläufig",
                    "again",
                    "noch einmal",
                    "no answer",
                    "keine Antwort",
                    "join the line-up",
                    "wirkst du mit.",
                ] {
                    assert!(!mail.html.contains(absent), "{absent} in {}", mail.html);
                    assert!(!mail.text.contains(absent), "{absent} in {}", mail.text);
                }
            }
        }
    }

    #[test]
    fn reminder_german_texts() {
        let one = reminder_of("de", &oratorio()[1..], Some("Kammerchor"));
        for expected in [
            "Weihnachtsoratorium 2027\nein offenes Treffen\n\nHallo Mehmet,\n\ndu wirkst bei Weihnachtsoratorium 2027 mit. Sag uns zu den Treffen unten, ob du kommst.\n\nAntworte über den Link. Eine Antwort auf diese Mail kommt nicht an.\n\nhttps://adunata.example.org/project#secret\n",
            "St. Sylvestri, Dezember 2027\nGeneralprobe\nFreitag, 17. Dezember 2027\nAntworten bis einschließlich 1. Dezember 2027\n",
        ] {
            assert!(one.text.contains(expected), "{expected} in {}", one.text);
        }
        assert_eq!(one.ensemble_name.as_deref(), Some("Kammerchor"));
        let two = reminder_of("de", &oratorio(), None);
        assert!(two.text.contains("\n2 offene Treffen\n"), "{}", two.text);
    }
}

#[cfg(test)]
pub mod testing {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tower::ServiceExt;

    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{FreshDatabase, fresh_database};
    use crate::invitations::testing::{gathering, member};
    use crate::secret;

    /// Creates the link of a member to a project and returns its secret. A newer link replaces the older. The member is asked unless the member is in the line-up.
    pub async fn create(pool: &PgPool, project_id: i64, member_id: i64) -> String {
        let secret = secret::generate();
        sqlx::query("INSERT INTO project_links (project_id, member_id, secret_hash, asked) VALUES ($1, $2, $3, NOT EXISTS (SELECT 1 FROM line_ups WHERE project_id = $1 AND member_id = $2)) ON CONFLICT (project_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, asked = EXCLUDED.asked")
            .bind(project_id)
            .bind(member_id)
            .bind(secret::hash(&secret))
            .execute(pool)
            .await
            .unwrap();
        secret
    }

    /// Revokes the link of a member to a project without a mail.
    pub async fn revoke(pool: &PgPool, project_id: i64, member_id: i64) {
        sqlx::query(
            "UPDATE project_links SET secret_hash = NULL WHERE project_id = $1 AND member_id = $2",
        )
        .bind(project_id)
        .bind(member_id)
        .execute(pool)
        .await
        .unwrap();
    }

    pub struct Instance {
        _database: FreshDatabase,
        pub pool: PgPool,
        pub cookie: String,
    }

    pub async fn instance() -> Instance {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        Instance {
            _database: database,
            pool,
            cookie,
        }
    }

    /// Status, body as JSON and body as text of a response.
    pub struct Answer {
        pub status: StatusCode,
        pub json: Value,
        pub text: String,
    }

    impl Instance {
        pub async fn request(&self, request: Request<Body>) -> Answer {
            let response = api::router(api::testing::state(self.pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            let status = response.status();
            let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
            let text = String::from_utf8_lossy(&bytes).into_owned();
            Answer {
                status,
                json: serde_json::from_slice(&bytes).unwrap_or(Value::Null),
                text,
            }
        }

        /// Sends a request with a secret in `Authorization: Bearer` and no session.
        pub async fn with_secret(
            &self,
            method: &str,
            path: &str,
            secret: &str,
            body: &Value,
        ) -> Answer {
            self.request(
                Request::builder()
                    .method(method)
                    .uri(path)
                    .header(header::AUTHORIZATION, format!("Bearer {secret}"))
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(body.to_string()))
                    .unwrap(),
            )
            .await
        }

        pub async fn as_organizer(&self, method: &str, path: &str, body: &Value) -> Answer {
            self.request(
                Request::builder()
                    .method(method)
                    .uri(path)
                    .header(header::COOKIE, &self.cookie)
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(body.to_string()))
                    .unwrap(),
            )
            .await
        }

        pub async fn page(&self, secret: &str) -> Answer {
            self.with_secret("GET", "/api/project", secret, &Value::Null)
                .await
        }

        pub async fn answer(&self, secret: &str, gathering: i64, body: &Value) -> Answer {
            self.with_secret(
                "PUT",
                &format!("/api/project/gatherings/{gathering}/response"),
                secret,
                body,
            )
            .await
        }

        pub async fn project(&self, name: &str) -> i64 {
            sqlx::query_scalar("INSERT INTO projects (name) VALUES ($1) RETURNING id")
                .bind(name)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn gathering_in(&self, project: i64, first: i32, last: i32) -> i64 {
            let id = gathering(&self.pool, "Probe", first, last).await;
            self.join(id, project).await;
            id
        }

        pub async fn join(&self, gathering: i64, project: i64) {
            sqlx::query(
                "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
            )
            .bind(gathering)
            .bind(project)
            .execute(&self.pool)
            .await
            .unwrap();
        }

        pub async fn member(&self, first_name: &str) -> i64 {
            member(&self.pool, first_name, "de").await
        }

        pub async fn add(&self, project: i64, members: &[i64]) {
            let added = self
                .as_organizer(
                    "POST",
                    &format!("/api/projects/{project}/line-up"),
                    &json!({ "memberIds": members }),
                )
                .await;
            assert_eq!(added.status, StatusCode::CREATED, "{}", added.text);
        }

        /// Makes the member active through the form of the member.
        pub async fn activate(&self, member_id: i64) {
            let members = self.as_organizer("GET", "/api/members", &Value::Null).await;
            let mut member = members
                .json
                .as_array()
                .unwrap()
                .iter()
                .find(|member| member["id"] == member_id)
                .unwrap()
                .clone();
            member["active"] = json!(true);
            let changed = self
                .as_organizer("PUT", &format!("/api/members/{member_id}"), &member)
                .await;
            assert_eq!(changed.status, StatusCode::OK, "{}", changed.text);
        }

        pub async fn execute(&self, statement: &str, id: i64) {
            sqlx::query(sqlx::AssertSqlSafe(statement.to_owned()))
                .bind(id)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        pub async fn mails(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM mail_outbox")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn asked(&self, project: i64, member: i64) -> bool {
            sqlx::query_scalar(
                "SELECT asked FROM project_links WHERE project_id = $1 AND member_id = $2",
            )
            .bind(project)
            .bind(member)
            .fetch_one(&self.pool)
            .await
            .unwrap()
        }

        pub async fn link_state(&self, project: i64, member: i64) -> Value {
            let entry = self
                .as_organizer(
                    "GET",
                    &format!("/api/projects/{project}/line-up/{member}"),
                    &Value::Null,
                )
                .await;
            entry.json["link"]["state"].clone()
        }

        pub async fn line_up(&self, project: i64) -> Vec<i64> {
            sqlx::query_scalar(
                "SELECT member_id FROM line_ups WHERE project_id = $1 ORDER BY member_id",
            )
            .bind(project)
            .fetch_all(&self.pool)
            .await
            .unwrap()
        }

        /// The invitation of a member at a gathering with whether it is notified, whether its link is active and its status, if any.
        pub async fn standing(
            &self,
            gathering: i64,
            member: i64,
        ) -> Option<(bool, bool, Option<String>)> {
            sqlx::query_as("SELECT invitations.notified, invitations.secret_hash IS NOT NULL, responses.status FROM invitations LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = $1 AND invitations.member_id = $2")
                .bind(gathering)
                .bind(member)
                .fetch_optional(&self.pool)
                .await
                .unwrap()
        }

        pub async fn declines(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM asked_declines")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        /// Gives the invitation of a member at a gathering a link with a known secret and returns it.
        pub async fn invitation_link(&self, gathering: i64, member: i64) -> String {
            let secret = secret::generate();
            sqlx::query("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, $3, true) ON CONFLICT (gathering_id, member_id) DO UPDATE SET secret_hash = $3, notified = true")
                .bind(gathering)
                .bind(member)
                .bind(secret::hash(&secret))
                .execute(&self.pool)
                .await
                .unwrap();
            secret
        }

        pub async fn titled_in(&self, project: i64, title: &str, first: i32, last: i32) -> i64 {
            let id = gathering(&self.pool, title, first, last).await;
            self.join(id, project).await;
            id
        }

        pub async fn invite(&self, project: i64, members: &[i64]) -> Answer {
            self.as_organizer(
                "POST",
                &format!("/api/projects/{project}/invitations"),
                &json!({ "memberIds": members }),
            )
            .await
        }

        /// Subject, plain text, HTML part, calendar file and project of each mail in the outbox, in the order they were queued.
        pub async fn outbox(&self) -> Vec<Queued> {
            sqlx::query_as("SELECT member_id, subject, text_body, html_body, calendar, project_id FROM mail_outbox ORDER BY id")
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }

        pub async fn respond(&self, secret: &str, body: &Value) {
            let answer = self
                .with_secret("PUT", "/api/invitation/response", secret, body)
                .await;
            assert_eq!(answer.status, StatusCode::OK, "{}", answer.text);
        }

        /// The form of a gathering as it is stored, with the given projects ticked.
        pub async fn form(&self, gathering: i64, projects: &[i64]) -> Value {
            let stored = self
                .as_organizer("GET", &format!("/api/gatherings/{gathering}"), &Value::Null)
                .await
                .json;
            json!({
                "title": stored["title"],
                "places": stored["places"],
                "description": stored["description"],
                "firstDay": stored["firstDay"],
                "lastDay": stored["lastDay"],
                "responseDeadlineDays": stored["responseDeadlineDays"],
                "projectIds": projects,
            })
        }

        pub async fn stored_projects(&self, gathering: i64) -> Value {
            let stored = self
                .as_organizer("GET", &format!("/api/gatherings/{gathering}"), &Value::Null)
                .await;
            assert_eq!(stored.status, StatusCode::OK, "{}", stored.text);
            stored.json["projectIds"].clone()
        }

        pub async fn check(&self, gathering: i64, projects: &[i64]) -> Answer {
            let days: Option<(time::Date, time::Date)> =
                sqlx::query_as("SELECT first_day, last_day FROM gatherings WHERE id = $1")
                    .bind(gathering)
                    .fetch_optional(&self.pool)
                    .await
                    .unwrap();
            let (first_day, last_day) =
                days.unwrap_or((api::testing::day(0), api::testing::day(0)));
            self.check_on(gathering, projects, first_day, last_day)
                .await
        }

        pub async fn check_on(
            &self,
            gathering: i64,
            projects: &[i64],
            first_day: time::Date,
            last_day: time::Date,
        ) -> Answer {
            self.as_organizer(
                "POST",
                &format!("/api/gatherings/{gathering}/join-check"),
                &json!({ "projectIds": projects, "firstDay": first_day.to_string(), "lastDay": last_day.to_string() }),
            )
            .await
        }

        /// Saves the form with the given projects ticked and the confirmation of a check just before, as the step "Check the change" does.
        pub async fn join_from_step(&self, gathering: i64, projects: &[i64]) -> Answer {
            let check = self.check(gathering, projects).await;
            assert_eq!(check.status, StatusCode::OK, "{}", check.text);
            let mut form = self.form(gathering, projects).await;
            form["joinConfirmation"] = check.json["confirmation"].clone();
            self.as_organizer("PUT", &format!("/api/gatherings/{gathering}"), &form)
                .await
        }

        pub async fn decline_comment(
            &self,
            project: i64,
            member: i64,
            gathering: i64,
        ) -> Option<String> {
            sqlx::query_scalar("SELECT comment FROM asked_declines WHERE project_id = $1 AND member_id = $2 AND gathering_id = $3")
                .bind(project)
                .bind(member)
                .bind(gathering)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn has_link_row(&self, project: i64, member: i64) -> bool {
            sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM project_links WHERE project_id = $1 AND member_id = $2)")
                .bind(project)
                .bind(member)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        pub async fn remind(&self, project: i64, body: &Value) -> Answer {
            self.as_organizer("POST", &format!("/api/projects/{project}/reminders"), body)
                .await
        }

        pub async fn take_out(&self, gathering: i64, member: i64) {
            sqlx::query("UPDATE invitations SET taken_out = 'gathering' WHERE gathering_id = $1 AND member_id = $2")
                .bind(gathering)
                .bind(member)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        pub async fn remindable(&self, project: i64) -> Vec<(i64, bool)> {
            let line_up = self
                .as_organizer(
                    "GET",
                    &format!("/api/projects/{project}/line-up"),
                    &Value::Null,
                )
                .await;
            assert_eq!(line_up.status, StatusCode::OK, "{}", line_up.text);
            line_up
                .json
                .as_array()
                .unwrap()
                .iter()
                .map(|member| {
                    (
                        member["memberId"].as_i64().unwrap(),
                        member["remindable"].as_bool().unwrap(),
                    )
                })
                .collect()
        }

        pub async fn set_deadline(&self, gathering: i64, days: i32) {
            sqlx::query("UPDATE gatherings SET response_deadline_days = $2 WHERE id = $1")
                .bind(gathering)
                .bind(days)
                .execute(&self.pool)
                .await
                .unwrap();
        }
    }

    #[derive(sqlx::FromRow)]
    pub struct Queued {
        pub member_id: i64,
        pub subject: String,
        pub text_body: String,
        pub html_body: String,
        pub calendar: Option<String>,
        pub project_id: Option<i64>,
    }

    impl Queued {
        /// The secret of the link to the project that the mail carries.
        pub fn secret(&self) -> String {
            let start = self.text_body.find("/project#").unwrap() + "/project#".len();
            self.text_body[start..start + 64].to_owned()
        }
    }

    pub fn yes() -> Value {
        json!({ "status": "accepted", "beds": "none", "car": "none" })
    }

    pub fn maybe() -> Value {
        json!({ "status": "tentative", "beds": "none", "car": "none" })
    }

    pub fn no(comment: &str) -> Value {
        json!({ "status": "declined", "comment": comment })
    }
}

#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use super::testing::{Instance, create, instance, maybe, no, revoke, yes};
    use crate::api;
    use crate::database::testing::until_requests_wait;
    use crate::invitations::testing::gathering;
    use crate::secret;

    fn old_links(check: &Value) -> Vec<(i64, bool)> {
        check["projects"]
            .as_array()
            .unwrap()
            .iter()
            .map(|project| {
                (
                    project["id"].as_i64().unwrap(),
                    project["oldLink"].as_bool().unwrap(),
                )
            })
            .collect()
    }

    fn ids(page: &Value) -> Vec<i64> {
        page["gatherings"]
            .as_array()
            .unwrap()
            .iter()
            .map(|gathering| gathering["id"].as_i64().unwrap())
            .collect()
    }

    #[tokio::test]
    async fn only_the_hash_is_stored_and_the_asked_member_stands_nowhere() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(secret.len(), 64);
        assert!(
            secret
                .chars()
                .all(|character| character.is_ascii_hexdigit())
        );
        let stored: Vec<u8> = sqlx::query_scalar("SELECT secret_hash FROM project_links")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(stored, secret::hash(&secret));
        let dump: String =
            sqlx::query_scalar("SELECT row_to_json(project_links)::text FROM project_links")
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert!(!dump.contains(&secret), "{dump}");
        assert!(instance.asked(project, clara).await);
        assert_eq!(instance.standing(first, clara).await, None);
        assert_eq!(instance.standing(second, clara).await, None);
        assert_eq!(instance.line_up(project).await, Vec::<i64>::new());
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn member_of_the_line_up_is_not_asked() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        assert!(!instance.asked(project, ben).await);
        assert_eq!(instance.line_up(project).await, vec![ben]);
        assert_eq!(instance.page(&secret).await.json["inLineUp"], true);
    }

    #[tokio::test]
    async fn newer_link_replaces_the_older() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let older = create(&instance.pool, project, clara).await;
        let newer = create(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&older).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&newer).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn asked_member_sees_every_gathering_and_no_other_member() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let gatherings = [
            instance.gathering_in(project, 9, 10).await,
            instance.gathering_in(project, 5, 6).await,
            instance.gathering_in(project, -6, -5).await,
        ];
        instance.join(gatherings[1], passion).await;
        let ben = instance.member("Benedikt").await;
        instance.add(project, &[ben]).await;
        let benedikt = instance.invitation_link(gatherings[1], ben).await;
        let accepted = instance
            .with_secret("PUT", "/api/invitation/response", &benedikt, &yes())
            .await;
        assert_eq!(accepted.status, StatusCode::OK);
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(
            ids(&page.json),
            vec![gatherings[2], gatherings[1], gatherings[0]]
        );
        assert_eq!(page.json["name"], "Weihnachtsoratorium");
        assert_eq!(page.json["firstName"], "Clara");
        assert_eq!(page.json["inLineUp"], false);
        assert_eq!(
            page.json["gatherings"][1]["otherProjects"],
            json!(["Passion"])
        );
        assert_eq!(page.json["gatherings"][0]["state"], "ended");
        for gathering in page.json["gatherings"].as_array().unwrap() {
            assert_eq!(gathering["attendees"], Value::Null);
        }
        for leak in [
            "Benedikt",
            "Root",
            "count",
            "invited",
            "pending",
            "declined\":",
        ] {
            assert!(!page.text.contains(leak), "{leak} in {}", page.text);
        }
    }

    #[tokio::test]
    async fn member_of_the_line_up_sees_own_gatherings_and_who_comes() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let third = instance.gathering_in(project, 12, 13).await;
        let clara = instance.member("Clara").await;
        let anna = instance.member("Anna").await;
        instance.add(project, &[clara, anna]).await;
        instance
            .execute(
                &format!("DELETE FROM invitations WHERE member_id = {clara} AND gathering_id = $1"),
                third,
            )
            .await;
        let anna_link = instance.invitation_link(first, anna).await;
        let accepted = instance
            .with_secret(
                "PUT",
                "/api/invitation/response",
                &anna_link,
                &json!({ "status": "accepted", "beds": "none", "car": "drive", "freeSeats": 4, "comment": "Bringe Kuchen" }),
            )
            .await;
        assert_eq!(accepted.status, StatusCode::OK);
        let secret = create(&instance.pool, project, clara).await;
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(ids(&page.json), vec![first, second]);
        assert_eq!(page.json["inLineUp"], true);
        let attendees = &page.json["gatherings"][0]["attendees"];
        assert_eq!(
            attendees["coming"],
            json!([{ "name": "Anna Tester", "status": "accepted" }])
        );
        let text = attendees.to_string();
        for leak in ["Kuchen", "drive", "freeSeats", "beds", "arrival", "ride"] {
            assert!(!text.contains(leak), "{leak} in {text}");
        }
        assert_eq!(
            instance.answer(&secret, third, &yes()).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn gathering_taken_out_is_closed_to_the_link_of_the_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let voice_test = instance.gathering_in(project, 5, 6).await;
        let rehearsal = instance.gathering_in(project, 7, 8).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        sqlx::query("UPDATE invitations SET taken_out = 'gathering' WHERE gathering_id = $1")
            .bind(voice_test)
            .execute(&instance.pool)
            .await
            .unwrap();
        let secret = create(&instance.pool, project, clara).await;
        let page = instance.page(&secret).await;
        assert_eq!(ids(&page.json), vec![rehearsal]);
        for path in [
            format!("/api/project/gatherings/{voice_test}/response"),
            format!("/api/project/gatherings/{voice_test}/calendar"),
        ] {
            let method = if path.ends_with("response") {
                "PUT"
            } else {
                "GET"
            };
            let answer = instance.with_secret(method, &path, &secret, &yes()).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{path}");
        }
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn asked_member_who_left_the_line_up_joins_again() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let voice_test = instance.gathering_in(project, 5, 6).await;
        let rehearsal = instance.gathering_in(project, 7, 8).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let invitation: i64 = sqlx::query_scalar(
            "SELECT id FROM invitations WHERE gathering_id = $1 AND member_id = $2",
        )
        .bind(voice_test)
        .bind(clara)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        for (path, body) in [
            (
                format!("/api/gatherings/{voice_test}/line-up"),
                json!({ "takeOff": [invitation] }),
            ),
            (
                format!("/api/projects/{project}/line-up"),
                json!({ "removedMemberIds": [clara] }),
            ),
        ] {
            let answer = instance.as_organizer("POST", &path, &body).await;
            assert!(answer.status.is_success(), "{path}");
        }
        let secret = create(&instance.pool, project, clara).await;
        assert!(instance.asked(project, clara).await);
        assert_eq!(ids(&instance.page(&secret).await.json), vec![rehearsal]);
        let refused = instance.answer(&secret, voice_test, &no("")).await;
        assert_eq!(refused.status, StatusCode::NOT_FOUND);
        sqlx::query(
            "INSERT INTO asked_declines (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
        )
        .bind(project)
        .bind(clara)
        .bind(voice_test)
        .execute(&instance.pool)
        .await
        .unwrap();
        let answered = instance.answer(&secret, rehearsal, &yes()).await;
        assert_eq!(answered.status, StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance.standing(voice_test, clara).await,
            Some((false, false, None))
        );
        let marks: Vec<(i64, Option<String>)> = sqlx::query_as("SELECT gathering_id, taken_out FROM invitations WHERE member_id = $1 ORDER BY gathering_id")
            .bind(clara)
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(
            marks,
            vec![
                (voice_test, Some("gathering".to_owned())),
                (rehearsal, None)
            ]
        );
    }

    #[tokio::test]
    async fn secrets_of_one_kind_fail_on_the_routes_of_the_other() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let gathering_secret = instance.invitation_link(probe, clara).await;
        let project_secret = create(&instance.pool, project, clara).await;
        for (method, path) in [
            ("GET", "/api/invitation".to_owned()),
            ("PUT", "/api/invitation/response".to_owned()),
            ("GET", "/api/invitation/calendar".to_owned()),
        ] {
            let answer = instance
                .with_secret(method, &path, &project_secret, &yes())
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
        for (method, path) in [
            ("GET", "/api/project".to_owned()),
            ("PUT", format!("/api/project/gatherings/{probe}/response")),
            ("GET", format!("/api/project/gatherings/{probe}/calendar")),
        ] {
            let answer = instance
                .with_secret(method, &path, &gathering_secret, &yes())
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
        assert_eq!(
            instance.standing(probe, clara).await,
            Some((true, true, None))
        );
        let advent = gathering(&instance.pool, "Adventssingen", 7, 8).await;
        let clara_secret = instance.invitation_link(advent, clara).await;
        let ben = instance.member("Ben").await;
        let ben_secret = instance.invitation_link(advent, ben).await;
        instance.respond(&ben_secret, &yes()).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        for secret in [&clara_secret, &ben_secret] {
            let page = instance
                .with_secret("GET", "/api/invitation", secret, &Value::Null)
                .await;
            assert_eq!(page.status, StatusCode::OK);
            assert_eq!(instance.page(secret).await.status, StatusCode::NOT_FOUND);
        }
    }

    #[tokio::test]
    async fn link_expires_after_the_last_day_of_the_last_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        let cancelled = instance.gathering_in(project, -3, 0).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance.gathering_in(project, -9, -8).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 3, last_day = CURRENT_DATE - 2 WHERE id = $1",
                cancelled,
            )
            .await;
        for path in [
            "/api/project".to_owned(),
            format!("/api/project/gatherings/{cancelled}/calendar"),
        ] {
            let answer = instance
                .with_secret("GET", &path, &secret, &Value::Null)
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{path}");
        }
        assert_eq!(
            instance.answer(&secret, cancelled, &no("")).await.status,
            StatusCode::NOT_FOUND
        );
        instance.gathering_in(project, 30, 31).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn state_of_the_link_follows_the_rule_that_refuses_it() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let mia = instance.member("Mia").await;
        let secret = create(&instance.pool, project, mia).await;
        assert_eq!(instance.link_state(project, mia).await, json!("active"));
        let last = instance.gathering_in(project, -1, 0).await;
        assert_eq!(instance.link_state(project, mia).await, json!("active"));
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 2, last_day = CURRENT_DATE - 1 WHERE id = $1",
                last,
            )
            .await;
        assert_eq!(instance.link_state(project, mia).await, json!("expired"));
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        let cancelled = instance.gathering_in(project, 0, 1).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 8, last_day = CURRENT_DATE - 7 WHERE id = $1",
                last,
            )
            .await;
        assert_eq!(instance.link_state(project, mia).await, json!("active"));
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 2, last_day = CURRENT_DATE - 1 WHERE id = $1",
                cancelled,
            )
            .await;
        revoke(&instance.pool, project, mia).await;
        assert_eq!(instance.link_state(project, mia).await, json!("revoked"));
    }

    #[tokio::test]
    async fn line_up_tells_whose_link_works() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 30, 31).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        instance.add(project, &[ben, clara, dora]).await;
        create(&instance.pool, project, ben).await;
        revoke(&instance.pool, project, ben).await;
        create(&instance.pool, project, clara).await;
        let line_up = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up"),
                &Value::Null,
            )
            .await;
        assert_eq!(line_up.status, StatusCode::OK, "{}", line_up.text);
        let flags: Vec<(Value, Value)> = line_up
            .json
            .as_array()
            .unwrap()
            .iter()
            .map(|member| (member["firstName"].clone(), member["linkActive"].clone()))
            .collect();
        assert_eq!(
            flags,
            vec![
                (json!("Ben"), json!(false)),
                (json!("Clara"), json!(true)),
                (json!("Dora"), json!(false)),
            ]
        );
    }

    #[tokio::test]
    async fn line_up_tells_that_an_expired_link_stopped_working() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 30, 31).await;
        let eva = instance.member("Eva").await;
        instance.add(project, &[eva]).await;
        create(&instance.pool, project, eva).await;
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 2, last_day = CURRENT_DATE - 1 WHERE id = $1",
                probe,
            )
            .await;
        let line_up = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up"),
                &Value::Null,
            )
            .await;
        assert_eq!(line_up.status, StatusCode::OK, "{}", line_up.text);
        assert_eq!(line_up.json[0]["linkActive"], json!(false));
        assert_eq!(instance.link_state(project, eva).await, json!("expired"));
    }

    #[tokio::test]
    async fn revoked_link_and_deleted_project_keep_the_links_to_gatherings() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.mails().await, 0);
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let gathering_secret = instance.invitation_link(probe, ben).await;
        let project_secret = create(&instance.pool, project, ben).await;
        assert_eq!(instance.page(&project_secret).await.status, StatusCode::OK);
        let deleted = instance
            .as_organizer("DELETE", &format!("/api/projects/{project}"), &Value::Null)
            .await;
        assert_eq!(deleted.status, StatusCode::NO_CONTENT);
        assert_eq!(
            instance.page(&project_secret).await.status,
            StatusCode::NOT_FOUND
        );
        let opened = instance
            .with_secret("GET", "/api/invitation", &gathering_secret, &Value::Null)
            .await;
        assert_eq!(opened.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn member_neither_asked_nor_in_the_line_up() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let gathering_secret = instance.invitation_link(probe, ben).await;
        let secret = create(&instance.pool, project, ben).await;
        instance
            .execute("DELETE FROM line_ups WHERE project_id = $1", project)
            .await;
        for (method, path) in [
            ("GET", "/api/project".to_owned()),
            ("PUT", format!("/api/project/gatherings/{probe}/response")),
            ("GET", format!("/api/project/gatherings/{probe}/calendar")),
        ] {
            let answer = instance.with_secret(method, &path, &secret, &yes()).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
        let opened = instance
            .with_secret("GET", "/api/invitation", &gathering_secret, &Value::Null)
            .await;
        assert_eq!(opened.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn deactivated_member_keeps_the_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", clara)
            .await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn calendar_file_of_one_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let declined = instance.gathering_in(project, 9, 10).await;
        let elsewhere = gathering(&instance.pool, "Konzert", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.answer(&secret, declined, &no("")).await.status,
            StatusCode::OK
        );
        let file = instance
            .with_secret(
                "GET",
                &format!("/api/project/gatherings/{probe}/calendar"),
                &secret,
                &Value::Null,
            )
            .await;
        assert_eq!(file.status, StatusCode::OK);
        assert!(file.text.starts_with("BEGIN:VCALENDAR"), "{}", file.text);
        let page = instance.page(&secret).await;
        assert_eq!(page.json["gatherings"][0]["calendar"], true);
        assert_eq!(page.json["gatherings"][1]["calendar"], false);
        for gathering in [declined, elsewhere] {
            let refused = instance
                .with_secret(
                    "GET",
                    &format!("/api/project/gatherings/{gathering}/calendar"),
                    &secret,
                    &Value::Null,
                )
                .await;
            assert_eq!(refused.status, StatusCode::NOT_FOUND);
        }
    }

    #[tokio::test]
    async fn answer_of_a_member_of_the_line_up_is_the_same_response_everywhere() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        assert_eq!(
            instance.standing(probe, clara).await,
            Some((false, false, None))
        );
        let gathering_secret = instance.invitation_link(probe, clara).await;
        instance
            .execute(
                "UPDATE invitations SET notified = false WHERE gathering_id = $1",
                probe,
            )
            .await;
        let secret = create(&instance.pool, project, clara).await;
        let saved = instance.answer(&secret, probe, &yes()).await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(saved.json["status"], "accepted");
        let overview = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{probe}/overview"),
                &Value::Null,
            )
            .await;
        let row = &overview.json["rows"][0];
        assert_eq!(
            (
                row["firstName"].clone(),
                row["status"].clone(),
                row["car"].clone(),
                row["notified"].clone(),
                row["linkActive"].clone()
            ),
            (
                json!("Clara"),
                json!("accepted"),
                json!("none"),
                json!(true),
                json!(true)
            )
        );
        let csv = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{probe}/overview.csv"),
                &Value::Null,
            )
            .await;
        assert!(csv.text.contains("Tester,Clara,,Accepted,"), "{}", csv.text);
        let opened = instance
            .with_secret("GET", "/api/invitation", &gathering_secret, &Value::Null)
            .await;
        assert_eq!(opened.json["response"]["status"], "accepted");
        assert_eq!(opened.json["response"]["car"], "none");
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn declining_every_gathering_keeps_the_member_in_the_line_up() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let secret = create(&instance.pool, project, clara).await;
        for gathering in [first, second] {
            assert_eq!(
                instance.answer(&secret, gathering, &no("")).await.status,
                StatusCode::OK
            );
        }
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(instance.page(&secret).await.json["inLineUp"], true);
    }

    #[tokio::test]
    async fn decline_keeps_the_member_asked() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        let saved = instance
            .answer(&secret, first, &no(" Bin im Urlaub "))
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert!(instance.asked(project, clara).await);
        assert_eq!(instance.standing(first, clara).await, None);
        assert_eq!(instance.standing(second, clara).await, None);
        let page = instance.page(&secret).await;
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        assert_eq!(
            page.json["gatherings"][0]["response"]["comment"],
            "Bin im Urlaub"
        );
        assert_eq!(page.json["gatherings"][1]["response"], Value::Null);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn decline_at_a_gathering_of_two_projects_goes_to_the_invitation() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let shared = instance.gathering_in(passion, 5, 6).await;
        instance.join(shared, oratorio).await;
        let clara = instance.member("Clara").await;
        instance.add(passion, &[clara]).await;
        let secret = create(&instance.pool, oratorio, clara).await;
        assert_eq!(
            instance.answer(&secret, shared, &no("")).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.declines().await, 0);
        assert!(instance.asked(oratorio, clara).await);
        let overview = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{shared}/overview"),
                &Value::Null,
            )
            .await;
        assert_eq!(overview.json["rows"][0]["status"], "declined");
        assert_eq!(overview.json["rows"][0]["notified"], true);
        let page = instance.page(&secret).await;
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
    }

    #[tokio::test]
    async fn answers_after_the_deadline() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        instance.set_deadline(probe, 7).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let asked = create(&instance.pool, project, clara).await;
        let member = create(&instance.pool, project, ben).await;
        let deadline_passed =
            json!({ "errors": [{ "field": "gathering", "code": "deadlinePassed" }] });
        let refused = instance.answer(&asked, probe, &no("")).await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(refused.json, deadline_passed);
        assert_eq!(instance.declines().await, 0);
        let refused = instance.answer(&member, probe, &yes()).await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(refused.json, deadline_passed);
        assert_eq!(
            instance.answer(&member, probe, &no("")).await.status,
            StatusCode::OK
        );
        let invalid = instance
            .answer(
                &member,
                probe,
                &json!({ "status": "declined", "comment": "x".repeat(2001) }),
            )
            .await;
        assert_eq!(
            invalid.json,
            json!({ "errors": [{ "field": "comment", "code": "tooLong" }] })
        );
    }

    #[tokio::test]
    async fn nul_in_the_comment_of_a_decline() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let asked = create(&instance.pool, project, clara).await;
        let refused = instance.answer(&asked, probe, &no("Ur\u{0}laub")).await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            refused.json,
            json!({ "errors": [{ "field": "comment", "code": "invalid" }] })
        );
        assert_eq!(instance.declines().await, 0);
    }

    #[tokio::test]
    async fn gathering_the_link_does_not_open() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let elsewhere = gathering(&instance.pool, "Konzert", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, elsewhere, &yes()).await.status,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            instance.answer(&secret, 999_999, &yes()).await.status,
            StatusCode::NOT_FOUND
        );
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn no_secret_reaches_the_log() {
        let logs = crate::test_logs::captured_logs();
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert!(
            !logs.text().contains(&secret),
            "no log line may contain the secret"
        );
    }

    #[tokio::test]
    async fn decline_first_then_yes() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let third = instance.gathering_in(project, 12, 13).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, first, &no("Urlaub")).await.status,
            StatusCode::OK
        );
        let joined = instance.answer(&secret, second, &yes()).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert!(!instance.asked(project, clara).await);
        assert_eq!(instance.declines().await, 0);
        assert_eq!(
            instance.standing(first, clara).await,
            Some((true, true, Some("declined".to_owned())))
        );
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(
            instance.standing(third, clara).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, 0);
        let page = instance.page(&secret).await;
        assert_eq!(page.json["inLineUp"], true);
        assert_eq!(page.json["gatherings"][0]["response"]["comment"], "Urlaub");
    }

    #[tokio::test]
    async fn decline_at_a_gathering_cancelled_meanwhile() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, first, &no("")).await.status,
            StatusCode::OK
        );
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                first,
            )
            .await;
        assert_eq!(
            instance.answer(&secret, second, &maybe()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.standing(first, clara).await, None);
        assert_eq!(instance.declines().await, 0);
    }

    #[tokio::test]
    async fn two_cards_at_once() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        let accepted = yes();
        let (one, other) = tokio::join!(
            instance.answer(&secret, first, &accepted),
            instance.answer(&secret, second, &accepted)
        );
        assert_eq!((one.status, other.status), (StatusCode::OK, StatusCode::OK));
        assert_eq!(instance.line_up(project).await, vec![clara]);
        for gathering in [first, second] {
            assert_eq!(
                instance.standing(gathering, clara).await,
                Some((true, true, Some("accepted".to_owned())))
            );
        }
    }

    #[tokio::test]
    async fn yes_at_a_gathering_of_two_projects() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let shared = instance.gathering_in(passion, 5, 6).await;
        instance.join(shared, oratorio).await;
        let clara = instance.member("Clara").await;
        instance.add(passion, &[clara]).await;
        let secret = create(&instance.pool, oratorio, clara).await;
        assert_eq!(
            instance.answer(&secret, shared, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.standing(shared, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(instance.line_up(oratorio).await, vec![clara]);
        assert!(!instance.asked(oratorio, clara).await);
    }

    #[tokio::test]
    async fn inactive_asked_member_stands_only_where_it_answered() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let third = instance.gathering_in(project, 12, 13).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", clara)
            .await;
        assert_eq!(
            instance.answer(&secret, first, &no("")).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.answer(&secret, second, &maybe()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance.standing(first, clara).await,
            Some((true, true, Some("declined".to_owned())))
        );
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, Some("tentative".to_owned())))
        );
        assert_eq!(instance.standing(third, clara).await, None);
        assert_eq!(ids(&instance.page(&secret).await.json), vec![first, second]);
    }

    #[tokio::test]
    async fn asked_member_added_by_hand() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, first, &no("")).await.status,
            StatusCode::OK
        );
        instance.add(project, &[clara]).await;
        assert!(!instance.asked(project, clara).await);
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(page.json["inLineUp"], true);
        assert_eq!(ids(&page.json), vec![first, second]);
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        assert_eq!(page.json["gatherings"][1]["response"], Value::Null);
        assert_eq!(
            instance.standing(second, clara).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn answer_through_the_link_notifies() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        let overview = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{probe}/overview"),
                &Value::Null,
            )
            .await;
        let row = &overview.json["rows"][0];
        assert_eq!(
            (
                row["status"].clone(),
                row["notified"].clone(),
                row["linkActive"].clone()
            ),
            (json!("accepted"), json!(true), json!(true))
        );
        assert_eq!(instance.mails().await, 0);
        let cancelled = instance
            .as_organizer(
                "POST",
                &format!("/api/gatherings/{probe}/cancellation"),
                &Value::Null,
            )
            .await;
        assert_eq!(cancelled.status, StatusCode::NO_CONTENT);
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM mail_outbox")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(recipients, vec!["Clara@example.org"]);
    }

    #[tokio::test]
    async fn answer_waits_for_a_cancellation_in_progress() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        let mut cancelling = instance.pool.begin().await.unwrap();
        crate::gatherings::cancel(&mut cancelling, probe, api::testing::day(0))
            .await
            .unwrap()
            .unwrap();
        let accepted = yes();
        let (answered, ()) = tokio::join!(instance.answer(&secret, probe, &accepted), async {
            until_requests_wait(&instance.pool, 1).await;
            cancelling.commit().await.unwrap();
        });
        assert_eq!(answered.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            answered.json,
            json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
        );
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
    }

    #[tokio::test]
    async fn decline_of_an_asked_member_waits_for_a_cancellation_in_progress() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, project, clara).await;
        let mut cancelling = instance.pool.begin().await.unwrap();
        crate::gatherings::cancel(&mut cancelling, probe, api::testing::day(0))
            .await
            .unwrap()
            .unwrap();
        let declined = no("");
        let (answered, ()) = tokio::join!(instance.answer(&secret, probe, &declined), async {
            until_requests_wait(&instance.pool, 1).await;
            cancelling.commit().await.unwrap();
        });
        assert_eq!(
            answered.json,
            json!({ "errors": [{ "field": "gathering", "code": "cancelled" }] })
        );
        assert_eq!(instance.declines().await, 0);
    }

    #[tokio::test]
    async fn decline_stays_visible_when_another_project_places_the_member() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let shared = instance.gathering_in(oratorio, 5, 6).await;
        instance.join(shared, passion).await;
        let clara = instance.member("Clara").await;
        let secret = create(&instance.pool, oratorio, clara).await;
        assert_eq!(
            instance.answer(&secret, shared, &no("Urlaub")).await.status,
            StatusCode::OK
        );
        instance.add(passion, &[clara]).await;
        assert_eq!(
            instance.standing(shared, clara).await,
            Some((false, false, None))
        );
        let page = instance.page(&secret).await;
        assert_eq!(page.json["inLineUp"], false);
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        assert_eq!(page.json["gatherings"][0]["response"]["comment"], "Urlaub");
    }

    #[tokio::test]
    async fn cancellation_waits_for_an_answer_in_progress() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        let mut holding = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM invitations WHERE gathering_id = $1 FOR UPDATE")
            .bind(probe)
            .execute(&mut *holding)
            .await
            .unwrap();
        let accepted = yes();
        let cancellation = format!("/api/gatherings/{probe}/cancellation");
        let (answered, cancelled, ()) = tokio::join!(
            instance.answer(&secret, probe, &accepted),
            async {
                until_requests_wait(&instance.pool, 1).await;
                instance
                    .as_organizer("POST", &cancellation, &Value::Null)
                    .await
            },
            async {
                until_requests_wait(&instance.pool, 2).await;
                holding.commit().await.unwrap();
            }
        );
        assert_eq!(answered.status, StatusCode::OK, "{}", answered.text);
        assert_eq!(cancelled.status, StatusCode::NO_CONTENT);
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM mail_outbox")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(recipients, vec!["Ben@example.org"]);
    }

    #[tokio::test]
    async fn answer_keeps_a_revoked_link_revoked() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        instance.invitation_link(probe, ben).await;
        instance
            .execute(
                "UPDATE invitations SET secret_hash = NULL, notified = true WHERE gathering_id = $1",
                probe,
            )
            .await;
        let secret = create(&instance.pool, project, ben).await;
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((true, false, Some("accepted".to_owned())))
        );
    }

    #[tokio::test]
    async fn deleting_the_project_removes_asked_members_declines_and_links() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let asked = create(&instance.pool, project, clara).await;
        create(&instance.pool, project, ben).await;
        assert_eq!(
            instance.answer(&asked, first, &no("")).await.status,
            StatusCode::OK
        );
        let deleted = instance
            .as_organizer("DELETE", &format!("/api/projects/{project}"), &Value::Null)
            .await;
        assert_eq!(deleted.status, StatusCode::NO_CONTENT);
        let links: i64 = sqlx::query_scalar("SELECT count(*) FROM project_links")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!((links, instance.declines().await), (0, 0));
        assert_eq!(
            instance.standing(first, ben).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(second, ben).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn second_press_invites_again() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        let invited = instance.invite(project, &[mia, ben]).await;
        assert_eq!(invited.status, StatusCode::CREATED, "{}", invited.text);
        assert_eq!(invited.json, json!({ "count": 2 }));
        let first_mails = instance.outbox().await;
        assert_eq!(first_mails.len(), 2);
        let again = instance.invite(project, &[mia, ben]).await;
        assert_eq!(again.json, json!({ "count": 2 }));
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 4);
        for queued in &outbox[..2] {
            assert!(
                queued.subject.starts_with("Einladung:"),
                "{}",
                queued.subject
            );
            assert_eq!(
                instance.page(&queued.secret()).await.status,
                StatusCode::NOT_FOUND
            );
        }
        for queued in &outbox[2..] {
            assert!(
                queued.subject.starts_with("Noch einmal:"),
                "{}",
                queued.subject
            );
            assert_eq!(queued.project_id, Some(project));
            assert_eq!(instance.page(&queued.secret()).await.status, StatusCode::OK);
        }
        for member in [mia, ben] {
            assert!(instance.asked(project, member).await);
            for gathering in [first, second] {
                assert_eq!(instance.standing(gathering, member).await, None);
            }
        }
        assert_eq!(instance.line_up(project).await, Vec::<i64>::new());
    }

    #[tokio::test]
    async fn one_send_with_both_kinds() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[ben]).await;
        let invited = instance.invite(project, &[ben, mia, ben]).await;
        assert_eq!(invited.json, json!({ "count": 2 }));
        let outbox = instance.outbox().await;
        let subjects = |member: i64| -> Vec<&str> {
            outbox[1..]
                .iter()
                .filter(|queued| queued.member_id == member)
                .map(|queued| queued.subject.as_str())
                .collect()
        };
        assert_eq!(subjects(ben), vec!["Noch einmal: Passion, ein Treffen"]);
        assert_eq!(subjects(mia), vec!["Einladung: Passion, ein Treffen"]);
        assert!(instance.asked(project, mia).await);
    }

    #[tokio::test]
    async fn send_without_a_choice_skips_asked_members() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.invite(project, &[ben]).await;
        let mia = instance.member("Mia").await;
        let invited = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/invitations"),
                &json!({}),
            )
            .await;
        assert_eq!(invited.status, StatusCode::CREATED, "{}", invited.text);
        let later: Vec<i64> = instance.outbox().await[1..]
            .iter()
            .map(|queued| queued.member_id)
            .collect();
        assert!(later.contains(&mia));
        assert!(!later.contains(&ben));
    }

    #[tokio::test]
    async fn asked_member_gets_no_reminder_of_a_gathering_of_the_project() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let reminded = instance
            .as_organizer(
                "POST",
                &format!("/api/gatherings/{probe}/reminders"),
                &Value::Null,
            )
            .await;
        assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
        let to_mia = instance
            .outbox()
            .await
            .iter()
            .filter(|queued| queued.member_id == mia)
            .count();
        assert_eq!(to_mia, 1);
    }

    #[tokio::test]
    async fn revoking_keeps_the_member_asked_with_the_declines() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        let revoked = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/members/{mia}/revocation"),
                &Value::Null,
            )
            .await;
        assert_eq!(revoked.status, StatusCode::NO_CONTENT, "{}", revoked.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(instance.asked(project, mia).await);
        assert_eq!(instance.declines().await, 1);
        assert_eq!(instance.mails().await, 1);
    }

    #[tokio::test]
    async fn revoking_keeps_a_member_in_the_line_up() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &yes()).await;
        let revoked = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/members/{clara}/revocation"),
                &Value::Null,
            )
            .await;
        assert_eq!(revoked.status, StatusCode::NO_CONTENT);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance.standing(probe, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
    }

    #[tokio::test]
    async fn stopping_ends_the_asked_state_and_deletes_the_declines() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        let stopped = instance
            .as_organizer(
                "DELETE",
                &format!("/api/projects/{project}/asked/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(stopped.status, StatusCode::NO_CONTENT, "{}", stopped.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(!instance.asked(project, mia).await);
        assert_eq!(instance.declines().await, 0);
        assert_eq!(instance.mails().await, 1);
        let named: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM project_mail_gatherings WHERE project_id = $1 AND member_id = $2",
        )
        .bind(project)
        .bind(mia)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(named, 1);
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.json, json!([]));
        instance.invite(project, &[mia]).await;
        let first_mail = &instance.outbox().await[1];
        assert!(
            first_mail.subject.starts_with("Einladung:"),
            "{}",
            first_mail.subject
        );
        assert_eq!(
            instance.page(&first_mail.secret()).await.status,
            StatusCode::OK
        );
        assert!(instance.asked(project, mia).await);
    }

    #[tokio::test]
    async fn routes_of_one_link_refuse_what_they_do_not_apply_to() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &yes()).await;
        let mia = instance.member("Mia").await;
        for (method, path) in [
            ("DELETE", format!("/api/projects/{project}/asked/{clara}")),
            ("DELETE", format!("/api/projects/{project}/asked/{mia}")),
            ("DELETE", format!("/api/projects/999999/asked/{clara}")),
            (
                "POST",
                format!("/api/projects/{project}/members/{mia}/revocation"),
            ),
            (
                "POST",
                format!("/api/projects/999999/members/{clara}/revocation"),
            ),
        ] {
            let answer = instance.as_organizer(method, &path, &Value::Null).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
        for (method, path) in [
            ("DELETE", format!("/api/projects/{project}/asked/{clara}")),
            (
                "POST",
                format!("/api/projects/{project}/members/{clara}/revocation"),
            ),
        ] {
            let answer = instance
                .request(
                    Request::builder()
                        .method(method)
                        .uri(&path)
                        .body(Body::empty())
                        .unwrap(),
                )
                .await;
            assert_eq!(answer.status, StatusCode::UNAUTHORIZED, "{method} {path}");
        }
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        assert_eq!(instance.mails().await, 1);
    }

    #[tokio::test]
    async fn taking_out_ends_the_link_also_after_adding_again() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &yes()).await;
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert_eq!(removed.status, StatusCode::CREATED, "{}", removed.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(!instance.asked(project, clara).await);
        instance.add(project, &[clara]).await;
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(!instance.asked(project, clara).await);
        assert_eq!(instance.mails().await, 1);
        let removed_again = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert_eq!(removed_again.status, StatusCode::CREATED);
        instance.invite(project, &[clara]).await;
        let new_mail = &instance.outbox().await[1];
        assert_eq!(
            instance.page(&new_mail.secret()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn taking_out_an_asked_member_ends_the_asked_state() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.add(project, &[mia]).await;
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [mia] }),
            )
            .await;
        assert_eq!(removed.status, StatusCode::CREATED);
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert!(!instance.asked(project, mia).await);
    }

    #[tokio::test]
    async fn asked_members_listed() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        instance.invite(project, &[mia, ben]).await;
        let secret = instance
            .outbox()
            .await
            .into_iter()
            .find(|queued| queued.member_id == mia)
            .unwrap()
            .secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        sqlx::query("UPDATE mail_outbox SET failed_at = now(), recipient = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL WHERE member_id = $1")
            .bind(ben)
            .execute(&instance.pool)
            .await
            .unwrap();
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.status, StatusCode::OK);
        assert_eq!(
            asked.json,
            json!([
                { "memberId": ben, "firstName": "Ben", "lastName": "Tester", "active": true, "declineCount": 0, "mail": "failed" },
                { "memberId": mia, "firstName": "Mia", "lastName": "Tester", "active": true, "declineCount": 1, "mail": "waiting" },
            ])
        );
    }

    #[tokio::test]
    async fn entry_of_an_asked_member() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.titled_in(project, "Stimmprobe", 5, 6).await;
        instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        let entry = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(entry.status, StatusCode::OK, "{}", entry.text);
        assert_eq!(entry.json["asked"], json!(true));
        assert_eq!(entry.json["active"], json!(true));
        assert_eq!(
            entry.json["link"],
            json!({ "state": "active", "mail": "waiting" })
        );
        assert_eq!(entry.json["gatherings"], json!([]));
        let declines = entry.json["declines"].as_array().unwrap();
        assert_eq!(declines.len(), 1);
        assert_eq!(declines[0]["gatheringId"], json!(probe));
        assert_eq!(declines[0]["title"], json!("Stimmprobe"));
        assert_eq!(declines[0]["comment"], json!("Urlaub"));
        assert!(declines[0]["firstDay"].is_string() && declines[0]["lastDay"].is_string());
    }

    #[tokio::test]
    async fn decline_at_a_gathering_that_left_the_project_is_not_shown() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        instance.gathering_in(project, 9, 10).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        instance.answer(&secret, probe, &no("Urlaub")).await;
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.json[0]["declineCount"], json!(1));
        let entry = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(entry.json["declines"].as_array().unwrap().len(), 1);
        sqlx::query("DELETE FROM gathering_projects WHERE gathering_id = $1")
            .bind(probe)
            .execute(&instance.pool)
            .await
            .unwrap();
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.json[0]["declineCount"], json!(0));
        let entry = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(entry.json["declines"], json!([]));
    }

    #[tokio::test]
    async fn entry_of_a_member_of_the_line_up() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let path = format!("/api/projects/{project}/line-up/{ben}");
        let entry = instance.as_organizer("GET", &path, &Value::Null).await;
        assert_eq!(entry.status, StatusCode::OK, "{}", entry.text);
        assert_eq!(entry.json["asked"], json!(false));
        assert_eq!(entry.json["link"], Value::Null);
        assert_eq!(entry.json["declines"], json!([]));
        assert_eq!(entry.json["gatherings"].as_array().unwrap().len(), 1);
        let mia = instance.member("Mia").await;
        let neither = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/line-up/{mia}"),
                &Value::Null,
            )
            .await;
        assert_eq!(neither.status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn unknown_project() {
        let instance = instance().await;
        let mia = instance.member("Mia").await;
        assert_eq!(
            instance.invite(999_999, &[mia]).await.status,
            StatusCode::NOT_FOUND
        );
        let asked = instance
            .as_organizer("GET", "/api/projects/999999/asked", &Value::Null)
            .await;
        assert_eq!(asked.status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn refused_without_a_gathering_that_takes_responses() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let cancelled = instance.gathering_in(project, 5, 6).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance.gathering_in(project, -1, 1).await;
        let late = instance.gathering_in(project, 5, 6).await;
        instance.set_deadline(late, 7).await;
        let mia = instance.member("Mia").await;
        let refused = instance.invite(project, &[mia]).await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            refused.json,
            json!({ "errors": [{ "field": "project", "code": "noOpenGathering" }] })
        );
        let links: i64 = sqlx::query_scalar("SELECT count(*) FROM project_links")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!((links, instance.mails().await), (0, 0));
    }

    #[tokio::test]
    async fn members_skipped() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let inactive = instance.member("Tom").await;
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", inactive)
            .await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let mia = instance.member("Mia").await;
        let invited = instance.invite(project, &[inactive, clara, mia]).await;
        assert_eq!(invited.json, json!({ "count": 1 }));
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        assert_eq!(outbox[0].member_id, mia);
        assert!(instance.asked(project, mia).await);
        assert_eq!(instance.line_up(project).await, vec![clara]);
    }

    #[tokio::test]
    async fn every_eligible_member_without_ids() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let mia = instance.member("Mia").await;
        let invited = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/invitations"),
                &json!({}),
            )
            .await;
        assert_eq!(invited.json, json!({ "count": 2 }));
        assert!(instance.asked(project, mia).await);
    }

    #[tokio::test]
    async fn second_mail_after_leaving_the_line_up_replaces_the_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let first = instance.outbox().await[0].secret();
        assert_eq!(
            instance.answer(&first, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![clara]);
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert!(removed.status.is_success());
        let again = instance.invite(project, &[clara]).await;
        assert_eq!(again.json, json!({ "count": 1 }));
        assert!(instance.asked(project, clara).await);
        let second = instance.outbox().await[1].secret();
        assert_ne!(first, second);
        assert_eq!(instance.page(&first).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&second).await.status, StatusCode::OK);
        assert!(instance.outbox().await[1].text_body.contains("Probe"));
    }

    #[tokio::test]
    async fn mail_names_the_gatherings_that_have_neither_ended_nor_been_cancelled() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Vorjahr", -9, -8).await;
        let cancelled = instance.titled_in(project, "Abgesagt", 3, 4).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        let concert = instance.titled_in(project, "Konzert", 12, 12).await;
        let begun = instance.titled_in(project, "Laufend", -1, 1).await;
        let rehearsal = instance.titled_in(project, "Probe", 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let mail = &instance.outbox().await[0];
        let positions: Vec<usize> = ["Laufend", "Probe", "Konzert"]
            .iter()
            .map(|title| mail.text_body.find(&format!("\n{title}\n")).unwrap())
            .collect();
        assert!(positions.is_sorted(), "{}", mail.text_body);
        for absent in ["Vorjahr", "Abgesagt"] {
            assert!(!mail.text_body.contains(absent), "{absent}");
        }
        assert!(
            mail.text_body.contains("\nLaufend\n")
                && mail.text_body.contains("Das Treffen hat begonnen.")
        );
        assert!(mail.subject.ends_with("3 Treffen"), "{}", mail.subject);
        let calendar = mail.calendar.as_deref().unwrap();
        assert_eq!(calendar.matches("BEGIN:VEVENT").count(), 3);
        let mut connection = instance.pool.acquire().await.unwrap();
        let mut named = Vec::new();
        for id in [begun, rehearsal, concert] {
            named.push(
                crate::gatherings::find_with_revision(&mut connection, id, api::testing::day(0))
                    .await
                    .unwrap()
                    .unwrap(),
            );
        }
        assert_eq!(calendar, crate::calendar::file_of_all(&named));
        for (gathering, revision) in &named {
            let single = crate::calendar::file(gathering, revision);
            for line in single
                .lines()
                .filter(|line| line.starts_with("UID:") || line.starts_with("SEQUENCE:"))
            {
                assert!(calendar.contains(line), "{line}");
            }
        }
        assert!(
            mail.html_body
                .contains("<div style=\"display:none; mso-hide:all;\">Wirkst du mit? Sag uns zu jedem Treffen, ob du kommst.</div>"),
            "{}",
            mail.html_body
        );
        assert!(!mail.text_body.contains("Wirkst du mit?"));
        let recorded: Vec<i64> = sqlx::query_scalar(
            "SELECT gathering_id FROM project_mail_gatherings ORDER BY gathering_id",
        )
        .fetch_all(&instance.pool)
        .await
        .unwrap();
        let mut expected = vec![begun, rehearsal, concert];
        expected.sort_unstable();
        assert_eq!(recorded, expected);
    }

    #[tokio::test]
    async fn gathering_taken_off_by_hand_is_not_named() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let voice_test = instance.titled_in(project, "Stimmprobe", 5, 6).await;
        let rehearsal = instance.titled_in(project, "Probe", 7, 8).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let invitation: i64 = sqlx::query_scalar(
            "SELECT id FROM invitations WHERE gathering_id = $1 AND member_id = $2",
        )
        .bind(voice_test)
        .bind(clara)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        for (path, body) in [
            (
                format!("/api/gatherings/{voice_test}/line-up"),
                json!({ "takeOff": [invitation] }),
            ),
            (
                format!("/api/projects/{project}/line-up"),
                json!({ "removedMemberIds": [clara] }),
            ),
        ] {
            let answer = instance.as_organizer("POST", &path, &body).await;
            assert!(answer.status.is_success(), "{path}");
        }
        assert_eq!(
            instance.invite(project, &[clara]).await.json,
            json!({ "count": 1 })
        );
        let mail = &instance.outbox().await[0];
        assert!(mail.text_body.contains("\nProbe\n"));
        assert!(!mail.text_body.contains("Stimmprobe"));
        assert!(mail.subject.ends_with("ein Treffen"), "{}", mail.subject);
        assert_eq!(
            instance.standing(voice_test, clara).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(rehearsal, clara).await,
            Some((false, false, None))
        );
        let secret = mail.secret();
        assert_eq!(
            instance.answer(&secret, rehearsal, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.standing(voice_test, clara).await,
            Some((false, false, None))
        );
    }

    #[tokio::test]
    async fn member_taken_off_every_gathering_is_skipped() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let voice_test = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        instance
            .execute(
                "UPDATE invitations SET taken_out = 'gathering' WHERE gathering_id = $1",
                voice_test,
            )
            .await;
        instance
            .execute("DELETE FROM line_ups WHERE project_id = $1", project)
            .await;
        assert_eq!(
            instance.invite(project, &[clara]).await.json,
            json!({ "count": 0 })
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn join_after_the_mail() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let rehearsal = instance.titled_in(project, "Probe", 5, 6).await;
        let concert = instance.titled_in(project, "Konzert", 9, 10).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        let secret = instance.outbox().await[0].secret();
        let dress = instance.titled_in(project, "Generalprobe", 8, 8).await;
        assert_eq!(
            instance.answer(&secret, rehearsal, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![mia]);
        assert_eq!(
            instance.standing(rehearsal, mia).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
        assert_eq!(
            instance.standing(dress, mia).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, 1);
        let overview = instance
            .as_organizer(
                "GET",
                &format!("/api/gatherings/{concert}/overview"),
                &Value::Null,
            )
            .await;
        let row = &overview.json["rows"][0];
        assert_eq!(
            (row["notified"].clone(), row["linkActive"].clone()),
            (json!(true), json!(true))
        );
    }

    #[tokio::test]
    async fn added_by_hand_after_the_mail() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(project, "Konzert", 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        instance.add(project, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
        assert_eq!(instance.mails().await, 1);
    }

    #[tokio::test]
    async fn decline_first_then_yes_after_a_mail() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let third = instance.gathering_in(project, 12, 13).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        assert_eq!(
            instance.answer(&secret, first, &no("")).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.answer(&secret, second, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(
            instance.standing(first, clara).await,
            Some((true, true, Some("declined".to_owned())))
        );
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(
            instance.standing(third, clara).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn invitation_through_another_project_is_notified_by_the_mail() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let mia = instance.member("Mia").await;
        instance.add(passion, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.invite(oratorio, &[mia]).await.json,
            json!({ "count": 1 })
        );
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn mail_of_another_project_notifies_a_later_invitation() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let mia = instance.member("Mia").await;
        assert_eq!(
            instance.invite(oratorio, &[mia]).await.status,
            StatusCode::CREATED
        );
        instance.add(passion, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn line_up_save_counts_nobody_whom_a_mail_notified_everywhere() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let concert = instance.titled_in(project, "Konzert", 5, 6).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        assert_eq!(
            instance.invite(project, &[mia, ben]).await.status,
            StatusCode::CREATED
        );
        let saved = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [mia, ben] }),
            )
            .await;
        assert_eq!(saved.status, StatusCode::CREATED, "{}", saved.text);
        assert_eq!(saved.json, json!({ "count": 0, "removed": 0 }));
        for gathering in [rehearsal, concert] {
            for member in [mia, ben] {
                assert_eq!(
                    instance.standing(gathering, member).await,
                    Some((true, true, None))
                );
            }
        }
    }

    #[tokio::test]
    async fn line_up_save_counts_a_member_whom_a_mail_notified_at_only_some_gatherings() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        let ben = instance.member("Ben").await;
        assert_eq!(
            instance.invite(project, &[mia]).await.status,
            StatusCode::CREATED
        );
        let dress_rehearsal = instance.titled_in(project, "Generalprobe", 5, 6).await;
        let saved = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [mia, ben] }),
            )
            .await;
        assert_eq!(saved.status, StatusCode::CREATED, "{}", saved.text);
        assert_eq!(saved.json, json!({ "count": 2, "removed": 0 }));
        assert_eq!(
            instance.standing(rehearsal, mia).await,
            Some((true, true, None))
        );
        assert_eq!(
            instance.standing(dress_rehearsal, mia).await,
            Some((false, false, None))
        );
    }

    #[tokio::test]
    async fn line_up_save_counts_nobody_whose_decline_notified_the_gathering_the_mail_missed() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        assert_eq!(
            instance.invite(project, &[mia]).await.status,
            StatusCode::CREATED
        );
        let secret = instance.outbox().await[0].secret();
        let dress_rehearsal = instance.titled_in(project, "Generalprobe", 5, 6).await;
        assert_eq!(
            instance
                .answer(&secret, dress_rehearsal, &no(""))
                .await
                .status,
            StatusCode::OK
        );
        let saved = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [mia] }),
            )
            .await;
        assert_eq!(saved.status, StatusCode::CREATED, "{}", saved.text);
        assert_eq!(saved.json, json!({ "count": 0, "removed": 0 }));
        assert_eq!(
            instance.standing(rehearsal, mia).await,
            Some((true, true, None))
        );
        assert_eq!(
            instance.standing(dress_rehearsal, mia).await,
            Some((true, true, Some("declined".to_owned())))
        );
    }

    #[tokio::test]
    async fn placing_leaves_an_invitation_taken_back_by_hand_not_notified() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let rehearsal = instance.titled_in(oratorio, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        instance.add(passion, &[mia]).await;
        instance.invite(oratorio, &[mia]).await;
        let invitation: i64 = sqlx::query_scalar(
            "SELECT id FROM invitations WHERE gathering_id = $1 AND member_id = $2",
        )
        .bind(concert)
        .bind(mia)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        for body in [
            json!({ "takeOff": [invitation] }),
            json!({ "takeBack": [invitation] }),
        ] {
            let changed = instance
                .as_organizer("POST", &format!("/api/gatherings/{concert}/line-up"), &body)
                .await;
            assert_eq!(changed.status, StatusCode::OK, "{}", changed.text);
        }
        instance.add(oratorio, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(rehearsal, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn line_up_places_nobody_at_a_named_gathering_cancelled_since() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(project, "Konzert", 5, 6).await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                rehearsal,
            )
            .await;
        instance.add(project, &[mia]).await;
        assert_eq!(instance.standing(rehearsal, mia).await, None);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn line_up_places_nobody_at_a_named_gathering_ended_since() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(project, "Konzert", 5, 6).await;
        let rehearsal = instance.titled_in(project, "Probe", 3, 4).await;
        let mia = instance.member("Mia").await;
        instance.invite(project, &[mia]).await;
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 3, last_day = CURRENT_DATE - 2 WHERE id = $1",
                rehearsal,
            )
            .await;
        instance.add(project, &[mia]).await;
        assert_eq!(instance.standing(rehearsal, mia).await, None);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn mail_of_another_project_notifies_when_the_gathering_joins_a_project() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(oratorio, "Konzert", 5, 6).await;
        let mia = instance.member("Mia").await;
        instance.invite(oratorio, &[mia]).await;
        instance.add(passion, &[mia]).await;
        assert_eq!(instance.standing(concert, mia).await, None);
        let mut gathering = instance
            .as_organizer("GET", &format!("/api/gatherings/{concert}"), &Value::Null)
            .await
            .json;
        gathering["projectIds"] = json!([oratorio, passion]);
        let joined = instance
            .as_organizer("PUT", &format!("/api/gatherings/{concert}"), &gathering)
            .await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn mail_of_another_project_notifies_a_reactivated_member() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let mia = instance.member("Mia").await;
        instance.invite(oratorio, &[mia]).await;
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", mia)
            .await;
        instance
            .execute(
                &format!("INSERT INTO line_ups (project_id, member_id) VALUES ({passion}, $1)"),
                mia,
            )
            .await;
        assert_eq!(instance.standing(concert, mia).await, None);
        instance.activate(mia).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn reactivated_member_is_notified_where_the_mail_named_the_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", clara)
            .await;
        assert_eq!(
            instance.answer(&secret, first, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.standing(second, clara).await, None);
        let mails = instance.mails().await;
        instance.activate(clara).await;
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, None))
        );
        assert_eq!(instance.mails().await, mails);
    }

    #[tokio::test]
    async fn member_activated_as_organizer_is_notified_where_the_mail_named_the_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 5, 6).await;
        let second = instance.gathering_in(project, 9, 10).await;
        let clara = instance.member("Clara").await;
        instance.invite(project, &[clara]).await;
        let secret = instance.outbox().await[0].secret();
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", clara)
            .await;
        assert_eq!(
            instance.answer(&secret, first, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.standing(second, clara).await, None);
        let mail: String = sqlx::query_scalar("SELECT mail FROM members WHERE id = $1")
            .bind(clara)
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        let mails = instance.mails().await;
        crate::access::testing::make_organizer(&instance.pool, &mail, "Clara", "Grün", "de").await;
        assert_eq!(
            instance.standing(second, clara).await,
            Some((true, true, None))
        );
        assert_eq!(instance.mails().await, mails);
    }

    #[tokio::test]
    async fn mail_keeps_a_revoked_link_revoked() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let concert = instance.titled_in(passion, "Konzert", 5, 6).await;
        instance.join(concert, oratorio).await;
        let mia = instance.member("Mia").await;
        instance.add(passion, &[mia]).await;
        instance.invitation_link(concert, mia).await;
        instance
            .execute(
                "UPDATE invitations SET secret_hash = NULL WHERE gathering_id = $1",
                concert,
            )
            .await;
        instance.invite(oratorio, &[mia]).await;
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, false, None))
        );
    }

    #[tokio::test]
    async fn join_with_responses() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let ben = instance.member("Ben").await;
        let tina = instance.member("Tina").await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        for (member, body) in [(ben, yes()), (tina, maybe()), (clara, no("Bin im Urlaub"))] {
            let secret = instance.invitation_link(advent, member).await;
            instance.respond(&secret, &body).await;
        }
        instance.invitation_link(advent, hanna).await;
        let mails = instance.mails().await;
        let check = instance.check(advent, &[project]).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(check.json["invitedCount"], 4);
        assert_eq!(
            check.json["projects"],
            json!([{ "id": project, "name": "Weihnachtsoratorium", "entering": 2, "asked": 2, "declined": 1, "neverAnswered": 1, "fromLineUp": 1, "oldLink": true }])
        );
        assert_eq!(
            check.json["leaving"],
            json!([{ "firstName": "Clara", "lastName": "Tester" }, { "firstName": "Hanna", "lastName": "Tester" }])
        );
        assert_eq!(check.json["confirmation"].as_str().unwrap().len(), 64);
        assert_eq!(instance.standing(advent, lena).await, None);
        assert!(!instance.has_link_row(project, clara).await);

        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(joined.json["projectIds"], json!([project]));
        assert_eq!(instance.line_up(project).await, vec![lena, ben, tina]);
        assert_eq!(
            instance.standing(advent, ben).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(
            instance.standing(advent, tina).await,
            Some((true, true, Some("tentative".to_owned())))
        );
        assert_eq!(instance.standing(advent, clara).await, None);
        assert_eq!(instance.standing(advent, hanna).await, None);
        assert!(instance.asked(project, clara).await);
        assert!(instance.asked(project, hanna).await);
        assert_eq!(
            instance.decline_comment(project, clara, advent).await,
            Some("Bin im Urlaub".to_owned())
        );
        assert_eq!(instance.declines().await, 1);
        assert_eq!(
            instance.standing(advent, lena).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(probe, tina).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, mails);
    }

    #[tokio::test]
    async fn accepted_member_at_the_other_gatherings() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let voice_test = instance.titled_in(project, "Stimmprobe", 12, 13).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                voice_test,
            )
            .await;
        let start = instance.titled_in(project, "Auftakt", -9, -8).await;
        let advent = gathering(&instance.pool, "Adventssingen", 1, 1).await;
        let ben = instance.member("Ben").await;
        let secret = instance.invitation_link(advent, ben).await;
        instance.respond(&secret, &yes()).await;
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 1 WHERE id = $1",
                advent,
            )
            .await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        assert_eq!(instance.standing(voice_test, ben).await, None);
        assert_eq!(instance.standing(start, ben).await, None);
        assert_eq!(
            instance.standing(advent, ben).await,
            Some((true, true, Some("accepted".to_owned())))
        );
    }

    #[tokio::test]
    async fn accepted_member_after_a_mail_of_a_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let ben = instance.member("Ben").await;
        assert_eq!(
            instance.invite(project, &[ben]).await.status,
            StatusCode::CREATED
        );
        let secret = instance.invitation_link(advent, ben).await;
        instance.respond(&secret, &yes()).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(project).await, vec![ben]);
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn members_who_stay_at_a_joining_gathering() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        instance.join(advent, passion).await;
        let emil = instance.member("Emil").await;
        instance.add(oratorio, &[emil]).await;
        let secret = instance.invitation_link(advent, emil).await;
        instance.respond(&secret, &no("Keine Zeit")).await;
        let fritz = instance.member("Fritz").await;
        let greta = instance.member("Greta").await;
        instance.add(passion, &[fritz, greta]).await;
        let secret = instance.invitation_link(advent, greta).await;
        instance.respond(&secret, &yes()).await;
        let dora = instance.member("Dora").await;
        sqlx::query("INSERT INTO invitations (gathering_id, member_id, notified, taken_out) VALUES ($1, $2, true, 'gathering')")
            .bind(advent)
            .bind(dora)
            .execute(&instance.pool)
            .await
            .unwrap();
        let check = instance.check(advent, &[passion, oratorio]).await;
        assert_eq!(check.json["invitedCount"], 3);
        assert_eq!(
            check.json["projects"],
            json!([{ "id": oratorio, "name": "Weihnachtsoratorium", "entering": 0, "asked": 0, "declined": 0, "neverAnswered": 0, "fromLineUp": 0, "oldLink": true }])
        );
        assert_eq!(check.json["leaving"], json!([]));
        let joined = instance.join_from_step(advent, &[passion, oratorio]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(advent, emil).await,
            Some((true, true, Some("declined".to_owned())))
        );
        assert_eq!(
            instance.standing(advent, fritz).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(advent, greta).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(instance.line_up(oratorio).await, vec![emil]);
        for member in [emil, fritz, greta, dora] {
            assert!(!instance.has_link_row(oratorio, member).await);
        }
        let taken_out: Option<String> = sqlx::query_scalar(
            "SELECT taken_out FROM invitations WHERE gathering_id = $1 AND member_id = $2",
        )
        .bind(advent)
        .bind(dora)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(taken_out.as_deref(), Some("gathering"));
    }

    #[tokio::test]
    async fn join_of_a_cancelled_or_ended_gathering_with_invitations_is_refused() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        let cancelled = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let secret = instance.invitation_link(cancelled, clara).await;
        instance.respond(&secret, &no("")).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        let ended = gathering(&instance.pool, "Auftakt", -5, -4).await;
        instance.invitation_link(ended, clara).await;
        for (id, field, code) in [
            (cancelled, "projectIds", "cancelled"),
            (ended, "gathering", "ended"),
        ] {
            let refusal = json!({ "errors": [{ "field": field, "code": code }] });
            let check = instance.check(id, &[project]).await;
            assert_eq!(check.status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(check.json, refusal);
            let mut form = instance.form(id, &[project]).await;
            form["joinConfirmation"] = json!("0");
            let saved = instance
                .as_organizer("PUT", &format!("/api/gatherings/{id}"), &form)
                .await;
            assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(saved.json, refusal);
            assert!(instance.standing(id, clara).await.is_some());
        }
        assert!(!instance.has_link_row(project, clara).await);
    }

    #[tokio::test]
    async fn checking_a_join_is_refused() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let without_session = instance
            .request(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/gatherings/{advent}/join-check"))
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(
                        json!({ "projectIds": [project], "firstDay": api::testing::day(5).to_string(), "lastDay": api::testing::day(6).to_string() })
                            .to_string(),
                    ))
                    .unwrap(),
            )
            .await;
        assert_eq!(without_session.status, StatusCode::UNAUTHORIZED);
        let unknown = instance.check(advent + 1000, &[project]).await;
        assert_eq!(unknown.status, StatusCode::NOT_FOUND);
        let deleted = instance.check(advent, &[project, project + 1000]).await;
        assert_eq!(deleted.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            deleted.json,
            json!({ "errors": [{ "field": "projectIds", "code": "deleted", "conflict": (project + 1000).to_string() }] })
        );
    }

    #[tokio::test]
    async fn check_without_a_joining_project_names_nobody_who_leaves() {
        let instance = instance().await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[]).await;
        assert_eq!(check.status, StatusCode::OK);
        assert_eq!(check.json["projects"], json!([]));
        assert_eq!(check.json["leaving"], json!([]));
    }

    #[tokio::test]
    async fn response_changed_after_the_check() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let check = instance.check(advent, &[project]).await;
        instance.respond(&secret, &yes()).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        let stored = instance.stored_projects(advent).await;
        assert_eq!(stored, json!([]));
        assert_eq!(
            instance.standing(advent, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(instance.line_up(project).await, Vec::<i64>::new());
    }

    #[tokio::test]
    async fn member_invited_after_the_form_opened() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let form = instance.form(advent, &[project]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(
            instance.standing(advent, clara).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn unchanged_outcome_saves_form_and_join_together() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["title"] = json!("Adventskonzert");
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(saved.json["title"], "Adventskonzert");
        assert_eq!(saved.json["projectIds"], json!([project]));
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn old_link_opens_the_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("Bin im Urlaub")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK, "{}", page.text);
        assert_eq!(page.json["name"], "Weihnachtsoratorium");
        assert_eq!(page.json["movedGathering"], "Adventssingen");
        assert_eq!(page.json["gatherings"][0]["id"], advent);
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        for (method, path) in [
            ("GET", "/api/invitation"),
            ("PUT", "/api/invitation/response"),
            ("GET", "/api/invitation/calendar"),
        ] {
            let answer = instance.with_secret(method, path, &secret, &yes()).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
    }

    #[tokio::test]
    async fn earlier_link_to_the_project_stays_beside_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        assert_eq!(
            instance.invite(project, &[clara]).await.status,
            StatusCode::CREATED
        );
        let mailed = instance.outbox().await[0].secret();
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let by_mail = instance.page(&mailed).await;
        assert_eq!(by_mail.status, StatusCode::OK);
        assert_eq!(by_mail.json["movedGathering"], Value::Null);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn revoked_links_give_no_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        let revoked_to_gathering = instance.invitation_link(advent, hanna).await;
        instance
            .execute(
                &format!("UPDATE invitations SET secret_hash = NULL WHERE member_id = {hanna} AND gathering_id = $1"),
                advent,
            )
            .await;
        create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert!(instance.asked(project, hanna).await);
        for old in [&revoked_to_gathering, &secret] {
            assert_eq!(instance.page(old).await.status, StatusCode::NOT_FOUND);
            let answer = instance
                .with_secret("GET", "/api/invitation", old, &Value::Null)
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND);
        }
        let hash: Option<Vec<u8>> = sqlx::query_scalar(
            "SELECT secret_hash FROM project_links WHERE project_id = $1 AND member_id = $2",
        )
        .bind(project)
        .bind(clara)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(hash, None);
    }

    #[tokio::test]
    async fn dead_link_of_a_former_member_of_the_line_up_stays_dead() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let earlier = create(&instance.pool, project, clara).await;
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert!(removed.status.is_success());
        assert_eq!(instance.page(&earlier).await.status, StatusCode::NOT_FOUND);
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        assert_eq!(instance.page(&earlier).await.status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn newer_mail_of_the_project_ends_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance
                .standing(advent, clara)
                .await
                .map(|standing| standing.2),
            Some(Some("declined".to_owned()))
        );
        assert_eq!(
            instance
                .standing(probe, clara)
                .await
                .map(|standing| standing.2),
            Some(Some("accepted".to_owned()))
        );
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert!(removed.status.is_success());
        assert_eq!(
            instance.invite(project, &[clara]).await.status,
            StatusCode::CREATED
        );
        let mailed = instance.outbox().await.last().unwrap().secret();
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&mailed).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn revocation_and_end_of_the_project_end_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        let clara_secret = instance.invitation_link(advent, clara).await;
        let hanna_secret = instance.invitation_link(advent, hanna).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        revoke(&instance.pool, project, clara).await;
        assert_eq!(
            instance.page(&clara_secret).await.status,
            StatusCode::NOT_FOUND
        );
        assert_eq!(instance.page(&hanna_secret).await.status, StatusCode::OK);
        for id in [probe, advent] {
            instance
                .execute(
                    "UPDATE gatherings SET first_day = CURRENT_DATE - 3, last_day = CURRENT_DATE - 2 WHERE id = $1",
                    id,
                )
                .await;
        }
        assert_eq!(
            instance.page(&hanna_secret).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn leaving_after_the_join_takes_nothing_back() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let ben_secret = instance.invitation_link(advent, ben).await;
        instance.respond(&ben_secret, &yes()).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let form = instance.form(advent, &[]).await;
        let left = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(left.status, StatusCode::OK, "{}", left.text);
        assert_eq!(left.json["projectIds"], json!([]));
        assert!(instance.standing(advent, ben).await.is_some());
        assert!(instance.standing(advent, lena).await.is_some());
        assert_eq!(instance.standing(advent, clara).await, None);
        assert_eq!(instance.line_up(project).await, vec![lena, ben]);
        assert!(instance.asked(project, clara).await);
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(page.json["movedGathering"], Value::Null);
    }

    #[tokio::test]
    async fn joining_two_projects_in_one_step() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 5, 6).await;
        instance.titled_in(passion, "Passionsprobe", 30, 31).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let lena = instance.member("Lena").await;
        instance.add(passion, &[lena]).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let ben_secret = instance.invitation_link(advent, ben).await;
        instance.respond(&ben_secret, &yes()).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("Bin im Urlaub")).await;
        let joined = instance.join_from_step(advent, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(oratorio).await, vec![ben]);
        assert_eq!(instance.line_up(passion).await, vec![lena, ben]);
        for project in [oratorio, passion] {
            assert!(instance.asked(project, clara).await);
            assert_eq!(
                instance.decline_comment(project, clara, advent).await,
                Some("Bin im Urlaub".to_owned())
            );
        }
        assert!(instance.standing(advent, lena).await.is_some());
        assert_eq!(
            instance.page(&secret).await.json["name"],
            "Weihnachtsoratorium"
        );
        let staying = instance
            .with_secret("GET", "/api/invitation", &ben_secret, &Value::Null)
            .await;
        assert_eq!(staying.status, StatusCode::OK, "{}", staying.text);
        assert_eq!(
            instance.page(&ben_secret).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn old_link_of_two_projects_on_the_same_day_opens_the_first_by_name() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("passion").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.page(&secret).await.json["name"], "passion");
    }

    #[tokio::test]
    async fn check_names_the_project_of_the_old_link() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 5, 6).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let check = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, true), (passion, false)]
        );
    }

    #[tokio::test]
    async fn project_of_the_old_link_counts_only_with_an_asked_member() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &yes()).await;
        let confirmations = |first: i32| {
            let instance = &instance;
            async move {
                let check = instance
                    .check_on(
                        advent,
                        &[oratorio, passion],
                        api::testing::day(first),
                        api::testing::day(first + 1),
                    )
                    .await;
                assert_eq!(check.status, StatusCode::OK, "{}", check.text);
                check.json["confirmation"].clone()
            }
        };
        assert_eq!(confirmations(20).await, confirmations(3).await);
        instance.respond(&secret, &no("")).await;
        assert_ne!(confirmations(20).await, confirmations(3).await);
    }

    #[tokio::test]
    async fn save_after_the_project_of_the_old_link_changed_without_an_asked_member() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let probe = instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &yes()).await;
        let check = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, true), (passion, false)]
        );
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE + 30, last_day = CURRENT_DATE + 31 WHERE id = $1",
                probe,
            )
            .await;
        let moved = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(
            old_links(&moved.json),
            vec![(oratorio, false), (passion, true)]
        );

        let mut form = instance.form(advent, &[oratorio, passion]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(
            instance.stored_projects(advent).await,
            json!([oratorio, passion])
        );
    }

    #[tokio::test]
    async fn check_follows_the_first_day_of_the_form() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let check = instance
            .check_on(
                advent,
                &[oratorio, passion],
                api::testing::day(3),
                api::testing::day(4),
            )
            .await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, false), (passion, true)]
        );
        assert_eq!(
            instance.form(advent, &[]).await["firstDay"],
            api::testing::day(20).to_string()
        );
    }

    #[tokio::test]
    async fn old_link_follows_a_changed_first_day() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let (moved, last) = (api::testing::day(3), api::testing::day(4));
        let check = instance
            .check_on(advent, &[oratorio, passion], moved, last)
            .await;
        let mut form = instance.form(advent, &[oratorio, passion]).await;
        form["firstDay"] = json!(moved.to_string());
        form["lastDay"] = json!(last.to_string());
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(instance.page(&secret).await.json["name"], "Passion");
    }

    #[tokio::test]
    async fn member_deactivated_after_the_check() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        assert_eq!(check.json["projects"][0]["fromLineUp"], 2);
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", emil)
            .await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(instance.standing(advent, lena).await, None);
    }

    async fn join_of_a_gathering_that_ends(instance: &Instance, last: i32) -> (bool, Value) {
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 1, 1).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 3 WHERE id = $1",
                advent,
            )
            .await;
        let (first, last) = (api::testing::day(-3), api::testing::day(last));
        let check = instance.check_on(advent, &[project], first, last).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        let mut form = instance.form(advent, &[project]).await;
        form["lastDay"] = json!(last.to_string());
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(instance.stored_projects(advent).await, json!([project]));
        let placed = instance.standing(advent, lena).await.is_some();
        (placed, check.json["projects"][0]["fromLineUp"].clone())
    }

    #[tokio::test]
    async fn join_with_a_last_day_before_today() {
        let instance = instance().await;
        let (placed, from_line_up) = join_of_a_gathering_that_ends(&instance, -1).await;
        assert_eq!(from_line_up, 0, "the check counts nobody of the line-up");
        assert!(!placed, "the save places nobody of the line-up");
    }

    #[tokio::test]
    async fn join_with_a_last_day_of_today() {
        let instance = instance().await;
        let (placed, from_line_up) = join_of_a_gathering_that_ends(&instance, 0).await;
        assert_eq!(
            from_line_up, 1,
            "the check counts the member of the line-up"
        );
        assert!(placed, "the save places the member of the line-up");
    }

    #[tokio::test]
    async fn member_deactivated_during_the_save() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        create(&instance.pool, project, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut deactivating = instance.pool.begin().await.unwrap();
        sqlx::query(
            "SELECT 1 FROM project_links WHERE project_id = $1 AND member_id = $2 FOR UPDATE",
        )
        .bind(project)
        .bind(clara)
        .execute(&mut *deactivating)
        .await
        .unwrap();
        let saving = tokio::spawn({
            let pool = instance.pool.clone();
            let cookie = instance.cookie.clone();
            async move {
                crate::invitations::testing::send(
                    api::testing::state(pool),
                    &cookie,
                    "PUT",
                    &format!("/api/gatherings/{advent}"),
                    &form,
                )
                .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("UPDATE members SET active = false WHERE id = $1")
            .bind(emil)
            .execute(&mut *deactivating)
            .await
            .unwrap();
        deactivating.commit().await.unwrap();
        let (status, body) = saving.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(instance.standing(advent, lena).await, None);
    }

    #[tokio::test]
    async fn confirmation_on_a_gathering_without_invited_members() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(joined.json["projectIds"], json!([project]));
        for member in [lena, emil] {
            assert_eq!(
                instance.standing(advent, member).await,
                Some((false, false, None))
            );
        }
    }

    #[tokio::test]
    async fn inactive_members_in_a_join() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let ida = instance.member("Ida").await;
        let jakob = instance.member("Jakob").await;
        let secret = instance.invitation_link(advent, ida).await;
        instance.respond(&secret, &yes()).await;
        instance.invitation_link(advent, jakob).await;
        for member in [ida, jakob] {
            instance
                .execute("UPDATE members SET active = false WHERE id = $1", member)
                .await;
        }
        let check = instance.check(advent, &[project]).await;
        assert_eq!(
            check.json["projects"],
            json!([{ "id": project, "name": "Weihnachtsoratorium", "entering": 1, "asked": 1, "declined": 0, "neverAnswered": 1, "fromLineUp": 0, "oldLink": true }])
        );
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(project).await, vec![ida]);
        assert_eq!(
            instance.standing(advent, ida).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert!(instance.asked(project, jakob).await);
        assert_eq!(instance.standing(advent, jakob).await, None);
    }

    #[tokio::test]
    async fn member_notified_by_an_earlier_mail_of_the_project() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let concert = instance.titled_in(oratorio, "Konzert", 5, 6).await;
        let emil = instance.member("Emil").await;
        instance.add(oratorio, &[emil]).await;
        let mia = instance.member("Mia").await;
        instance.invite(oratorio, &[mia]).await;
        instance.add(passion, &[mia]).await;
        let check = instance.check(concert, &[oratorio, passion]).await;
        assert_eq!(check.json["projects"][0]["fromLineUp"], 1);
        let joined = instance.join_from_step(concert, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn reminder_goes_to_members_of_the_line_up_without_a_response() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let anna = instance.member("Anna").await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        let emil = instance.member("Emil").await;
        let mia = instance.member("Mia").await;
        instance.add(project, &[anna, ben, clara, dora, emil]).await;
        let anna_secret = create(&instance.pool, project, anna).await;
        assert_eq!(
            instance.answer(&anna_secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", dora)
            .await;
        instance.take_out(probe, emil).await;
        instance.invite(project, &[mia]).await;
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        let mut expected = vec![
            (anna, false),
            (ben, true),
            (clara, true),
            (dora, false),
            (emil, false),
        ];
        expected.sort_unstable();
        let mut flags = instance.remindable(project).await;
        flags.sort_unstable();
        assert_eq!(flags, expected);
        let before = instance.outbox().await.len();
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
        assert_eq!(reminded.json, json!({ "count": 2 }));
        let outbox = instance.outbox().await;
        let mut to: Vec<i64> = outbox[before..]
            .iter()
            .map(|queued| queued.member_id)
            .collect();
        to.sort_unstable();
        assert_eq!(to, vec![ben, clara]);
        for queued in &outbox[before..] {
            assert_eq!(queued.subject, "Deine Treffen in Passion: eines offen");
            assert_eq!(queued.project_id, Some(project));
        }
        assert!(instance.asked(project, mia).await);
        for member in [ben, clara] {
            assert!(!instance.asked(project, member).await);
        }
    }

    #[tokio::test]
    async fn gatherings_that_take_no_responses_remind_nobody() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let cancelled = instance.gathering_in(project, 5, 6).await;
        let begun = instance.gathering_in(project, 7, 8).await;
        let closed = instance.gathering_in(project, 9, 10).await;
        let answered = instance.gathering_in(project, 11, 12).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        assert_eq!(
            instance.answer(&secret, answered, &maybe()).await.status,
            StatusCode::OK
        );
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 1 WHERE id = $1",
                begun,
            )
            .await;
        instance.set_deadline(closed, 20).await;
        assert_eq!(instance.remindable(project).await, vec![(ben, false)]);
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
        assert_eq!(reminded.json, json!({ "count": 0 }));
        assert_eq!(instance.mails().await, 0);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn reminder_to_one_member() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[ben, clara]).await;
        let reminded = instance
            .remind(project, &json!({ "memberIds": [ben] }))
            .await;
        assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
        assert_eq!(reminded.json, json!({ "count": 1 }));
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 1);
        assert_eq!(outbox[0].member_id, ben);
    }

    #[tokio::test]
    async fn chosen_members_who_are_no_recipients_get_no_reminder_while_a_recipient_does() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let anna = instance.member("Anna").await;
        let dora = instance.member("Dora").await;
        let emil = instance.member("Emil").await;
        let ben = instance.member("Ben").await;
        let mia = instance.member("Mia").await;
        let paul = instance.member("Paul").await;
        instance.add(project, &[anna, ben, dora, emil]).await;
        let anna_secret = create(&instance.pool, project, anna).await;
        assert_eq!(
            instance.answer(&anna_secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", dora)
            .await;
        instance.take_out(probe, emil).await;
        instance.invite(project, &[mia]).await;
        let before = instance.mails().await;
        for chosen in [vec![anna, dora, emil, mia, paul], vec![]] {
            let reminded = instance
                .remind(project, &json!({ "memberIds": chosen }))
                .await;
            assert_eq!(reminded.status, StatusCode::CREATED, "{}", reminded.text);
            assert_eq!(reminded.json, json!({ "count": 0 }));
        }
        assert_eq!(instance.mails().await, before);
        assert_eq!(
            instance.remind(project, &json!({})).await.json,
            json!({ "count": 1 })
        );
        assert_eq!(instance.mails().await, before + 1);
        assert_eq!(instance.outbox().await.last().unwrap().member_id, ben);
    }

    #[tokio::test]
    async fn reminded_member_stays_a_recipient_until_answering() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        assert_eq!(
            instance.remind(project, &json!({})).await.json,
            json!({ "count": 1 })
        );
        let first = instance.outbox().await.last().unwrap().secret();
        assert_eq!(instance.remindable(project).await, vec![(ben, true)]);
        assert_eq!(
            instance.remind(project, &json!({})).await.json,
            json!({ "count": 1 })
        );
        let outbox = instance.outbox().await;
        assert_eq!(outbox.len(), 2);
        let second = outbox[1].secret();
        assert_eq!(instance.page(&first).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&second).await.status, StatusCode::OK);
        assert_eq!(
            instance.answer(&second, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.remindable(project).await, vec![(ben, false)]);
        assert_eq!(
            instance.remind(project, &json!({})).await.json,
            json!({ "count": 0 })
        );
    }

    #[tokio::test]
    async fn reminder_without_a_session_or_project() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let anonymous = instance
            .request(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/projects/{project}/reminders"))
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from("{}"))
                    .unwrap(),
            )
            .await;
        assert_eq!(anonymous.status, StatusCode::UNAUTHORIZED);
        assert_eq!(instance.mails().await, 0);
        assert_eq!(
            instance.remind(project + 1, &json!({})).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn reminder_names_only_open_gatherings_and_notifies_them() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        let probe = instance.titled_in(project, "Probe", 5, 6).await;
        let konzert = instance.titled_in(project, "Konzert", 9, 10).await;
        let stimmprobe = instance.titled_in(project, "Stimmprobe", 12, 13).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let secret = create(&instance.pool, project, ben).await;
        assert_eq!(
            instance.answer(&secret, konzert, &yes()).await.status,
            StatusCode::OK
        );
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                stimmprobe,
            )
            .await;
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.json, json!({ "count": 1 }));
        let outbox = instance.outbox().await;
        let mail = &outbox[0];
        assert!(mail.text_body.contains("\nProbe\n"), "{}", mail.text_body);
        assert!(!mail.text_body.contains("Konzert"));
        assert!(!mail.text_body.contains("Stimmprobe"));
        let calendar = mail.calendar.as_deref().unwrap();
        assert_eq!(calendar.matches("BEGIN:VEVENT").count(), 1);
        let mut connection = instance.pool.acquire().await.unwrap();
        let (gathering, revision) =
            crate::gatherings::find_with_revision(&mut connection, probe, api::testing::day(0))
                .await
                .unwrap()
                .unwrap();
        let uid = crate::calendar::file(&gathering, &revision)
            .lines()
            .find(|line| line.starts_with("UID:"))
            .unwrap()
            .to_owned();
        assert!(calendar.contains(&uid), "{calendar}");
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((true, true, None))
        );
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&mail.secret()).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn reminder_carries_the_name_of_the_ensemble() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[ben]).await;
        let state = api::AppState {
            ensemble_name: Some("Kammerchor".to_owned()),
            ..api::testing::state(instance.pool.clone())
        };
        let response = api::router(state)
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/projects/{project}/reminders"))
                    .header(header::COOKIE, &instance.cookie)
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from("{}"))
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::CREATED);
        let outbox = instance.outbox().await;
        let mail = &outbox[0];
        assert!(
            mail.text_body.starts_with("Kammerchor\n\nPassion\n"),
            "{}",
            mail.text_body
        );
        assert!(!mail.text_body.contains("Sag uns zu Probe"));
        let preheader = mail.html_body.find("Sag uns zu Probe").unwrap();
        let ensemble = mail.html_body.find("Kammerchor").unwrap();
        let heading = mail.html_body.find("<h1").unwrap();
        assert!(
            preheader < ensemble && ensemble < heading,
            "{}",
            mail.html_body
        );
    }

    #[tokio::test]
    async fn reminder_replaces_a_revoked_link_and_creates_a_missing_one() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[ben, clara]).await;
        let revoked = create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        assert!(!instance.has_link_row(project, ben).await);
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.json, json!({ "count": 2 }));
        for queued in instance.outbox().await {
            assert_eq!(instance.page(&queued.secret()).await.status, StatusCode::OK);
        }
        assert_eq!(instance.page(&revoked).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.line_up(project).await, vec![ben, clara]);
        for member in [ben, clara] {
            assert!(!instance.asked(project, member).await);
            let entry = instance
                .as_organizer(
                    "GET",
                    &format!("/api/projects/{project}/line-up/{member}"),
                    &Value::Null,
                )
                .await;
            assert_eq!(
                entry.json["link"]["state"],
                json!("active"),
                "{}",
                entry.text
            );
            assert_eq!(
                entry.json["link"]["mail"],
                json!("waiting"),
                "{}",
                entry.text
            );
        }
        let asked = instance
            .as_organizer(
                "GET",
                &format!("/api/projects/{project}/asked"),
                &Value::Null,
            )
            .await;
        assert_eq!(asked.status, StatusCode::OK, "{}", asked.text);
        assert_eq!(
            asked.json,
            json!([]),
            "a reminded member of the line-up is no asked member"
        );
    }

    #[tokio::test]
    async fn reminder_ends_the_old_link_to_a_gathering() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        instance.titled_in(project, "Konzert", 12, 13).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        let reminded = instance.remind(project, &json!({})).await;
        assert_eq!(reminded.json, json!({ "count": 1 }));
        let mailed = instance.outbox().await.last().unwrap().secret();
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&mailed).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn entry_carries_whether_the_member_is_remindable() {
        let instance = instance().await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let ben = instance.member("Ben").await;
        let mia = instance.member("Mia").await;
        instance.add(project, &[ben]).await;
        instance.invite(project, &[mia]).await;
        for (member, remindable) in [(ben, true), (mia, false)] {
            let entry = instance
                .as_organizer(
                    "GET",
                    &format!("/api/projects/{project}/line-up/{member}"),
                    &Value::Null,
                )
                .await;
            assert_eq!(entry.status, StatusCode::OK, "{}", entry.text);
            assert_eq!(entry.json["remindable"], json!(remindable));
        }
    }

    #[tokio::test]
    async fn delete_of_projects_takes_line_ups_and_dependent_rows_and_keeps_other_projects() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let requiem = instance.project("Requiem").await;
        let probe = gathering(&instance.pool, "Probe", -3, -2).await;
        let clara = instance.member("Clara").await;
        for project in [passion, requiem] {
            create(&instance.pool, project, clara).await;
            sqlx::query("INSERT INTO line_ups (project_id, member_id) VALUES ($1, $2)")
                .bind(project)
                .bind(clara)
                .execute(&instance.pool)
                .await
                .unwrap();
            for statement in [
                "INSERT INTO asked_declines (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
                "INSERT INTO project_mail_gatherings (project_id, member_id, gathering_id) VALUES ($1, $2, $3)",
                "INSERT INTO project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) SELECT project_id, member_id, $3, project_id::text::bytea, secret_hash FROM project_links WHERE project_id = $1 AND member_id = $2",
            ] {
                sqlx::query(statement)
                    .bind(project)
                    .bind(clara)
                    .bind(probe)
                    .execute(&instance.pool)
                    .await
                    .unwrap();
            }
        }
        sqlx::query("INSERT INTO mail_outbox (recipient, subject, text_body, html_body, member_id, project_id) SELECT 'clara@example.org', 's', 't', 'h', member_id, project_id FROM project_links")
            .execute(&instance.pool)
            .await
            .unwrap();
        let mut connection = instance.pool.acquire().await.unwrap();
        super::delete_of_projects(&mut connection, &[passion])
            .await
            .unwrap();
        let left: Vec<(i64, i64, i64, i64)> = sqlx::query_as("SELECT projects.id, (SELECT count(*) FROM project_links WHERE project_id = projects.id), (SELECT count(*) FROM line_ups WHERE project_id = projects.id) + (SELECT count(*) FROM asked_declines WHERE project_id = projects.id) + (SELECT count(*) FROM project_mail_gatherings WHERE project_id = projects.id), (SELECT count(*) FROM project_link_old_links WHERE project_id = projects.id) + (SELECT count(*) FROM mail_outbox WHERE project_id = projects.id) FROM projects ORDER BY id")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(left, [(passion, 0, 0, 0), (requiem, 1, 3, 2)]);
    }
}
