use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sqlx::{PgConnection, PgPool};
use std::cmp::Ordering;
use time::{Date, OffsetDateTime};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::gatherings::{self, Gathering, RESPONSE_COUNTS, ResponseCounts};
use crate::invitations::{self, MemberGathering};
use crate::project_links::{self, AskedDecline, ProjectLinkState};
use crate::responses;
use crate::validation::{
    self, ErrorCode, FieldError, field_error, holds_control_character, invalid, is_unique_violation,
};

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

const MAX_NAME_LENGTH: usize = 100;
const MAX_DESCRIPTION_LENGTH: usize = 2000;
/// Each project with its span, the number of its gatherings, the first day of its next gathering and the number of active members in its line-up. `$1` is today.
const SUMMARY: &str = "SELECT projects.id, projects.name, projects.description, projects.created_at, min(gatherings.first_day) AS first_day, max(gatherings.last_day) AS last_day, count(gatherings.id) AS gathering_count, min(gatherings.first_day) FILTER (WHERE gatherings.cancelled_at IS NULL AND gatherings.last_day >= $1) AS next_day, (SELECT count(*) FROM line_ups JOIN members ON members.id = line_ups.member_id WHERE line_ups.project_id = projects.id AND members.active) AS active_line_up_count FROM projects LEFT JOIN gathering_projects ON gathering_projects.project_id = projects.id LEFT JOIN gatherings ON gatherings.id = gathering_projects.gathering_id";
/// How often a write runs again when the name it collided with is gone by the time the conflict is looked up.
const ATTEMPTS: usize = 3;
const LAST_DAY: &str = "(SELECT max(gatherings.last_day) FROM gathering_projects JOIN gatherings ON gatherings.id = gathering_projects.gathering_id WHERE gathering_projects.project_id = projects.id)";

#[derive(sqlx::FromRow)]
struct Row {
    id: i64,
    name: String,
    description: Option<String>,
    created_at: OffsetDateTime,
    first_day: Option<Date>,
    last_day: Option<Date>,
    gathering_count: i64,
    next_day: Option<Date>,
    active_line_up_count: i64,
}

/// A collection of gatherings with a name and a description. It spans from the first day of its first gathering to the last day of its last one, counting cancelled gatherings.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    /// The first day of the first gathering, or null without a gathering.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub first_day: Option<Date>,
    /// The last day of the last gathering, or null without a gathering.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub last_day: Option<Date>,
    pub gathering_count: i64,
    /// Whether the last day has passed in the time zone of the instance. A project without a gathering is never past.
    pub past: bool,
    /// The number of active members in the line-up.
    pub active_line_up_count: i64,
}

impl Project {
    fn from_row(row: Row, today: Date) -> Self {
        Self {
            id: row.id,
            name: row.name,
            description: row.description,
            first_day: row.first_day,
            last_day: row.last_day,
            gathering_count: row.gathering_count,
            past: row.last_day.is_some_and(|day| day < today),
            active_line_up_count: row.active_line_up_count,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Group {
    WithoutGathering,
    WithNextGathering,
    OnlyCancelledAhead,
    Past,
}

fn group(row: &Row, today: Date) -> Group {
    if row.last_day.is_some_and(|day| day < today) {
        Group::Past
    } else if row.gathering_count == 0 {
        Group::WithoutGathering
    } else if row.next_day.is_some() {
        Group::WithNextGathering
    } else {
        Group::OnlyCancelledAhead
    }
}

/// Current projects first: without a gathering, newest first, then by the first day of the next gathering, then those with only cancelled gatherings ahead by their last day. Past projects follow, the latest last day first.
fn compare(a: &Row, b: &Row, today: Date) -> Ordering {
    let group_a = group(a, today);
    group_a
        .cmp(&group(b, today))
        .then_with(|| match group_a {
            Group::WithoutGathering => b.created_at.cmp(&a.created_at),
            Group::WithNextGathering => a.next_day.cmp(&b.next_day),
            Group::OnlyCancelledAhead => a.last_day.cmp(&b.last_day),
            Group::Past => b.last_day.cmp(&a.last_day),
        })
        .then(a.id.cmp(&b.id))
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectGathering {
    pub gathering: Gathering,
    pub counts: ResponseCounts,
    /// The names of the other projects of the gathering, by name.
    pub other_projects: Vec<String>,
}

/// The gatherings of a project. Upcoming ones are neither cancelled nor ended and come by first day. The others follow with the latest first day first.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectGatherings {
    pub upcoming: Vec<ProjectGathering>,
    pub past_and_cancelled: Vec<ProjectGathering>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectChange {
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct LineUpMember {
    pub member_id: i64,
    pub first_name: String,
    pub last_name: String,
    pub section_id: Option<i64>,
    pub active: bool,
    /// The answers of the member at the gatherings of the project that are neither cancelled nor ended and where the member stands.
    #[sqlx(flatten)]
    pub counts: ResponseCounts,
    /// The accepted and tentative responses that lapse when the member leaves the line-up: those at gatherings of the project that are neither cancelled nor ended and lie in no other project whose line-up holds the member. Leaving also deletes the responses at a cancelled gathering, which lapsed with the cancellation already.
    #[sqlx(default)]
    pub lapsing_acceptances: i64,
    /// Whether the member receives the reminder of the project: the member is active and has no response at one or more gatherings of the project that take responses, without being taken out there.
    #[sqlx(default)]
    pub remindable: bool,
    /// Whether the link of the member to the project works now.
    #[sqlx(default)]
    pub link_active: bool,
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

/// One member of the line-up of a project, or one member asked for it, with the link of the member to the project. A member of the line-up has the gatherings of the project at which the member stands or is taken out, an asked member the stored declines at gatherings that still lie in the project.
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
    /// Whether the member receives the reminder of the project, as in the line-up.
    pub remindable: bool,
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(list_projects, create_project))
        .routes(routes!(get_project, change_project, delete_project))
        .routes(routes!(list_project_gatherings))
        .routes(routes!(list_line_up, change_line_up))
        .routes(routes!(get_line_up_entry))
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
async fn list_line_up(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    match line_up(&state.pool, id, state.time_zone.today()).await {
        Ok(Some(members)) => Json(members).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Locks the projects whose line-up holds the member, in the order of their ids, and returns their ids.
pub async fn lock_of_line_up_member(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<Vec<i64>, sqlx::Error> {
    sqlx::query_scalar("SELECT id FROM projects WHERE id IN (SELECT project_id FROM line_ups WHERE member_id = $1) ORDER BY id FOR UPDATE")
        .bind(member_id)
        .fetch_all(connection)
        .await
}

/// The members of the line-up of the project with this id with their answers judged against the given date and the acceptances that would lapse, read from one snapshot, or `None` when no project has it.
async fn line_up(
    pool: &PgPool,
    id: i64,
    today: Date,
) -> Result<Option<Vec<LineUpMember>>, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let exists: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM projects WHERE id = $1)")
        .bind(id)
        .fetch_one(&mut *transaction)
        .await?;
    if !exists {
        transaction.rollback().await?;
        return Ok(None);
    }
    let query = format!(
        "SELECT members.id AS member_id, members.first_name, members.last_name, members.section_id, members.active, counts.* FROM line_ups JOIN members ON members.id = line_ups.member_id LEFT JOIN LATERAL (SELECT {RESPONSE_COUNTS} FROM invitations JOIN gathering_projects ON gathering_projects.gathering_id = invitations.gathering_id JOIN gatherings ON gatherings.id = invitations.gathering_id LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.member_id = members.id AND invitations.taken_out IS NULL AND gathering_projects.project_id = $1 AND gatherings.cancelled_at IS NULL AND gatherings.last_day >= $2) counts ON true WHERE line_ups.project_id = $1 ORDER BY lower(members.last_name), lower(members.first_name), members.id"
    );
    let mut members: Vec<LineUpMember> = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(id)
        .bind(today)
        .fetch_all(&mut *transaction)
        .await?;
    let lapsing = invitations::lapsing_acceptances(&mut transaction, id, today).await?;
    let recipients = project_links::reminder_recipients(&mut transaction, id, today).await?;
    let working_links = project_links::working_links(&mut transaction, id, today).await?;
    transaction.commit().await?;
    for member in &mut members {
        member.lapsing_acceptances = lapsing
            .iter()
            .find(|(member_id, _)| *member_id == member.member_id)
            .map_or(0, |(_, count)| *count);
        member.remindable = recipients
            .iter()
            .any(|(member_id, _)| *member_id == member.member_id);
        member.link_active = working_links.contains(&member.member_id);
    }
    Ok(Some(members))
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
async fn get_line_up_entry(
    _: Organizer,
    State(state): State<AppState>,
    Path((id, member_id)): Path<(i64, i64)>,
) -> Response {
    match line_up_entry(&state, id, member_id).await {
        Ok(Some(entry)) => Json(entry).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// The member of the line-up of the project or the member asked for it, read from one snapshot, or `None` when the member is neither.
async fn line_up_entry(
    state: &AppState,
    id: i64,
    member_id: i64,
) -> Result<Option<LineUpEntry>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let member: Option<(String, String, bool, bool)> = sqlx::query_as("SELECT members.first_name, members.last_name, members.active, EXISTS (SELECT 1 FROM project_links WHERE project_links.project_id = $1 AND project_links.member_id = $2 AND project_links.asked) AND NOT EXISTS (SELECT 1 FROM line_ups WHERE line_ups.project_id = $1 AND line_ups.member_id = $2) FROM members WHERE members.id = $2 AND (EXISTS (SELECT 1 FROM line_ups WHERE line_ups.project_id = $1 AND line_ups.member_id = $2) OR EXISTS (SELECT 1 FROM project_links WHERE project_links.project_id = $1 AND project_links.member_id = $2 AND project_links.asked))")
        .bind(id)
        .bind(member_id)
        .fetch_optional(&mut *transaction)
        .await?;
    let Some((first_name, last_name, active, asked)) = member else {
        transaction.rollback().await?;
        return Ok(None);
    };
    let link =
        project_links::link_state(&mut transaction, id, member_id, state.time_zone.today()).await?;
    let remindable =
        project_links::reminder_recipients(&mut transaction, id, state.time_zone.today())
            .await?
            .iter()
            .any(|(recipient, _)| *recipient == member_id);
    let (gatherings, declines) = if asked {
        (
            Vec::new(),
            project_links::declines_with_gatherings(&mut transaction, id, member_id).await?,
        )
    } else {
        (
            invitations::gatherings_of_member(
                &mut transaction,
                id,
                member_id,
                state.time_zone.today(),
            )
            .await?,
            Vec::new(),
        )
    };
    transaction.commit().await?;
    Ok(Some(LineUpEntry {
        member_id,
        first_name,
        last_name,
        active,
        asked,
        link,
        gatherings,
        declines,
        remindable,
    }))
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
async fn change_line_up(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(change): Json<LineUpChange>,
) -> Response {
    match save_line_up(&state, id, &change).await {
        Ok(Some(saved)) => (StatusCode::CREATED, Json(saved)).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

async fn save_line_up(
    state: &AppState,
    id: i64,
    change: &LineUpChange,
) -> Result<Option<LineUpSaved>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    let saved = write_line_up(&mut transaction, id, change, state.time_zone.today()).await?;
    if saved.is_some() {
        transaction.commit().await?;
    }
    Ok(saved)
}

/// Takes the removed members out of the line-up and out at the gatherings of the project that have not ended, ends the link of each removed member, then adds the active members among the ids and places them at the open gatherings of the project. Locks the project, then its gatherings that have not ended, then writes, so a gathering that joins the project meanwhile waits and draws the new members itself. Deletes the rows of the line-up before taking members out, so the check for another line-up sees the line-ups as they end up. It reads which members are active only under these locks. An asked member who joins leaves the asked state, and the stored declines become the response No. An id in both lists changes nothing. Returns the number of added members who gained an invitation that is not notified, at one gathering or more, and of members taken out, or `None` without such a project.
async fn write_line_up(
    transaction: &mut PgConnection,
    id: i64,
    change: &LineUpChange,
    today: Date,
) -> Result<Option<LineUpSaved>, sqlx::Error> {
    if !lock(&mut *transaction, id).await? {
        return Ok(None);
    }
    gatherings::lock_unended_in_projects(&mut *transaction, &[id], today).await?;
    let removed: Vec<i64> = sqlx::query_scalar(
        "DELETE FROM line_ups WHERE project_id = $1 AND member_id = ANY($2) RETURNING member_id",
    )
    .bind(id)
    .bind(validation::only_in(
        &change.removed_member_ids,
        &change.member_ids,
    ))
    .fetch_all(&mut *transaction)
    .await?;
    invitations::take_out_of_line_up(&mut *transaction, id, &removed, today).await?;
    project_links::end_links(&mut *transaction, id, &removed).await?;
    let active: Vec<i64> =
        sqlx::query_scalar("SELECT id FROM members WHERE id = ANY($1) AND active ORDER BY id")
            .bind(validation::only_in(
                &change.member_ids,
                &change.removed_member_ids,
            ))
            .fetch_all(&mut *transaction)
            .await?;
    let not_notified = join_line_up(&mut *transaction, id, &active, today).await?;
    Ok(Some(LineUpSaved {
        count: not_notified.len(),
        removed: removed.len(),
    }))
}

/// Locks the project row until the transaction ends and tells whether the project exists.
pub async fn lock(connection: &mut PgConnection, id: i64) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar::<_, i64>("SELECT id FROM projects WHERE id = $1 FOR UPDATE")
        .bind(id)
        .fetch_optional(connection)
        .await
        .map(|found| found.is_some())
}

pub async fn lock_ended_before(
    connection: &mut PgConnection,
    date: Date,
) -> Result<Vec<i64>, sqlx::Error> {
    let locked: Vec<i64> = sqlx::query_scalar(sqlx::AssertSqlSafe(format!(
        "SELECT id FROM projects WHERE {LAST_DAY} < $1 AND (EXISTS (SELECT 1 FROM line_ups WHERE project_id = projects.id) OR EXISTS (SELECT 1 FROM project_links WHERE project_id = projects.id) OR EXISTS (SELECT 1 FROM mail_outbox WHERE project_id = projects.id)) ORDER BY id FOR UPDATE"
    )))
    .bind(date)
    .fetch_all(&mut *connection)
    .await?;
    sqlx::query_scalar(sqlx::AssertSqlSafe(format!(
        "SELECT id FROM projects WHERE id = ANY($2) AND {LAST_DAY} < $1 ORDER BY id"
    )))
    .bind(date)
    .bind(&locked)
    .fetch_all(connection)
    .await
}

pub async fn delete_line_ups(
    connection: &mut PgConnection,
    project_ids: &[i64],
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM line_ups WHERE project_id = ANY($1)")
        .bind(project_ids)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Puts the given members in the line-up of a project and places them at its open gatherings, without a mail. Ends the asked state of each member who joins, and each stored decline at an open gathering of the project becomes the response No. Each invitation at a gathering that a mail of a project named to the member and that is neither cancelled nor ended is notified. The caller holds the lock of the project. Locks its gatherings that have not ended, cancelled ones included, then writes, in the order of every writer of a line-up. A caller that locked them already loses no time, because the transaction holds those locks. Returns the ids of the members who gained an invitation from the line-up that is still not notified when the join ends, at one gathering or more.
pub async fn join_line_up(
    connection: &mut PgConnection,
    id: i64,
    member_ids: &[i64],
    today: Date,
) -> Result<Vec<i64>, sqlx::Error> {
    let gathering_ids = gatherings::lock_unended_in_projects(connection, &[id], today).await?;
    let added: Vec<i64> = sqlx::query_scalar("INSERT INTO line_ups (project_id, member_id) SELECT $1, member_id FROM unnest($2::bigint[]) AS member_id ORDER BY member_id ON CONFLICT DO NOTHING RETURNING member_id")
        .bind(id)
        .bind(member_ids)
        .fetch_all(&mut *connection)
        .await?;
    let (_, placed) =
        invitations::place_line_ups(connection, &gathering_ids, Some(&added), today).await?;
    for decline in project_links::leave_asked(connection, id, &added, today).await? {
        if let Some(invitation_id) = invitations::answered_through_project_link(
            connection,
            decline.gathering_id,
            decline.member_id,
        )
        .await?
        {
            responses::store_handed_over_decline(connection, invitation_id, &decline).await?;
        }
    }
    invitations::members_not_notified_at(connection, &placed).await
}

pub async fn name_and_description(
    connection: &mut PgConnection,
    id: i64,
) -> Result<Option<(String, Option<String>)>, sqlx::Error> {
    sqlx::query_as("SELECT name, description FROM projects WHERE id = $1")
        .bind(id)
        .fetch_optional(connection)
        .await
}

#[utoipa::path(
    get,
    path = "/api/projects",
    responses(
        (status = 200, description = "Current projects in their order, then past projects with the latest last day first", body = Vec<Project>),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_projects(_: Organizer, State(state): State<AppState>) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    match list(&mut connection, state.time_zone.today()).await {
        Ok(projects) => Json(projects).into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Every project judged against the given date, current projects in their order, then past projects with the latest last day first.
pub async fn list(connection: &mut PgConnection, today: Date) -> Result<Vec<Project>, sqlx::Error> {
    let query = format!("{SUMMARY} GROUP BY projects.id");
    let mut rows = sqlx::query_as::<_, Row>(sqlx::AssertSqlSafe(query))
        .bind(today)
        .fetch_all(connection)
        .await?;
    rows.sort_by(|a, b| compare(a, b, today));
    Ok(rows
        .into_iter()
        .map(|row| Project::from_row(row, today))
        .collect())
}

#[utoipa::path(
    get,
    path = "/api/projects/{id}/gatherings",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 200, description = "The gatherings of the project", body = ProjectGatherings),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn list_project_gatherings(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    match project_gatherings(&state, id).await {
        Ok(Some(found)) => Json(found).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// The gatherings of the project with this id, read from one snapshot so the gatherings and the other projects they name agree.
async fn project_gatherings(
    state: &AppState,
    id: i64,
) -> Result<Option<ProjectGatherings>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let exists: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM projects WHERE id = $1)")
        .bind(id)
        .fetch_one(&mut *transaction)
        .await?;
    if !exists {
        transaction.rollback().await?;
        return Ok(None);
    }
    let listed = gatherings::list_in_project(&mut transaction, id, state.time_zone.today()).await?;
    let ids: Vec<i64> = listed.iter().map(|listed| listed.gathering.id).collect();
    let others: Vec<(i64, String)> = sqlx::query_as("SELECT gathering_projects.gathering_id, projects.name FROM gathering_projects JOIN projects ON projects.id = gathering_projects.project_id WHERE gathering_projects.gathering_id = ANY($1) AND projects.id <> $2 ORDER BY lower(projects.name)")
        .bind(&ids)
        .bind(id)
        .fetch_all(&mut *transaction)
        .await?;
    transaction.commit().await?;
    let (upcoming, mut past_and_cancelled): (Vec<ProjectGathering>, Vec<ProjectGathering>) = listed
        .into_iter()
        .map(|listed| ProjectGathering {
            other_projects: others
                .iter()
                .filter(|(gathering_id, _)| *gathering_id == listed.gathering.id)
                .map(|(_, name)| name.clone())
                .collect(),
            gathering: listed.gathering,
            counts: listed.counts,
        })
        .partition(|entry| !entry.gathering.cancelled && !entry.gathering.ended);
    past_and_cancelled.reverse();
    Ok(Some(ProjectGatherings {
        upcoming,
        past_and_cancelled,
    }))
}

/// The project with this id with its span, judged against the given date.
async fn find(pool: &PgPool, id: i64, today: Date) -> Result<Option<Project>, sqlx::Error> {
    let query = format!("{SUMMARY} WHERE projects.id = $2 GROUP BY projects.id");
    Ok(sqlx::query_as::<_, Row>(sqlx::AssertSqlSafe(query))
        .bind(today)
        .bind(id)
        .fetch_optional(pool)
        .await?
        .map(|row| Project::from_row(row, today)))
}

#[utoipa::path(
    post,
    path = "/api/projects",
    request_body = ProjectChange,
    responses(
        (status = 201, description = "Project created", body = Project),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Project invalid", body = validation::ValidationErrors),
    )
)]
async fn create_project(
    _: Organizer,
    State(state): State<AppState>,
    Json(project): Json<ProjectChange>,
) -> Response {
    let errors = validate(&project);
    if !errors.is_empty() {
        return invalid(errors);
    }
    for _ in 0..ATTEMPTS {
        match insert(&state.pool, &project).await {
            Ok(id) => {
                return match find(&state.pool, id, state.time_zone.today()).await {
                    Ok(Some(stored)) => (StatusCode::CREATED, Json(stored)).into_response(),
                    _ => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
                };
            }
            Err(error) => {
                if let Some(response) = rejected(&state.pool, &project.name, &error).await {
                    return response;
                }
            }
        }
    }
    StatusCode::INTERNAL_SERVER_ERROR.into_response()
}

#[utoipa::path(
    get,
    path = "/api/projects/{id}",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 200, description = "The project", body = Project),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn get_project(_: Organizer, State(state): State<AppState>, Path(id): Path<i64>) -> Response {
    match find(&state.pool, id, state.time_zone.today()).await {
        Ok(Some(project)) => Json(project).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

#[utoipa::path(
    put,
    path = "/api/projects/{id}",
    params(("id" = i64, Path, description = "Id of the project")),
    request_body = ProjectChange,
    responses(
        (status = 200, description = "Project changed", body = Project),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
        (status = 422, description = "Project invalid", body = validation::ValidationErrors),
    )
)]
async fn change_project(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(change): Json<ProjectChange>,
) -> Response {
    let errors = validate(&change);
    if !errors.is_empty() {
        return invalid(errors);
    }
    for _ in 0..ATTEMPTS {
        match update(&state.pool, id, &change).await {
            Ok(Some(id)) => {
                return match find(&state.pool, id, state.time_zone.today()).await {
                    Ok(Some(stored)) => Json(stored).into_response(),
                    _ => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
                };
            }
            Ok(None) => return StatusCode::NOT_FOUND.into_response(),
            Err(error) => {
                if let Some(response) = rejected(&state.pool, &change.name, &error).await {
                    return response;
                }
            }
        }
    }
    StatusCode::INTERNAL_SERVER_ERROR.into_response()
}

#[utoipa::path(
    delete,
    path = "/api/projects/{id}",
    params(("id" = i64, Path, description = "Id of the project")),
    responses(
        (status = 204, description = "Project deleted"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such project"),
    )
)]
async fn delete_project(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    let deleted = sqlx::query("DELETE FROM projects WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await;
    match deleted.map(|result| result.rows_affected()) {
        Ok(0) => StatusCode::NOT_FOUND.into_response(),
        Ok(_) => StatusCode::NO_CONTENT.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

async fn insert(pool: &PgPool, project: &ProjectChange) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar("INSERT INTO projects (name, description) VALUES ($1, $2) RETURNING id")
        .bind(project.name.trim())
        .bind(stored_description(project))
        .fetch_one(pool)
        .await
}

async fn update(
    pool: &PgPool,
    id: i64,
    change: &ProjectChange,
) -> Result<Option<i64>, sqlx::Error> {
    sqlx::query_scalar("UPDATE projects SET name = $2, description = $3 WHERE id = $1 RETURNING id")
        .bind(id)
        .bind(change.name.trim())
        .bind(stored_description(change))
        .fetch_optional(pool)
        .await
}

/// The trimmed description, or nothing when it is empty or blank.
fn stored_description(project: &ProjectChange) -> Option<&str> {
    project
        .description
        .as_deref()
        .map(str::trim)
        .filter(|description| !description.is_empty())
}

/// Turns a failed write into a response. A taken name names the stored name it collides with. Answers nothing when that name is gone by now, so the caller can try the write again.
async fn rejected(pool: &PgPool, name: &str, error: &sqlx::Error) -> Option<Response> {
    if !is_unique_violation(error) {
        return Some(StatusCode::INTERNAL_SERVER_ERROR.into_response());
    }
    let conflict: Result<Option<String>, sqlx::Error> =
        sqlx::query_scalar("SELECT name FROM projects WHERE lower(name) = lower($1)")
            .bind(name.trim())
            .fetch_optional(pool)
            .await;
    match conflict {
        Ok(Some(conflict)) => Some(invalid(vec![FieldError {
            conflict: Some(conflict),
            ..field_error("name", ErrorCode::Taken)
        }])),
        Ok(None) => None,
        Err(_) => Some(StatusCode::INTERNAL_SERVER_ERROR.into_response()),
    }
}

fn validate(project: &ProjectChange) -> Vec<FieldError> {
    let mut errors = Vec::new();
    let name = project.name.trim();
    let length = name.chars().count();
    if length == 0 {
        errors.push(field_error("name", ErrorCode::Required));
    } else if length > MAX_NAME_LENGTH {
        errors.push(field_error("name", ErrorCode::TooLong));
    } else if holds_control_character(name, false) {
        errors.push(field_error("name", ErrorCode::Invalid));
    }
    match stored_description(project) {
        Some(description) if description.chars().count() > MAX_DESCRIPTION_LENGTH => {
            errors.push(field_error("description", ErrorCode::TooLong));
        }
        Some(description) if holds_control_character(description, true) => {
            errors.push(field_error("description", ErrorCode::Invalid));
        }
        _ => {}
    }
    errors
}

#[deprecated(
    note = "transitional receiver of a Roster event in the old code of Participation, removed by the change that moves Participation"
)]
pub async fn leave_line_ups(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM line_ups WHERE member_id = $1")
        .bind(member_id)
        .execute(connection)
        .await
        .map(|_| ())
}

#[cfg(test)]
mod tests {
    use time::Duration;
    use time::macros::{date, datetime};

    use super::*;

    fn today() -> Date {
        date!(2027 - 03 - 14)
    }

    fn row(id: i64, gatherings: &[(i64, i64, bool)]) -> Row {
        let day = |offset: i64| today() + Duration::days(offset);
        Row {
            id,
            name: format!("Project {id}"),
            description: None,
            created_at: datetime!(2027-01-01 0:00 UTC) + Duration::days(id),
            first_day: gatherings.iter().map(|&(first, _, _)| day(first)).min(),
            last_day: gatherings.iter().map(|&(_, last, _)| day(last)).max(),
            gathering_count: i64::try_from(gatherings.len()).unwrap(),
            next_day: gatherings
                .iter()
                .filter(|&&(_, last, cancelled)| !cancelled && last >= 0)
                .map(|&(first, _, _)| day(first))
                .min(),
            active_line_up_count: 0,
        }
    }

    fn ordered(mut rows: Vec<Row>) -> Vec<i64> {
        rows.sort_by(|a, b| compare(a, b, today()));
        rows.iter().map(|row| row.id).collect()
    }

    #[test]
    fn span_counts_cancelled_gatherings_at_either_end() {
        let project = Project::from_row(
            row(1, &[(-13, -12, true), (-4, 2, false), (6, 7, true)]),
            today(),
        );
        assert_eq!(project.first_day, Some(date!(2027 - 03 - 01)));
        assert_eq!(project.last_day, Some(date!(2027 - 03 - 21)));
        assert_eq!(project.gathering_count, 3);
        assert!(!project.past);
    }

    #[test]
    fn past_after_the_last_day_of_the_last_gathering() {
        assert!(Project::from_row(row(1, &[(-3, -1, false)]), today()).past);
        assert!(!Project::from_row(row(1, &[(-3, 0, false)]), today()).past);
        assert!(!Project::from_row(row(1, &[]), today()).past);
    }

    #[test]
    fn order_of_projects() {
        let without_older = row(1, &[]);
        let without_newer = row(2, &[]);
        let in_two_weeks = row(3, &[(14, 15, false)]);
        let in_one_week = row(4, &[(-20, -19, false), (7, 8, false)]);
        let only_cancelled_ahead = row(5, &[(-10, -9, false), (3, 4, true)]);
        let cancelled_later = row(6, &[(9, 10, true)]);
        let past_earlier = row(7, &[(-30, -29, false)]);
        let past_later = row(8, &[(-5, -1, false)]);
        assert_eq!(
            ordered(vec![
                past_earlier,
                cancelled_later,
                in_two_weeks,
                without_older,
                only_cancelled_ahead,
                past_later,
                in_one_week,
                without_newer,
            ]),
            vec![2, 1, 4, 3, 5, 6, 8, 7]
        );
    }

    #[test]
    fn next_gathering_skips_a_cancelled_one() {
        assert_eq!(
            ordered(vec![
                row(1, &[(2, 3, true), (10, 11, false)]),
                row(2, &[(5, 6, false)]),
            ]),
            vec![2, 1]
        );
    }
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, header};
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use super::*;
    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{FreshDatabase, fresh_database, until_requests_wait};

    struct Instance {
        _database: FreshDatabase,
        pool: PgPool,
        cookie: String,
    }

    async fn instance() -> Instance {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        Instance {
            _database: database,
            pool,
            cookie,
        }
    }

    impl Instance {
        async fn send(&self, method: &str, path: &str, body: &Value) -> (StatusCode, Value) {
            let request = Request::builder()
                .method(method)
                .uri(path)
                .header(header::CONTENT_TYPE, "application/json")
                .header(header::COOKIE, &self.cookie)
                .body(Body::from(body.to_string()))
                .unwrap();
            let response = api::router(api::testing::state(self.pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            let status = response.status();
            let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
            (
                status,
                serde_json::from_slice(&bytes).unwrap_or(Value::Null),
            )
        }

        async fn create(&self, name: &str) -> i64 {
            let (status, created) = self
                .send("POST", "/api/projects", &json!({ "name": name }))
                .await;
            assert_eq!(status, StatusCode::CREATED, "{created}");
            created["id"].as_i64().unwrap()
        }

        async fn mails(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM mail_outbox")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }
    }

    #[tokio::test]
    async fn request_without_a_session() {
        let instance = instance().await;
        let id = instance.create("Weihnachtsoratorium").await;
        for (method, path) in [
            ("GET", "/api/projects".to_owned()),
            ("GET", format!("/api/projects/{id}")),
            ("GET", format!("/api/projects/{id}/gatherings")),
            ("GET", format!("/api/projects/{id}/line-up")),
            ("POST", format!("/api/projects/{id}/line-up")),
            ("GET", format!("/api/projects/{id}/line-up/1")),
            ("POST", "/api/projects".to_owned()),
            ("PUT", format!("/api/projects/{id}")),
            ("DELETE", format!("/api/projects/{id}")),
        ] {
            let request = Request::builder()
                .method(method)
                .uri(&path)
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(r#"{"name":"Passion"}"#))
                .unwrap();
            let response = api::router(api::testing::state(instance.pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            assert_eq!(
                response.status(),
                StatusCode::UNAUTHORIZED,
                "{method} {path}"
            );
        }
        let (_, stored) = instance
            .send("GET", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(stored["name"], "Weihnachtsoratorium");
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM projects")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(count, 1);
    }

    #[tokio::test]
    async fn create_change_and_delete_without_mail() {
        let instance = instance().await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": " Weihnachtsoratorium ", "description": "Bach, BWV 248" }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        let id = created["id"].as_i64().unwrap();
        assert_eq!(
            created,
            json!({ "id": id, "name": "Weihnachtsoratorium", "description": "Bach, BWV 248", "firstDay": null, "lastDay": null, "gatheringCount": 0, "past": false, "activeLineUpCount": 0 })
        );
        let (status, changed) = instance
            .send(
                "PUT",
                &format!("/api/projects/{id}"),
                &json!({ "name": "Passion", "description": "  " }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            changed,
            json!({ "id": id, "name": "Passion", "description": null, "firstDay": null, "lastDay": null, "gatheringCount": 0, "past": false, "activeLineUpCount": 0 })
        );
        let (status, read) = instance
            .send("GET", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(read, changed);
        let (status, _) = instance
            .send("DELETE", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (status, _) = instance
            .send("GET", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn unknown_project() {
        let instance = instance().await;
        for (method, body) in [
            ("GET", Value::Null),
            ("PUT", json!({ "name": "Passion" })),
            ("DELETE", Value::Null),
        ] {
            let (status, _) = instance.send(method, "/api/projects/999", &body).await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{method}");
        }
        let (status, _) = instance
            .send("GET", "/api/projects/999/gatherings", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        let (status, _) = instance
            .send("GET", "/api/projects/999/line-up", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        let (status, _) = instance
            .send(
                "POST",
                "/api/projects/999/line-up",
                &json!({ "memberIds": [] }),
            )
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn name_taken_in_any_case() {
        let instance = instance().await;
        instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let taken = json!({ "errors": [{ "field": "name", "code": "taken", "conflict": "Weihnachtsoratorium" }] });
        let (status, body) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": "weihnachtsoratorium" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, taken);
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/projects/{passion}"),
                &json!({ "name": "WEIHNACHTSORATORIUM" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, taken);
    }

    #[tokio::test]
    async fn invalid_projects() {
        let instance = instance().await;
        for (project, field, code) in [
            (json!({ "name": "   " }), "name", "required"),
            (
                json!({ "name": format!(" {} ", "x".repeat(101)) }),
                "name",
                "tooLong",
            ),
            (
                json!({ "name": "Passion", "description": "x".repeat(2001) }),
                "description",
                "tooLong",
            ),
            (json!({ "name": "Pas\u{0}sion" }), "name", "invalid"),
            (
                json!({ "name": "Weihnachts\noratorium" }),
                "name",
                "invalid",
            ),
            (
                json!({ "name": "Passion", "description": "a\u{0}b" }),
                "description",
                "invalid",
            ),
            (
                json!({ "name": "Passion", "description": "a\u{7}b" }),
                "description",
                "invalid",
            ),
        ] {
            let (status, body) = instance.send("POST", "/api/projects", &project).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": field, "code": code }] })
            );
        }
        let (_, list) = instance.send("GET", "/api/projects", &Value::Null).await;
        assert_eq!(list, json!([]));
        let (status, created) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": format!(" {} ", "x".repeat(100)), "description": "x".repeat(2000) }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["name"], "x".repeat(100));
    }

    #[tokio::test]
    async fn trimmed_line_break_and_line_breaks_in_the_description() {
        let instance = instance().await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": "Passion\n", "description": "Proben\r\n\tdienstags" }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(created["name"], "Passion");
        assert_eq!(created["description"], "Proben\r\n\tdienstags");
    }

    #[tokio::test]
    async fn change_with_control_characters_in_the_name() {
        let instance = instance().await;
        let (_, created) = instance
            .send(
                "POST",
                "/api/projects",
                &json!({ "name": "Passion", "description": "Bach, BWV 244" }),
            )
            .await;
        let id = created["id"].as_i64().unwrap();
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/projects/{id}"),
                &json!({ "name": "Weihnachts\noratorium", "description": "Bach, BWV 248" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "name", "code": "invalid" }] })
        );
        let (_, stored) = instance
            .send("GET", &format!("/api/projects/{id}"), &Value::Null)
            .await;
        assert_eq!(stored, created);
    }
    fn day(offset: i32) -> String {
        api::testing::day(offset).to_string()
    }

    fn gathering_with(first: i32, last: i32, projects: &[i64]) -> Value {
        json!({ "title": "Probe", "places": ["Wernigerode"], "firstDay": day(first), "lastDay": day(last), "projectIds": projects })
    }

    async fn join(pool: &PgPool, gathering: i64, project: i64) {
        sqlx::query("INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)")
            .bind(gathering)
            .bind(project)
            .execute(pool)
            .await
            .unwrap();
    }

    /// Invites a new member to the gathering and stores an acceptance.
    async fn invite_and_accept(pool: &PgPool, gathering: i64) {
        let member = invitations::testing::member(pool, "Clara", "de").await;
        let invitation: i64 = sqlx::query_scalar(
            "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
        )
        .bind(gathering)
        .bind(member)
        .fetch_one(pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) VALUES ($1, 'accepted', 'member')")
            .bind(invitation)
            .execute(pool)
            .await
            .unwrap();
    }

    fn refused(code: &str) -> Value {
        json!({ "errors": [{ "field": "projectIds", "code": code }] })
    }

    #[tokio::test]
    async fn gathering_in_two_projects() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[passion, oratorio]),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED, "{created}");
        assert_eq!(created["projectIds"], json!([oratorio, passion]));
        assert_eq!(created["invited"], false);
        let (status, listed) = instance
            .send(
                "GET",
                &format!("/api/projects/{oratorio}/gatherings"),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(listed["upcoming"][0]["gathering"]["id"], created["id"]);
        assert_eq!(listed["upcoming"][0]["otherProjects"], json!(["Passion"]));
        assert_eq!(listed["pastAndCancelled"], json!([]));
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn gathering_names_its_projects_by_name() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium 2027").await;
        let passion = instance.create("Passion 2028").await;
        let (_, created) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[oratorio, passion]),
            )
            .await;
        let projects = json!([
            { "id": passion, "name": "Passion 2028" },
            { "id": oratorio, "name": "Weihnachtsoratorium 2027" },
        ]);
        assert_eq!(created["projects"], projects);
        assert_eq!(created["projectIds"], json!([oratorio, passion]));
        let (_, read) = instance
            .send(
                "GET",
                &format!("/api/gatherings/{}", created["id"]),
                &Value::Null,
            )
            .await;
        assert_eq!(read["projects"], projects);
        let (_, list) = instance.send("GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(list["upcoming"][0]["gathering"]["projects"], projects);
    }

    /// The names of the projects a gathering or an invitation page names, in its order.
    fn names(projects: &Value) -> Vec<&str> {
        projects
            .as_array()
            .unwrap()
            .iter()
            .map(|project| project["name"].as_str().or(project.as_str()).unwrap())
            .collect()
    }

    #[tokio::test]
    async fn projects_of_a_gathering_stand_by_name_ignoring_case() {
        let instance = instance().await;
        let ids = [
            instance.create("Weihnachtsoratorium").await,
            instance.create("passion").await,
            instance.create("Johannes").await,
        ];
        let order = ["Johannes", "passion", "Weihnachtsoratorium"];
        let (_, created) = instance
            .send("POST", "/api/gatherings", &gathering_with(3, 4, &ids))
            .await;
        assert_eq!(names(&created["projects"]), order);
        let (_, read) = instance
            .send(
                "GET",
                &format!("/api/gatherings/{}", created["id"]),
                &Value::Null,
            )
            .await;
        assert_eq!(names(&read["projects"]), order);
        let (_, list) = instance.send("GET", "/api/gatherings", &Value::Null).await;
        assert_eq!(names(&list["upcoming"][0]["gathering"]["projects"]), order);
        let member = invitations::testing::member(&instance.pool, "Clara", "en").await;
        instance.add(ids[0], &[member]).await;
        let (status, _) = instance
            .send(
                "POST",
                &format!("/api/gatherings/{}/notifications", created["id"]),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        let text: String = sqlx::query_scalar("SELECT text_body FROM mail_outbox")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(
            text.lines().nth(3),
            Some("Part of Johannes, passion, and Weihnachtsoratorium")
        );
        let start = text.find("/invitation#").unwrap() + "/invitation#".len();
        let request = Request::get("/api/invitation")
            .header(
                header::AUTHORIZATION,
                format!("Bearer {}", &text[start..start + 64]),
            )
            .body(Body::empty())
            .unwrap();
        let response = api::router(api::testing::state(instance.pool.clone()))
            .oneshot(request)
            .await
            .unwrap();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let page: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(names(&page["gathering"]["projectNames"]), order);
    }

    #[tokio::test]
    async fn join_with_invitations_without_confirmation() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        invite_and_accept(&instance.pool, gathering).await;
        let path = format!("/api/gatherings/{gathering}");
        let (status, body) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[project]))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("changed"));
        let (_, stored) = instance.send("GET", &path, &Value::Null).await;
        assert_eq!(stored["projectIds"], json!([]));
        assert_eq!(stored["invited"], true);
    }

    #[tokio::test]
    async fn join_waits_for_an_invitation_in_progress() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        let member = invitations::testing::member(&instance.pool, "Clara", "de").await;
        let mut inviting = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
            .bind(gathering)
            .execute(&mut *inviting)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true)",
        )
        .bind(gathering)
        .bind(member)
        .execute(&mut *inviting)
        .await
        .unwrap();
        let joining = tokio::spawn({
            let pool = instance.pool.clone();
            let cookie = instance.cookie.clone();
            async move {
                invitations::testing::send(
                    api::testing::state(pool),
                    &cookie,
                    "PUT",
                    &format!("/api/gatherings/{gathering}"),
                    &gathering_with(3, 4, &[project]),
                )
                .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        inviting.commit().await.unwrap();
        let (status, body) = joining.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("changed"));
    }

    #[tokio::test]
    async fn join_refused_for_cancelled_and_ended() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let cancelled = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        sqlx::query("UPDATE gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{cancelled}"),
                &gathering_with(3, 4, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("cancelled"));
        let ended = invitations::testing::gathering(&instance.pool, "Probe", -3, -1).await;
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{ended}"),
                &gathering_with(-3, -1, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
        );
    }

    #[tokio::test]
    async fn leave_with_invitations() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        join(&instance.pool, gathering, project).await;
        invite_and_accept(&instance.pool, gathering).await;
        let path = format!("/api/gatherings/{gathering}");
        let (status, kept) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[project]))
            .await;
        assert_eq!(status, StatusCode::OK, "{kept}");
        let (status, left) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[]))
            .await;
        assert_eq!(status, StatusCode::OK, "{left}");
        assert_eq!(left["projectIds"], json!([]));
        assert_eq!(left["invited"], true);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn project_deleted_meanwhile() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let (status, body) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[999, project, 999]),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "projectIds", "code": "deleted", "conflict": "999" }] })
        );
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM gatherings")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(count, 0);
    }

    #[tokio::test]
    async fn deleting_keeps_the_gatherings() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        join(&instance.pool, gathering, project).await;
        invite_and_accept(&instance.pool, gathering).await;
        let (status, _) = instance
            .send("DELETE", &format!("/api/projects/{project}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (status, stored) = instance
            .send("GET", &format!("/api/gatherings/{gathering}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(stored["projectIds"], json!([]));
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM responses JOIN invitations ON invitations.id = responses.invitation_id WHERE invitations.gathering_id = $1")
            .bind(gathering)
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(responses, 1);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn span_and_order_of_projects() {
        let instance = instance().await;
        let empty = instance.create("Neu").await;
        let later = instance.create("Passion").await;
        let sooner = instance.create("Weihnachtsoratorium").await;
        let past = instance.create("Sommer").await;
        let pool = &instance.pool;
        for (project, first, last, cancelled) in [
            (sooner, -2, -2, true),
            (sooner, 5, 6, false),
            (sooner, 9, 10, true),
            (later, 12, 13, false),
            (past, -9, -8, false),
        ] {
            let gathering = invitations::testing::gathering(pool, "Probe", first, last).await;
            if cancelled {
                sqlx::query("UPDATE gatherings SET cancelled_at = now() WHERE id = $1")
                    .bind(gathering)
                    .execute(pool)
                    .await
                    .unwrap();
            }
            join(pool, gathering, project).await;
        }
        let (status, projects) = instance.send("GET", "/api/projects", &Value::Null).await;
        assert_eq!(status, StatusCode::OK);
        let ids: Vec<i64> = projects
            .as_array()
            .unwrap()
            .iter()
            .map(|project| project["id"].as_i64().unwrap())
            .collect();
        assert_eq!(ids, vec![empty, sooner, later, past]);
        assert_eq!(projects[0]["firstDay"], Value::Null);
        assert_eq!(projects[0]["gatheringCount"], 0);
        assert_eq!(projects[0]["past"], false);
        assert_eq!(projects[1]["firstDay"], day(-2));
        assert_eq!(projects[1]["lastDay"], day(10));
        assert_eq!(projects[1]["gatheringCount"], 3);
        assert_eq!(projects[3]["past"], true);
        let (_, single) = instance
            .send("GET", &format!("/api/projects/{sooner}"), &Value::Null)
            .await;
        assert_eq!(single, projects[1]);
        let (_, listed) = instance
            .send(
                "GET",
                &format!("/api/projects/{sooner}/gatherings"),
                &Value::Null,
            )
            .await;
        let first_days = |key: &str| -> Vec<Value> {
            listed[key]
                .as_array()
                .unwrap()
                .iter()
                .map(|entry| entry["gathering"]["firstDay"].clone())
                .collect()
        };
        assert_eq!(first_days("upcoming"), vec![json!(day(5))]);
        assert_eq!(
            first_days("pastAndCancelled"),
            vec![json!(day(9)), json!(day(-2))]
        );
        let (status, _) = instance
            .send("GET", "/api/projects/999/gatherings", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    impl Instance {
        async fn add(&self, project: i64, members: &[i64]) -> Value {
            let (status, body) = self
                .send(
                    "POST",
                    &format!("/api/projects/{project}/line-up"),
                    &json!({ "memberIds": members }),
                )
                .await;
            assert_eq!(status, StatusCode::CREATED, "{body}");
            body
        }

        async fn line_up(&self, project: i64) -> Vec<String> {
            let (status, body) = self
                .send(
                    "GET",
                    &format!("/api/projects/{project}/line-up"),
                    &Value::Null,
                )
                .await;
            assert_eq!(status, StatusCode::OK);
            body.as_array()
                .unwrap()
                .iter()
                .map(|member| member["firstName"].as_str().unwrap().to_owned())
                .collect()
        }

        /// The invited members of a gathering by first name, each with whether they are notified.
        async fn standing(&self, gathering: i64) -> Vec<(String, bool)> {
            sqlx::query_as("SELECT members.first_name, invitations.notified FROM invitations JOIN members ON members.id = invitations.member_id WHERE gathering_id = $1 ORDER BY members.first_name")
                .bind(gathering)
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }

        async fn member(&self, first_name: &str) -> i64 {
            invitations::testing::member(&self.pool, first_name, "de").await
        }

        async fn inactive(&self, first_name: &str) -> i64 {
            let id = self.member(first_name).await;
            self.set_active(id, false).await;
            id
        }

        async fn set_active(&self, member: i64, active: bool) {
            sqlx::query("UPDATE members SET active = $2 WHERE id = $1")
                .bind(member)
                .bind(active)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        async fn gathering_in(&self, project: i64, first: i32, last: i32) -> i64 {
            let gathering = invitations::testing::gathering(&self.pool, "Probe", first, last).await;
            join(&self.pool, gathering, project).await;
            gathering
        }
    }

    impl Instance {
        /// Places the member at the gathering, not notified, and stores the answer when one is given.
        async fn answer(&self, gathering: i64, member: i64, status: Option<&str>) {
            let invitation: i64 = sqlx::query_scalar(
                "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, false) RETURNING id",
            )
            .bind(gathering)
            .bind(member)
            .fetch_one(&self.pool)
            .await
            .unwrap();
            if let Some(status) = status {
                sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) VALUES ($1, $2, 'member')")
                    .bind(invitation)
                    .bind(status)
                    .execute(&self.pool)
                    .await
                    .unwrap();
            }
        }

        /// The counts of each member of the line-up by first name.
        async fn counts(&self, project: i64) -> Vec<(String, Value)> {
            let (status, body) = self
                .send(
                    "GET",
                    &format!("/api/projects/{project}/line-up"),
                    &Value::Null,
                )
                .await;
            assert_eq!(status, StatusCode::OK);
            body.as_array()
                .unwrap()
                .iter()
                .map(|member| {
                    (
                        member["firstName"].as_str().unwrap().to_owned(),
                        member["counts"].clone(),
                    )
                })
                .collect()
        }
    }

    fn counts(accepted: i64, tentative: i64, declined: i64, pending: i64) -> Value {
        json!({ "accepted": accepted, "tentative": tentative, "declined": declined, "pending": pending, "notified": 0 })
    }

    #[tokio::test]
    async fn line_up_counts_answers_at_open_gatherings_of_the_project() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        instance.add(oratorio, &[ben, clara, dora]).await;
        let upcoming = instance.gathering_in(oratorio, 5, 6).await;
        let running = instance.gathering_in(oratorio, -1, 1).await;
        let past = instance.gathering_in(oratorio, -5, -3).await;
        let cancelled = instance.gathering_in(oratorio, 8, 9).await;
        sqlx::query("UPDATE gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let elsewhere = instance.gathering_in(passion, 3, 4).await;
        instance.answer(upcoming, clara, Some("accepted")).await;
        instance.answer(running, clara, Some("declined")).await;
        instance.answer(past, clara, Some("accepted")).await;
        instance.answer(cancelled, clara, Some("accepted")).await;
        instance.answer(elsewhere, clara, Some("declined")).await;
        instance.answer(upcoming, ben, None).await;
        instance.answer(running, ben, None).await;
        instance.answer(elsewhere, dora, Some("declined")).await;
        assert_eq!(
            instance.counts(oratorio).await,
            vec![
                ("Ben".to_owned(), counts(0, 0, 0, 2)),
                ("Clara".to_owned(), counts(1, 0, 1, 0)),
                ("Dora".to_owned(), counts(0, 0, 0, 0)),
            ]
        );
    }

    #[tokio::test]
    async fn project_counts_active_members_of_its_line_up() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let dora = instance.member("Dora").await;
        instance.add(oratorio, &[ben, clara, dora]).await;
        instance.set_active(dora, false).await;
        instance.gathering_in(oratorio, 5, 6).await;
        instance.gathering_in(oratorio, 7, 8).await;
        let (status, projects) = instance.send("GET", "/api/projects", &Value::Null).await;
        assert_eq!(status, StatusCode::OK);
        let count_of = |id: i64| {
            projects
                .as_array()
                .unwrap()
                .iter()
                .find(|project| project["id"] == id)
                .map(|project| {
                    (
                        project["activeLineUpCount"].clone(),
                        project["gatheringCount"].clone(),
                    )
                })
        };
        assert_eq!(count_of(oratorio), Some((json!(2), json!(2))));
        assert_eq!(count_of(passion), Some((json!(0), json!(0))));
    }

    fn not_notified(names: &[&str]) -> Vec<(String, bool)> {
        names
            .iter()
            .map(|name| ((*name).to_owned(), false))
            .collect()
    }

    #[tokio::test]
    async fn line_up_without_gatherings() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        let added = instance.add(project, &[clara, ben]).await;
        assert_eq!(added, json!({ "count": 0, "removed": 0 }));
        assert_eq!(instance.line_up(project).await, vec!["Ben", "Clara"]);
        let (_, members) = instance
            .send(
                "GET",
                &format!("/api/projects/{project}/line-up"),
                &Value::Null,
            )
            .await;
        assert_eq!(
            members[0],
            json!({ "memberId": ben, "firstName": "Ben", "lastName": "Tester", "sectionId": null, "active": true, "counts": { "accepted": 0, "tentative": 0, "declined": 0, "pending": 0, "notified": 0 }, "lapsingAcceptances": 0, "remindable": false, "linkActive": false })
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn inactive_unknown_and_present_members_are_skipped() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let dora = instance.inactive("Dora").await;
        let added = instance.add(project, &[clara, dora, 999, clara]).await;
        assert_eq!(added, json!({ "count": 1, "removed": 0 }));
        let again = instance.add(project, &[clara]).await;
        assert_eq!(again, json!({ "count": 0, "removed": 0 }));
        assert_eq!(instance.line_up(project).await, vec!["Clara"]);
    }

    #[tokio::test]
    async fn adding_creates_invitations_at_open_gatherings_only() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let upcoming = instance.gathering_in(project, 5, 6).await;
        let running = instance.gathering_in(project, -1, 1).await;
        let past = instance.gathering_in(project, -5, -3).await;
        let cancelled = instance.gathering_in(project, 8, 9).await;
        sqlx::query("UPDATE gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        let added = instance.add(project, &[clara, ben]).await;
        assert_eq!(added, json!({ "count": 2, "removed": 0 }));
        assert_eq!(
            instance.standing(upcoming).await,
            not_notified(&["Ben", "Clara"])
        );
        assert_eq!(
            instance.standing(running).await,
            not_notified(&["Ben", "Clara"])
        );
        assert_eq!(instance.standing(past).await, vec![]);
        assert_eq!(instance.standing(cancelled).await, vec![]);
        assert_eq!(instance.mails().await, 0);
        let (_, overview) = instance
            .send(
                "GET",
                &format!("/api/gatherings/{upcoming}/overview"),
                &Value::Null,
            )
            .await;
        assert_eq!(overview["rows"][0]["notified"], false);
        assert_eq!(overview["rows"][0]["active"], true);
        assert_eq!(overview["rows"][0]["status"], "pending");
        assert_eq!(overview["rows"][0]["linkActive"], false);
        let (_, listed) = instance
            .send(
                "GET",
                &format!("/api/projects/{project}/gatherings"),
                &Value::Null,
            )
            .await;
        assert_eq!(
            listed["upcoming"][0]["counts"],
            json!({ "accepted": 0, "tentative": 0, "declined": 0, "pending": 2, "notified": 0 })
        );
    }

    #[tokio::test]
    async fn member_in_two_line_ups_keeps_one_invitation_and_its_response() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let gathering = instance.gathering_in(passion, 5, 6).await;
        join(&instance.pool, gathering, oratorio).await;
        let clara = instance.member("Clara").await;
        let invitation: i64 = sqlx::query_scalar(
            "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
        )
        .bind(gathering)
        .bind(clara)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) VALUES ($1, 'accepted', 'member')")
            .bind(invitation)
            .execute(&instance.pool)
            .await
            .unwrap();
        instance.add(passion, &[clara]).await;
        let added = instance.add(oratorio, &[clara]).await;
        assert_eq!(added, json!({ "count": 0, "removed": 0 }));
        assert_eq!(
            instance.standing(gathering).await,
            vec![("Clara".to_owned(), true)]
        );
        let status: String = sqlx::query_scalar("SELECT status FROM responses")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(status, "accepted");
    }

    #[tokio::test]
    async fn new_gathering_draws_from_the_line_up() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        let erik = instance.member("Erik").await;
        instance.add(oratorio, &[clara, ben, erik]).await;
        instance.add(passion, &[clara]).await;
        instance.set_active(erik, false).await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[oratorio]),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED, "{created}");
        assert_eq!(created["invitationCount"], 2);
        let id = created["id"].as_i64().unwrap();
        assert_eq!(instance.standing(id).await, not_notified(&["Ben", "Clara"]));
        let (_, both) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(5, 6, &[oratorio, passion]),
            )
            .await;
        assert_eq!(both["invitationCount"], 2);
        let both = both["id"].as_i64().unwrap();
        assert_eq!(
            instance.standing(both).await,
            not_notified(&["Ben", "Clara"])
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn existing_gathering_joins_a_project() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        let (status, joined) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{gathering}"),
                &gathering_with(3, 4, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{joined}");
        assert_eq!(joined["invitationCount"], 1);
        assert_eq!(joined["invited"], true);
        assert_eq!(instance.standing(gathering).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn activated_member_stands_at_the_gatherings_missed() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let first = instance.gathering_in(project, 3, 4).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let (_, mut stored) = instance.send("GET", "/api/members", &Value::Null).await;
        let mut change = stored
            .as_array_mut()
            .unwrap()
            .iter()
            .find(|member| member["id"] == clara)
            .unwrap()
            .clone();
        change["active"] = json!(false);
        let path = format!("/api/members/{clara}");
        let (status, _) = instance.send("PUT", &path, &change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec!["Clara"]);
        assert_eq!(instance.standing(first).await, not_notified(&["Clara"]));
        let (_, created) = instance
            .send("POST", "/api/gatherings", &gathering_with(5, 6, &[project]))
            .await;
        let second = created["id"].as_i64().unwrap();
        assert_eq!(instance.standing(second).await, vec![]);
        change["active"] = json!(true);
        let (status, _) = instance.send("PUT", &path, &change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.standing(second).await, not_notified(&["Clara"]));
        let third = instance.gathering_in(project, 7, 8).await;
        instance.set_active(clara, false).await;
        let mut connection = instance.pool.acquire().await.unwrap();
        crate::access::grant_organizer(
            &mut connection,
            "clara@example.org",
            "Clara",
            "Tester",
            "de",
            api::testing::day(0),
        )
        .await
        .unwrap();
        drop(connection);
        assert_eq!(instance.standing(third).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn deleting_removes_the_line_up_and_keeps_the_invitations() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 3, 4).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let (status, _) = instance
            .send("DELETE", &format!("/api/projects/{project}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let line_ups: i64 = sqlx::query_scalar("SELECT count(*) FROM line_ups")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(line_ups, 0);
        assert_eq!(instance.standing(gathering).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn organizer_answers_for_a_member_not_notified_yet() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 3, 4).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let invitation: i64 = sqlx::query_scalar("SELECT id FROM invitations")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/invitations/{invitation}/response"),
                &json!({ "status": "declined" }),
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{body}");
        assert_eq!(instance.standing(gathering).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    impl Instance {
        async fn remove(&self, project: i64, members: &[i64]) -> Value {
            let (status, body) = self
                .send(
                    "POST",
                    &format!("/api/projects/{project}/line-up"),
                    &json!({ "removedMemberIds": members }),
                )
                .await;
            assert_eq!(status, StatusCode::CREATED, "{body}");
            body
        }

        async fn respond(&self, gathering: i64, member: i64, status: &str) {
            sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) SELECT id, $3, 'member' FROM invitations WHERE gathering_id = $1 AND member_id = $2")
                .bind(gathering)
                .bind(member)
                .bind(status)
                .execute(&self.pool)
                .await
                .unwrap();
        }

        /// The invitations of a gathering by first name, each with its mark of taking out and its response.
        async fn marks(&self, gathering: i64) -> Vec<(String, Option<String>, Option<String>)> {
            sqlx::query_as("SELECT members.first_name, invitations.taken_out, responses.status FROM invitations JOIN members ON members.id = invitations.member_id LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE gathering_id = $1 ORDER BY members.first_name")
                .bind(gathering)
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }

        async fn lapsing(&self, project: i64) -> Vec<(String, i64)> {
            let (_, members) = self
                .send(
                    "GET",
                    &format!("/api/projects/{project}/line-up"),
                    &Value::Null,
                )
                .await;
            members
                .as_array()
                .unwrap()
                .iter()
                .map(|member| {
                    (
                        member["firstName"].as_str().unwrap().to_owned(),
                        member["lapsingAcceptances"].as_i64().unwrap(),
                    )
                })
                .collect()
        }

        async fn invitation_of(&self, gathering: i64, member: i64) -> i64 {
            sqlx::query_scalar(
                "SELECT id FROM invitations WHERE gathering_id = $1 AND member_id = $2",
            )
            .bind(gathering)
            .bind(member)
            .fetch_one(&self.pool)
            .await
            .unwrap()
        }
    }

    fn mark(
        name: &str,
        taken_out: Option<&str>,
        status: Option<&str>,
    ) -> (String, Option<String>, Option<String>) {
        (
            name.to_owned(),
            taken_out.map(str::to_owned),
            status.map(str::to_owned),
        )
    }

    async fn shift(pool: &PgPool, gathering: i64, first: i32, last: i32) {
        sqlx::query("UPDATE gatherings SET first_day = $2, last_day = $3 WHERE id = $1")
            .bind(gathering)
            .bind(api::testing::day(first))
            .bind(api::testing::day(last))
            .execute(pool)
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn removal_takes_out_at_every_gathering_that_has_not_ended() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let upcoming = instance.gathering_in(project, 5, 6).await;
        let running = instance.gathering_in(project, 7, 8).await;
        let ended = instance.gathering_in(project, 9, 10).await;
        let cancelled = instance.gathering_in(project, 11, 12).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[clara, ben]).await;
        for gathering in [upcoming, running, ended, cancelled] {
            instance.respond(gathering, clara, "accepted").await;
        }
        shift(&instance.pool, running, -1, 1).await;
        shift(&instance.pool, ended, -5, -3).await;
        sqlx::query("UPDATE gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let (status, _) = instance
            .send(
                "POST",
                &format!("/api/gatherings/{upcoming}/notifications"),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(
            instance.lapsing(project).await,
            vec![("Ben".to_owned(), 0), ("Clara".to_owned(), 2)]
        );
        let removed = instance.remove(project, &[clara]).await;
        assert_eq!(removed, json!({ "count": 0, "removed": 1 }));
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
        for gathering in [upcoming, running] {
            assert_eq!(
                instance.marks(gathering).await,
                vec![
                    mark("Ben", None, None),
                    mark("Clara", Some("line_up"), None)
                ]
            );
        }
        assert_eq!(
            instance.marks(cancelled).await,
            vec![
                mark("Ben", None, None),
                mark("Clara", Some("line_up"), None)
            ]
        );
        assert_eq!(
            instance.marks(ended).await,
            vec![
                mark("Ben", None, None),
                mark("Clara", None, Some("accepted"))
            ]
        );
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM mail_outbox")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(recipients, vec!["Ben@example.org"]);
    }

    #[tokio::test]
    async fn removal_keeps_the_waiting_cancellation_mail() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        instance.respond(gathering, clara, "accepted").await;
        for path in [
            format!("/api/gatherings/{gathering}/notifications"),
            format!("/api/gatherings/{gathering}/cancellation"),
        ] {
            let (status, _) = instance.send("POST", &path, &Value::Null).await;
            assert!(status.is_success(), "{path}");
        }
        let waiting = || {
            sqlx::query_scalar::<_, String>("SELECT subject FROM mail_outbox WHERE sent_at IS NULL AND failed_at IS NULL ORDER BY id")
                .fetch_all(&instance.pool)
        };
        let before = waiting().await.unwrap();
        assert_eq!(before.len(), 2);
        instance.remove(project, &[clara]).await;
        assert_eq!(waiting().await.unwrap(), before);
        assert_eq!(
            instance.marks(gathering).await,
            vec![mark("Clara", Some("line_up"), None)]
        );
    }

    #[tokio::test]
    async fn removal_keeps_a_gathering_of_a_second_line_up() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let own = instance.gathering_in(oratorio, 5, 6).await;
        let shared = instance.gathering_in(oratorio, 7, 8).await;
        join(&instance.pool, shared, passion).await;
        let clara = instance.member("Clara").await;
        instance.add(oratorio, &[clara]).await;
        instance.add(passion, &[clara]).await;
        instance.respond(own, clara, "tentative").await;
        instance.respond(shared, clara, "accepted").await;
        assert_eq!(
            instance.lapsing(oratorio).await,
            vec![("Clara".to_owned(), 1)]
        );
        instance.remove(oratorio, &[clara]).await;
        assert_eq!(
            instance.marks(own).await,
            vec![mark("Clara", Some("line_up"), None)]
        );
        assert_eq!(
            instance.marks(shared).await,
            vec![mark("Clara", None, Some("accepted"))]
        );
        assert_eq!(instance.line_up(passion).await, vec!["Clara"]);
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn joins_and_removals_in_one_save() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        let dora = instance.member("Dora").await;
        instance.add(project, &[clara]).await;
        sqlx::query(
            "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true)",
        )
        .bind(gathering)
        .bind(dora)
        .execute(&instance.pool)
        .await
        .unwrap();
        let (status, body) = instance
            .send(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [ben], "removedMemberIds": [clara, dora, 999] }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(body, json!({ "count": 1, "removed": 1 }));
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
        assert_eq!(
            instance.marks(gathering).await,
            vec![
                mark("Ben", None, None),
                mark("Clara", Some("line_up"), None),
                mark("Dora", None, None)
            ]
        );
        let (status, _) = instance
            .send(
                "POST",
                "/api/projects/999/line-up",
                &json!({ "removedMemberIds": [ben] }),
            )
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
    }

    #[tokio::test]
    async fn member_in_both_lists_stays_as_is() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[clara, ben]).await;
        instance.respond(gathering, ben, "accepted").await;
        let (status, body) = instance
            .send(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "memberIds": [ben], "removedMemberIds": [ben, clara] }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        assert_eq!(body, json!({ "count": 0, "removed": 1 }));
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
        assert_eq!(
            instance.marks(gathering).await,
            vec![
                mark("Ben", None, Some("accepted")),
                mark("Clara", Some("line_up"), None)
            ]
        );
    }

    #[tokio::test]
    async fn joining_again_brings_back_all_but_gatherings_taken_off_by_hand() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let voice_test = instance.gathering_in(project, 5, 6).await;
        let rehearsal = instance.gathering_in(project, 7, 8).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        instance
            .send(
                "POST",
                &format!("/api/gatherings/{rehearsal}/notifications"),
                &Value::Null,
            )
            .await;
        let off = instance.invitation_of(voice_test, clara).await;
        let (status, _) = instance
            .send(
                "POST",
                &format!("/api/gatherings/{voice_test}/line-up"),
                &json!({ "takeOff": [off] }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        instance.remove(project, &[clara]).await;
        assert_eq!(
            instance.marks(voice_test).await,
            vec![mark("Clara", Some("gathering"), None)]
        );
        let added = instance.add(project, &[clara]).await;
        assert_eq!(added, json!({ "count": 1, "removed": 0 }));
        assert_eq!(
            instance.marks(voice_test).await,
            vec![mark("Clara", Some("gathering"), None)]
        );
        assert_eq!(
            instance.marks(rehearsal).await,
            vec![mark("Clara", None, None)]
        );
        let (notified, linked): (bool, bool) = sqlx::query_as(
            "SELECT notified, secret_hash IS NOT NULL FROM invitations WHERE gathering_id = $1",
        )
        .bind(rehearsal)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!((notified, linked), (false, false));
    }

    #[tokio::test]
    async fn entry_of_a_member_in_the_line_up() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let voice_test = instance.gathering_in(oratorio, 3, 4).await;
        let rehearsal = instance.gathering_in(oratorio, 5, 6).await;
        let concert = instance.gathering_in(oratorio, 7, 8).await;
        join(&instance.pool, concert, passion).await;
        instance.gathering_in(passion, 9, 9).await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(oratorio, &[clara]).await;
        instance.add(passion, &[clara]).await;
        instance.respond(rehearsal, clara, "accepted").await;
        sqlx::query("UPDATE invitations SET taken_out = 'gathering' WHERE gathering_id = $1")
            .bind(voice_test)
            .execute(&instance.pool)
            .await
            .unwrap();
        let (status, entry) = instance
            .send(
                "GET",
                &format!("/api/projects/{oratorio}/line-up/{clara}"),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{entry}");
        assert_eq!(entry["firstName"], "Clara");
        assert_eq!(entry["active"], true);
        let gatherings = entry["gatherings"].as_array().unwrap();
        assert_eq!(gatherings.len(), 3);
        assert_eq!(gatherings[0]["id"], voice_test);
        assert_eq!(gatherings[0]["takenOut"], true);
        assert_eq!(gatherings[1]["id"], rehearsal);
        assert_eq!(gatherings[1]["status"], "accepted");
        assert_eq!(gatherings[1]["takenOut"], false);
        assert_eq!(gatherings[1]["keptBy"], json!([]));
        assert_eq!(
            gatherings[1]["invitationId"],
            instance.invitation_of(rehearsal, clara).await
        );
        assert_eq!(gatherings[2]["status"], "pending");
        assert_eq!(gatherings[2]["notified"], false);
        assert_eq!(gatherings[2]["keptBy"], json!(["Passion"]));
        assert_eq!(gatherings[2]["firstDay"], day(7));
        assert_eq!(gatherings[2]["ended"], false);
        for path in [
            format!("/api/projects/{oratorio}/line-up/{ben}"),
            format!("/api/projects/999/line-up/{clara}"),
        ] {
            let (status, _) = instance.send("GET", &path, &Value::Null).await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{path}");
        }
    }

    #[tokio::test]
    async fn projects_that_ended_before_a_date_and_hold_members_are_locked() {
        let instance = instance().await;
        let clara = crate::invitations::testing::member(&instance.pool, "Clara", "de").await;
        let mut projects = Vec::new();
        for (name, gatherings, line_up, link, mail) in [
            ("Ended", vec![(-10, false)], true, false, false),
            ("Without gatherings", vec![], true, true, true),
            (
                "Later gathering",
                vec![(-10, false), (5, false)],
                true,
                true,
                true,
            ),
            (
                "Cancelled later gathering",
                vec![(-10, false), (-1, true)],
                true,
                true,
                true,
            ),
            (
                "Ended with only a link",
                vec![(-10, false)],
                false,
                true,
                false,
            ),
            (
                "Ended with only a mail",
                vec![(-10, false)],
                false,
                false,
                true,
            ),
            ("Ended and empty", vec![(-10, false)], false, false, false),
        ] {
            let project = instance.create(name).await;
            for (last, cancelled) in gatherings {
                let gathering =
                    crate::invitations::testing::gathering(&instance.pool, name, last - 1, last)
                        .await;
                sqlx::query("UPDATE gatherings SET cancelled_at = CASE WHEN $2 THEN now() END WHERE id = $1")
                    .bind(gathering)
                    .bind(cancelled)
                    .execute(&instance.pool)
                    .await
                    .unwrap();
                sqlx::query(
                    "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
                )
                .bind(gathering)
                .bind(project)
                .execute(&instance.pool)
                .await
                .unwrap();
            }
            if line_up {
                sqlx::query("INSERT INTO line_ups (project_id, member_id) VALUES ($1, $2)")
                    .bind(project)
                    .bind(clara)
                    .execute(&instance.pool)
                    .await
                    .unwrap();
            }
            if link {
                crate::project_links::testing::create(&instance.pool, project, clara).await;
            }
            if mail {
                sqlx::query("INSERT INTO mail_outbox (recipient, subject, text_body, html_body, member_id, project_id) VALUES ('clara@example.org', 's', 't', 'h', $1, $2)")
                    .bind(clara)
                    .bind(project)
                    .execute(&instance.pool)
                    .await
                    .unwrap();
            }
            projects.push(project);
        }
        let mut connection = instance.pool.acquire().await.unwrap();
        let ended = lock_ended_before(&mut connection, api::testing::day(-5))
            .await
            .unwrap();
        assert_eq!(ended, [projects[0], projects[4], projects[5]]);
    }

    async fn remover_of_line_up(
        pool: &PgPool,
        project: i64,
        members: &[i64],
    ) -> sqlx::Transaction<'static, sqlx::Postgres> {
        let mut remover = pool.begin().await.unwrap();
        let change: LineUpChange =
            serde_json::from_value(json!({ "removedMemberIds": members })).unwrap();
        let saved = write_line_up(&mut remover, project, &change, api::testing::day(0))
            .await
            .unwrap()
            .unwrap();
        assert_eq!(saved.removed, members.len());
        remover
    }

    fn started(
        instance: &Instance,
        method: &'static str,
        path: String,
        body: Value,
    ) -> tokio::task::JoinHandle<StatusCode> {
        let state = api::testing::state(instance.pool.clone());
        let cookie = instance.cookie.clone();
        tokio::spawn(async move {
            let (status, answer) =
                invitations::testing::send(state, &cookie, method, &path, &body).await;
            assert!(status.is_success(), "{path} {answer}");
            status
        })
    }

    async fn two_accepted(instance: &Instance, project: i64, gathering: i64) -> (i64, i64) {
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        instance.add(project, &[clara, ben]).await;
        instance.respond(gathering, clara, "accepted").await;
        instance.respond(gathering, ben, "accepted").await;
        (clara, ben)
    }

    fn clara_taken_out_and_ben_accepted() -> Vec<(String, Option<String>, Option<String>)> {
        vec![
            mark("Ben", None, Some("accepted")),
            mark("Clara", Some("line_up"), None),
        ]
    }

    #[tokio::test]
    async fn activation_during_a_removal_leaves_the_member_out() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let answered = instance.gathering_in(project, 5, 6).await;
        let by_hand = instance.gathering_in(project, 7, 8).await;
        let (clara, _) = two_accepted(&instance, project, answered).await;
        let off = instance.invitation_of(by_hand, clara).await;
        let (status, _) = instance
            .send(
                "POST",
                &format!("/api/gatherings/{by_hand}/line-up"),
                &json!({ "takeOff": [off] }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        let (_, members) = instance.send("GET", "/api/members", &Value::Null).await;
        let mut change = members
            .as_array()
            .unwrap()
            .iter()
            .find(|member| member["id"] == clara)
            .unwrap()
            .clone();
        instance.set_active(clara, false).await;
        let missed = instance.gathering_in(project, 9, 10).await;
        let remover = remover_of_line_up(&instance.pool, project, &[clara]).await;
        change["active"] = json!(true);
        let activating = started(&instance, "PUT", format!("/api/members/{clara}"), change);
        until_requests_wait(&instance.pool, 1).await;
        assert!(
            !activating.is_finished(),
            "the activation waits for the removal"
        );
        remover.commit().await.unwrap();
        assert_eq!(activating.await.unwrap(), StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec!["Ben"]);
        assert_eq!(
            instance.marks(answered).await,
            clara_taken_out_and_ben_accepted()
        );
        assert_eq!(
            instance.marks(by_hand).await,
            vec![
                mark("Ben", None, None),
                mark("Clara", Some("gathering"), None)
            ]
        );
        assert_eq!(instance.marks(missed).await, vec![]);
    }

    #[tokio::test]
    async fn join_through_a_link_during_a_removal() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let (clara, _) = two_accepted(&instance, project, gathering).await;
        let dora = instance.member("Dora").await;
        let secret = crate::project_links::testing::create(&instance.pool, project, dora).await;
        let remover = remover_of_line_up(&instance.pool, project, &[clara]).await;
        let joining = tokio::spawn({
            let state = api::testing::state(instance.pool.clone());
            let request = Request::put(format!("/api/project/gatherings/{gathering}/response"))
                .header(header::AUTHORIZATION, format!("Bearer {secret}"))
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(
                    json!({ "status": "accepted", "beds": "none", "car": "none" }).to_string(),
                ))
                .unwrap();
            async move { api::router(state).oneshot(request).await.unwrap().status() }
        });
        until_requests_wait(&instance.pool, 1).await;
        assert!(!joining.is_finished(), "the join waits for the removal");
        remover.commit().await.unwrap();
        assert_eq!(joining.await.unwrap(), StatusCode::OK);
        assert_eq!(instance.line_up(project).await, vec!["Ben", "Dora"]);
        assert_eq!(
            instance.marks(gathering).await,
            vec![
                mark("Ben", None, Some("accepted")),
                mark("Clara", Some("line_up"), None),
                mark("Dora", None, Some("accepted"))
            ]
        );
    }

    #[tokio::test]
    async fn gathering_joining_the_project_during_a_removal() {
        let instance = instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = instance.gathering_in(project, 5, 6).await;
        let (clara, _) = two_accepted(&instance, project, gathering).await;
        let joined = invitations::testing::gathering(&instance.pool, "Probe", 7, 8).await;
        let remover = remover_of_line_up(&instance.pool, project, &[clara]).await;
        let saving = started(
            &instance,
            "PUT",
            format!("/api/gatherings/{joined}"),
            gathering_with(7, 8, &[project]),
        );
        until_requests_wait(&instance.pool, 1).await;
        assert!(!saving.is_finished(), "the save waits for the removal");
        remover.commit().await.unwrap();
        assert_eq!(saving.await.unwrap(), StatusCode::OK);
        assert_eq!(instance.standing(joined).await, not_notified(&["Ben"]));
        assert_eq!(
            instance.marks(gathering).await,
            clara_taken_out_and_ben_accepted()
        );
    }

    #[tokio::test]
    async fn removals_from_both_line_ups_of_a_cancelled_gathering() {
        let instance = instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let cancelled = instance.gathering_in(oratorio, 5, 6).await;
        join(&instance.pool, cancelled, passion).await;
        let (clara, _) = two_accepted(&instance, oratorio, cancelled).await;
        instance.add(passion, &[clara]).await;
        for path in [
            format!("/api/gatherings/{cancelled}/notifications"),
            format!("/api/gatherings/{cancelled}/cancellation"),
        ] {
            let (status, _) = instance.send("POST", &path, &Value::Null).await;
            assert!(status.is_success(), "{path}");
        }
        let waiting = || {
            sqlx::query_as::<_, (String, String)>("SELECT recipient, subject FROM mail_outbox WHERE sent_at IS NULL AND failed_at IS NULL ORDER BY id")
                .fetch_all(&instance.pool)
        };
        let before = waiting().await.unwrap();
        assert_eq!(before.len(), 4);
        let remover = remover_of_line_up(&instance.pool, passion, &[clara]).await;
        let removing = started(
            &instance,
            "POST",
            format!("/api/projects/{oratorio}/line-up"),
            json!({ "removedMemberIds": [clara] }),
        );
        until_requests_wait(&instance.pool, 1).await;
        assert!(
            !removing.is_finished(),
            "the second removal waits for the first"
        );
        remover.commit().await.unwrap();
        assert_eq!(removing.await.unwrap(), StatusCode::CREATED);
        assert_eq!(instance.line_up(oratorio).await, vec!["Ben"]);
        assert_eq!(instance.line_up(passion).await, Vec::<String>::new());
        assert_eq!(
            instance.marks(cancelled).await,
            clara_taken_out_and_ben_accepted()
        );
        assert_eq!(waiting().await.unwrap(), before);
    }
}
