use std::fmt::Write;

use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgConnection};
use time::{Date, Duration, OffsetDateTime};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::invitations;
use crate::project_links;
use crate::projects::{self, Project};
use crate::secret;
use crate::validation::{ErrorCode, FieldError, field_error, holds_control_character, invalid};

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

const MAX_TITLE_LENGTH: usize = 200;
const MAX_PLACE_LENGTH: usize = 200;
const MAX_PLACES: usize = 20;
const MAX_DESCRIPTION_LENGTH: usize = 5000;
const COLUMNS: &str = "id, title, places, description, first_day, last_day, response_deadline_days, cancelled_at IS NOT NULL AS cancelled, ARRAY(SELECT project_id FROM gathering_projects WHERE gathering_id = gatherings.id ORDER BY project_id) AS project_ids, ARRAY(SELECT projects.id FROM gathering_projects JOIN projects ON projects.id = gathering_projects.project_id WHERE gathering_projects.gathering_id = gatherings.id ORDER BY lower(projects.name), projects.id) AS project_link_ids, ARRAY(SELECT projects.name FROM gathering_projects JOIN projects ON projects.id = gathering_projects.project_id WHERE gathering_projects.gathering_id = gatherings.id ORDER BY lower(projects.name), projects.id) AS project_names, EXISTS (SELECT 1 FROM invitations WHERE gathering_id = gatherings.id AND taken_out IS NULL) AS invited, (SELECT count(*) FROM invitations WHERE gathering_id = gatherings.id AND taken_out IS NULL) AS invitation_count";
/// The counts of the responses per status as columns, for a query over `invitations` joined with `responses`. An invitation without a response is pending. The query leaves out taken out invitations itself.
pub const RESPONSE_COUNTS: &str = "count(*) FILTER (WHERE responses.status = 'accepted') AS accepted, count(*) FILTER (WHERE responses.status = 'tentative') AS tentative, count(*) FILTER (WHERE responses.status = 'declined') AS declined, count(*) FILTER (WHERE responses.invitation_id IS NULL) AS pending, count(*) FILTER (WHERE invitations.notified) AS notified";

/// Joins the counts of the responses of each gathering as `counts`.
fn listed() -> String {
    format!(
        "LEFT JOIN LATERAL (SELECT {RESPONSE_COUNTS} FROM invitations LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = gatherings.id AND invitations.taken_out IS NULL) counts ON true"
    )
}

#[derive(sqlx::FromRow)]
struct Row {
    id: i64,
    title: String,
    places: Vec<String>,
    description: Option<String>,
    first_day: Date,
    last_day: Date,
    response_deadline_days: Option<i32>,
    cancelled: bool,
    project_ids: Vec<i64>,
    project_link_ids: Vec<i64>,
    project_names: Vec<String>,
    invited: bool,
    invitation_count: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct GatheringProject {
    pub id: i64,
    pub name: String,
}

/// A span of days on which the ensemble meets, as organizers see it.
#[expect(
    clippy::struct_excessive_bools,
    reason = "each flag is a separate field of the API contract"
)]
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Gathering {
    pub id: i64,
    pub title: String,
    /// The places in the order the organizer entered them.
    pub places: Vec<String>,
    pub description: Option<String>,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub first_day: Date,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub last_day: Date,
    /// Days before the first day at which responses close, or null without a deadline.
    pub response_deadline_days: Option<i32>,
    /// The first day minus the deadline minus one day, or null without a deadline.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub last_day_to_answer: Option<Date>,
    /// Whether the last day to answer has passed in the time zone of the instance.
    pub deadline_passed: bool,
    pub cancelled: bool,
    /// Whether the first day has begun in the time zone of the instance.
    pub begun: bool,
    /// Whether the last day has passed in the time zone of the instance.
    pub ended: bool,
    /// The ids of the projects the gathering lies in, in ascending order.
    pub project_ids: Vec<i64>,
    /// The projects the gathering lies in, by name ignoring case.
    pub projects: Vec<GatheringProject>,
    /// Whether any member stands at the gathering. A member taken out there does not.
    pub invited: bool,
    /// The number of members who stand at the gathering, through a line-up or not.
    pub invitation_count: i64,
}

impl Gathering {
    fn from_row(row: Row, today: Date) -> Self {
        let last_day_to_answer = row
            .response_deadline_days
            .and_then(|days| last_day_to_answer(row.first_day, days));
        Self {
            id: row.id,
            title: row.title,
            places: row.places,
            description: row.description,
            first_day: row.first_day,
            last_day: row.last_day,
            response_deadline_days: row.response_deadline_days,
            last_day_to_answer,
            deadline_passed: row.response_deadline_days.is_some()
                && last_day_to_answer.is_none_or(|day| day < today),
            cancelled: row.cancelled,
            begun: row.first_day <= today,
            ended: row.last_day < today,
            project_ids: row.project_ids,
            projects: row
                .project_link_ids
                .into_iter()
                .zip(row.project_names)
                .map(|(id, name)| GatheringProject { id, name })
                .collect(),
            invited: row.invited,
            invitation_count: row.invitation_count,
        }
    }
}

/// The first day minus the given days minus one, or `None` when that date cannot be represented.
fn last_day_to_answer(first_day: Date, days: i32) -> Option<Date> {
    first_day.checked_sub(Duration::days(i64::from(days) + 1))
}

/// How often a gathering changed since its creation and when it changed last.
#[derive(Clone, Debug, PartialEq, Eq, sqlx::FromRow)]
pub struct Revision {
    pub created_at: OffsetDateTime,
    pub changed_at: OffsetDateTime,
    /// The number of stored changes and cancellations.
    pub version: i32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct GatheringInput {
    pub title: String,
    /// The places in order. Each is trimmed and holds no comma.
    pub places: Vec<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub first_day: Date,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub last_day: Date,
    /// Days before the first day at which responses close. Null or absent means no deadline.
    #[serde(default)]
    #[schema(minimum = 1)]
    pub response_deadline_days: Option<i32>,
    /// The projects the gathering lies in. Absent means none.
    #[serde(default)]
    pub project_ids: Vec<i64>,
    /// The confirmation of a check of the join, which a save that lets a gathering with invited members join a project carries. Its presence selects the locks of a join.
    #[serde(default)]
    pub join_confirmation: Option<String>,
}

/// The projects a gathering would lie in after a save and its first and last day, as the form holds them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinCheckInput {
    #[serde(default)]
    pub project_ids: Vec<i64>,
    /// The first day as the form holds it, which decides the project of the old link.
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub first_day: Date,
    /// The last day as the form holds it. Before today no member of a line-up comes.
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub last_day: Date,
}

/// What a join does for one project the gathering does not lie in yet.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinedProject {
    pub id: i64,
    pub name: String,
    /// Invited members who enter the line-up because they accepted or accepted tentatively.
    pub entering: i64,
    /// Invited members who leave the gathering and become asked in the project.
    pub asked: i64,
    /// Those of the asked members who declined.
    pub declined: i64,
    /// Those of the asked members who never answered.
    pub never_answered: i64,
    /// Active members of the line-up who come to the gathering. 0 while the last day of the check lies before today.
    pub from_line_up: i64,
    /// Whether the old links of the members who become asked lead to this project. True for exactly one joining project.
    pub old_link: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LeavingMember {
    pub first_name: String,
    pub last_name: String,
}

/// The outcome of a join as it stands now. Invited members whom a line-up of a project of the gathering after the save holds are left as they are and counted nowhere but in `invitedCount`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinCheck {
    /// The members who stand at the gathering.
    pub invited_count: i64,
    /// The projects the gathering does not lie in yet, in ascending order of their ids.
    pub projects: Vec<JoinedProject>,
    /// The members who leave the gathering, by last name and then first name.
    pub leaving: Vec<LeavingMember>,
    /// Stands for exactly this outcome. A save carries it as `joinConfirmation`.
    pub confirmation: String,
}

/// Invitations per status, either of one gathering or of one member across the open gatherings of a project. An invitation without a response is pending.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, ToSchema, FromRow)]
pub struct ResponseCounts {
    pub accepted: i64,
    pub tentative: i64,
    pub declined: i64,
    pub pending: i64,
    /// The invitations whose member received a mail about the gathering, the ones a cancellation reaches.
    pub notified: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct ListedGathering {
    pub gathering: Gathering,
    pub counts: ResponseCounts,
}

#[derive(sqlx::FromRow)]
struct ListedRow {
    #[sqlx(flatten)]
    row: Row,
    #[sqlx(flatten)]
    counts: ResponseCounts,
}

/// Gatherings split at the present. Upcoming ones come first, ordered by first day. Past ones follow with the latest first. Every project follows in the order of the projects, so each id a gathering names stands among them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct GatheringList {
    pub upcoming: Vec<ListedGathering>,
    pub past: Vec<ListedGathering>,
    pub projects: Vec<Project>,
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(list_gatherings, create_gathering))
        .routes(routes!(get_gathering, change_gathering, delete_gathering))
        .routes(routes!(check_join))
}

#[utoipa::path(
    get,
    path = "/api/gatherings",
    responses(
        (status = 200, description = "Upcoming and past gatherings with every project", body = GatheringList),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_gatherings(_: Organizer, State(state): State<AppState>) -> Response {
    match gathering_list(&state).await {
        Ok(list) => Json(list).into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Every gathering and every project, read from one snapshot so the projects name each id the gatherings name.
async fn gathering_list(state: &AppState) -> Result<GatheringList, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let listed = listed();
    let query =
        format!("SELECT {COLUMNS}, counts.* FROM gatherings {listed} ORDER BY first_day, id");
    let rows = sqlx::query_as::<_, ListedRow>(sqlx::AssertSqlSafe(query))
        .fetch_all(&mut *transaction)
        .await?;
    let projects = projects::list(&mut transaction, today).await?;
    transaction.commit().await?;
    let (past, upcoming): (Vec<ListedGathering>, Vec<ListedGathering>) = rows
        .into_iter()
        .map(|listed| listed_gathering(listed, today))
        .partition(|listed| listed.gathering.ended);
    Ok(GatheringList {
        upcoming,
        past: past.into_iter().rev().collect(),
        projects,
    })
}

fn listed_gathering(listed: ListedRow, today: Date) -> ListedGathering {
    ListedGathering {
        gathering: Gathering::from_row(listed.row, today),
        counts: listed.counts,
    }
}

/// The gatherings of a project with the counts of their responses, ordered by first day.
pub async fn list_in_project(
    connection: &mut PgConnection,
    project_id: i64,
    today: Date,
) -> Result<Vec<ListedGathering>, sqlx::Error> {
    let listed = listed();
    let query = format!(
        "SELECT {COLUMNS}, counts.* FROM gatherings {listed} WHERE gatherings.id IN (SELECT gathering_id FROM gathering_projects WHERE project_id = $1) ORDER BY first_day, id"
    );
    Ok(sqlx::query_as::<_, ListedRow>(sqlx::AssertSqlSafe(query))
        .bind(project_id)
        .fetch_all(connection)
        .await?
        .into_iter()
        .map(|listed| listed_gathering(listed, today))
        .collect())
}

#[utoipa::path(
    post,
    path = "/api/gatherings",
    request_body = GatheringInput,
    responses(
        (status = 201, description = "Gathering created", body = Gathering),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Gathering invalid or a project gone, answered with `ValidationErrors`. A body without a required field or with a value of the wrong type gets a plain text answer instead", body = crate::validation::ValidationErrors),
    )
)]
async fn create_gathering(
    _: Organizer,
    State(state): State<AppState>,
    Json(input): Json<GatheringInput>,
) -> Response {
    create(&state, &input)
        .await
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

/// Creates a gathering in the projects it names, which stay locked until the memberships are written and the line-ups stand at it.
async fn create(state: &AppState, input: &GatheringInput) -> Result<Response, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    let mut errors = validate(input, today, None);
    errors.extend(deleted_projects(&mut transaction, &input.project_ids).await?);
    if !errors.is_empty() {
        return Ok(invalid(errors));
    }
    let query = "INSERT INTO gatherings (title, places, description, first_day, last_day, response_deadline_days) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id";
    let (id,): (i64,) = bind(sqlx::query_as(query), input)
        .fetch_one(&mut *transaction)
        .await?;
    write_projects(&mut transaction, id, &input.project_ids).await?;
    invitations::place_line_ups(&mut transaction, &[id], None, today).await?;
    let gathering = find(&mut transaction, id, today)
        .await?
        .ok_or(sqlx::Error::RowNotFound)?;
    transaction.commit().await?;
    Ok((StatusCode::CREATED, Json(gathering)).into_response())
}

/// One error at `projectIds` for each distinct named project that no longer exists, naming its id as `conflict`. Locks the rows of the others until the transaction ends, so none of them disappears before the memberships are written.
async fn deleted_projects(
    connection: &mut PgConnection,
    project_ids: &[i64],
) -> Result<Vec<FieldError>, sqlx::Error> {
    let existing: Vec<i64> =
        sqlx::query_scalar("SELECT id FROM projects WHERE id = ANY($1) ORDER BY id FOR SHARE")
            .bind(project_ids)
            .fetch_all(connection)
            .await?;
    Ok(deleted_errors(project_ids, &existing))
}

/// Locks for a save that joins projects with a confirmation: the named projects, then in one statement this gathering and the unended gatherings of the named projects, then the invitations of this gathering, in the order of every writer of a line-up. A response through a link waits on its invitation until the join commits. Returns the errors of `deleted_projects`.
async fn lock_for_join(
    connection: &mut PgConnection,
    id: i64,
    project_ids: &[i64],
    today: Date,
) -> Result<Vec<FieldError>, sqlx::Error> {
    let existing: Vec<i64> =
        sqlx::query_scalar("SELECT id FROM projects WHERE id = ANY($1) ORDER BY id FOR UPDATE")
            .bind(project_ids)
            .fetch_all(&mut *connection)
            .await?;
    sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 OR (id IN (SELECT gathering_id FROM gathering_projects WHERE project_id = ANY($2)) AND last_day >= $3) ORDER BY id FOR UPDATE")
        .bind(id)
        .bind(&existing)
        .bind(today)
        .execute(&mut *connection)
        .await?;
    sqlx::query("SELECT 1 FROM invitations WHERE gathering_id = $1 ORDER BY id FOR UPDATE")
        .bind(id)
        .execute(&mut *connection)
        .await?;
    Ok(deleted_errors(project_ids, &existing))
}

fn deleted_errors(project_ids: &[i64], existing: &[i64]) -> Vec<FieldError> {
    let mut named = project_ids.to_vec();
    named.sort_unstable();
    named.dedup();
    named
        .iter()
        .filter(|id| !existing.contains(id))
        .map(|id| FieldError {
            conflict: Some(id.to_string()),
            ..field_error("projectIds", ErrorCode::Deleted)
        })
        .collect()
}

async fn write_projects(
    connection: &mut PgConnection,
    id: i64,
    project_ids: &[i64],
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "DELETE FROM gathering_projects WHERE gathering_id = $1 AND NOT (project_id = ANY($2))",
    )
    .bind(id)
    .bind(project_ids)
    .execute(&mut *connection)
    .await?;
    sqlx::query("INSERT INTO gathering_projects (gathering_id, project_id) SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING")
        .bind(id)
        .bind(project_ids)
        .execute(connection)
        .await?;
    Ok(())
}

/// The distinct projects among the given ones that the gathering does not lie in yet, in ascending order.
fn joining(project_ids: &[i64], stored: &Gathering) -> Vec<i64> {
    let mut joining: Vec<i64> = project_ids
        .iter()
        .copied()
        .filter(|id| !stored.project_ids.contains(id))
        .collect();
    joining.sort_unstable();
    joining.dedup();
    joining
}

/// Refuses a join of a cancelled gathering. Leaving a project is always allowed.
fn join_error(project_ids: &[i64], stored: &Gathering) -> Option<FieldError> {
    (stored.cancelled && !joining(project_ids, stored).is_empty())
        .then(|| field_error("projectIds", ErrorCode::Cancelled))
}

#[derive(sqlx::FromRow)]
struct InvitedMember {
    invitation_id: i64,
    member_id: i64,
    secret_hash: Option<Vec<u8>>,
    status: Option<String>,
    comment: Option<String>,
    first_name: String,
    last_name: String,
    /// Whether a line-up of a project the gathering lies in after the save holds the member, so the join leaves the member as is.
    held: bool,
}

impl InvitedMember {
    fn enters(&self) -> bool {
        !self.held
            && self
                .status
                .as_deref()
                .is_some_and(|status| status != "declined")
    }

    fn becomes_asked(&self) -> bool {
        !self.held
            && self
                .status
                .as_deref()
                .is_none_or(|status| status == "declined")
    }

    fn declined(&self) -> bool {
        self.status.as_deref() == Some("declined")
    }
}

/// The outcome of a join under the state it was read from, with the members behind each count.
struct Outcome {
    invited: Vec<InvitedMember>,
    /// The projects the gathering joins with their names and the members of their line-ups who come, in ascending order of their ids.
    projects: Vec<(i64, String, Vec<i64>)>,
    old_link: Option<i64>,
}

impl Outcome {
    async fn read(
        connection: &mut PgConnection,
        id: i64,
        project_ids: &[i64],
        joining: &[i64],
        (first_day, last_day): (Date, Date),
        today: Date,
    ) -> Result<Self, sqlx::Error> {
        let invited: Vec<InvitedMember> = sqlx::query_as("SELECT invitations.id AS invitation_id, invitations.member_id, invitations.secret_hash, responses.status, responses.comment, members.first_name, members.last_name, EXISTS (SELECT 1 FROM line_ups WHERE line_ups.member_id = invitations.member_id AND line_ups.project_id = ANY($2)) AS held FROM invitations JOIN members ON members.id = invitations.member_id LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = $1 AND invitations.taken_out IS NULL ORDER BY lower(members.last_name), lower(members.first_name), invitations.member_id")
            .bind(id)
            .bind(project_ids)
            .fetch_all(&mut *connection)
            .await?;
        let names: Vec<(i64, String)> =
            sqlx::query_as("SELECT id, name FROM projects WHERE id = ANY($1) ORDER BY id")
                .bind(joining)
                .fetch_all(&mut *connection)
                .await?;
        let coming: Vec<(i64, i64)> = sqlx::query_as("SELECT line_ups.project_id, line_ups.member_id FROM line_ups JOIN members ON members.id = line_ups.member_id LEFT JOIN invitations ON invitations.gathering_id = $1 AND invitations.member_id = line_ups.member_id WHERE line_ups.project_id = ANY($2) AND $3 >= $4 AND members.active AND (invitations.id IS NULL OR invitations.taken_out = 'line_up') ORDER BY 1, 2")
            .bind(id)
            .bind(joining)
            .bind(last_day)
            .bind(today)
            .fetch_all(&mut *connection)
            .await?;
        let old_link: Option<i64> = sqlx::query_scalar("SELECT projects.id FROM projects LEFT JOIN gathering_projects ON gathering_projects.project_id = projects.id LEFT JOIN gatherings ON gatherings.id = gathering_projects.gathering_id WHERE projects.id = ANY($1) GROUP BY projects.id ORDER BY LEAST(min(gatherings.first_day), $2), lower(projects.name), projects.id LIMIT 1")
            .bind(joining)
            .bind(first_day)
            .fetch_optional(connection)
            .await?;
        let projects = names
            .into_iter()
            .map(|(project_id, name)| {
                let members = coming
                    .iter()
                    .filter(|(coming_to, _)| *coming_to == project_id)
                    .map(|(_, member_id)| *member_id)
                    .collect();
                (project_id, name, members)
            })
            .collect();
        Ok(Self {
            invited,
            projects,
            old_link,
        })
    }

    /// Whether the join makes the member asked. Without a joining project nobody becomes asked.
    fn asks(&self, member: &InvitedMember) -> bool {
        !self.projects.is_empty() && member.becomes_asked()
    }

    fn ids(&self, select: impl Fn(&InvitedMember) -> bool) -> Vec<i64> {
        let mut ids: Vec<i64> = self
            .invited
            .iter()
            .filter(|member| select(member))
            .map(|member| member.member_id)
            .collect();
        ids.sort_unstable();
        ids
    }

    fn coming_from_line_ups(&self) -> Vec<i64> {
        let mut members: Vec<i64> = self
            .projects
            .iter()
            .flat_map(|(_, _, coming)| coming.iter().copied())
            .collect();
        members.sort_unstable();
        members.dedup();
        members
    }

    fn confirmation(&self) -> String {
        confirmation(
            &self.ids(|_| true),
            &self.ids(InvitedMember::enters),
            &self.ids(|member| self.asks(member) && member.declined()),
            &self.ids(|member| self.asks(member) && !member.declined()),
            &self
                .projects
                .iter()
                .map(|(id, _, coming)| (*id, coming.clone()))
                .collect::<Vec<_>>(),
            self.old_link
                .filter(|_| self.invited.iter().any(|member| self.asks(member))),
        )
    }

    fn check(&self) -> JoinCheck {
        let count = |select: &dyn Fn(&InvitedMember) -> bool| {
            i64::try_from(self.invited.iter().filter(|member| select(member)).count())
                .unwrap_or(i64::MAX)
        };
        let entering = count(&InvitedMember::enters);
        let declined = count(&|member| self.asks(member) && member.declined());
        let never_answered = count(&|member| self.asks(member) && !member.declined());
        JoinCheck {
            invited_count: count(&|_| true),
            projects: self
                .projects
                .iter()
                .map(|(id, name, coming)| JoinedProject {
                    id: *id,
                    name: name.clone(),
                    entering,
                    asked: declined + never_answered,
                    declined,
                    never_answered,
                    from_line_up: i64::try_from(coming.len()).unwrap_or(i64::MAX),
                    old_link: self.old_link == Some(*id),
                })
                .collect(),
            leaving: self
                .invited
                .iter()
                .filter(|member| self.asks(member))
                .map(|member| LeavingMember {
                    first_name: member.first_name.clone(),
                    last_name: member.last_name.clone(),
                })
                .collect(),
            confirmation: self.confirmation(),
        }
    }

    /// Lets the members who declined or never answered become asked in each joined project and leave the gathering, with the old link for the project of the old link and each decline stored for each project, then puts the members who accepted in each line-up. The caller holds the locks of `lock_for_join` and has written the projects of the gathering.
    async fn store(
        &self,
        connection: &mut PgConnection,
        id: i64,
        today: Date,
    ) -> Result<(), sqlx::Error> {
        let joining: Vec<i64> = self.projects.iter().map(|(id, _, _)| *id).collect();
        let asked: Vec<&InvitedMember> = self
            .invited
            .iter()
            .filter(|member| self.asks(member))
            .collect();
        for &project_id in &joining {
            for member in &asked {
                let old_link = member
                    .secret_hash
                    .as_deref()
                    .filter(|_| self.old_link == Some(project_id))
                    .map(|secret_hash| (id, secret_hash));
                project_links::ask_through_join(connection, project_id, member.member_id, old_link)
                    .await?;
                if member.declined() {
                    project_links::store_decline(
                        connection,
                        project_id,
                        member.member_id,
                        id,
                        member.comment.as_deref(),
                    )
                    .await?;
                }
            }
        }
        let leaving: Vec<i64> = asked.iter().map(|member| member.invitation_id).collect();
        invitations::delete(connection, &leaving).await?;
        let entering = self.ids(InvitedMember::enters);
        for &project_id in &joining {
            projects::join_line_up(connection, project_id, &entering, today).await?;
        }
        Ok(())
    }
}

/// The hex SHA-256 of a canonical form of the outcome of a join, which stands for exactly the members behind each count and, when a member becomes asked, the project of the old link. Each list of members is in ascending order, and the projects are in ascending order of their ids.
fn confirmation(
    invited: &[i64],
    entering: &[i64],
    declined: &[i64],
    never_answered: &[i64],
    from_line_up: &[(i64, Vec<i64>)],
    old_link: Option<i64>,
) -> String {
    let list = |ids: &[i64]| ids.iter().map(i64::to_string).collect::<Vec<_>>().join(",");
    let mut canonical = format!(
        "invited {}\nentering {}\ndeclined {}\nnever answered {}\n",
        list(invited),
        list(entering),
        list(declined),
        list(never_answered)
    );
    for (project_id, coming) in from_line_up {
        writeln!(
            canonical,
            "project {project_id} from line-up {}",
            list(coming)
        )
        .expect("writing to a string cannot fail");
    }
    if let Some(project_id) = old_link {
        writeln!(canonical, "old link {project_id}").expect("writing to a string cannot fail");
    }
    secret::hex_sha256(&canonical)
}

#[utoipa::path(
    get,
    path = "/api/gatherings/{id}",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 200, description = "The gathering", body = Gathering),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
    )
)]
async fn get_gathering(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    match find(&mut connection, id, state.time_zone.today()).await {
        Ok(Some(gathering)) => Json(gathering).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

#[utoipa::path(
    put,
    path = "/api/gatherings/{id}",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = GatheringInput,
    responses(
        (status = 200, description = "Gathering changed", body = Gathering),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "Change invalid, a join refused, a project gone or the gathering has ended, answered with `ValidationErrors`. A body without a required field or with a value of the wrong type gets a plain text answer instead", body = crate::validation::ValidationErrors),
    )
)]
async fn change_gathering(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<GatheringInput>,
) -> Response {
    change(&state, id, &input)
        .await
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

/// Changes a gathering under the lock of its row, so neither the stored first day nor its invitations can change between validation and update. It locks the named projects before the gathering, in the order of every writer of a line-up. A save with a confirmation of a join takes the locks of `lock_for_join` and joins the invited members as the outcome under these locks says, when the confirmation stands for it and the line-ups place exactly the members of the line-ups who come in that outcome. Any other save that would join a gathering with invited members is refused with `changed`.
async fn change(
    state: &AppState,
    id: i64,
    input: &GatheringInput,
) -> Result<Response, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    let deleted = if input.join_confirmation.is_some() {
        lock_for_join(&mut transaction, id, &input.project_ids, today).await?
    } else {
        let deleted = deleted_projects(&mut transaction, &input.project_ids).await?;
        sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
            .bind(id)
            .execute(&mut *transaction)
            .await?;
        deleted
    };
    let Some(stored) = find(&mut transaction, id, today).await? else {
        return Ok(StatusCode::NOT_FOUND.into_response());
    };
    if stored.ended {
        return Ok(invalid(vec![field_error("gathering", ErrorCode::Ended)]));
    }
    let mut errors = validate(input, today, Some(&stored));
    errors.extend(join_error(&input.project_ids, &stored));
    errors.extend(deleted);
    if !errors.is_empty() {
        return Ok(invalid(errors));
    }
    let joining = joining(&input.project_ids, &stored);
    let outcome = match &input.join_confirmation {
        _ if joining.is_empty() => None,
        None if stored.invited => return Ok(changed()),
        None => None,
        Some(confirmation) => {
            let outcome = Outcome::read(
                &mut transaction,
                id,
                &input.project_ids,
                &joining,
                (input.first_day, input.last_day),
                today,
            )
            .await?;
            if outcome.confirmation() != *confirmation {
                return Ok(changed());
            }
            Some(outcome)
        }
    };
    write_projects(&mut transaction, id, &input.project_ids).await?;
    let query = "UPDATE gatherings SET title = $1, places = $2, description = $3, first_day = $4, last_day = $5, response_deadline_days = $6, version = version + 1, changed_at = statement_timestamp() WHERE id = $7 RETURNING id";
    bind(sqlx::query_as::<_, (i64,)>(query), input)
        .bind(id)
        .fetch_one(&mut *transaction)
        .await?;
    if let Some(outcome) = &outcome {
        outcome.store(&mut transaction, id, today).await?;
    }
    let (placed, _) = invitations::place_line_ups(&mut transaction, &[id], None, today).await?;
    if outcome.is_some_and(|outcome| outcome.coming_from_line_ups() != placed) {
        return Ok(changed());
    }
    let gathering = find(&mut transaction, id, today)
        .await?
        .ok_or(sqlx::Error::RowNotFound)?;
    transaction.commit().await?;
    Ok(Json(gathering).into_response())
}

#[utoipa::path(
    delete,
    path = "/api/gatherings/{id}",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 204, description = "Gathering deleted with everything that refers to it. A gathering neither cancelled nor ended queues the cancellation mail first, for every notified member and every member a mail of a project named it to, unless taken out there. A waiting cancellation mail stays and goes out"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
    )
)]
async fn delete_gathering(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    match delete(&state, id).await {
        Ok(true) => StatusCode::NO_CONTENT.into_response(),
        Ok(false) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Deletes a gathering under the lock of its row. An open gathering is cancelled first and its cancellation mails are queued before the row goes, so a deletion of a member that holds its row never waits on an invitation this transaction holds. At a gathering cancelled earlier, the invitations are locked before their waiting mails, in the order a deletion of a member takes them. The foreign keys take the invitations, their responses, the mail that still names an invitation and every other row that names the gathering along. Returns whether the gathering existed.
async fn delete(state: &AppState, id: i64) -> Result<bool, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    if find_for_update(&mut transaction, id, today)
        .await?
        .is_none()
    {
        return Ok(false);
    }
    invitations::cancel_before_deletion(&mut transaction, id, today, &state.mail_instance())
        .await?;
    sqlx::query("DELETE FROM gatherings WHERE id = $1")
        .bind(id)
        .execute(&mut *transaction)
        .await?;
    transaction.commit().await?;
    Ok(true)
}

fn changed() -> Response {
    invalid(vec![field_error("projectIds", ErrorCode::Changed)])
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/join-check",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = JoinCheckInput,
    responses(
        (status = 200, description = "The outcome of the join as it stands now. Nothing is stored.", body = JoinCheck),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled or has ended, or a project is gone", body = crate::validation::ValidationErrors),
    )
)]
async fn check_join(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<JoinCheckInput>,
) -> Response {
    join_check(
        &state,
        id,
        &input.project_ids,
        (input.first_day, input.last_day),
    )
    .await
    .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

async fn join_check(
    state: &AppState,
    id: i64,
    project_ids: &[i64],
    days: (Date, Date),
) -> Result<Response, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let existing: Vec<i64> = sqlx::query_scalar("SELECT id FROM projects WHERE id = ANY($1)")
        .bind(project_ids)
        .fetch_all(&mut *transaction)
        .await?;
    let deleted = deleted_errors(project_ids, &existing);
    let Some(stored) = find(&mut transaction, id, today).await? else {
        return Ok(StatusCode::NOT_FOUND.into_response());
    };
    if stored.ended {
        return Ok(invalid(vec![field_error("gathering", ErrorCode::Ended)]));
    }
    let mut errors: Vec<FieldError> = join_error(project_ids, &stored).into_iter().collect();
    errors.extend(deleted);
    if !errors.is_empty() {
        return Ok(invalid(errors));
    }
    let joining = joining(project_ids, &stored);
    let outcome = Outcome::read(&mut transaction, id, project_ids, &joining, days, today).await?;
    transaction.rollback().await?;
    Ok(Json(outcome.check()).into_response())
}

/// Locks the gatherings of the given projects that have not ended on the given date, cancelled ones included, in the order of their ids, and returns their ids. Saving a line-up, joining it through a link to a project and an activation lock this set, so that two of them that share a cancelled gathering see the rows of the line-up the other left when one checks whether another line-up holds the member.
pub async fn lock_unended_in_projects(
    connection: &mut PgConnection,
    project_ids: &[i64],
    today: Date,
) -> Result<Vec<i64>, sqlx::Error> {
    sqlx::query_scalar("SELECT id FROM gatherings WHERE id IN (SELECT gathering_id FROM gathering_projects WHERE project_id = ANY($1)) AND last_day >= $2 ORDER BY id FOR UPDATE")
        .bind(project_ids)
        .bind(today)
        .fetch_all(connection)
        .await
}

/// Marks a gathering as cancelled unless it is cancelled already or has ended. Locks the row first, so the time of the change follows any edit that held the lock. Returns the gathering as it was cancelled, or `None` when nothing changed.
pub async fn cancel(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<Gathering>, sqlx::Error> {
    sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
        .bind(id)
        .execute(&mut *connection)
        .await?;
    let query = format!(
        "UPDATE gatherings SET cancelled_at = now(), version = version + 1, changed_at = statement_timestamp() WHERE id = $1 AND cancelled_at IS NULL AND last_day >= $2 RETURNING {COLUMNS}"
    );
    Ok(sqlx::query_as::<_, Row>(sqlx::AssertSqlSafe(query))
        .bind(id)
        .bind(today)
        .fetch_optional(connection)
        .await?
        .map(|row| Gathering::from_row(row, today)))
}

/// The gathering with this id, judged against the given date. Locks its row until the transaction ends, so a cancellation, an invitation and a change of the same gathering cannot interleave. Reads the gathering only after the lock is held, so its invitations and projects include what the previous holder of the lock committed.
pub async fn find_for_update(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<Gathering>, sqlx::Error> {
    sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
        .bind(id)
        .execute(&mut *connection)
        .await?;
    find(connection, id, today).await
}

/// The gathering with this id, judged against the given date.
pub async fn find(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<Gathering>, sqlx::Error> {
    let query = format!("SELECT {COLUMNS} FROM gatherings WHERE id = $1");
    Ok(sqlx::query_as::<_, Row>(sqlx::AssertSqlSafe(query))
        .bind(id)
        .fetch_optional(connection)
        .await?
        .map(|row| Gathering::from_row(row, today)))
}

/// The gathering with this id and its revision, read in one statement so both describe the same state.
pub async fn find_with_revision(
    connection: &mut PgConnection,
    id: i64,
    today: Date,
) -> Result<Option<(Gathering, Revision)>, sqlx::Error> {
    let query =
        format!("SELECT {COLUMNS}, created_at, changed_at, version FROM gatherings WHERE id = $1");
    let Some(row) = sqlx::query(sqlx::AssertSqlSafe(query))
        .bind(id)
        .fetch_optional(connection)
        .await?
    else {
        return Ok(None);
    };
    Ok(Some((
        Gathering::from_row(Row::from_row(&row)?, today),
        Revision::from_row(&row)?,
    )))
}

fn bind<'q, O>(
    query: sqlx::query::QueryAs<'q, sqlx::Postgres, O, sqlx::postgres::PgArguments>,
    input: &'q GatheringInput,
) -> sqlx::query::QueryAs<'q, sqlx::Postgres, O, sqlx::postgres::PgArguments> {
    query
        .bind(input.title.trim())
        .bind(
            input
                .places
                .iter()
                .map(|place| place.trim())
                .collect::<Vec<_>>(),
        )
        .bind(
            input
                .description
                .as_deref()
                .map(str::trim)
                .filter(|description| !description.is_empty()),
        )
        .bind(input.first_day)
        .bind(input.last_day)
        .bind(input.response_deadline_days)
}

/// The errors of each field. A first day or a last day to answer before today is refused unless it equals the stored one of the gathering that changes.
fn validate(input: &GatheringInput, today: Date, stored: Option<&Gathering>) -> Vec<FieldError> {
    let stored_first_day = stored.map(|gathering| gathering.first_day);
    let mut errors = Vec::new();
    let title = input.title.trim();
    let title_length = title.chars().count();
    if title_length == 0 {
        errors.push(field_error("title", ErrorCode::Required));
    } else if title_length > MAX_TITLE_LENGTH {
        errors.push(field_error("title", ErrorCode::TooLong));
    } else if holds_control_character(title, false) {
        errors.push(field_error("title", ErrorCode::Invalid));
    }
    if let Some(code) = places_error(&input.places) {
        errors.push(field_error("places", code));
    }
    if let Some(description) = input.description.as_deref().map(str::trim) {
        if description.chars().count() > MAX_DESCRIPTION_LENGTH {
            errors.push(field_error("description", ErrorCode::TooLong));
        } else if holds_control_character(description, true) {
            errors.push(field_error("description", ErrorCode::Invalid));
        }
    }
    if input.first_day < today && Some(input.first_day) != stored_first_day {
        errors.push(field_error("firstDay", ErrorCode::FirstDayInPast));
    }
    if input.last_day < input.first_day {
        errors.push(field_error("lastDay", ErrorCode::BeforeFirstDay));
    } else if input.last_day.next_day().is_none() {
        errors.push(field_error("lastDay", ErrorCode::Invalid));
    }
    if let Some(code) = deadline_error(input, today, stored) {
        errors.push(field_error("responseDeadlineDays", code));
    }
    errors
}

fn places_error(places: &[String]) -> Option<ErrorCode> {
    let trimmed: Vec<&str> = places.iter().map(|place| place.trim()).collect();
    if trimmed.is_empty() || trimmed.iter().any(|place| place.is_empty()) {
        return Some(ErrorCode::Required);
    }
    if trimmed.len() > MAX_PLACES {
        return Some(ErrorCode::TooMany);
    }
    if trimmed
        .iter()
        .any(|place| place.chars().count() > MAX_PLACE_LENGTH)
    {
        return Some(ErrorCode::TooLong);
    }
    if trimmed
        .iter()
        .any(|place| holds_control_character(place, false))
    {
        return Some(ErrorCode::Invalid);
    }
    if trimmed.iter().any(|place| place.contains(',')) {
        return Some(ErrorCode::Comma);
    }
    let mut seen = std::collections::HashSet::new();
    if !trimmed
        .iter()
        .all(|place| seen.insert(place.to_lowercase()))
    {
        return Some(ErrorCode::Duplicate);
    }
    None
}

fn deadline_error(
    input: &GatheringInput,
    today: Date,
    stored: Option<&Gathering>,
) -> Option<ErrorCode> {
    let days = input.response_deadline_days?;
    if days < 1 {
        return Some(ErrorCode::Invalid);
    }
    let last_day = last_day_to_answer(input.first_day, days);
    let unchanged = last_day.is_some()
        && stored.is_some_and(|gathering| gathering.last_day_to_answer == last_day);
    if last_day.is_none_or(|day| day < today) && !unchanged {
        return Some(ErrorCode::DeadlineInPast);
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::Duration;
    use time::macros::date;

    fn fixed_day() -> Date {
        date!(2027 - 03 - 14)
    }

    fn row_with_deadline(first_day: Date, days: Option<i32>) -> Row {
        Row {
            id: 1,
            title: "t".to_owned(),
            places: vec!["l".to_owned()],
            description: None,
            first_day,
            last_day: first_day,
            response_deadline_days: days,
            cancelled: false,
            project_ids: vec![],
            project_link_ids: vec![],
            project_names: vec![],
            invited: false,
            invitation_count: 0,
        }
    }

    #[test]
    fn begins_on_its_first_day() {
        let row = || row_with_deadline(fixed_day(), None);
        let on_first_day = Gathering::from_row(row(), fixed_day());
        assert!(on_first_day.begun);
        assert!(!on_first_day.ended);
        assert!(!Gathering::from_row(row(), fixed_day() - Duration::days(1)).begun);
    }

    fn input(first_day: Date, last_day: Date) -> GatheringInput {
        GatheringInput {
            title: "Rehearsal weekend".to_owned(),
            places: vec!["Drübeck Abbey".to_owned()],
            description: None,
            first_day,
            last_day,
            response_deadline_days: None,
            project_ids: vec![],
            join_confirmation: None,
        }
    }

    #[test]
    fn equal_outcomes_have_equal_confirmations() {
        let one = confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![4])], Some(7));
        let other = confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![4])], Some(7));
        assert_eq!(one, other);
        assert_eq!(one.len(), 64);
    }

    #[test]
    fn outcomes_with_equal_counts_and_other_members_differ() {
        let one = confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![4])], Some(7));
        for other in [
            confirmation(&[1, 2, 3], &[2], &[1], &[3], &[(7, vec![4])], Some(7)),
            confirmation(&[1, 2, 3], &[1], &[3], &[2], &[(7, vec![4])], Some(7)),
            confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![5])], Some(7)),
            confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(8, vec![4])], Some(7)),
            confirmation(&[1, 2, 6], &[1], &[2], &[3], &[(7, vec![4])], Some(7)),
            confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![4])], Some(8)),
        ] {
            assert_ne!(one, other);
        }
    }

    fn stored_gathering(first_day: Date, days: Option<i32>, today: Date) -> Gathering {
        Gathering::from_row(row_with_deadline(first_day, days), today)
    }

    fn first_day_in_past() -> Vec<FieldError> {
        vec![field_error("firstDay", ErrorCode::FirstDayInPast)]
    }

    #[test]
    fn refuses_new_first_day_in_past() {
        let yesterday = fixed_day() - Duration::days(1);
        assert_eq!(
            validate(&input(yesterday, fixed_day()), fixed_day(), None),
            first_day_in_past()
        );
    }

    #[test]
    fn accepts_today_as_first_and_last_day() {
        assert_eq!(
            validate(&input(fixed_day(), fixed_day()), fixed_day(), None),
            vec![]
        );
    }

    #[test]
    fn accepts_unchanged_first_day_in_past() {
        let stored = fixed_day() - Duration::days(2);
        assert_eq!(
            validate(
                &input(stored, fixed_day()),
                fixed_day(),
                Some(&stored_gathering(stored, None, fixed_day()))
            ),
            vec![]
        );
    }

    #[test]
    fn refuses_last_day_without_a_following_day() {
        assert_eq!(
            validate(&input(Date::MAX, Date::MAX), fixed_day(), None),
            vec![field_error("lastDay", ErrorCode::Invalid)]
        );
    }

    #[test]
    fn refuses_changed_first_day_in_past() {
        let stored = fixed_day() - Duration::days(2);
        let changed = fixed_day() - Duration::days(1);
        assert_eq!(
            validate(
                &input(changed, fixed_day()),
                fixed_day(),
                Some(&stored_gathering(stored, None, fixed_day()))
            ),
            first_day_in_past()
        );
    }

    fn places_error_of(places: &[&str]) -> Vec<FieldError> {
        let input = GatheringInput {
            places: places.iter().map(|&place| place.to_owned()).collect(),
            ..input(fixed_day(), fixed_day())
        };
        validate(&input, fixed_day(), None)
    }

    fn places(code: ErrorCode) -> Vec<FieldError> {
        vec![field_error("places", code)]
    }

    #[test]
    fn refuses_empty_places() {
        assert_eq!(places_error_of(&[]), places(ErrorCode::Required));
        assert_eq!(
            places_error_of(&["Köln", "  "]),
            places(ErrorCode::Required)
        );
    }

    #[test]
    fn refuses_place_with_a_comma() {
        assert_eq!(places_error_of(&["Köln, Dom"]), places(ErrorCode::Comma));
    }

    #[test]
    fn refuses_place_too_long() {
        assert_eq!(places_error_of(&[&"x".repeat(200)]), vec![]);
        assert_eq!(
            places_error_of(&[&"x".repeat(201)]),
            places(ErrorCode::TooLong)
        );
    }

    #[test]
    fn refuses_same_place_twice_without_regard_to_case() {
        assert_eq!(
            places_error_of(&["Köln", "köln"]),
            places(ErrorCode::Duplicate)
        );
    }

    #[test]
    fn refuses_place_with_a_control_character_before_comma_and_duplicate() {
        assert_eq!(
            places_error_of(&["Köln", "Düssel\u{7f}dorf"]),
            places(ErrorCode::Invalid)
        );
        assert_eq!(
            places_error_of(&["Köln, Dom\u{0}"]),
            places(ErrorCode::Invalid)
        );
        assert_eq!(
            places_error_of(&["Köln\u{0}", "köln\u{0}"]),
            places(ErrorCode::Invalid)
        );
        assert_eq!(places_error_of(&["Köln\n"]), vec![]);
    }

    #[test]
    fn refuses_more_than_twenty_places() {
        let names: Vec<String> = (1..=21).map(|number| format!("Ort {number}")).collect();
        let names: Vec<&str> = names.iter().map(String::as_str).collect();
        assert_eq!(places_error_of(&names[..20]), vec![]);
        assert_eq!(places_error_of(&names), places(ErrorCode::TooMany));
    }

    fn with_deadline(first_day: Date, days: i32) -> GatheringInput {
        GatheringInput {
            response_deadline_days: Some(days),
            ..input(first_day, first_day)
        }
    }

    fn deadline_error(code: ErrorCode) -> Vec<FieldError> {
        vec![field_error("responseDeadlineDays", code)]
    }

    #[test]
    fn last_day_to_answer() {
        let gathering = stored_gathering(fixed_day(), Some(7), date!(2027 - 03 - 01));
        assert_eq!(gathering.last_day_to_answer, Some(date!(2027 - 03 - 06)));
        assert!(!gathering.deadline_passed);
    }

    #[test]
    fn smallest_deadline() {
        let gathering = stored_gathering(fixed_day(), Some(1), date!(2027 - 03 - 01));
        assert_eq!(gathering.last_day_to_answer, Some(date!(2027 - 03 - 12)));
    }

    #[test]
    fn no_deadline() {
        let gathering = stored_gathering(fixed_day(), None, fixed_day());
        assert_eq!(gathering.last_day_to_answer, None);
        assert!(!gathering.deadline_passed);
    }

    #[test]
    fn deadline_passes_after_the_last_day_to_answer() {
        assert!(!stored_gathering(fixed_day(), Some(7), date!(2027 - 03 - 06)).deadline_passed);
        let passed = stored_gathering(fixed_day(), Some(7), date!(2027 - 03 - 07));
        assert!(passed.deadline_passed);
        assert!(!passed.begun);
    }

    #[test]
    fn zero_days() {
        assert_eq!(
            validate(&with_deadline(fixed_day(), 0), date!(2027 - 03 - 01), None),
            deadline_error(ErrorCode::Invalid)
        );
    }

    #[test]
    fn last_day_to_answer_is_today() {
        assert_eq!(
            validate(&with_deadline(fixed_day(), 7), date!(2027 - 03 - 06), None),
            vec![]
        );
    }

    #[test]
    fn last_day_to_answer_in_the_past() {
        assert_eq!(
            validate(&with_deadline(fixed_day(), 7), date!(2027 - 03 - 07), None),
            deadline_error(ErrorCode::DeadlineInPast)
        );
    }

    #[test]
    fn huge_number_of_days() {
        assert_eq!(
            validate(
                &with_deadline(fixed_day(), 2_000_000_000),
                date!(2027 - 03 - 01),
                None
            ),
            deadline_error(ErrorCode::DeadlineInPast)
        );
    }

    #[test]
    fn other_change_after_the_deadline() {
        let today = date!(2027 - 03 - 07);
        let gathering = stored_gathering(fixed_day(), Some(7), today);
        assert_eq!(
            validate(&with_deadline(fixed_day(), 7), today, Some(&gathering)),
            vec![]
        );
    }

    #[test]
    fn moved_first_day_after_the_deadline() {
        let today = date!(2027 - 03 - 07);
        let gathering = stored_gathering(fixed_day(), Some(7), today);
        let moved = date!(2027 - 03 - 21);
        assert_eq!(
            validate(&with_deadline(moved, 7), today, Some(&gathering)),
            vec![]
        );
        let changed = stored_gathering(moved, Some(7), today);
        assert_eq!(changed.last_day_to_answer, Some(date!(2027 - 03 - 13)));
        assert!(!changed.deadline_passed);
    }

    #[test]
    fn moving_the_deadline_into_the_past() {
        let today = date!(2027 - 03 - 07);
        let first_day = date!(2027 - 03 - 21);
        let gathering = stored_gathering(first_day, Some(7), today);
        assert_eq!(
            validate(&with_deadline(first_day, 14), today, Some(&gathering)),
            deadline_error(ErrorCode::DeadlineInPast)
        );
    }

    #[test]
    fn removing_a_passed_deadline() {
        let today = date!(2027 - 03 - 07);
        let gathering = stored_gathering(fixed_day(), Some(7), today);
        assert_eq!(
            validate(&input(fixed_day(), fixed_day()), today, Some(&gathering)),
            vec![]
        );
    }

    mod integration {
        use super::*;
        use crate::access::testing::signed_in_organizer;
        use crate::api;
        use crate::database::testing::fresh_database;
        use axum::body::{Body, to_bytes};
        use axum::http::{Request, header};
        use serde_json::{Value, json};
        use tower::ServiceExt;

        fn today() -> Date {
            api::testing::day(0)
        }

        async fn send(
            pool: &sqlx::PgPool,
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
            let response = api::router(api::testing::state(pool.clone()))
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

        fn day(offset: i64) -> String {
            (today() + Duration::days(offset)).to_string()
        }

        fn weekend(first: i64, last: i64) -> Value {
            json!({ "title": "Rehearsal weekend", "places": ["Drübeck Abbey"], "firstDay": day(first), "lastDay": day(last) })
        }

        #[tokio::test]
        async fn create_a_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (status, created) =
                send(&pool, &cookie, "POST", "/api/gatherings", &weekend(10, 12)).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(created["cancelled"], false);
            assert_eq!(created["ended"], false);
            assert_eq!(created["description"], Value::Null);
            let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
            assert_eq!(list["upcoming"][0]["gathering"]["id"], created["id"]);
            assert_eq!(list["past"], json!([]));
        }

        #[tokio::test]
        async fn places_keep_their_order_and_are_trimmed() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let mut body = weekend(10, 12);
            body["places"] = json!([" Düsseldorf ", "Köln"]);
            let (status, created) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(created["places"], json!(["Düsseldorf", "Köln"]));
        }

        #[tokio::test]
        async fn refuses_empty_list_of_places() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let mut body = weekend(10, 12);
            body["places"] = json!([]);
            let (status, refused) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                refused,
                json!({ "errors": [{ "field": "places", "code": "required" }] })
            );
        }

        #[tokio::test]
        async fn refuses_control_characters() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            for (field, value, refused_at) in [
                ("title", json!("Probe\u{0}wochenende"), "title"),
                ("places", json!(["Köln", "Düssel\u{7f}dorf"]), "places"),
                ("description", json!("Ein\u{0}singen"), "description"),
                ("description", json!("Ein\u{1b}singen"), "description"),
            ] {
                let mut body = weekend(10, 12);
                body[field] = value;
                let (status, refused) =
                    send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
                assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
                assert_eq!(
                    refused,
                    json!({ "errors": [{ "field": refused_at, "code": "invalid" }] })
                );
            }
            let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
            assert_eq!(list["upcoming"], json!([]));
            let (_, created) =
                send(&pool, &cookie, "POST", "/api/gatherings", &weekend(10, 12)).await;
            let path = format!("/api/gatherings/{}", created["id"]);
            let mut change = weekend(10, 12);
            change["title"] = json!("Probe\nKonzert");
            let (status, refused) = send(&pool, &cookie, "PUT", &path, &change).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                refused,
                json!({ "errors": [{ "field": "title", "code": "invalid" }] })
            );
            let (_, kept) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
            assert_eq!(kept["title"], "Rehearsal weekend");
        }

        #[tokio::test]
        async fn keeps_line_breaks_and_tabs_in_the_description() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let mut body = weekend(10, 12);
            body["places"] = json!(["Köln\n"]);
            body["description"] = json!("Ablauf:\r\n\tEinsingen");
            let (status, created) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(created["places"], json!(["Köln"]));
            assert_eq!(created["description"], "Ablauf:\r\n\tEinsingen");
        }

        #[tokio::test]
        async fn create_with_and_without_a_deadline() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let mut body = weekend(8, 9);
            body["responseDeadlineDays"] = json!(7);
            let (status, created) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
            assert_eq!(status, StatusCode::CREATED);
            assert_eq!(created["responseDeadlineDays"], 7);
            assert_eq!(created["lastDayToAnswer"], day(0));
            assert_eq!(created["deadlinePassed"], false);
            let (_, plain) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(8, 9)).await;
            assert_eq!(plain["responseDeadlineDays"], Value::Null);
            assert_eq!(plain["lastDayToAnswer"], Value::Null);
            assert_eq!(plain["deadlinePassed"], false);
            body = weekend(7, 9);
            body["responseDeadlineDays"] = json!(7);
            let (status, refused) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                refused,
                json!({ "errors": [{ "field": "responseDeadlineDays", "code": "deadlineInPast" }] })
            );
        }

        #[tokio::test]
        async fn change_after_the_deadline() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let id = invitations::testing::gathering(&pool, "Rehearsal weekend", 7, 9).await;
            sqlx::query("UPDATE gatherings SET response_deadline_days = 7 WHERE id = $1")
                .bind(id)
                .execute(&pool)
                .await
                .unwrap();
            let path = format!("/api/gatherings/{id}");
            let (_, stored) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
            assert_eq!(stored["deadlinePassed"], true);
            let mut change = weekend(7, 9);
            change["title"] = json!("Chorwochenende");
            change["responseDeadlineDays"] = json!(7);
            let (status, changed) = send(&pool, &cookie, "PUT", &path, &change).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(changed["title"], "Chorwochenende");
            change["responseDeadlineDays"] = json!(8);
            let (status, body) = send(&pool, &cookie, "PUT", &path, &change).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "responseDeadlineDays", "code": "deadlineInPast" }] })
            );
            let (_, kept) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
            assert_eq!(kept["responseDeadlineDays"], 7);
            change["responseDeadlineDays"] = Value::Null;
            let (status, removed) = send(&pool, &cookie, "PUT", &path, &change).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(removed["deadlinePassed"], false);
        }

        #[tokio::test]
        async fn existing_gatherings_have_no_deadline() {
            let database = fresh_database().await;
            let pool = database.pool();
            invitations::testing::gathering(&pool, "Rehearsal weekend", 7, 9).await;
            let days: Option<i32> =
                sqlx::query_scalar("SELECT response_deadline_days FROM gatherings")
                    .fetch_one(&pool)
                    .await
                    .unwrap();
            assert_eq!(days, None);
        }

        #[tokio::test]
        async fn last_day_before_first_day() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (status, body) =
                send(&pool, &cookie, "POST", "/api/gatherings", &weekend(12, 10)).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "lastDay", "code": "beforeFirstDay" }] })
            );
        }

        #[tokio::test]
        async fn new_gathering_starts_in_the_past() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (status, body) =
                send(&pool, &cookie, "POST", "/api/gatherings", &weekend(-1, 1)).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "firstDay", "code": "firstDayInPast" }] })
            );
            let (status, _) = send(&pool, &cookie, "POST", "/api/gatherings", &weekend(0, 0)).await;
            assert_eq!(status, StatusCode::CREATED);
        }

        #[tokio::test]
        async fn gathering_has_ended() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            for (first, last) in [(-3, -1), (-10, -8), (0, 0), (5, 6), (2, 3)] {
                invitations::testing::gathering(&pool, "Rehearsal weekend", first, last).await;
            }
            let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
            let firsts = |key: &str| -> Vec<String> {
                list[key]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|listed| listed["gathering"]["firstDay"].as_str().unwrap().to_owned())
                    .collect()
            };
            assert_eq!(firsts("upcoming"), vec![day(0), day(2), day(5)]);
            assert_eq!(firsts("past"), vec![day(-3), day(-10)]);
            assert!(
                list["past"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .all(|listed| listed["gathering"]["ended"] == true)
            );
        }

        /// Invites a member per status to the gathering, `None` leaving the invitation without a response.
        async fn invite(pool: &sqlx::PgPool, gathering_id: i64, statuses: &[Option<&str>]) {
            for (index, status) in statuses.iter().enumerate() {
                let member_id =
                    invitations::testing::member(pool, &format!("Member{index}"), "de").await;
                let invitation_id: i64 = sqlx::query_scalar(
                    "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
                )
                .bind(gathering_id)
                .bind(member_id)
                .fetch_one(pool)
                .await
                .unwrap();
                if let Some(status) = status {
                    sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) VALUES ($1, $2, 'member')")
                        .bind(invitation_id)
                        .bind(status)
                        .execute(pool)
                        .await
                        .unwrap();
                }
            }
        }

        #[tokio::test]
        async fn list_counts_responses_like_the_overview() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let counted = invitations::testing::gathering(&pool, "Rehearsal weekend", 10, 12).await;
            let empty = invitations::testing::gathering(&pool, "Sommerfest", 20, 20).await;
            let statuses: Vec<Option<&str>> = [
                vec![Some("accepted"); 5],
                vec![Some("tentative"); 2],
                vec![Some("declined"); 2],
                vec![None; 5],
            ]
            .concat();
            invite(&pool, counted, &statuses).await;
            let (_, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
            assert_eq!(list["upcoming"][0]["gathering"]["id"], counted);
            assert_eq!(
                list["upcoming"][0]["counts"],
                json!({ "accepted": 5, "tentative": 2, "declined": 2, "pending": 5, "notified": 14 })
            );
            assert_eq!(list["upcoming"][1]["gathering"]["id"], empty);
            assert_eq!(
                list["upcoming"][1]["counts"],
                json!({ "accepted": 0, "tentative": 0, "declined": 0, "pending": 0, "notified": 0 })
            );
            let (_, overview) = send(
                &pool,
                &cookie,
                "GET",
                &format!("/api/gatherings/{counted}/overview"),
                &Value::Null,
            )
            .await;
            for status in ["accepted", "tentative", "declined", "pending"] {
                assert_eq!(
                    list["upcoming"][0]["counts"][status],
                    overview["totals"][status]
                );
            }
            let (_, single) = send(
                &pool,
                &cookie,
                "GET",
                &format!("/api/gatherings/{counted}"),
                &Value::Null,
            )
            .await;
            assert_eq!(single["id"], counted);
            assert!(single.get("counts").is_none());
        }

        #[tokio::test]
        async fn edit_a_gathering_that_has_not_ended() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, created) =
                send(&pool, &cookie, "POST", "/api/gatherings", &weekend(0, 2)).await;
            let mut change = weekend(1, 2);
            change["description"] = json!("We rehearse the programme for April.");
            let (status, changed) = send(
                &pool,
                &cookie,
                "PUT",
                &format!("/api/gatherings/{}", created["id"]),
                &change,
            )
            .await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(changed["firstDay"], day(1));
            assert_eq!(
                changed["description"],
                "We rehearse the programme for April."
            );
        }

        #[tokio::test]
        async fn ended_gathering_stays_as_it_was() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let id = invitations::testing::gathering(&pool, "Rehearsal weekend", -3, -1).await;
            let (status, body) = send(
                &pool,
                &cookie,
                "PUT",
                &format!("/api/gatherings/{id}"),
                &weekend(-3, 0),
            )
            .await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
            );
            let (status, _) =
                send(&pool, &cookie, "PUT", "/api/gatherings/999", &weekend(1, 2)).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
        }

        #[tokio::test]
        async fn unknown_gathering_with_invalid_change() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (status, _) =
                send(&pool, &cookie, "PUT", "/api/gatherings/999", &weekend(2, 1)).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
        }

        #[tokio::test]
        async fn running_gathering_keeps_its_first_day() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let id = invitations::testing::gathering(&pool, "Rehearsal weekend", -2, 2).await;
            let path = format!("/api/gatherings/{id}");
            let (status, changed) = send(&pool, &cookie, "PUT", &path, &weekend(-2, 3)).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(changed["lastDay"], day(3));
            let (status, body) = send(&pool, &cookie, "PUT", &path, &weekend(-1, 3)).await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "firstDay", "code": "firstDayInPast" }] })
            );
            let (_, stored) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
            assert_eq!(stored["firstDay"], day(-2));
            assert_eq!(stored["lastDay"], day(3));
        }

        async fn version(pool: &sqlx::PgPool) -> (i32, bool) {
            sqlx::query_as("SELECT version, changed_at > created_at FROM gatherings")
                .fetch_one(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn each_change_raises_the_version() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, created) =
                send(&pool, &cookie, "POST", "/api/gatherings", &weekend(10, 12)).await;
            assert_eq!(version(&pool).await, (0, false));
            let path = format!("/api/gatherings/{}", created["id"]);
            send(&pool, &cookie, "PUT", &path, &weekend(10, 13)).await;
            assert_eq!(version(&pool).await, (1, true));
            send(&pool, &cookie, "PUT", &path, &weekend(10, 13)).await;
            assert_eq!(version(&pool).await.0, 2);
        }

        #[tokio::test]
        async fn cancellation_raises_the_version() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, created) =
                send(&pool, &cookie, "POST", "/api/gatherings", &weekend(10, 12)).await;
            let path = format!("/api/gatherings/{}/cancellation", created["id"]);
            let (status, _) = send(&pool, &cookie, "POST", &path, &Value::Null).await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(version(&pool).await, (1, true));
        }

        #[tokio::test]
        async fn list_names_every_project_in_its_order() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let (_, with_gathering) = send(
                &pool,
                &cookie,
                "POST",
                "/api/projects",
                &json!({ "name": "Passion" }),
            )
            .await;
            let (_, without_gathering) = send(
                &pool,
                &cookie,
                "POST",
                "/api/projects",
                &json!({ "name": "Weihnachtsoratorium" }),
            )
            .await;
            let mut body = weekend(10, 12);
            body["projectIds"] = json!([with_gathering["id"]]);
            let (status, _) = send(&pool, &cookie, "POST", "/api/gatherings", &body).await;
            assert_eq!(status, StatusCode::CREATED);
            let (status, list) = send(&pool, &cookie, "GET", "/api/gatherings", &Value::Null).await;
            assert_eq!(status, StatusCode::OK);
            let (_, projects) = send(&pool, &cookie, "GET", "/api/projects", &Value::Null).await;
            assert_eq!(list["projects"], projects);
            let ids: Vec<&Value> = projects
                .as_array()
                .unwrap()
                .iter()
                .map(|project| &project["id"])
                .collect();
            assert_eq!(ids, vec![&without_gathering["id"], &with_gathering["id"]]);
            assert_eq!(
                list["upcoming"][0]["gathering"]["projectIds"],
                json!([with_gathering["id"]])
            );
        }

        #[tokio::test]
        async fn list_without_a_session() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (status, _) = send(&pool, "", "GET", "/api/gatherings", &Value::Null).await;
            assert_eq!(status, StatusCode::UNAUTHORIZED);
        }

        /// Stores an invitation of a new member with the given first name to the gathering, notified or not and taken out or not, with the hash of the first name as the secret of its personal link, and returns the ids of the member and the invitation.
        async fn invitation(
            pool: &sqlx::PgPool,
            gathering_id: i64,
            first_name: &str,
            notified: bool,
            taken_out: Option<&str>,
        ) -> (i64, i64) {
            let member_id = invitations::testing::member(pool, first_name, "en").await;
            let invitation_id = sqlx::query_scalar(
                "INSERT INTO invitations (gathering_id, member_id, notified, taken_out, secret_hash) VALUES ($1, $2, $3, $4, $5) RETURNING id",
            )
            .bind(gathering_id)
            .bind(member_id)
            .bind(notified)
            .bind(taken_out)
            .bind(crate::secret::hash(first_name))
            .fetch_one(pool)
            .await
            .unwrap();
            (member_id, invitation_id)
        }

        async fn delete_gathering(pool: &sqlx::PgPool, cookie: &str, id: i64) -> StatusCode {
            send(
                pool,
                cookie,
                "DELETE",
                &format!("/api/gatherings/{id}"),
                &Value::Null,
            )
            .await
            .0
        }

        /// The member, the invitation, the subject and the calendar file of each mail in the outbox, in the order they were queued.
        async fn outbox(
            pool: &sqlx::PgPool,
        ) -> Vec<(Option<i64>, Option<i64>, String, Option<String>)> {
            sqlx::query_as(
                "SELECT member_id, invitation_id, subject, calendar FROM mail_outbox ORDER BY id",
            )
            .fetch_all(pool)
            .await
            .unwrap()
        }

        async fn count(pool: &sqlx::PgPool, query: &str) -> i64 {
            sqlx::query_scalar(sqlx::AssertSqlSafe(query.to_owned()))
                .fetch_one(pool)
                .await
                .unwrap()
        }

        /// Puts the gathering in a new project, with the member in its line-up and asked there, a stored decline, a record of a project mail and an old link that name the gathering.
        async fn in_a_project(pool: &sqlx::PgPool, gathering_id: i64, member_id: i64) {
            let project: i64 =
                sqlx::query_scalar("INSERT INTO projects (name) VALUES ('Passion') RETURNING id")
                    .fetch_one(pool)
                    .await
                    .unwrap();
            for query in [
                "INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($2, $1)",
                "INSERT INTO line_ups (project_id, member_id) VALUES ($1, $3)",
                "INSERT INTO project_links (project_id, member_id, asked) VALUES ($1, $3, true)",
                "INSERT INTO asked_declines (project_id, gathering_id, member_id) VALUES ($1, $2, $3)",
                "INSERT INTO project_mail_gatherings (project_id, gathering_id, member_id) VALUES ($1, $2, $3)",
                "INSERT INTO project_link_old_links (project_id, gathering_id, member_id, secret_hash, link_hash) VALUES ($1, $2, $3, 'old', 'link')",
            ] {
                sqlx::query(query)
                    .bind(project)
                    .bind(gathering_id)
                    .bind(member_id)
                    .execute(pool)
                    .await
                    .unwrap();
            }
        }

        async fn uid_of(pool: &sqlx::PgPool, id: i64) -> String {
            let mut connection = pool.acquire().await.unwrap();
            let (gathering, revision) = find_with_revision(&mut connection, id, today())
                .await
                .unwrap()
                .unwrap();
            crate::calendar::file(&gathering, &revision)
                .lines()
                .find(|line| line.starts_with("UID:"))
                .unwrap()
                .to_owned()
        }

        #[tokio::test]
        async fn delete_an_open_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
            let (anna, anna_invitation) = invitation(&pool, weekend, "Anna", true, None).await;
            let (clara, _) = invitation(&pool, weekend, "Clara", true, None).await;
            let (lena, lena_invitation) = invitation(&pool, weekend, "Lena", false, None).await;
            let (paul, _) = invitation(&pool, weekend, "Paul", true, Some("gathering")).await;
            sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) VALUES ($1, 'accepted', 'member')")
                .bind(anna_invitation)
                .execute(&pool)
                .await
                .unwrap();
            in_a_project(&pool, weekend, paul).await;
            sqlx::query("INSERT INTO line_ups (project_id, member_id) SELECT id, $1 FROM projects")
                .bind(lena)
                .execute(&pool)
                .await
                .unwrap();
            sqlx::query("INSERT INTO mail_outbox (recipient, member_id, invitation_id, subject, text_body, html_body) VALUES ('Lena@example.org', $1, $2, 'Invitation', '', '')")
                .bind(lena)
                .bind(lena_invitation)
                .execute(&pool)
                .await
                .unwrap();
            let before = outbox(&pool).await.len();
            let uid = uid_of(&pool, weekend).await;

            assert_eq!(
                delete_gathering(&pool, &cookie, weekend).await,
                StatusCode::NO_CONTENT
            );

            let path = format!("/api/gatherings/{weekend}");
            let (status, _) = send(&pool, &cookie, "GET", &path, &Value::Null).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            for table in [
                "invitations",
                "responses",
                "gathering_projects",
                "asked_declines",
                "project_mail_gatherings",
                "project_link_old_links",
            ] {
                assert_eq!(
                    count(&pool, &format!("SELECT count(*) FROM {table}")).await,
                    0,
                    "{table}"
                );
            }
            assert_eq!(
                count(&pool, "SELECT count(*) FROM projects").await,
                1,
                "the project stays"
            );
            let span = crate::localization::localizer().date_span(
                "en",
                api::testing::day(10),
                api::testing::day(12),
            );
            let mails = outbox(&pool).await;
            assert_eq!(before, 1, "only the invitation mail of Lena waited");
            let members: Vec<_> = mails
                .iter()
                .map(|(member, invitation, subject, _)| (*member, *invitation, subject.clone()))
                .collect();
            let subject = format!("Cancelled: Probenwochenende, {span}");
            assert_eq!(
                members,
                vec![
                    (Some(anna), None, subject.clone()),
                    (Some(clara), None, subject)
                ],
                "the waiting invitation mail goes, the notified members get the cancellation, Lena in the line-up alone and the taken out Paul none"
            );
            for (_, _, _, calendar) in &mails {
                let calendar = calendar.as_deref().unwrap();
                for line in ["STATUS:CANCELLED", "SEQUENCE:1", uid.as_str()] {
                    assert!(calendar.contains(line), "{line} in {calendar}");
                }
            }
        }

        async fn deliver(pool: &sqlx::PgPool) -> Vec<(Option<i64>, bool)> {
            let port = crate::configuration::test_setting("ADNT_SMTP_PORT")
                .and_then(|value| value.parse().ok())
                .expect("ADNT_SMTP_PORT must name the port of the test Mailpit");
            let delivery = crate::mail::Delivery {
                transport: crate::mail::transport(&crate::configuration::Smtp {
                    host: "127.0.0.1".to_owned(),
                    port,
                    encryption: crate::configuration::Encryption::None,
                    username: None,
                    password: None,
                })
                .unwrap(),
                sender: "Adunata <adunata@example.org>".parse().unwrap(),
                max_attempts: 3,
                confine_to: None,
            };
            crate::mail::deliver_due(pool, &delivery).await.unwrap();
            sqlx::query_as("SELECT member_id, sent_at IS NOT NULL FROM mail_outbox ORDER BY id")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn mail_survives_the_deletion_and_is_sent() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
            let (anna, _) = invitation(&pool, weekend, "Anna", true, None).await;
            assert_eq!(
                delete_gathering(&pool, &cookie, weekend).await,
                StatusCode::NO_CONTENT
            );
            assert_eq!(deliver(&pool).await, vec![(Some(anna), true)]);
        }

        #[tokio::test]
        async fn asked_members_get_the_cancellation_mail() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
            let (mia, _) = invitation(&pool, weekend, "Mia", true, None).await;
            let clara = invitations::testing::member(&pool, "Clara", "en").await;
            invitations::testing::named_by_project_mail(&pool, weekend, clara).await;
            invitations::testing::named_by_project_mail(&pool, weekend, clara).await;
            invitations::testing::named_by_project_mail(&pool, weekend, mia).await;
            assert_eq!(
                delete_gathering(&pool, &cookie, weekend).await,
                StatusCode::NO_CONTENT
            );
            let mails = outbox(&pool).await;
            assert_eq!(
                mails
                    .iter()
                    .map(|(member, invitation, ..)| (*member, *invitation))
                    .collect::<Vec<_>>(),
                vec![(Some(mia), None), (Some(clara), None)]
            );
            for (_, _, _, calendar) in &mails {
                assert!(calendar.as_deref().unwrap().contains("STATUS:CANCELLED"));
            }
        }

        #[tokio::test]
        async fn waiting_cancellation_mail_of_a_cancelled_gathering_stays() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
            let (anna, anna_invitation) = invitation(&pool, weekend, "Anna", true, None).await;
            let clara = invitations::testing::member(&pool, "Clara", "en").await;
            invitations::testing::named_by_project_mail(&pool, weekend, clara).await;
            sqlx::query("INSERT INTO mail_outbox (recipient, member_id, invitation_id, subject, text_body, html_body, created_at) VALUES ('Anna@example.org', $1, $2, 'Reminder', '', '', now() - interval '1 hour')")
                .bind(anna)
                .bind(anna_invitation)
                .execute(&pool)
                .await
                .unwrap();
            let path = format!("/api/gatherings/{weekend}/cancellation");
            let (status, _) = send(&pool, &cookie, "POST", &path, &Value::Null).await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            assert_eq!(
                outbox(&pool).await[1..]
                    .iter()
                    .map(|(member, invitation, ..)| (*member, *invitation))
                    .collect::<Vec<_>>(),
                vec![(Some(anna), Some(anna_invitation)), (Some(clara), None)]
            );
            assert_eq!(
                delete_gathering(&pool, &cookie, weekend).await,
                StatusCode::NO_CONTENT
            );
            let span = crate::localization::localizer().date_span(
                "en",
                api::testing::day(10),
                api::testing::day(12),
            );
            let subject = format!("Cancelled: Probenwochenende, {span}");
            assert_eq!(
                outbox(&pool)
                    .await
                    .into_iter()
                    .map(|(member, invitation, subject, _)| (member, invitation, subject))
                    .collect::<Vec<_>>(),
                vec![
                    (Some(anna), None, subject.clone()),
                    (Some(clara), None, subject)
                ],
                "the waiting reminder goes, both cancellation mails stay and the deletion queues none"
            );
            assert_eq!(
                deliver(&pool).await,
                vec![(Some(anna), true), (Some(clara), true)]
            );
        }

        #[tokio::test]
        async fn no_mail_for_an_ended_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let past = invitations::testing::gathering(&pool, "Herbstcamp", -10, -8).await;
            invitation(&pool, past, "Anna", true, None).await;
            assert_eq!(
                delete_gathering(&pool, &cookie, past).await,
                StatusCode::NO_CONTENT
            );
            assert_eq!(outbox(&pool).await, vec![]);
            assert_eq!(count(&pool, "SELECT count(*) FROM gatherings").await, 0);
        }

        #[tokio::test]
        async fn delete_without_a_session_or_an_unknown_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
            assert_eq!(
                delete_gathering(&pool, "", weekend).await,
                StatusCode::UNAUTHORIZED
            );
            assert_eq!(count(&pool, "SELECT count(*) FROM gatherings").await, 1);
            assert_eq!(
                delete_gathering(&pool, &cookie, weekend + 1).await,
                StatusCode::NOT_FOUND
            );
            assert_eq!(outbox(&pool).await, vec![]);
        }

        #[tokio::test]
        async fn personal_link_of_a_deleted_gathering_is_invalid() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
            invitation(&pool, weekend, "Anna", true, None).await;
            let page = || async {
                let request = Request::get("/api/invitation")
                    .header(header::AUTHORIZATION, "Bearer Anna")
                    .body(Body::empty())
                    .unwrap();
                api::router(api::testing::state(pool.clone()))
                    .oneshot(request)
                    .await
                    .unwrap()
                    .status()
            };
            assert_eq!(page().await, StatusCode::OK);
            assert_eq!(
                delete_gathering(&pool, &cookie, weekend).await,
                StatusCode::NO_CONTENT
            );
            assert_eq!(page().await, StatusCode::NOT_FOUND);
        }

        /// Returns once a request of the test database waits for a lock, so that a test releases the lock only after the request is blocked.
        async fn until_a_request_waits(pool: &sqlx::PgPool) {
            for _ in 0..500 {
                let waiting: i64 = sqlx::query_scalar("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")
                    .fetch_one(pool)
                    .await
                    .unwrap();
                if waiting > 0 {
                    return;
                }
                tokio::time::sleep(std::time::Duration::from_millis(10)).await;
            }
            panic!("no request waits for a lock");
        }

        #[tokio::test]
        async fn deletion_waits_for_the_lock_of_the_gathering() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
            let mut holder = pool.begin().await.unwrap();
            sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
                .bind(weekend)
                .execute(&mut *holder)
                .await
                .unwrap();
            let deletion = tokio::spawn({
                let pool = pool.clone();
                let cookie = cookie.clone();
                async move { delete_gathering(&pool, &cookie, weekend).await }
            });
            until_a_request_waits(&pool).await;
            assert!(!deletion.is_finished(), "the deletion waits for the lock");
            holder.commit().await.unwrap();
            assert_eq!(deletion.await.unwrap(), StatusCode::NO_CONTENT);
        }

        #[tokio::test]
        async fn change_after_a_deletion() {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let id = invitations::testing::gathering(&pool, "Probenwochenende", 10, 12).await;
            let mut deletion = pool.begin().await.unwrap();
            find_for_update(&mut deletion, id, today()).await.unwrap();
            let change = tokio::spawn({
                let pool = pool.clone();
                async move {
                    let path = format!("/api/gatherings/{id}");
                    send(&pool, &cookie, "PUT", &path, &weekend(10, 13)).await.0
                }
            });
            until_a_request_waits(&pool).await;
            assert!(!change.is_finished(), "the change waits for the deletion");
            sqlx::query("DELETE FROM gatherings WHERE id = $1")
                .bind(id)
                .execute(&mut *deletion)
                .await
                .unwrap();
            deletion.commit().await.unwrap();
            assert_eq!(change.await.unwrap(), StatusCode::NOT_FOUND);
        }
    }
}
