use axum::Json;
use axum::extract::{Path, Query, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use fluent_bundle::FluentArgs;
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;
use time::{Date, PrimitiveDateTime};
use utoipa::{IntoParams, ToSchema};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::{self, Organizer};
use crate::api::AppState;
use crate::calendar;
use crate::configuration::{InstanceTimeZone, Retention, RetentionPeriod};
use crate::gatherings;
use crate::gatherings::Gathering;
use crate::invitations::{self, MailState, PersonalLink};
use crate::localization;
use crate::project_links::{self, Decline, ProjectLink};
use crate::projects;
use crate::roster;
use crate::validation::{ErrorCode, FieldError, field_error, holds_control_character, invalid};
use roster_adapters::Section;

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");
time::serde::format_description!(
    wall_clock,
    PrimitiveDateTime,
    "[year]-[month]-[day]T[hour]:[minute]"
);

const MAX_BEDS: i16 = 20;
const MAX_FREE_SEATS: i16 = 8;
const MAX_COMMENT_LENGTH: usize = 2000;
const STEP_MINUTES: u8 = 30;

/// Whether a member comes. An invitation without a response is pending.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[serde(rename_all = "camelCase")]
#[sqlx(type_name = "text", rename_all = "lowercase")]
pub enum ResponseStatus {
    Accepted,
    Tentative,
    Declined,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[serde(rename_all = "camelCase")]
#[sqlx(type_name = "text", rename_all = "lowercase")]
pub enum Beds {
    Need,
    Offer,
    None,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[serde(rename_all = "camelCase")]
#[sqlx(type_name = "text", rename_all = "lowercase")]
pub enum Car {
    Drive,
    None,
    Ride,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[serde(rename_all = "camelCase")]
#[sqlx(type_name = "text", rename_all = "lowercase")]
pub enum ChangedBy {
    Member,
    Organizer,
}

/// The answer to an invitation. Times are wall-clock times of the instance without an offset, such as 2027-03-14T18:00.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ResponseValues {
    pub status: ResponseStatus,
    #[serde(default, with = "wall_clock::option")]
    #[schema(value_type = Option<String>, example = "2027-03-14T18:00")]
    pub arrival: Option<PrimitiveDateTime>,
    #[serde(default, with = "wall_clock::option")]
    #[schema(value_type = Option<String>, example = "2027-03-16T15:00")]
    pub departure: Option<PrimitiveDateTime>,
    #[serde(default)]
    pub beds: Option<Beds>,
    #[serde(default)]
    #[schema(minimum = 1, maximum = 20)]
    pub bed_count: Option<i16>,
    /// Whether the member comes by car, without one or looks for a ride. Null when the response holds no statement.
    #[serde(default)]
    pub car: Option<Car>,
    /// Free seats in the car, not counting the driver.
    #[serde(default)]
    #[schema(minimum = 0, maximum = 8)]
    pub free_seats: Option<i16>,
    #[serde(default)]
    #[schema(max_length = 2000)]
    pub comment: Option<String>,
}

impl ResponseValues {
    /// Clears what a decline makes meaningless and trims the comment.
    fn normalized(&self) -> Self {
        let declined = self.status == ResponseStatus::Declined;
        let counted = matches!(self.beds, Some(Beds::Need | Beds::Offer));
        Self {
            status: self.status,
            arrival: if declined { None } else { self.arrival },
            departure: if declined { None } else { self.departure },
            beds: if declined { None } else { self.beds },
            bed_count: if declined || !counted {
                None
            } else {
                self.bed_count
            },
            car: if declined { None } else { self.car },
            free_seats: if declined || self.car != Some(Car::Drive) {
                None
            } else {
                self.free_seats
            },
            comment: self
                .comment
                .as_deref()
                .map(str::trim)
                .filter(|comment| !comment.is_empty())
                .map(str::to_owned),
        }
    }

    fn validate(&self, gathering: &Gathering) -> Vec<FieldError> {
        let mut errors = Vec::new();
        if self.status != ResponseStatus::Declined {
            for (field, time) in [("arrival", self.arrival), ("departure", self.departure)] {
                if let Some(time) = time
                    && !(on_a_step(time) && within(time, gathering))
                {
                    errors.push(field_error(field, ErrorCode::Invalid));
                }
            }
            if let (Some(arrival), Some(departure)) = (self.arrival, self.departure)
                && departure < arrival
                && !errors.iter().any(|error| error.field == "departure")
            {
                errors.push(field_error("departure", ErrorCode::BeforeArrival));
            }
            match (self.beds, self.bed_count) {
                (None, _) => errors.push(field_error("beds", ErrorCode::Required)),
                (Some(Beds::Need | Beds::Offer), None) => {
                    errors.push(field_error("bedCount", ErrorCode::Required));
                }
                (Some(Beds::Need | Beds::Offer), Some(count))
                    if !(1..=MAX_BEDS).contains(&count) =>
                {
                    errors.push(field_error("bedCount", ErrorCode::TooLarge));
                }
                _ => {}
            }
            match (self.car, self.free_seats) {
                (None, _) => errors.push(field_error("car", ErrorCode::Required)),
                (Some(Car::Drive), None) => {
                    errors.push(field_error("freeSeats", ErrorCode::Required));
                }
                (Some(Car::Drive), Some(seats)) if !(0..=MAX_FREE_SEATS).contains(&seats) => {
                    errors.push(field_error("freeSeats", ErrorCode::Invalid));
                }
                _ => {}
            }
        }
        if let Some(comment) = self.comment.as_deref().map(str::trim) {
            if comment.chars().count() > MAX_COMMENT_LENGTH {
                errors.push(field_error("comment", ErrorCode::TooLong));
            } else if holds_control_character(comment, true) {
                errors.push(field_error("comment", ErrorCode::Invalid));
            }
        }
        errors
    }
}

fn on_a_step(time: PrimitiveDateTime) -> bool {
    time.minute().is_multiple_of(STEP_MINUTES) && time.second() == 0 && time.nanosecond() == 0
}

fn within(time: PrimitiveDateTime, gathering: &Gathering) -> bool {
    (gathering.first_day..=gathering.last_day).contains(&time.date())
}

/// Applies the retention periods once per interval: deletes the line-ups, asked members and links of long past projects, clears comments, deletes the invitations and responses of long past gatherings and lets `access` delete ended sessions and used sign-in links.
pub async fn run_retention(
    pool: sqlx::PgPool,
    retention: Retention,
    time_zone: InstanceTimeZone,
    interval: std::time::Duration,
) {
    loop {
        if let Err(error) = expire(&pool, retention, time_zone.today()).await {
            tracing::error!(%error, "expired personal data could not be deleted");
        }
        tokio::time::sleep(interval).await;
    }
}

/// The first day that a period of retention still keeps, counted from the last day of a gathering.
fn kept_since(period: RetentionPeriod, today: Date) -> Option<Date> {
    match period {
        RetentionPeriod::Never => None,
        RetentionPeriod::Days(days) => Some(today - time::Duration::days(i64::from(days))),
    }
}

async fn expire(pool: &sqlx::PgPool, retention: Retention, today: Date) -> Result<(), sqlx::Error> {
    let mut transaction = pool.begin().await?;
    let responses_kept_since = kept_since(retention.responses, today);
    let expired = match responses_kept_since {
        Some(since) => projects::lock_ended_before(&mut transaction, since).await?,
        None => Vec::new(),
    };
    if let Some(since) = kept_since(retention.comments, today) {
        sqlx::query(
            "UPDATE responses SET comment = NULL FROM invitations JOIN gatherings ON gatherings.id = invitations.gathering_id WHERE invitations.id = responses.invitation_id AND responses.comment IS NOT NULL AND gatherings.last_day < $1",
        )
        .bind(since)
        .execute(&mut *transaction)
        .await?;
        project_links::clear_comments_ended_before(&mut transaction, since).await?;
    }
    if let Some(since) = responses_kept_since {
        invitations::delete_of_gatherings_ended_before(&mut transaction, since).await?;
        project_links::delete_of_projects(&mut transaction, &expired).await?;
        project_links::delete_declines_ended_before(&mut transaction, since).await?;
        project_links::delete_named_ended_before(&mut transaction, since).await?;
        project_links::delete_old_links_ended_before(&mut transaction, since).await?;
    }
    access::delete_expired(&mut transaction).await?;
    transaction.commit().await
}

/// Stores a response for an invitation in place of the earlier one, unless the member is taken out at the gathering. A response through a personal link passes the hash of the secret that opened it and stores only while the invitation still carries that hash, so a link that the invitation no longer carries stores nothing. Waits for a change of the invitation in progress, so a response never stays behind at a member who was just taken out. Returns whether it stored the response.
async fn store(
    connection: &mut PgConnection,
    invitation_id: i64,
    values: &ResponseValues,
    changed_by: ChangedBy,
    secret_hash: Option<&[u8]>,
) -> Result<bool, sqlx::Error> {
    sqlx::query(
        "INSERT INTO responses (invitation_id, status, arrival, departure, beds, bed_count, car, needs_ride, free_seats, comment, changed_by, changed_at) SELECT id, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now() FROM invitations WHERE id = $1 AND taken_out IS NULL AND ($11 = 'organizer' OR notified) AND ($12::bytea IS NULL OR secret_hash = $12) FOR SHARE ON CONFLICT (invitation_id) DO UPDATE SET status = $2, arrival = $3, departure = $4, beds = $5, bed_count = $6, car = $7, needs_ride = $8, free_seats = $9, comment = $10, changed_by = $11, changed_at = now()",
    )
    .bind(invitation_id)
    .bind(values.status)
    .bind(values.arrival)
    .bind(values.departure)
    .bind(values.beds)
    .bind(values.bed_count)
    .bind(values.car.map(|car| car == Car::Drive))
    .bind(values.car == Some(Car::Ride))
    .bind(values.free_seats)
    .bind(&values.comment)
    .bind(changed_by)
    .bind(secret_hash)
    .execute(connection)
    .await
    .map(|result| result.rows_affected() > 0)
}

pub async fn delete_of(
    connection: &mut PgConnection,
    invitation_ids: &[i64],
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM responses WHERE invitation_id = ANY($1)")
        .bind(invitation_ids)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Stores a decline that a member made while asked for a project as the response of the invitation, unless the invitation holds a response already.
pub async fn store_handed_over_decline(
    connection: &mut PgConnection,
    invitation_id: i64,
    decline: &Decline,
) -> Result<(), sqlx::Error> {
    sqlx::query("INSERT INTO responses (invitation_id, status, comment, changed_by, changed_at) VALUES ($1, 'declined', $2, 'member', $3) ON CONFLICT (invitation_id) DO NOTHING")
        .bind(invitation_id)
        .bind(&decline.comment)
        .bind(decline.changed_at)
        .execute(connection)
        .await
        .map(|_| ())
}

async fn stored(
    connection: &mut PgConnection,
    invitation_id: i64,
) -> Result<Option<ResponseValues>, sqlx::Error> {
    sqlx::query_as(
        "SELECT status, arrival, departure, beds, bed_count, CASE WHEN car THEN 'drive' WHEN needs_ride THEN 'ride' WHEN NOT car THEN 'none' END AS car, free_seats, comment FROM responses WHERE invitation_id = $1",
    )
    .bind(invitation_id)
    .fetch_optional(connection)
    .await
}

/// Whether a member can still answer through the personal link.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum LinkState {
    /// The gathering has not begun, so the member answers or changes the answer.
    Open,
    /// The first day has begun. The member sees the answer without a form.
    Begun,
    /// The deadline for responses has passed before the first day. The member can only decline.
    DeadlinePassed,
    /// The last day has passed. The member sees the gathering and the own answer only.
    Ended,
    /// Organizers cancelled the gathering. The member sees that and no form.
    Cancelled,
    /// Organizers took the member out at the gathering. The member sees the gathering only, without a form, a response or attendees.
    TakenOut,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct InvitedGathering {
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
    /// The last day on which the member can answer, or null without a deadline.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub last_day_to_answer: Option<Date>,
    /// The names of the projects the gathering lies in, by name ignoring case.
    pub project_names: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct InvitationPage {
    pub first_name: String,
    pub gathering: InvitedGathering,
    pub state: LinkState,
    pub response: Option<ResponseValues>,
    /// Who comes. Absent once the gathering has ended or when it is cancelled.
    pub attendees: Option<Attendees>,
    /// Whether the page offers the calendar file of the gathering.
    pub calendar: bool,
}

/// A member who accepted or accepted tentatively, as other invited members see them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Attendee {
    pub name: String,
    pub status: ResponseStatus,
}

/// What invited members see of each other. Names and status for those who come, counts for everyone else, and never a period, beds, car, free seats, comment or mail address.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Attendees {
    pub coming: Vec<Attendee>,
    pub declined: i64,
    pub pending: i64,
}

async fn attendees(
    connection: &mut PgConnection,
    gathering_id: i64,
) -> Result<Attendees, sqlx::Error> {
    let coming = sqlx::query_as(
        "SELECT members.first_name || ' ' || members.last_name AS name, responses.status FROM invitations JOIN members ON members.id = invitations.member_id JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = $1 AND invitations.taken_out IS NULL AND responses.status IN ('accepted', 'tentative') ORDER BY responses.status, lower(members.first_name), lower(members.last_name)",
    )
    .bind(gathering_id)
    .fetch_all(&mut *connection)
    .await?;
    let (declined, pending): (i64, i64) = sqlx::query_as(
        "SELECT count(*) FILTER (WHERE responses.status = 'declined'), count(*) FILTER (WHERE responses.invitation_id IS NULL) FROM invitations LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = $1 AND invitations.taken_out IS NULL",
    )
    .bind(gathering_id)
    .fetch_one(connection)
    .await?;
    Ok(Attendees {
        coming,
        declined,
        pending,
    })
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(invitation_page))
        .routes(routes!(calendar_file))
        .routes(routes!(answer))
        .routes(routes!(answer_for_member))
        .routes(routes!(project_page))
        .routes(routes!(answer_in_project))
        .routes(routes!(project_calendar_file))
        .routes(routes!(overview))
        .routes(routes!(overview_csv))
}

/// Where an invitation stands. Without a response it is pending.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[serde(rename_all = "camelCase")]
#[sqlx(type_name = "text", rename_all = "lowercase")]
pub enum InvitationStatus {
    Pending,
    Accepted,
    Tentative,
    Declined,
}

#[expect(
    clippy::struct_excessive_bools,
    reason = "each flag is a separate field of the API contract"
)]
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct OverviewRow {
    pub invitation_id: i64,
    pub first_name: String,
    pub last_name: String,
    /// Id of the section of the member, absent for a member without one.
    pub section_id: Option<i64>,
    pub status: InvitationStatus,
    #[serde(with = "wall_clock::option")]
    #[schema(value_type = Option<String>, example = "2027-03-14T18:00")]
    pub arrival: Option<PrimitiveDateTime>,
    #[serde(with = "wall_clock::option")]
    #[schema(value_type = Option<String>, example = "2027-03-16T15:00")]
    pub departure: Option<PrimitiveDateTime>,
    pub beds: Option<Beds>,
    pub bed_count: Option<i16>,
    pub car: Option<Car>,
    pub free_seats: Option<i16>,
    pub comment: Option<String>,
    pub changed_by: Option<ChangedBy>,
    /// When the response changed last, as wall-clock time of the instance.
    #[serde(with = "wall_clock::option")]
    #[schema(value_type = Option<String>, example = "2027-02-20T09:30")]
    pub changed_at: Option<PrimitiveDateTime>,
    /// Whether the stated period lies partly or wholly outside the days of the gathering, after organizers changed them.
    pub outside_span: bool,
    pub link_active: bool,
    /// Whether the member was notified, by a mail about the gathering or by answering it through a link to a project.
    pub notified: bool,
    pub active: bool,
    pub mail: Option<MailState>,
}

/// Counts per status, the beds that attending members need and offer, their cars with free seats and the members who look for a ride.
#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Totals {
    pub accepted: i64,
    pub tentative: i64,
    pub declined: i64,
    pub pending: i64,
    pub beds_needed: i64,
    pub beds_offered: i64,
    pub cars: i64,
    pub free_seats: i64,
    pub rides: i64,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
pub struct Overview {
    pub rows: Vec<OverviewRow>,
    pub totals: Totals,
    /// Every section of the ensemble in its order.
    pub sections: Vec<Section>,
    /// How many members get the cancellation mail when the gathering is deleted now. 0 for a gathering that is cancelled or has ended.
    #[serde(rename = "cancellationMails")]
    pub cancellation_mails: usize,
}

#[derive(sqlx::FromRow)]
struct StoredResponse {
    invitation_id: i64,
    status: ResponseStatus,
    arrival: Option<PrimitiveDateTime>,
    departure: Option<PrimitiveDateTime>,
    beds: Option<Beds>,
    bed_count: Option<i16>,
    car: Option<Car>,
    free_seats: Option<i16>,
    comment: Option<String>,
    changed_by: ChangedBy,
    changed_at: time::OffsetDateTime,
}

#[utoipa::path(
    get,
    path = "/api/gatherings/{id}/overview",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 200, description = "Every invitation with its response and the totals", body = Overview),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
    )
)]
async fn overview(_: Organizer, State(state): State<AppState>, Path(id): Path<i64>) -> Response {
    match snapshot_overview(&state, id).await {
        Ok(Some(overview)) => Json(overview).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Builds the overview from one snapshot, so that every section a row names is among the listed sections.
async fn snapshot_overview(
    state: &AppState,
    gathering_id: i64,
) -> Result<Option<Overview>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let overview = build_overview(&mut transaction, state, gathering_id).await?;
    transaction.commit().await?;
    Ok(overview)
}

async fn build_overview(
    connection: &mut PgConnection,
    state: &AppState,
    gathering_id: i64,
) -> Result<Option<Overview>, sqlx::Error> {
    let Some(gathering) =
        gatherings::find(connection, gathering_id, state.time_zone.today()).await?
    else {
        return Ok(None);
    };
    let invitations = invitations::of_gathering(connection, gathering_id).await?;
    let responses: std::collections::HashMap<i64, StoredResponse> = sqlx::query_as::<_, StoredResponse>(
        "SELECT responses.invitation_id, status, arrival, departure, beds, bed_count, CASE WHEN car THEN 'drive' WHEN needs_ride THEN 'ride' WHEN NOT car THEN 'none' END AS car, free_seats, comment, changed_by, changed_at FROM responses JOIN invitations ON invitations.id = responses.invitation_id WHERE invitations.gathering_id = $1 AND invitations.taken_out IS NULL",
    )
    .bind(gathering_id)
    .fetch_all(&mut *connection)
    .await?
    .into_iter()
    .map(|response| (response.invitation_id, response))
    .collect();
    let members: std::collections::HashMap<i64, (Option<i64>, bool)> = sqlx::query_as(
        "SELECT invitations.id, members.section_id, members.active FROM invitations JOIN members ON members.id = invitations.member_id WHERE invitations.gathering_id = $1 AND invitations.taken_out IS NULL",
    )
    .bind(gathering_id)
    .fetch_all(&mut *connection)
    .await?
    .into_iter()
    .map(|(id, section_id, active)| (id, (section_id, active)))
    .collect();
    let sections: Vec<Section> = roster::sections(connection)
        .await?
        .into_iter()
        .map(Section::from)
        .collect();
    let cancellation_mails = if gathering.cancelled || gathering.ended {
        0
    } else {
        invitations::cancellation_recipients(connection, gathering_id)
            .await?
            .len()
    };
    let mut totals = Totals::default();
    let rows = invitations
        .into_iter()
        .map(|invitation| {
            let response = responses.get(&invitation.id);
            let (section_id, active) = members.get(&invitation.id).copied().unwrap_or_default();
            let row = OverviewRow {
                invitation_id: invitation.id,
                first_name: invitation.first_name,
                last_name: invitation.last_name,
                section_id,
                status: response.map_or(InvitationStatus::Pending, |response| {
                    match response.status {
                        ResponseStatus::Accepted => InvitationStatus::Accepted,
                        ResponseStatus::Tentative => InvitationStatus::Tentative,
                        ResponseStatus::Declined => InvitationStatus::Declined,
                    }
                }),
                arrival: response.and_then(|response| response.arrival),
                departure: response.and_then(|response| response.departure),
                beds: response.and_then(|response| response.beds),
                bed_count: response.and_then(|response| response.bed_count),
                car: response.and_then(|response| response.car),
                free_seats: response.and_then(|response| response.free_seats),
                comment: response.and_then(|response| response.comment.clone()),
                changed_by: response.map(|response| response.changed_by),
                changed_at: response
                    .map(|response| state.time_zone.wall_clock(response.changed_at)),
                outside_span: response.is_some_and(|response| {
                    [response.arrival, response.departure]
                        .into_iter()
                        .flatten()
                        .any(|time| !within(time, &gathering))
                }),
                link_active: invitation.link_active,
                notified: invitation.notified,
                active,
                mail: invitation.mail,
            };
            count(&mut totals, &row);
            row
        })
        .collect();
    Ok(Some(Overview {
        rows,
        totals,
        sections,
        cancellation_mails,
    }))
}

#[derive(Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
struct CsvLanguage {
    /// Language of headings and statuses, such as de. Missing or unsupported languages yield English.
    language: Option<String>,
}

const CSV_HEADINGS: [&str; 11] = [
    "overview-csv-last-name",
    "overview-csv-first-name",
    "overview-csv-section",
    "overview-csv-status",
    "overview-csv-arrival",
    "overview-csv-departure",
    "overview-csv-beds-needed",
    "overview-csv-beds-offered",
    "overview-csv-free-seats",
    "overview-csv-seats-needed",
    "overview-csv-comment",
];

#[utoipa::path(
    get,
    path = "/api/gatherings/{id}/overview.csv",
    params(("id" = i64, Path, description = "Id of the gathering"), CsvLanguage),
    responses(
        (status = 200, description = "Every invitation with its response as CSV file", content_type = "text/csv", body = String),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
    )
)]
async fn overview_csv(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Query(query): Query<CsvLanguage>,
) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let gathering = match gatherings::find(&mut connection, id, state.time_zone.today()).await {
        Ok(Some(gathering)) => gathering,
        Ok(None) => return StatusCode::NOT_FOUND.into_response(),
        Err(_) => return StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    };
    drop(connection);
    match snapshot_overview(&state, id).await {
        Ok(Some(overview)) => (
            [
                (header::CONTENT_TYPE, "text/csv; charset=utf-8".to_owned()),
                (
                    header::CONTENT_DISPOSITION,
                    content_disposition(&gathering.title, gathering.first_day),
                ),
            ],
            csv(
                &overview.rows,
                &overview.sections,
                query.language.as_deref().unwrap_or("en"),
            ),
        )
            .into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Renders the rows as RFC 4180 CSV with a byte order mark, headings and statuses in the given language.
fn csv(rows: &[OverviewRow], sections: &[Section], language: &str) -> String {
    let localizer = localization::localizer();
    let text = |id: &str| localizer.message(language, id, &FluentArgs::new());
    let mut file = String::from("\u{feff}");
    push_record(&mut file, CSV_HEADINGS.map(text));
    for row in rows {
        let beds = |kind: Beds| {
            if row.beds == Some(kind) {
                row.bed_count
                    .map(|count| count.to_string())
                    .unwrap_or_default()
            } else {
                String::new()
            }
        };
        push_record(
            &mut file,
            [
                row.last_name.clone(),
                row.first_name.clone(),
                section_name(sections, row.section_id),
                text(status_message(row)),
                csv_time(row.arrival),
                csv_time(row.departure),
                beds(Beds::Need),
                beds(Beds::Offer),
                row.free_seats
                    .map(|seats| seats.to_string())
                    .unwrap_or_default(),
                if row.car == Some(Car::Ride) {
                    "1".to_owned()
                } else {
                    String::new()
                },
                row.comment.clone().unwrap_or_default(),
            ],
        );
    }
    file
}

fn section_name(sections: &[Section], section_id: Option<i64>) -> String {
    sections
        .iter()
        .find(|section| Some(section.id) == section_id)
        .map(|section| section.name.clone())
        .unwrap_or_default()
}

fn status_message(row: &OverviewRow) -> &'static str {
    match row.status {
        InvitationStatus::Pending if !row.notified => "notify-not-notified",
        InvitationStatus::Pending => "status-pending",
        InvitationStatus::Accepted => "status-accepted",
        InvitationStatus::Tentative => "status-tentative",
        InvitationStatus::Declined => "status-declined",
    }
}

fn csv_time(time: Option<PrimitiveDateTime>) -> String {
    time.map(|time| {
        time.format(time::macros::format_description!(
            "[year]-[month]-[day] [hour]:[minute]"
        ))
        .expect("a wall-clock time must format")
    })
    .unwrap_or_default()
}

fn push_record(file: &mut String, cells: [String; 11]) {
    let cells = cells.map(|cell| csv_cell(&cell));
    file.push_str(&cells.join(","));
    file.push_str("\r\n");
}

fn csv_cell(value: &str) -> String {
    let guarded = if value.starts_with(['=', '+', '-', '@', '\t', '\r']) {
        format!("'{value}")
    } else {
        value.to_owned()
    };
    if guarded.contains([',', '"', '\r', '\n']) {
        format!("\"{}\"", guarded.replace('"', "\"\""))
    } else {
        guarded
    }
}

/// Names the file after title and first day, with an ASCII fallback and the full name as UTF-8 (RFC 6266).
fn content_disposition(title: &str, first_day: Date) -> String {
    let name: String = title
        .chars()
        .map(|character| {
            if character.is_control() || r#"/\:*?"<>|"#.contains(character) {
                '_'
            } else {
                character
            }
        })
        .collect();
    let name = format!("{name} {first_day}.csv");
    let fallback: String = name
        .chars()
        .map(|character| if character.is_ascii() { character } else { '_' })
        .collect();
    let encoded: String = name
        .bytes()
        .map(|byte| {
            if byte.is_ascii_alphanumeric() || b"-._~".contains(&byte) {
                char::from(byte).to_string()
            } else {
                format!("%{byte:02X}")
            }
        })
        .collect();
    format!("attachment; filename=\"{fallback}\"; filename*=UTF-8''{encoded}")
}

fn count(totals: &mut Totals, row: &OverviewRow) {
    match row.status {
        InvitationStatus::Pending => totals.pending += 1,
        InvitationStatus::Accepted => totals.accepted += 1,
        InvitationStatus::Tentative => totals.tentative += 1,
        InvitationStatus::Declined => totals.declined += 1,
    }
    let count = i64::from(row.bed_count.unwrap_or(0));
    match row.beds {
        Some(Beds::Need) => totals.beds_needed += count,
        Some(Beds::Offer) => totals.beds_offered += count,
        _ => {}
    }
    match row.car {
        Some(Car::Drive) => {
            totals.cars += 1;
            totals.free_seats += i64::from(row.free_seats.unwrap_or(0));
        }
        Some(Car::Ride) => totals.rides += 1,
        _ => {}
    }
}

#[utoipa::path(
    put,
    path = "/api/invitations/{id}/response",
    params(("id" = i64, Path, description = "Id of the invitation")),
    request_body = ResponseValues,
    responses(
        (status = 200, description = "Response stored on the member's behalf", body = ResponseValues),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such invitation, or its member is taken out at the gathering"),
        (status = 422, description = "Response invalid", body = crate::validation::ValidationErrors),
    )
)]
async fn answer_for_member(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(values): Json<ResponseValues>,
) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    match invitations::gathering_of(&mut connection, id, state.time_zone.today()).await {
        Ok(Some(gathering)) => {
            save(&state, id, &gathering, &values, ChangedBy::Organizer, None).await
        }
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

fn link_state(gathering: &Gathering, taken_out: bool) -> LinkState {
    if gathering.cancelled {
        LinkState::Cancelled
    } else if taken_out {
        LinkState::TakenOut
    } else if gathering.ended {
        LinkState::Ended
    } else if gathering.begun {
        LinkState::Begun
    } else if gathering.deadline_passed {
        LinkState::DeadlinePassed
    } else {
        LinkState::Open
    }
}

/// Why a member cannot answer through a personal link in this state, or `None` when the answer passes. After the deadline only a decline passes, and only when `late_decline` allows it.
fn refusal(state: LinkState, status: ResponseStatus, late_decline: bool) -> Option<ErrorCode> {
    match state {
        LinkState::Open => None,
        LinkState::DeadlinePassed if late_decline && status == ResponseStatus::Declined => None,
        LinkState::DeadlinePassed => Some(ErrorCode::DeadlinePassed),
        LinkState::Begun => Some(ErrorCode::Begun),
        LinkState::Ended => Some(ErrorCode::Ended),
        LinkState::Cancelled => Some(ErrorCode::Cancelled),
        LinkState::TakenOut => Some(ErrorCode::TakenOut),
    }
}

/// Expects the secret of the personal link as `Authorization: Bearer <secret>`.
#[utoipa::path(
    put,
    path = "/api/invitation/response",
    request_body = ResponseValues,
    responses(
        (status = 200, description = "Response stored, as the page shows it now", body = ResponseValues),
        (status = 404, description = "The link is unknown or revoked, or its invitation was deleted or the link was replaced meanwhile"),
        (status = 422, description = "Response invalid, or the gathering has begun, ended or was cancelled, or the member is taken out there, or its deadline has passed and the status is not declined", body = crate::validation::ValidationErrors),
    )
)]
async fn answer(
    State(state): State<AppState>,
    link: PersonalLink,
    Json(values): Json<ResponseValues>,
) -> Response {
    if let Some(code) = refusal(
        link_state(&link.gathering, link.taken_out),
        values.status,
        true,
    ) {
        return invalid(vec![field_error("gathering", code)]);
    }
    save(
        &state,
        link.invitation_id,
        &link.gathering,
        &values,
        ChangedBy::Member,
        Some(&link.secret_hash),
    )
    .await
}

async fn save(
    state: &AppState,
    invitation_id: i64,
    gathering: &Gathering,
    values: &ResponseValues,
    changed_by: ChangedBy,
    secret_hash: Option<&[u8]>,
) -> Response {
    let values = values.normalized();
    let errors = values.validate(gathering);
    if !errors.is_empty() {
        return invalid(errors);
    }
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    match store(
        &mut connection,
        invitation_id,
        &values,
        changed_by,
        secret_hash,
    )
    .await
    {
        Ok(true) => Json(values).into_response(),
        Ok(false) => refused(&mut connection, invitation_id, changed_by, secret_hash)
            .await
            .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response()),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// The answer to a response that `store` refused. A member taken out at the gathering learns that through the link while the invitation still carries its hash, while a replaced link and an invitation that no longer exists are unknown like any other, and organizers find neither.
async fn refused(
    connection: &mut PgConnection,
    invitation_id: i64,
    changed_by: ChangedBy,
    secret_hash: Option<&[u8]>,
) -> Result<Response, sqlx::Error> {
    let (ChangedBy::Member, Some(secret_hash)) = (changed_by, secret_hash) else {
        return Ok(StatusCode::NOT_FOUND.into_response());
    };
    let taken_out: Option<bool> = sqlx::query_scalar(
        "SELECT taken_out IS NOT NULL AND secret_hash IS NOT DISTINCT FROM $2 FROM invitations WHERE id = $1",
    )
    .bind(invitation_id)
    .bind(secret_hash)
    .fetch_optional(connection)
    .await?;
    Ok(if taken_out == Some(true) {
        invalid(vec![field_error("gathering", ErrorCode::TakenOut)])
    } else {
        StatusCode::NOT_FOUND.into_response()
    })
}

/// Expects the secret of the personal link as `Authorization: Bearer <secret>`.
#[utoipa::path(
    get,
    path = "/api/invitation",
    responses(
        (status = 200, description = "The gathering and the state of the link", body = InvitationPage),
        (status = 404, description = "The link is unknown or revoked"),
    )
)]
async fn invitation_page(State(state): State<AppState>, link: PersonalLink) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let Ok(response) = stored(&mut connection, link.invitation_id).await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let response = response.filter(|_| !link.taken_out);
    let gathering = link.gathering;
    let link_state = link_state(&gathering, link.taken_out);
    let attendees = if matches!(
        link_state,
        LinkState::Open | LinkState::DeadlinePassed | LinkState::Begun
    ) {
        match attendees(&mut connection, gathering.id).await {
            Ok(attendees) => Some(attendees),
            Err(_) => return StatusCode::INTERNAL_SERVER_ERROR.into_response(),
        }
    } else {
        None
    };
    let calendar = offers_calendar(&gathering, link.taken_out, response.as_ref());
    Json(InvitationPage {
        first_name: link.member.first_name,
        state: link_state,
        gathering: InvitedGathering {
            title: gathering.title,
            places: gathering.places,
            description: gathering.description,
            first_day: gathering.first_day,
            last_day: gathering.last_day,
            last_day_to_answer: gathering.last_day_to_answer,
            project_names: gathering
                .projects
                .into_iter()
                .map(|project| project.name)
                .collect(),
        },
        calendar,
        response,
        attendees,
    })
    .into_response()
}

/// Whether a member who comes or may come can still add the gathering to a calendar, also when it is cancelled. A member taken out at the gathering cannot.
fn offers_calendar(
    gathering: &Gathering,
    taken_out: bool,
    response: Option<&ResponseValues>,
) -> bool {
    !gathering.ended
        && !taken_out
        && response.is_some_and(|response| {
            matches!(
                response.status,
                ResponseStatus::Accepted | ResponseStatus::Tentative
            )
        })
}

/// Expects the secret of the personal link as `Authorization: Bearer <secret>`.
#[utoipa::path(
    get,
    path = "/api/invitation/calendar",
    responses(
        (status = 200, description = "The calendar file of the gathering", body = String, content_type = "text/calendar"),
        (status = 404, description = "The link is unknown or revoked, or the page offers no calendar file"),
    )
)]
async fn calendar_file(State(state): State<AppState>, link: PersonalLink) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let Ok(response) = stored(&mut connection, link.invitation_id).await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let Ok(Some((gathering, revision))) =
        gatherings::find_with_revision(&mut connection, link.gathering.id, state.time_zone.today())
            .await
    else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    if !offers_calendar(&gathering, link.taken_out, response.as_ref()) {
        return StatusCode::NOT_FOUND.into_response();
    }
    calendar_response(&gathering, &revision)
}

fn calendar_response(gathering: &Gathering, revision: &gatherings::Revision) -> Response {
    (
        [
            (header::CONTENT_TYPE, "text/calendar; charset=utf-8"),
            (
                header::CONTENT_DISPOSITION,
                "attachment; filename=\"gathering.ics\"",
            ),
        ],
        calendar::file(gathering, revision),
    )
        .into_response()
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPageGathering {
    pub id: i64,
    pub title: String,
    /// The places in the order the organizer entered them.
    pub places: Vec<String>,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub first_day: Date,
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub last_day: Date,
    /// The last day on which the member can answer, or null without a deadline.
    #[serde(with = "iso_date::option")]
    #[schema(value_type = Option<String>, format = Date)]
    pub last_day_to_answer: Option<Date>,
    pub state: LinkState,
    /// The names of the other projects the gathering lies in, by name ignoring case.
    pub other_projects: Vec<String>,
    /// The member's own answer: the response at the gathering or, for an asked member, the stored decline.
    pub response: Option<ResponseValues>,
    /// Who comes. Only a member of the line-up sees it, and not once the gathering has ended or when it is cancelled.
    pub attendees: Option<Attendees>,
    /// Whether the page offers the calendar file of the gathering.
    pub calendar: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectPage {
    pub name: String,
    pub description: Option<String>,
    pub first_name: String,
    /// Whether the member is in the line-up. Otherwise the member is asked and sees every gathering of the project.
    pub in_line_up: bool,
    /// The gatherings the link opens, by first day.
    pub gatherings: Vec<ProjectPageGathering>,
    /// The title of the gathering whose old link opened the page, while that gathering lies in the project.
    pub moved_gathering: Option<String>,
}

/// Expects the secret of the link to a project as `Authorization: Bearer <secret>`.
#[utoipa::path(
    get,
    path = "/api/project",
    responses(
        (status = 200, description = "The project and the gatherings the link opens", body = ProjectPage),
        (status = 404, description = "The link is unknown, revoked, replaced or expired, or its member is neither asked nor in the line-up"),
    )
)]
async fn project_page(State(state): State<AppState>, link: ProjectLink) -> Response {
    match snapshot_project_page(&state, &link).await {
        Ok(Some(page)) => Json(page).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Builds the page of a project from one snapshot, which also reads the link again, so the state of the member, the gatherings and the answers agree.
async fn snapshot_project_page(
    state: &AppState,
    link: &ProjectLink,
) -> Result<Option<ProjectPage>, sqlx::Error> {
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let today = state.time_zone.today();
    let page = match link.current(&mut transaction, today).await? {
        Some(link) => build_project_page(&mut transaction, &link, today).await?,
        None => None,
    };
    transaction.commit().await?;
    Ok(page)
}

async fn build_project_page(
    connection: &mut PgConnection,
    link: &ProjectLink,
    today: Date,
) -> Result<Option<ProjectPage>, sqlx::Error> {
    let Some((name, description)) =
        projects::name_and_description(connection, link.project_id).await?
    else {
        return Ok(None);
    };
    let declines = if link.in_line_up {
        Vec::new()
    } else {
        project_links::declines(connection, link.project_id, link.member.id.0).await?
    };
    let mut shown = Vec::new();
    let mut moved_gathering = None;
    for listed in gatherings::list_in_project(connection, link.project_id, today).await? {
        let gathering = listed.gathering;
        if link.old_gathering_id == Some(gathering.id) {
            moved_gathering = Some(gathering.title.clone());
        }
        if invitations::taken_off_at(connection, gathering.id, link.member.id.0).await? {
            continue;
        }
        let response =
            match invitations::id_of(connection, gathering.id, link.member.id.0).await? {
                Some(invitation_id) => stored(connection, invitation_id).await?,
                None if link.in_line_up => continue,
                None => None,
            }
            .or_else(|| {
                declines
                    .iter()
                    .find(|decline| decline.gathering_id == gathering.id)
                    .map(declined)
            });
        let state = link_state(&gathering, false);
        let attendees = if link.in_line_up
            && matches!(
                state,
                LinkState::Open | LinkState::DeadlinePassed | LinkState::Begun
            ) {
            Some(attendees(connection, gathering.id).await?)
        } else {
            None
        };
        shown.push(ProjectPageGathering {
            calendar: offers_calendar(&gathering, false, response.as_ref()),
            id: gathering.id,
            other_projects: gathering
                .projects
                .into_iter()
                .filter(|project| project.id != link.project_id)
                .map(|project| project.name)
                .collect(),
            title: gathering.title,
            places: gathering.places,
            first_day: gathering.first_day,
            last_day: gathering.last_day,
            last_day_to_answer: gathering.last_day_to_answer,
            state,
            response,
            attendees,
        });
    }
    Ok(Some(ProjectPage {
        name,
        description,
        first_name: link.member.first_name.clone(),
        in_line_up: link.in_line_up,
        gatherings: shown,
        moved_gathering,
    }))
}

fn declined(decline: &Decline) -> ResponseValues {
    ResponseValues {
        status: ResponseStatus::Declined,
        arrival: None,
        departure: None,
        beds: None,
        bed_count: None,
        car: None,
        free_seats: None,
        comment: decline.comment.clone(),
    }
}

/// Expects the secret of the link to a project as `Authorization: Bearer <secret>`. The first Yes or Maybe of an asked member puts the member in the line-up. A decline of an asked member stays stored without an invitation.
#[utoipa::path(
    put,
    path = "/api/project/gatherings/{id}/response",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = ResponseValues,
    responses(
        (status = 200, description = "Response stored, as the page shows it now", body = ResponseValues),
        (status = 404, description = "The link is unknown, revoked, replaced or expired, or it does not open the gathering"),
        (status = 422, description = "Response invalid, or the gathering has begun, ended or was cancelled, or its deadline has passed and the member is asked or the status is not declined", body = crate::validation::ValidationErrors),
    )
)]
async fn answer_in_project(
    State(state): State<AppState>,
    link: ProjectLink,
    Path(id): Path<i64>,
    Json(values): Json<ResponseValues>,
) -> Response {
    save_in_project(&state, &link, id, &values)
        .await
        .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

/// Stores an answer through a link to a project in one transaction under the lock of the project, so that two answers of the same member never join the line-up twice or store a decline beside a join. An answer that passes the checks then locks the gatherings of the project that have not ended and checks again under that lock, so a cancellation or a placement at the same moment either comes first and the answer sees it, or waits and then sees the answer. A refused answer takes no lock of a gathering.
async fn save_in_project(
    state: &AppState,
    link: &ProjectLink,
    gathering_id: i64,
    values: &ResponseValues,
) -> Result<Response, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    if !projects::lock(&mut transaction, link.project_id).await? {
        return Ok(StatusCode::NOT_FOUND.into_response());
    }
    let Some(link) = link.current(&mut transaction, today).await? else {
        return Ok(StatusCode::NOT_FOUND.into_response());
    };
    let values = values.normalized();
    if let Some(refused) =
        refused_in_project(&mut transaction, gathering_id, &link, &values, today).await?
    {
        return Ok(refused);
    }
    gatherings::lock_unended_in_projects(&mut transaction, &[link.project_id], today).await?;
    if let Some(refused) =
        refused_in_project(&mut transaction, gathering_id, &link, &values, today).await?
    {
        return Ok(refused);
    }
    let invitation = invitations::id_of(&mut transaction, gathering_id, link.member.id.0).await?;
    let declines = values.status == ResponseStatus::Declined;
    if !link.in_line_up && declines && invitation.is_none() {
        project_links::store_decline(
            &mut transaction,
            link.project_id,
            link.member.id.0,
            gathering_id,
            values.comment.as_deref(),
        )
        .await?;
    } else {
        if !link.in_line_up && !declines {
            projects::join_line_up(
                &mut transaction,
                link.project_id,
                &[link.member.id.0],
                today,
            )
            .await?;
        }
        let Some(invitation_id) = invitations::answered_through_project_link(
            &mut transaction,
            gathering_id,
            link.member.id.0,
        )
        .await?
        else {
            return Ok(StatusCode::NOT_FOUND.into_response());
        };
        if !store(
            &mut transaction,
            invitation_id,
            &values,
            ChangedBy::Member,
            None,
        )
        .await?
        {
            return Ok(StatusCode::NOT_FOUND.into_response());
        }
    }
    transaction.commit().await?;
    Ok(Json(values).into_response())
}

/// Why an answer through a link to a project cannot be stored, or `None` when it can: a gathering the link does not open answers 404, a closed gathering or invalid values 422. An asked member cannot decline after the deadline.
async fn refused_in_project(
    connection: &mut PgConnection,
    gathering_id: i64,
    link: &ProjectLink,
    values: &ResponseValues,
    today: Date,
) -> Result<Option<Response>, sqlx::Error> {
    let Some(gathering) = gatherings::find(connection, gathering_id, today)
        .await?
        .filter(|gathering| gathering.project_ids.contains(&link.project_id))
    else {
        return Ok(Some(StatusCode::NOT_FOUND.into_response()));
    };
    if invitations::taken_off_at(connection, gathering_id, link.member.id.0).await?
        || link.in_line_up
            && invitations::id_of(connection, gathering_id, link.member.id.0)
                .await?
                .is_none()
    {
        return Ok(Some(StatusCode::NOT_FOUND.into_response()));
    }
    if let Some(code) = refusal(
        link_state(&gathering, false),
        values.status,
        link.in_line_up,
    ) {
        return Ok(Some(invalid(vec![field_error("gathering", code)])));
    }
    let errors = values.validate(&gathering);
    Ok((!errors.is_empty()).then(|| invalid(errors)))
}

/// Expects the secret of the link to a project as `Authorization: Bearer <secret>`.
#[utoipa::path(
    get,
    path = "/api/project/gatherings/{id}/calendar",
    params(("id" = i64, Path, description = "Id of the gathering")),
    responses(
        (status = 200, description = "The calendar file of the gathering", body = String, content_type = "text/calendar"),
        (status = 404, description = "The link is unknown, revoked, replaced or expired, it does not open the gathering, or the page offers no calendar file for it"),
    )
)]
async fn project_calendar_file(
    State(state): State<AppState>,
    link: ProjectLink,
    Path(id): Path<i64>,
) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let Ok(found) =
        gatherings::find_with_revision(&mut connection, id, state.time_zone.today()).await
    else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let Some((gathering, revision)) =
        found.filter(|(gathering, _)| gathering.project_ids.contains(&link.project_id))
    else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let response = match invitations::id_of(&mut connection, id, link.member.id.0).await {
        Ok(Some(invitation_id)) => stored(&mut connection, invitation_id).await,
        Ok(None) => Ok(None),
        Err(error) => Err(error),
    };
    let Ok(response) = response else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    if !offers_calendar(&gathering, false, response.as_ref()) {
        return StatusCode::NOT_FOUND.into_response();
    }
    calendar_response(&gathering, &revision)
}

#[cfg(test)]
mod tests {
    use time::macros::{date, datetime};

    use super::{
        Beds, Car, InvitationStatus, OverviewRow, Section, content_disposition, csv, csv_cell,
    };

    fn row(last_name: &str, first_name: &str) -> OverviewRow {
        OverviewRow {
            invitation_id: 1,
            first_name: first_name.to_owned(),
            last_name: last_name.to_owned(),
            section_id: None,
            status: InvitationStatus::Pending,
            arrival: None,
            departure: None,
            beds: None,
            bed_count: None,
            car: None,
            free_seats: None,
            comment: None,
            changed_by: None,
            changed_at: None,
            outside_span: false,
            link_active: true,
            notified: true,
            active: true,
            mail: None,
        }
    }

    fn records(rows: &[OverviewRow], language: &str) -> Vec<String> {
        records_with(rows, &[], language)
    }

    fn records_with(rows: &[OverviewRow], sections: &[Section], language: &str) -> Vec<String> {
        csv(rows, sections, language)
            .trim_start_matches('\u{feff}')
            .split_terminator("\r\n")
            .map(str::to_owned)
            .collect()
    }

    #[test]
    fn member_needs_beds() {
        let anna = OverviewRow {
            status: InvitationStatus::Accepted,
            arrival: Some(datetime!(2027-03-14 18:00)),
            departure: Some(datetime!(2027-03-16 15:00)),
            section_id: Some(1),
            beds: Some(Beds::Need),
            bed_count: Some(2),
            car: Some(Car::None),
            comment: Some("vegan".to_owned()),
            ..row("Becker", "Anna")
        };
        assert_eq!(
            records_with(&[anna], &sections(), "en")[1],
            "Becker,Anna,Alto,Accepted,2027-03-14 18:00,2027-03-16 15:00,2,,,,vegan"
        );
    }

    fn sections() -> Vec<Section> {
        vec![
            Section {
                id: 1,
                name: "Alto".to_owned(),
            },
            Section {
                id: 2,
                name: "=Bass".to_owned(),
            },
        ]
    }

    #[test]
    fn pending_member_with_a_section() {
        let sophie = OverviewRow {
            section_id: Some(1),
            ..row("Graf", "Sophie")
        };
        assert_eq!(
            records_with(&[sophie], &sections(), "en")[1],
            "Graf,Sophie,Alto,Pending,,,,,,,"
        );
    }

    #[test]
    fn member_without_a_section() {
        assert_eq!(
            records_with(&[row("Graf", "Sophie")], &sections(), "en")[1],
            "Graf,Sophie,,Pending,,,,,,,"
        );
    }

    #[test]
    fn section_name_that_looks_like_a_formula() {
        let ben = OverviewRow {
            section_id: Some(2),
            ..row("Kraus", "Ben")
        };
        assert_eq!(
            records_with(&[ben], &sections(), "en")[1],
            "Kraus,Ben,'=Bass,Pending,,,,,,,"
        );
    }

    #[test]
    fn member_offers_beds() {
        let felix = OverviewRow {
            status: InvitationStatus::Accepted,
            beds: Some(Beds::Offer),
            bed_count: Some(3),
            ..row("Kraus", "Felix")
        };
        assert_eq!(records(&[felix], "en")[1], "Kraus,Felix,,Accepted,,,,3,,,");
    }

    #[test]
    fn full_car() {
        let lena = OverviewRow {
            status: InvitationStatus::Accepted,
            beds: Some(Beds::None),
            car: Some(Car::Drive),
            free_seats: Some(0),
            ..row("Vogt", "Lena")
        };
        assert_eq!(records(&[lena], "en")[1], "Vogt,Lena,,Accepted,,,,,0,,");
    }

    #[test]
    fn member_looks_for_a_ride() {
        let jonas = OverviewRow {
            status: InvitationStatus::Accepted,
            beds: Some(Beds::None),
            car: Some(Car::Ride),
            ..row("Weber", "Jonas")
        };
        assert_eq!(records(&[jonas], "en")[1], "Weber,Jonas,,Accepted,,,,,,1,");
    }

    #[test]
    fn pending_invitation() {
        assert_eq!(
            records(&[row("Graf", "Sophie")], "en")[1],
            "Graf,Sophie,,Pending,,,,,,,"
        );
    }

    #[test]
    fn member_not_notified_yet() {
        let anna = OverviewRow {
            section_id: Some(1),
            notified: false,
            ..row("Becker", "Anna")
        };
        assert_eq!(
            records_with(std::slice::from_ref(&anna), &sections(), "en")[1],
            "Becker,Anna,Alto,not notified yet,,,,,,,"
        );
        assert_eq!(
            records_with(std::slice::from_ref(&anna), &sections(), "de")[1],
            "Becker,Anna,Alto,noch nicht benachrichtigt,,,,,,,"
        );
        let answered = OverviewRow {
            status: InvitationStatus::Accepted,
            ..anna
        };
        assert_eq!(
            records_with(&[answered], &sections(), "en")[1],
            "Becker,Anna,Alto,Accepted,,,,,,,"
        );
    }

    #[test]
    fn only_an_arrival_stated() {
        let ben = OverviewRow {
            status: InvitationStatus::Accepted,
            arrival: Some(datetime!(2027-03-14 18:00)),
            beds: Some(Beds::None),
            ..row("Kraus", "Ben")
        };
        assert_eq!(
            records(&[ben], "en")[1],
            "Kraus,Ben,,Accepted,2027-03-14 18:00,,,,,,"
        );
    }

    #[test]
    fn headings_per_language() {
        let accepted = OverviewRow {
            status: InvitationStatus::Accepted,
            ..row("Becker", "Anna")
        };
        assert_eq!(
            records(std::slice::from_ref(&accepted), "de"),
            [
                "Nachname,Vorname,Register,Status,Ankunft,Abreise,Betten gesucht,Betten angeboten,Freie Plätze,Plätze gesucht,Kommentar",
                "Becker,Anna,,Zugesagt,,,,,,,"
            ]
        );
        let english = [
            "Last name,First name,Section,Status,Arrival,Departure,Beds needed,Beds offered,Free seats,Seats needed,Comment",
            "Becker,Anna,,Accepted,,,,,,,",
        ];
        assert_eq!(records(std::slice::from_ref(&accepted), "en"), english);
        assert_eq!(records(&[accepted], "fr"), english);
    }

    #[test]
    fn byte_order_mark_and_line_ends() {
        let file = csv(&[row("Graf", "Sophie")], &[], "en");
        assert_eq!(&file.as_bytes()[..3], [0xEF, 0xBB, 0xBF]);
        assert!(file.ends_with(",Pending,,,,,,,\r\n"), "{file}");
        assert_eq!(file.matches("\r\n").count(), 2);
    }

    #[test]
    fn comment_with_special_characters() {
        assert_eq!(
            csv_cell("Late, \"maybe\"\nBring a tent"),
            "\"Late, \"\"maybe\"\"\nBring a tent\""
        );
    }

    #[test]
    fn formula_in_a_comment() {
        assert_eq!(csv_cell("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"");
    }

    #[test]
    fn guarded_starts() {
        assert_eq!(csv_cell("-Smith"), "'-Smith");
        assert_eq!(csv_cell("+1"), "'+1");
        assert_eq!(csv_cell("@sum"), "'@sum");
        assert_eq!(csv_cell("\tnote"), "'\tnote");
        assert_eq!(csv_cell("\rnote"), "\"'\rnote\"");
        assert_eq!(csv_cell("Smith-Jones"), "Smith-Jones");
    }

    #[test]
    fn title_with_umlaut_slash_and_quote() {
        assert_eq!(
            content_disposition("Rehearsal \"Süd\"/Nord", date!(2027 - 03 - 14)),
            "attachment; filename=\"Rehearsal _S_d__Nord 2027-03-14.csv\"; filename*=UTF-8''Rehearsal%20_S%C3%BCd__Nord%202027-03-14.csv"
        );
    }
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tower::ServiceExt;

    use time::Date;

    use super::expire;
    use crate::access::testing::{session_cookie, signed_in_organizer};
    use crate::api;
    use crate::configuration::{Retention, RetentionPeriod};
    use crate::database::testing::{fresh_database, until_requests_wait};
    use crate::invitations::testing::{gathering, member, notify, send, take_back, take_off};
    use crate::secret;

    /// Invites one member to a gathering through the API and returns the secret from the queued mail.
    async fn invited(pool: &PgPool, first: i32, last: i32) -> String {
        let (_, cookie) = signed_in_organizer(pool).await;
        let clara = member(pool, "Clara", "de").await;
        let weekend = gathering(pool, "Rehearsal weekend", first, last).await;
        sqlx::query("UPDATE gatherings SET first_day = $2, last_day = $3 WHERE id = $1")
            .bind(weekend)
            .bind(api::testing::day(10))
            .bind(api::testing::day(12))
            .execute(pool)
            .await
            .unwrap();
        let (status, _) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "POST",
            &format!("/api/gatherings/{weekend}/invitations"),
            &json!({ "memberIds": [clara] }),
        )
        .await;
        assert_eq!(status, StatusCode::CREATED);
        sqlx::query("UPDATE gatherings SET first_day = $2, last_day = $3 WHERE id = $1")
            .bind(weekend)
            .bind(api::testing::day(first))
            .bind(api::testing::day(last))
            .execute(pool)
            .await
            .unwrap();
        let text: String =
            sqlx::query_scalar("SELECT text_body FROM mail_outbox WHERE invitation_id IS NOT NULL")
                .fetch_one(pool)
                .await
                .unwrap();
        let start = text.find("/invitation#").unwrap() + "/invitation#".len();
        text[start..start + 64].to_owned()
    }

    async fn open(pool: &PgPool, secret: Option<&str>) -> (StatusCode, Value) {
        let mut request = Request::get("/api/invitation");
        if let Some(secret) = secret {
            request = request.header(header::AUTHORIZATION, format!("Bearer {secret}"));
        }
        let response = api::router(api::testing::state(pool.clone()))
            .oneshot(request.body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (
            status,
            serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        )
    }

    async fn answer(pool: &PgPool, secret: &str, body: &Value) -> (StatusCode, Value) {
        let request = Request::put("/api/invitation/response")
            .header(header::AUTHORIZATION, format!("Bearer {secret}"))
            .header(header::CONTENT_TYPE, "application/json")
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

    async fn first_day(pool: &PgPool) -> String {
        let day: Date = sqlx::query_scalar("SELECT first_day FROM gatherings")
            .fetch_one(pool)
            .await
            .unwrap();
        day.to_string()
    }

    async fn row(pool: &PgPool) -> Value {
        let text: String = sqlx::query_scalar(
            "SELECT row_to_json(stored)::text FROM (SELECT status, to_char(arrival, 'YYYY-MM-DD\"T\"HH24:MI') AS arrival, to_char(departure, 'YYYY-MM-DD\"T\"HH24:MI') AS departure, beds, bed_count AS \"bedCount\", car, needs_ride AS \"needsRide\", free_seats AS \"freeSeats\", comment, changed_by AS \"changedBy\" FROM responses) stored",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        serde_json::from_str(&text).unwrap()
    }

    async fn rejected(pool: &PgPool, secret: &str, body: Value) -> Value {
        let (status, errors) = answer(pool, secret, &body).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "{body}");
        errors
    }

    #[tokio::test]
    async fn accept() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let body = json!({ "status": "accepted", "arrival": format!("{day}T18:00"), "beds": "none", "car": "none" });
        let (status, stored) = answer(&pool, &secret, &body).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(stored["arrival"], format!("{day}T18:00"));
        assert_eq!(row(&pool).await["status"], "accepted");
        assert_eq!(row(&pool).await["changedBy"], "member");
    }

    #[tokio::test]
    async fn personal_link_holds_no_section() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        sqlx::query("WITH alto AS (INSERT INTO roster.sections (name, position) VALUES ('Alto', 1) RETURNING id) UPDATE members SET section_id = (SELECT id FROM alto) WHERE first_name = 'Clara'")
            .execute(&pool)
            .await
            .unwrap();
        let (status, page) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        let text = page.to_string();
        assert!(!text.contains("sectionId"), "{text}");
        assert!(!text.contains("Alto"), "{text}");
    }

    #[tokio::test]
    async fn attendees_hold_no_section() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(&pool, &[("Anna", Some("accepted"), None)]).await;
        sqlx::query("WITH alto AS (INSERT INTO roster.sections (name, position) VALUES ('Alto', 1) RETURNING id) UPDATE members SET section_id = (SELECT id FROM alto)")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        let text = page["attendees"].to_string();
        assert!(text.contains("Anna"), "{text}");
        assert!(!text.contains("section"), "{text}");
        assert!(!text.contains("Alto"), "{text}");
    }

    #[tokio::test]
    async fn decline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let body = json!({ "status": "declined", "arrival": format!("{day}T18:00"), "beds": "need", "bedCount": 2, "car": "drive", "freeSeats": 3 });
        assert_eq!(answer(&pool, &secret, &body).await.0, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(stored["status"], "declined");
        assert_eq!(
            (
                stored["arrival"].clone(),
                stored["beds"].clone(),
                stored["bedCount"].clone(),
                stored["car"].clone(),
                stored["freeSeats"].clone()
            ),
            (
                Value::Null,
                Value::Null,
                Value::Null,
                Value::Null,
                Value::Null
            )
        );
    }

    #[tokio::test]
    async fn period_outside_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let before: Date = sqlx::query_scalar("SELECT first_day - 1 FROM gatherings")
            .fetch_one(&pool)
            .await
            .unwrap();
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "arrival": format!("{before}T18:00"), "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "arrival", "code": "invalid" }] })
        );
    }

    #[tokio::test]
    async fn leave_before_arrival() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let errors = rejected(&pool, &secret, json!({ "status": "accepted", "arrival": format!("{day}T18:00"), "departure": format!("{day}T17:30"), "beds": "none", "car": "none" })).await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "departure", "code": "beforeArrival" }] })
        );
    }

    #[tokio::test]
    async fn time_between_the_steps() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "arrival": format!("{day}T18:10"), "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "arrival", "code": "invalid" }] })
        );
    }

    #[tokio::test]
    async fn offer_beds() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        assert_eq!(
            answer(
                &pool,
                &secret,
                &json!({ "status": "tentative", "beds": "offer", "bedCount": 2, "car": "none" })
            )
            .await
            .0,
            StatusCode::OK
        );
        let stored = row(&pool).await;
        assert_eq!(
            (stored["beds"].clone(), stored["bedCount"].clone()),
            (json!("offer"), json!(2))
        );
    }

    #[tokio::test]
    async fn need_without_a_count() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "need", "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "bedCount", "code": "required" }] })
        );
    }

    #[tokio::test]
    async fn more_than_20_beds() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "offer", "bedCount": 21, "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "bedCount", "code": "tooLarge" }] })
        );
    }

    #[tokio::test]
    async fn comment_with_a_decline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        assert_eq!(
            answer(
                &pool,
                &secret,
                &json!({ "status": "declined", "comment": " Urlaub " })
            )
            .await
            .0,
            StatusCode::OK
        );
        assert_eq!(row(&pool).await["comment"], "Urlaub");
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "declined", "comment": "x".repeat(2001) }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "comment", "code": "tooLong" }] })
        );
    }

    #[tokio::test]
    async fn nul_in_the_comment() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "declined", "comment": "Ur\u{0}laub" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "comment", "code": "invalid" }] })
        );
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn comment_keeps_line_breaks_and_tabs() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (status, _) = answer(
            &pool,
            &secret,
            &json!({ "status": "declined", "comment": "Urlaub\r\n\tbis Sonntag" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["comment"], "Urlaub\r\n\tbis Sonntag");
    }

    #[tokio::test]
    async fn coming_without_beds() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "beds", "code": "required" }] })
        );
    }

    async fn invitation_id(pool: &PgPool) -> i64 {
        sqlx::query_scalar("SELECT id FROM invitations")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    async fn answer_as_organizer(pool: &PgPool, body: &Value) -> (StatusCode, Value) {
        let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM organizers")
            .fetch_one(pool)
            .await
            .unwrap();
        let cookie = session_cookie(pool, organizer).await;
        let id = invitation_id(pool).await;
        send(
            api::testing::state(pool.clone()),
            &cookie,
            "PUT",
            &format!("/api/invitations/{id}/response"),
            body,
        )
        .await
    }

    async fn move_start(pool: &PgPool, first: i32, last: i32) {
        sqlx::query("UPDATE gatherings SET first_day = $1, last_day = $2")
            .bind(api::testing::day(first))
            .bind(api::testing::day(last))
            .execute(pool)
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn change_from_tentative_to_accepted() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(&pool, &secret, &json!({ "status": "tentative", "beds": "need", "bedCount": 1, "car": "none", "comment": "Maybe later" })).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["status"], "tentative");
        assert_eq!(page["response"]["bedCount"], 1);
        assert_eq!(page["response"]["comment"], "Maybe later");
        let (status, _) = answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "need", "bedCount": 1, "car": "none" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["status"], "accepted");
    }

    #[tokio::test]
    async fn open_the_link_after_the_start() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        move_start(&pool, 0, 2).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "begun");
        assert_eq!(page["response"]["status"], "accepted");
        let errors = rejected(&pool, &secret, json!({ "status": "declined" })).await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "gathering", "code": "begun" }] })
        );
    }

    #[tokio::test]
    async fn answer_on_a_members_behalf() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        move_start(&pool, -1, 1).await;
        let (status, _) = answer_as_organizer(
            &pool,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (stored["status"].clone(), stored["changedBy"].clone()),
            (json!("accepted"), json!("organizer"))
        );
    }

    #[tokio::test]
    async fn nul_in_a_comment_entered_by_an_organizer() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        let (status, _) =
            answer_as_organizer(&pool, &json!({ "status": "declined", "comment": "Urlaub" })).await;
        assert_eq!(status, StatusCode::OK);
        let (status, errors) = answer_as_organizer(
            &pool,
            &json!({ "status": "declined", "comment": "Ur\u{0}laub" }),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "comment", "code": "invalid" }] })
        );
        assert_eq!(row(&pool).await["comment"], "Urlaub");
    }

    #[tokio::test]
    async fn member_opens_the_link_afterwards() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer_as_organizer(
            &pool,
            &json!({ "status": "tentative", "beds": "offer", "bedCount": 3, "car": "none" }),
        )
        .await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "open");
        assert_eq!(page["response"]["status"], "tentative");
        assert_eq!(page["response"]["bedCount"], 3);
    }

    /// Invites members with the given responses next to Clara, who opens her link. `None` leaves an invitation pending.
    async fn gathering_with(
        pool: &PgPool,
        responses: &[(&str, Option<&str>, Option<&str>)],
    ) -> String {
        let secret = invited(pool, 10, 12).await;
        let gathering_id: i64 = sqlx::query_scalar("SELECT id FROM gatherings")
            .fetch_one(pool)
            .await
            .unwrap();
        for (name, status, comment) in responses {
            let member_id = member(pool, name, "de").await;
            let invitation_id: i64 = sqlx::query_scalar(
                "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
            )
            .bind(gathering_id)
            .bind(member_id)
            .fetch_one(pool)
            .await
            .unwrap();
            if let Some(status) = status {
                let beds = if *status == "declined" {
                    None
                } else {
                    Some("none")
                };
                sqlx::query("INSERT INTO responses (invitation_id, status, beds, comment, changed_by) VALUES ($1, $2, $3, $4, 'member')")
                    .bind(invitation_id)
                    .bind(status)
                    .bind(beds)
                    .bind(comment)
                    .execute(pool)
                    .await
                    .unwrap();
            }
        }
        secret
    }

    #[tokio::test]
    async fn member_looks_at_attendees() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(
            &pool,
            &[
                ("Anna", Some("accepted"), None),
                ("Ben", Some("accepted"), None),
                ("Clemens", Some("accepted"), None),
                ("Felix", Some("tentative"), None),
                ("Moritz", Some("declined"), None),
                ("Sophie", Some("declined"), None),
            ],
        )
        .await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(
            page["attendees"],
            json!({
                "coming": [
                    { "name": "Anna Tester", "status": "accepted" },
                    { "name": "Ben Tester", "status": "accepted" },
                    { "name": "Clemens Tester", "status": "accepted" },
                    { "name": "Felix Tester", "status": "tentative" },
                ],
                "declined": 2,
                "pending": 1,
            })
        );
    }

    #[tokio::test]
    async fn comment_of_another_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(
            &pool,
            &[("Anna", Some("accepted"), Some("Ich bringe Kuchen mit"))],
        )
        .await;
        let (_, page) = open(&pool, Some(&secret)).await;
        let text = page.to_string();
        assert!(!text.contains("Kuchen"), "{text}");
        assert!(!text.contains("example.org"), "{text}");
    }

    #[tokio::test]
    async fn no_attendees_after_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(&pool, &[("Anna", Some("accepted"), None)]).await;
        move_start(&pool, -3, -1).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["attendees"], Value::Null);
    }

    async fn overview_of(pool: &PgPool) -> Value {
        let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM organizers")
            .fetch_one(pool)
            .await
            .unwrap();
        let cookie = session_cookie(pool, organizer).await;
        let gathering_id: i64 = sqlx::query_scalar("SELECT id FROM gatherings")
            .fetch_one(pool)
            .await
            .unwrap();
        let (status, overview) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "GET",
            &format!("/api/gatherings/{gathering_id}/overview"),
            &Value::Null,
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        overview
    }

    async fn download(pool: &PgPool, query: &str, signed_in: bool) -> (StatusCode, String, String) {
        let gathering_id: i64 = sqlx::query_scalar("SELECT id FROM gatherings")
            .fetch_one(pool)
            .await
            .unwrap_or(0);
        let mut request = Request::get(format!(
            "/api/gatherings/{gathering_id}/overview.csv{query}"
        ));
        if signed_in {
            let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM organizers")
                .fetch_one(pool)
                .await
                .unwrap();
            let cookie = session_cookie(pool, organizer).await;
            request = request.header(header::COOKIE, cookie);
        }
        let response = api::router(api::testing::state(pool.clone()))
            .oneshot(request.body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let disposition = response
            .headers()
            .get(header::CONTENT_DISPOSITION)
            .map(|value| value.to_str().unwrap().to_owned())
            .unwrap_or_default();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (
            status,
            disposition,
            String::from_utf8(bytes.to_vec()).unwrap(),
        )
    }

    #[tokio::test]
    async fn overview_counts_the_cancellation_mails_of_a_deletion() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let open = gathering(&pool, "Probenwochenende", 10, 12).await;
        let cancelled = gathering(&pool, "Konzert", 20, 20).await;
        let ended = gathering(&pool, "Herbstcamp", -10, -8).await;
        let mut notified = Vec::new();
        for index in 0..10 {
            notified.push(member(&pool, &format!("Member{index}"), "en").await);
        }
        let asked = [
            member(&pool, "Clara", "en").await,
            member(&pool, "Mia", "en").await,
        ];
        for gathering_id in [open, cancelled, ended] {
            sqlx::query("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) SELECT $1, member_id, gen_random_uuid()::text::bytea, true FROM unnest($2::bigint[]) AS member_id")
                .bind(gathering_id)
                .bind(&notified)
                .execute(&pool)
                .await
                .unwrap();
            for member_id in asked.into_iter().chain([notified[0]]) {
                crate::invitations::testing::named_by_project_mail(&pool, gathering_id, member_id)
                    .await;
            }
        }
        sqlx::query("UPDATE gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&pool)
            .await
            .unwrap();
        for (gathering_id, mails) in [(open, 12), (cancelled, 0), (ended, 0)] {
            let (status, overview) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{gathering_id}/overview"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(
                overview["cancellationMails"],
                json!(mails),
                "{gathering_id}"
            );
        }
    }

    #[tokio::test]
    async fn overview_names_sections() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(&pool, &[("Ben", None, None)]).await;
        sqlx::query(
            "INSERT INTO roster.sections (name, position) VALUES ('Tenor', 0), ('Alto', 1)",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query("UPDATE members SET section_id = (SELECT id FROM roster.sections WHERE name = 'Alto') WHERE first_name = 'Clara'")
            .execute(&pool)
            .await
            .unwrap();
        let alto: i64 = sqlx::query_scalar("SELECT id FROM roster.sections WHERE name = 'Alto'")
            .fetch_one(&pool)
            .await
            .unwrap();
        let overview = overview_of(&pool).await;
        let names: Vec<&Value> = overview["sections"]
            .as_array()
            .unwrap()
            .iter()
            .map(|section| &section["name"])
            .collect();
        assert_eq!(names, [&json!("Tenor"), &json!("Alto")]);
        let section_of = |first_name: &str| {
            overview["rows"]
                .as_array()
                .unwrap()
                .iter()
                .find(|row| row["firstName"] == first_name)
                .unwrap()["sectionId"]
                .clone()
        };
        assert_eq!(section_of("Clara"), json!(alto));
        assert_eq!(section_of("Ben"), Value::Null);
    }

    #[tokio::test]
    async fn download_every_invitation() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[("Anna", Some("accepted"), None), ("Ben", None, None)],
        )
        .await;
        let (status, disposition, file) = download(&pool, "?language=de", true).await;
        assert_eq!(status, StatusCode::OK);
        assert!(
            disposition.starts_with("attachment; filename=\"Rehearsal weekend "),
            "{disposition}"
        );
        let records: Vec<&str> = file.split_terminator("\r\n").collect();
        assert_eq!(
            records,
            [
                "\u{feff}Nachname,Vorname,Register,Status,Ankunft,Abreise,Betten gesucht,Betten angeboten,Freie Plätze,Plätze gesucht,Kommentar",
                "Tester,Anna,,Zugesagt,,,,,,,",
                "Tester,Ben,,Offen,,,,,,,",
                "Tester,Clara,,Offen,,,,,,,",
            ]
        );
    }

    #[tokio::test]
    async fn download_in_english_for_unsupported_language() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        for query in ["", "?language=en", "?language=fr"] {
            let (status, _, file) = download(&pool, query, true).await;
            assert_eq!(status, StatusCode::OK);
            assert!(
                file.starts_with("\u{feff}Last name,First name,Section,Status,Arrival,Departure,Beds needed,Beds offered,Free seats,Seats needed,Comment\r\n"),
                "{query}: {file}"
            );
        }
    }

    #[tokio::test]
    async fn download_of_gathering_without_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        signed_in_organizer(&pool).await;
        gathering(&pool, "Leer", 10, 12).await;
        let (status, _, file) = download(&pool, "", true).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(file.matches("\r\n").count(), 1, "{file}");
    }

    #[tokio::test]
    async fn download_without_session() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        let (status, _, file) = download(&pool, "", false).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert!(!file.contains("Clara"));
    }

    #[tokio::test]
    async fn download_of_unknown_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        signed_in_organizer(&pool).await;
        let (status, _, _) = download(&pool, "", true).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn plan_beds() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[
                ("Anna", None, None),
                ("Ben", None, None),
                ("Felix", None, None),
                ("Moritz", Some("declined"), None),
            ],
        )
        .await;
        for (name, beds, count) in [
            ("Anna", "need", 1),
            ("Ben", "need", 1),
            ("Felix", "offer", 3),
        ] {
            sqlx::query("INSERT INTO responses (invitation_id, status, beds, bed_count, changed_by) SELECT invitations.id, 'accepted', $2, $3, 'member' FROM invitations JOIN members ON members.id = invitations.member_id WHERE members.first_name = $1")
                .bind(name)
                .bind(beds)
                .bind(count)
                .execute(&pool)
                .await
                .unwrap();
        }
        let overview = overview_of(&pool).await;
        assert_eq!(
            overview["totals"],
            json!({ "accepted": 3, "tentative": 0, "declined": 1, "pending": 1, "bedsNeeded": 2, "bedsOffered": 3, "cars": 0, "freeSeats": 0, "rides": 0 })
        );
        let anna = overview["rows"]
            .as_array()
            .unwrap()
            .iter()
            .find(|row| row["firstName"] == "Anna")
            .unwrap()
            .clone();
        assert_eq!(
            (
                anna["status"].clone(),
                anna["beds"].clone(),
                anna["bedCount"].clone(),
                anna["changedBy"].clone()
            ),
            (json!("accepted"), json!("need"), json!(1), json!("member"))
        );
        assert_eq!(anna["changedAt"].as_str().unwrap().len(), 16, "{anna}");
    }

    #[tokio::test]
    async fn plan_rides() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[
                ("Anna", None, None),
                ("Ben", None, None),
                ("Felix", None, None),
                ("Moritz", Some("accepted"), None),
            ],
        )
        .await;
        for (name, car, seats) in [
            ("Anna", true, Some(3_i16)),
            ("Ben", true, Some(0)),
            ("Felix", false, None),
        ] {
            sqlx::query("INSERT INTO responses (invitation_id, status, beds, car, free_seats, changed_by) SELECT invitations.id, 'accepted', 'none', $2, $3, 'member' FROM invitations JOIN members ON members.id = invitations.member_id WHERE members.first_name = $1")
                .bind(name)
                .bind(car)
                .bind(seats)
                .execute(&pool)
                .await
                .unwrap();
        }
        let overview = overview_of(&pool).await;
        assert_eq!(
            (
                overview["totals"]["cars"].clone(),
                overview["totals"]["freeSeats"].clone()
            ),
            (json!(2), json!(3))
        );
        let car_of = |name: &str| {
            let row = overview["rows"]
                .as_array()
                .unwrap()
                .iter()
                .find(|row| row["firstName"] == name)
                .unwrap();
            (row["car"].clone(), row["freeSeats"].clone())
        };
        assert_eq!(car_of("Anna"), (json!("drive"), json!(3)));
        assert_eq!(car_of("Ben"), (json!("drive"), json!(0)));
        assert_eq!(car_of("Felix"), (json!("none"), Value::Null));
        assert_eq!(car_of("Moritz"), (Value::Null, Value::Null));
        assert_eq!(overview["totals"]["rides"], json!(0));
    }

    #[tokio::test]
    async fn demand_next_to_supply() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[
                ("Anna", None, None),
                ("Ben", None, None),
                ("Felix", None, None),
            ],
        )
        .await;
        for (name, car, needs_ride, seats) in [
            ("Anna", true, false, Some(3_i16)),
            ("Ben", false, true, None),
            ("Felix", false, true, None),
        ] {
            sqlx::query("INSERT INTO responses (invitation_id, status, beds, car, needs_ride, free_seats, changed_by) SELECT invitations.id, 'accepted', 'none', $2, $3, $4, 'member' FROM invitations JOIN members ON members.id = invitations.member_id WHERE members.first_name = $1")
                .bind(name)
                .bind(car)
                .bind(needs_ride)
                .bind(seats)
                .execute(&pool)
                .await
                .unwrap();
        }
        let overview = overview_of(&pool).await;
        assert_eq!(
            (
                overview["totals"]["cars"].clone(),
                overview["totals"]["freeSeats"].clone(),
                overview["totals"]["rides"].clone()
            ),
            (json!(1), json!(3), json!(2))
        );
        let rides = overview["rows"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|row| row["car"] == "ride" && row["freeSeats"].is_null())
            .count();
        assert_eq!(rides, 2);
    }

    #[tokio::test]
    async fn ride_of_another_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(&pool, &[("Anna", None, None)]).await;
        sqlx::query("INSERT INTO responses (invitation_id, status, beds, car, needs_ride, changed_by) SELECT invitations.id, 'accepted', 'none', false, true, 'member' FROM invitations JOIN members ON members.id = invitations.member_id WHERE members.first_name = 'Anna'")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        let text = page.to_string();
        assert!(text.contains("Anna"), "{text}");
        assert!(!text.contains("ride"), "{text}");
    }

    #[tokio::test]
    async fn looking_for_a_ride() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let body = json!({ "status": "accepted", "beds": "none", "car": "ride", "freeSeats": 2 });
        let (status, saved) = answer(&pool, &secret, &body).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(saved["car"], "ride");
        let stored = row(&pool).await;
        assert_eq!(
            (
                stored["car"].clone(),
                stored["needsRide"].clone(),
                stored["freeSeats"].clone()
            ),
            (json!(false), json!(true), Value::Null)
        );
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["car"], "ride");
    }

    #[tokio::test]
    async fn unknown_car_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        for car in [json!(true), json!("bus")] {
            let body = json!({ "status": "accepted", "beds": "none", "car": car });
            assert!(answer(&pool, &secret, &body).await.0.is_client_error());
        }
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn organizer_states_a_ride() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        let (status, _) = answer_as_organizer(
            &pool,
            &json!({ "status": "accepted", "beds": "none", "car": "ride" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (stored["car"].clone(), stored["needsRide"].clone()),
            (json!(false), json!(true))
        );
    }

    #[tokio::test]
    async fn database_refuses_a_ride_that_contradicts_the_response() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        for (status, beds, car) in [
            ("declined", None, None),
            ("accepted", Some("none"), Some(true)),
            ("accepted", Some("none"), None),
        ] {
            let result = sqlx::query("INSERT INTO responses (invitation_id, status, beds, car, free_seats, needs_ride, changed_by) SELECT id, $1, $2, $3, CASE WHEN $3 THEN 2 END, true, 'member' FROM invitations")
                .bind(status)
                .bind(beds)
                .bind(car)
                .execute(&pool)
                .await;
            assert!(result.is_err(), "{status} {car:?}");
        }
    }

    #[tokio::test]
    async fn car_of_another_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(&pool, &[("Anna", None, None)]).await;
        sqlx::query("INSERT INTO responses (invitation_id, status, beds, car, free_seats, changed_by) SELECT invitations.id, 'accepted', 'none', true, 4, 'member' FROM invitations JOIN members ON members.id = invitations.member_id WHERE members.first_name = 'Anna'")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        let attendees = page["attendees"].to_string();
        assert!(!attendees.contains("car"), "{attendees}");
        assert!(!attendees.contains("freeSeats"), "{attendees}");
        assert_eq!(page["response"], Value::Null);
    }

    #[tokio::test]
    async fn car_with_free_seats() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        for (status, seats) in [("accepted", 3), ("tentative", 0)] {
            let body =
                json!({ "status": status, "beds": "none", "car": "drive", "freeSeats": seats });
            assert_eq!(answer(&pool, &secret, &body).await.0, StatusCode::OK);
            let stored = row(&pool).await;
            assert_eq!(
                (stored["car"].clone(), stored["freeSeats"].clone()),
                (json!(true), json!(seats))
            );
        }
    }

    #[tokio::test]
    async fn no_car_drops_the_count() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let body = json!({ "status": "accepted", "beds": "none", "car": "none", "freeSeats": 2 });
        assert_eq!(answer(&pool, &secret, &body).await.0, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (stored["car"].clone(), stored["freeSeats"].clone()),
            (json!(false), Value::Null)
        );
    }

    #[tokio::test]
    async fn coming_without_a_car_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "car", "code": "required" }] })
        );
    }

    #[tokio::test]
    async fn car_without_a_count() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "none", "car": "drive" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "freeSeats", "code": "required" }] })
        );
    }

    #[tokio::test]
    async fn count_out_of_range() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        for seats in [9, -1] {
            let errors = rejected(
                &pool,
                &secret,
                json!({ "status": "accepted", "beds": "none", "car": "drive", "freeSeats": seats }),
            )
            .await;
            assert_eq!(
                errors,
                json!({ "errors": [{ "field": "freeSeats", "code": "invalid" }] })
            );
        }
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn response_from_before_the_change() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        sqlx::query("INSERT INTO responses (invitation_id, status, beds, changed_by) SELECT id, 'accepted', 'none', 'member' FROM invitations")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["car"], Value::Null);
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "car", "code": "required" }] })
        );
    }

    #[tokio::test]
    async fn organizer_states_the_car() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        let (status, _) = answer_as_organizer(
            &pool,
            &json!({ "status": "accepted", "beds": "none", "car": "drive", "freeSeats": 2 }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (stored["car"].clone(), stored["freeSeats"].clone()),
            (json!(true), json!(2))
        );
    }

    #[tokio::test]
    async fn database_refuses_a_car_that_contradicts_the_response() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        for (status, beds, car, seats) in [
            ("declined", None, Some(true), Some(2_i16)),
            ("declined", None, Some(false), None),
            ("accepted", Some("none"), Some(false), Some(2)),
            ("accepted", Some("none"), Some(true), None),
            ("accepted", Some("none"), Some(true), Some(9)),
        ] {
            let result = sqlx::query("INSERT INTO responses (invitation_id, status, beds, car, free_seats, changed_by) SELECT id, $1, $2, $3, $4, 'member' FROM invitations")
                .bind(status)
                .bind(beds)
                .bind(car)
                .bind(seats)
                .execute(&pool)
                .await;
            assert!(result.is_err(), "{status} {car:?} {seats:?}");
        }
    }

    #[tokio::test]
    async fn no_period_stated() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        let overview = overview_of(&pool).await;
        let clara = &overview["rows"][0];
        assert_eq!(
            (
                clara["arrival"].clone(),
                clara["departure"].clone(),
                clara["outsideSpan"].clone()
            ),
            (Value::Null, Value::Null, json!(false))
        );
    }

    #[tokio::test]
    async fn shorten_a_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "arrival": format!("{day}T18:00"), "beds": "none", "car": "none" }),
        )
        .await;
        let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM organizers")
            .fetch_one(&pool)
            .await
            .unwrap();
        let cookie = session_cookie(&pool, organizer).await;
        let gathering_id: i64 = sqlx::query_scalar("SELECT id FROM gatherings")
            .fetch_one(&pool)
            .await
            .unwrap();
        let shorter = json!({ "title": "Rehearsal weekend", "places": ["Drübeck Abbey"], "firstDay": api::testing::day(11).to_string(), "lastDay": api::testing::day(12).to_string() });
        let (status, _) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "PUT",
            &format!("/api/gatherings/{gathering_id}"),
            &shorter,
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let overview = overview_of(&pool).await;
        assert_eq!(overview["rows"][0]["status"], "accepted");
        assert_eq!(overview["rows"][0]["arrival"], format!("{day}T18:00"));
        assert_eq!(overview["rows"][0]["outsideSpan"], true);
    }

    #[tokio::test]
    async fn failed_mail_appears_at_its_invitation() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        sqlx::query("UPDATE mail_outbox SET failed_at = now(), attempts = 8, recipient = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL")
            .execute(&pool)
            .await
            .unwrap();
        let overview = overview_of(&pool).await;
        assert_eq!(overview["rows"][0]["mail"], "failed");
        assert_eq!(overview["rows"][0]["linkActive"], true);
    }

    /// A gathering that ended the given number of days ago with one accepted response that carries a comment.
    async fn ended_with_comment(pool: &PgPool, days_ago: i32) {
        let gathering = gathering(pool, "Herbstcamp", -days_ago - 2, -days_ago).await;
        let anna = member(pool, "Anna", "de").await;
        let invitation: i64 = sqlx::query_scalar(
            "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
        )
        .bind(gathering)
        .bind(anna)
        .fetch_one(pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO responses (invitation_id, status, beds, comment, changed_by) VALUES ($1, 'accepted', 'none', 'Kuchen', 'member')")
            .bind(invitation)
            .execute(pool)
            .await
            .unwrap();
    }

    async fn left(pool: &PgPool) -> (i64, i64, i64, i64) {
        sqlx::query_as("SELECT (SELECT count(*) FROM gatherings), (SELECT count(*) FROM invitations), (SELECT count(*) FROM responses), (SELECT count(*) FROM responses WHERE comment IS NOT NULL)")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    fn retention(comments: RetentionPeriod, responses: RetentionPeriod) -> Retention {
        Retention {
            comments,
            responses,
        }
    }

    fn today() -> Date {
        api::testing::day(0)
    }

    #[tokio::test]
    async fn default_retention() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 31).await;
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 1, 1, 0));
    }

    #[tokio::test]
    async fn gatherings_named_by_a_mail_of_the_project_expire_with_the_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        let project: i64 =
            sqlx::query_scalar("INSERT INTO projects (name) VALUES ('Passion') RETURNING id")
                .fetch_one(&pool)
                .await
                .unwrap();
        let clara = member(&pool, "Clara", "de").await;
        crate::project_links::testing::create(&pool, project, clara).await;
        for (title, days_ago) in [("Herbstcamp", 31), ("Sommercamp", 366)] {
            let ended = gathering(&pool, title, -days_ago - 2, -days_ago).await;
            sqlx::query("INSERT INTO project_mail_gatherings (project_id, member_id, gathering_id) VALUES ($1, $2, $3)")
                .bind(project)
                .bind(clara)
                .bind(ended)
                .execute(&pool)
                .await
                .unwrap();
        }
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        let left: Vec<String> = sqlx::query_scalar("SELECT gatherings.title FROM project_mail_gatherings JOIN gatherings ON gatherings.id = project_mail_gatherings.gathering_id")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(left, vec!["Herbstcamp".to_owned()]);
    }

    #[tokio::test]
    async fn stored_declines_of_asked_members_expire() {
        let database = fresh_database().await;
        let pool = database.pool();
        let project: i64 =
            sqlx::query_scalar("INSERT INTO projects (name) VALUES ('Passion') RETURNING id")
                .fetch_one(&pool)
                .await
                .unwrap();
        let clara = member(&pool, "Clara", "de").await;
        crate::project_links::testing::create(&pool, project, clara).await;
        let later = gathering(&pool, "Probe", -32, -30).await;
        join(&pool, later, project).await;
        for (title, days_ago) in [("Herbstcamp", 31), ("Sommercamp", 366)] {
            let ended = gathering(&pool, title, -days_ago - 2, -days_ago).await;
            join(&pool, ended, project).await;
            sqlx::query("INSERT INTO asked_declines (project_id, member_id, gathering_id, comment) VALUES ($1, $2, $3, 'Urlaub')")
                .bind(project)
                .bind(clara)
                .bind(ended)
                .execute(&pool)
                .await
                .unwrap();
        }
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        let left: Vec<(String, Option<String>)> = sqlx::query_as("SELECT gatherings.title, asked_declines.comment FROM asked_declines JOIN gatherings ON gatherings.id = asked_declines.gathering_id")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(left, vec![("Herbstcamp".to_owned(), None)]);
        let asked: bool = sqlx::query_scalar("SELECT asked FROM project_links")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert!(asked);
    }

    #[tokio::test]
    async fn old_links_of_gatherings_that_joined_a_project_expire_with_the_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        let project: i64 =
            sqlx::query_scalar("INSERT INTO projects (name) VALUES ('Passion') RETURNING id")
                .fetch_one(&pool)
                .await
                .unwrap();
        let clara = member(&pool, "Clara", "de").await;
        crate::project_links::testing::create(&pool, project, clara).await;
        for (title, days_ago) in [("Herbstcamp", 31), ("Sommercamp", 366)] {
            let ended = gathering(&pool, title, -days_ago - 2, -days_ago).await;
            sqlx::query("INSERT INTO project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) VALUES ($1, $2, $3, $4, 'link')")
                .bind(project)
                .bind(clara)
                .bind(ended)
                .bind(title.as_bytes())
                .execute(&pool)
                .await
                .unwrap();
        }
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        let left: Vec<String> = sqlx::query_scalar("SELECT gatherings.title FROM project_link_old_links JOIN gatherings ON gatherings.id = project_link_old_links.gathering_id")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(left, vec!["Herbstcamp".to_owned()]);
    }

    async fn join(pool: &PgPool, gathering: i64, project: i64) {
        sqlx::query("INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)")
            .bind(gathering)
            .bind(project)
            .execute(pool)
            .await
            .unwrap();
    }

    async fn project_with_line_up(pool: &PgPool, gatherings: &[(i32, bool)]) -> (i64, String) {
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO projects (name, description) VALUES ('Weihnachtsoratorium', 'Bach') RETURNING id",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        for &(days_ago, cancelled) in gatherings {
            let id = gathering(pool, "Probe", -days_ago - 2, -days_ago).await;
            sqlx::query(
                "UPDATE gatherings SET cancelled_at = CASE WHEN $2 THEN now() END WHERE id = $1",
            )
            .bind(id)
            .bind(cancelled)
            .execute(pool)
            .await
            .unwrap();
            join(pool, id, project).await;
        }
        let clara = member(pool, "Clara", "de").await;
        sqlx::query("INSERT INTO line_ups (project_id, member_id) VALUES ($1, $2)")
            .bind(project)
            .bind(clara)
            .execute(pool)
            .await
            .unwrap();
        let mia = member(pool, "Mia", "de").await;
        let secret = crate::project_links::testing::create(pool, project, mia).await;
        (project, secret)
    }

    async fn line_up_and_asked(pool: &PgPool, project: i64) -> (Vec<String>, Vec<String>) {
        sqlx::query_as("SELECT ARRAY(SELECT members.first_name FROM line_ups JOIN members ON members.id = line_ups.member_id WHERE line_ups.project_id = $1), ARRAY(SELECT members.first_name FROM project_links JOIN members ON members.id = project_links.member_id WHERE project_links.project_id = $1 AND project_links.asked)")
            .bind(project)
            .fetch_one(pool)
            .await
            .unwrap()
    }

    async fn open_project(pool: &PgPool, secret: &str) -> StatusCode {
        let request = Request::get("/api/project")
            .header(header::AUTHORIZATION, format!("Bearer {secret}"))
            .body(Body::empty())
            .unwrap();
        api::router(api::testing::state(pool.clone()))
            .oneshot(request)
            .await
            .unwrap()
            .status()
    }

    fn kept() -> (Vec<String>, Vec<String>) {
        (vec!["Clara".to_owned()], vec!["Mia".to_owned()])
    }

    fn expired() -> (Vec<String>, Vec<String>) {
        (Vec::new(), Vec::new())
    }

    async fn run_default_retention(pool: &PgPool) {
        expire(
            pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
    }

    #[tokio::test]
    async fn line_up_of_a_project_past_the_period_expires() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, secret) = project_with_line_up(&pool, &[(366, false)]).await;
        sqlx::query("INSERT INTO mail_outbox (recipient, member_id, subject, text_body, html_body, project_id, sent_at) SELECT NULL, member_id, NULL, NULL, NULL, project_id, now() FROM project_links WHERE project_id = $1")
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, expired());
        assert_eq!(open_project(&pool, &secret).await, StatusCode::NOT_FOUND);
        let (name, description, gatherings, links, mails): (String, Option<String>, i64, i64, i64) = sqlx::query_as("SELECT name, description, (SELECT count(*) FROM gathering_projects WHERE project_id = projects.id), (SELECT count(*) FROM project_links), (SELECT count(*) FROM mail_outbox) FROM projects WHERE id = $1")
            .bind(project)
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(
            (
                name.as_str(),
                description.as_deref(),
                gatherings,
                links,
                mails
            ),
            ("Weihnachtsoratorium", Some("Bach"), 1, 0, 0)
        );
    }

    #[tokio::test]
    async fn line_up_of_a_project_within_the_period_stays() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, _) = project_with_line_up(&pool, &[(365, false)]).await;
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
    }

    #[tokio::test]
    async fn cancelled_last_gathering_counts_for_the_line_up() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, _) = project_with_line_up(&pool, &[(400, false), (300, true)]).await;
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
    }

    #[tokio::test]
    async fn project_without_a_gathering_keeps_its_line_up() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, secret) = project_with_line_up(&pool, &[]).await;
        sqlx::query("UPDATE projects SET created_at = now() - interval '2 years' WHERE id = $1")
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
        assert_eq!(open_project(&pool, &secret).await, StatusCode::OK);
    }

    #[tokio::test]
    async fn new_gathering_keeps_the_line_up() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, _) = project_with_line_up(&pool, &[(400, false), (-30, false)]).await;
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
    }

    #[tokio::test]
    async fn deleted_gathering_lets_the_line_up_expire_at_the_next_run() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, _) = project_with_line_up(&pool, &[(400, false), (100, false)]).await;
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
        sqlx::query("DELETE FROM gatherings WHERE last_day = $1")
            .bind(api::testing::day(-100))
            .execute(&pool)
            .await
            .unwrap();
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, expired());
    }

    #[tokio::test]
    async fn line_up_stays_when_responses_are_kept() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, secret) = project_with_line_up(&pool, &[(730, false)]).await;
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Never),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
        assert_eq!(link_hashes(&pool, project).await, [secret::hash(&secret)]);
    }

    async fn link_hashes(pool: &PgPool, project: i64) -> Vec<Vec<u8>> {
        sqlx::query_scalar("SELECT secret_hash FROM project_links WHERE project_id = $1")
            .bind(project)
            .fetch_all(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn keep_everything() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 730).await;
        expire(
            &pool,
            retention(RetentionPeriod::Never, RetentionPeriod::Never),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 1, 1, 1));
    }

    #[tokio::test]
    async fn responses_expire() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 91).await;
        expire(
            &pool,
            retention(RetentionPeriod::Never, RetentionPeriod::Days(90)),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 0, 0, 0));
    }

    #[tokio::test]
    async fn comments_expire() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 31).await;
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Never),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 1, 1, 0));
    }

    #[tokio::test]
    async fn comments_stay_within_their_period() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 30).await;
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 1, 1, 1));
    }

    #[tokio::test]
    async fn ended_sessions_and_used_links_are_gone() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (organizer, _) = signed_in_organizer(&pool).await;
        session_cookie(&pool, organizer).await;
        sqlx::query("UPDATE sessions SET expires_at = now() - interval '1 second' WHERE id = (SELECT min(id) FROM sessions)").execute(&pool).await.unwrap();
        for (expires, used) in [
            ("now() + interval '1 hour'", "NULL"),
            ("now() + interval '1 hour'", "now()"),
            ("now() - interval '1 second'", "NULL"),
        ] {
            sqlx::query(sqlx::AssertSqlSafe(format!("INSERT INTO sign_in_links (member_id, secret_hash, expires_at, used_at) VALUES ($1, gen_random_uuid()::text::bytea, {expires}, {used})")))
                .bind(organizer)
                .execute(&pool)
                .await
                .unwrap();
        }
        expire(
            &pool,
            retention(RetentionPeriod::Never, RetentionPeriod::Never),
            today(),
        )
        .await
        .unwrap();
        let (sessions, links): (i64, i64) = sqlx::query_as(
            "SELECT (SELECT count(*) FROM sessions), (SELECT count(*) FROM sign_in_links)",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!((sessions, links), (1, 1));
    }

    #[tokio::test]
    async fn open_a_valid_link() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (status, page) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(page["firstName"], "Clara");
        assert_eq!(page["gathering"]["title"], "Rehearsal weekend");
        assert_eq!(page["state"], "open");
    }

    #[tokio::test]
    async fn guessed_link() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        for secret in [Some("0".repeat(64)), Some("not-even-hex".to_owned()), None] {
            let (status, body) = open(&pool, secret.as_deref()).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            assert_eq!(body, Value::Null, "the answer must reveal nothing");
        }
    }

    #[tokio::test]
    async fn open_after_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, -3, -1).await;
        let (status, page) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(page["state"], "ended");
    }

    #[tokio::test]
    async fn member_opens_a_cancelled_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        sqlx::query("UPDATE gatherings SET cancelled_at = now()")
            .execute(&pool)
            .await
            .unwrap();
        let (status, page) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(page["state"], "cancelled");
    }

    #[tokio::test]
    async fn personal_link_carries_only_the_names_of_projects() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["gathering"]["projectNames"], json!([]));
        let project: i64 = sqlx::query_scalar("INSERT INTO projects (name, description) VALUES ('Passion 2028', 'Bach, BWV 245') RETURNING id")
            .fetch_one(&pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO gathering_projects (gathering_id, project_id) SELECT id, $1 FROM gatherings")
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        let gathering = page["gathering"].as_object().unwrap();
        assert_eq!(
            gathering.keys().collect::<Vec<_>>(),
            [
                "description",
                "firstDay",
                "lastDay",
                "lastDayToAnswer",
                "places",
                "projectNames",
                "title"
            ]
        );
        assert_eq!(gathering["projectNames"], json!(["Passion 2028"]));
        assert!(!page.to_string().contains("BWV 245"), "{page}");
        sqlx::query("UPDATE projects SET name = 'Passion 2029'")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["gathering"]["projectNames"], json!(["Passion 2029"]));
    }

    #[tokio::test]
    async fn open_on_the_first_day() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 0, 2).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "begun");
    }

    async fn download_calendar(
        pool: &PgPool,
        secret: Option<&str>,
    ) -> (StatusCode, String, String) {
        let mut request = Request::get("/api/invitation/calendar");
        if let Some(secret) = secret {
            request = request.header(header::AUTHORIZATION, format!("Bearer {secret}"));
        }
        let response = api::router(api::testing::state(pool.clone()))
            .oneshot(request.body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let header_text = |name| {
            response
                .headers()
                .get(name)
                .map(|value: &header::HeaderValue| value.to_str().unwrap().to_owned())
                .unwrap_or_default()
        };
        let content_type = header_text(header::CONTENT_TYPE);
        let disposition = header_text(header::CONTENT_DISPOSITION);
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let body = String::from_utf8(bytes.to_vec()).unwrap();
        assert!(
            status != StatusCode::OK || disposition == "attachment; filename=\"gathering.ics\""
        );
        (status, content_type, body)
    }

    async fn respond(pool: &PgPool, secret: &str, status: &str) {
        let body = if status == "declined" {
            json!({ "status": status })
        } else {
            json!({ "status": status, "beds": "none", "car": "none" })
        };
        assert_eq!(answer(pool, secret, &body).await.0, StatusCode::OK);
    }

    /// A session of the organizer that `invited` stored and the id of its gathering.
    async fn organizer_and_gathering(pool: &PgPool) -> (String, i64) {
        let (organizer, gathering): (i64, i64) = sqlx::query_as(
            "SELECT (SELECT member_id FROM organizers), (SELECT id FROM gatherings)",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        (session_cookie(pool, organizer).await, gathering)
    }

    #[tokio::test]
    async fn accepted_member_adds_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], true);
        let (status, content_type, file) = download_calendar(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(content_type, "text/calendar; charset=utf-8");
        assert!(file.contains("SUMMARY:Rehearsal weekend\r\n"), "{file}");
        assert!(file.contains("STATUS:CONFIRMED\r\n"), "{file}");
        assert!(file.contains("SEQUENCE:0\r\n"), "{file}");
        assert!(
            !file.contains("Clara"),
            "the file holds nothing of the member"
        );
    }

    #[tokio::test]
    async fn tentative_member_of_a_cancelled_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "tentative").await;
        let (cookie, id) = organizer_and_gathering(&pool).await;
        let (status, _) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "POST",
            &format!("/api/gatherings/{id}/cancellation"),
            &Value::Null,
        )
        .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], true);
        let (status, _, file) = download_calendar(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert!(file.contains("STATUS:CANCELLED\r\n"), "{file}");
        assert!(file.contains("SEQUENCE:1\r\n"), "{file}");
    }

    #[tokio::test]
    async fn entry_after_two_changes() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        let uid_before = download_calendar(&pool, Some(&secret))
            .await
            .2
            .lines()
            .find(|line| line.starts_with("UID:"))
            .unwrap()
            .to_owned();
        let (cookie, id) = organizer_and_gathering(&pool).await;
        let change = json!({ "title": "Rehearsal weekend", "places": ["Drübeck Abbey"], "firstDay": api::testing::day(10).to_string(), "lastDay": api::testing::day(13).to_string() });
        for _ in 0..2 {
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "PUT",
                &format!("/api/gatherings/{id}"),
                &change,
            )
            .await;
            assert_eq!(status, StatusCode::OK);
        }
        let (changed, created): (String, String) = sqlx::query_as(
            "SELECT to_char(changed_at AT TIME ZONE 'UTC', 'YYYYMMDD\"T\"HH24MISS\"Z\"'), to_char(created_at AT TIME ZONE 'UTC', 'YYYYMMDD\"T\"HH24MISS\"Z\"') FROM gatherings",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        let file = download_calendar(&pool, Some(&secret)).await.2;
        assert!(file.contains("SEQUENCE:2\r\n"), "{file}");
        assert!(file.contains(&format!("DTSTAMP:{changed}\r\n")), "{file}");
        assert!(
            file.contains(&format!("LAST-MODIFIED:{changed}\r\n")),
            "{file}"
        );
        assert!(file.contains(&format!("CREATED:{created}\r\n")), "{file}");
        assert!(file.contains(&format!("{uid_before}\r\n")), "{file}");
    }

    #[tokio::test]
    async fn declined_or_pending_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], false);
        assert_eq!(
            download_calendar(&pool, Some(&secret)).await.0,
            StatusCode::NOT_FOUND
        );
        respond(&pool, &secret, "declined").await;
        assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], false);
        let (status, _, body) = download_calendar(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body, "");
    }

    #[tokio::test]
    async fn calendar_after_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        sqlx::query("UPDATE gatherings SET first_day = $1, last_day = $2")
            .bind(api::testing::day(-3))
            .bind(api::testing::day(-1))
            .execute(&pool)
            .await
            .unwrap();
        for cancelled in [false, true] {
            if cancelled {
                sqlx::query("UPDATE gatherings SET cancelled_at = now()")
                    .execute(&pool)
                    .await
                    .unwrap();
            }
            assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], false);
            assert_eq!(
                download_calendar(&pool, Some(&secret)).await.0,
                StatusCode::NOT_FOUND
            );
        }
    }

    #[tokio::test]
    async fn calendar_without_a_secret() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        for secret in [Some("0".repeat(64)), None] {
            let (status, _, body) = download_calendar(&pool, secret.as_deref()).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            assert_eq!(body, "", "the answer must reveal nothing");
        }
    }

    /// Sets the deadline of every gathering. A gathering that begins in ten days has its last day to answer today with 9 days and yesterday with 10.
    async fn set_deadline(pool: &PgPool, days: i32) {
        sqlx::query("UPDATE gatherings SET response_deadline_days = $1")
            .bind(days)
            .execute(pool)
            .await
            .unwrap();
    }

    fn deadline_passed() -> Value {
        json!({ "errors": [{ "field": "gathering", "code": "deadlinePassed" }] })
    }

    #[tokio::test]
    async fn change_on_the_last_day_to_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        set_deadline(&pool, 9).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "open");
        assert_eq!(
            page["gathering"]["lastDayToAnswer"],
            api::testing::day(0).to_string()
        );
        let (status, _) = answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["status"], "accepted");
    }

    #[tokio::test]
    async fn open_the_link_after_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        set_deadline(&pool, 10).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "deadlinePassed");
        assert_eq!(page["response"]["status"], "accepted");
        assert_ne!(page["attendees"], Value::Null);
    }

    #[tokio::test]
    async fn late_decline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "drive", "freeSeats": 3 }),
        )
        .await;
        set_deadline(&pool, 10).await;
        let (status, _) = answer(
            &pool,
            &secret,
            &json!({ "status": "declined", "comment": "Krank" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (
                stored["status"].clone(),
                stored["comment"].clone(),
                stored["changedBy"].clone(),
                stored["car"].clone(),
                stored["freeSeats"].clone()
            ),
            (
                json!("declined"),
                json!("Krank"),
                json!("member"),
                Value::Null,
                Value::Null
            )
        );
    }

    #[tokio::test]
    async fn late_decline_clears_the_ride() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "ride" }),
        )
        .await;
        set_deadline(&pool, 10).await;
        let (status, saved) = answer(&pool, &secret, &json!({ "status": "declined" })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(saved["car"], Value::Null);
        assert_eq!(row(&pool).await["needsRide"], json!(false));
    }

    #[tokio::test]
    async fn decline_without_an_earlier_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        set_deadline(&pool, 10).await;
        let (status, _) = answer(&pool, &secret, &json!({ "status": "declined" })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["status"], "declined");
    }

    #[tokio::test]
    async fn accept_after_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(&pool, &secret, &json!({ "status": "declined" })).await;
        set_deadline(&pool, 10).await;
        for status in ["accepted", "tentative"] {
            let errors = rejected(
                &pool,
                &secret,
                json!({ "status": status, "beds": "none", "car": "none" }),
            )
            .await;
            assert_eq!(errors, deadline_passed());
        }
        assert_eq!(row(&pool).await["status"], "declined");
    }

    #[tokio::test]
    async fn begun_wins_over_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 0, 2).await;
        set_deadline(&pool, 3).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "begun");
        let errors = rejected(&pool, &secret, json!({ "status": "declined" })).await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "gathering", "code": "begun" }] })
        );
    }

    #[tokio::test]
    async fn cancelled_wins_over_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        set_deadline(&pool, 10).await;
        sqlx::query("UPDATE gatherings SET cancelled_at = now()")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "cancelled");
    }

    #[tokio::test]
    async fn organizer_after_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        set_deadline(&pool, 10).await;
        let (status, _) = answer_as_organizer(
            &pool,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["status"], "accepted");
    }

    #[tokio::test]
    async fn page_without_a_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["gathering"]["lastDayToAnswer"], Value::Null);
    }

    #[tokio::test]
    async fn request_with_a_personal_link() {
        let logs = crate::test_logs::captured_logs();
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (status, _) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert!(
            !logs.text().contains(&secret),
            "no log line may contain the secret"
        );
    }

    async fn take_out(pool: &PgPool, how: &str) {
        sqlx::query("UPDATE invitations SET taken_out = $1")
            .bind(how)
            .execute(pool)
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn old_link_of_a_taken_out_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        for how in ["gathering", "line_up"] {
            take_out(&pool, how).await;
            let (status, page) = open(&pool, Some(&secret)).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(page["state"], "takenOut");
            assert_eq!(page["response"], Value::Null);
            assert_eq!(page["attendees"], Value::Null);
            assert_eq!(page["calendar"], false);
            assert_eq!(page["gathering"]["title"], "Rehearsal weekend");
            let (status, _, _) = download_calendar(&pool, Some(&secret)).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            let errors = rejected(&pool, &secret, json!({ "status": "declined" })).await;
            assert_eq!(
                errors,
                json!({ "errors": [{ "field": "gathering", "code": "takenOut" }] })
            );
        }
        assert_eq!(row(&pool).await["status"], "accepted");
    }

    #[tokio::test]
    async fn taken_out_after_the_end_and_after_a_cancellation() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, -5, -3).await;
        take_out(&pool, "gathering").await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "takenOut");
        assert_eq!(page["response"], Value::Null);
        sqlx::query("UPDATE gatherings SET cancelled_at = now()")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "cancelled");
    }

    #[tokio::test]
    async fn response_to_an_invitation_deleted_meanwhile() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id): (i64, i64) =
            sqlx::query_as("SELECT id, gathering_id FROM invitations")
                .fetch_one(&pool)
                .await
                .unwrap();
        let mut connection = pool.acquire().await.unwrap();
        let gathering =
            crate::gatherings::find(&mut connection, gathering_id, api::testing::day(0))
                .await
                .unwrap()
                .unwrap();
        drop(connection);
        sqlx::query("DELETE FROM invitations")
            .execute(&pool)
            .await
            .unwrap();
        let values: super::ResponseValues =
            serde_json::from_value(json!({ "status": "declined" })).unwrap();
        let answer = super::save(
            &api::testing::state(pool.clone()),
            invitation,
            &gathering,
            &values,
            super::ChangedBy::Member,
            Some(&secret::hash(&secret)),
        )
        .await;
        assert_eq!(answer.status(), StatusCode::NOT_FOUND);
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn member_response_after_taking_off_and_back_is_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id): (i64, i64) =
            sqlx::query_as("SELECT id, gathering_id FROM invitations")
                .fetch_one(&pool)
                .await
                .unwrap();
        let mut connection = pool.acquire().await.unwrap();
        let gathering =
            crate::gatherings::find(&mut connection, gathering_id, api::testing::day(0))
                .await
                .unwrap()
                .unwrap();
        drop(connection);
        let (cookie, _) = organizer_and_gathering(&pool).await;
        let (project, clara): (i64, i64) = sqlx::query_as("WITH project AS (INSERT INTO projects (name) VALUES ('Weihnachtsoratorium') RETURNING id) SELECT project.id, members.id FROM project, members WHERE members.first_name = 'Clara'")
            .fetch_one(&pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)")
            .bind(gathering_id)
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
        let state = api::testing::state(pool.clone());
        for (path, body) in [
            (
                format!("/api/projects/{project}/line-up"),
                json!({ "memberIds": [clara] }),
            ),
            (
                format!("/api/gatherings/{gathering_id}/line-up"),
                json!({ "takeOff": [invitation] }),
            ),
            (
                format!("/api/gatherings/{gathering_id}/line-up"),
                json!({ "takeBack": [invitation] }),
            ),
        ] {
            let (status, answer) = send(state.clone(), &cookie, "POST", &path, &body).await;
            assert!(status.is_success(), "{path} {answer}");
        }
        let values: super::ResponseValues =
            serde_json::from_value(json!({ "status": "declined" })).unwrap();
        let answer = super::save(
            &state,
            invitation,
            &gathering,
            &values,
            super::ChangedBy::Member,
            Some(&secret::hash(&secret)),
        )
        .await;
        assert_eq!(answer.status(), StatusCode::NOT_FOUND);
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
        let answer = super::save(
            &state,
            invitation,
            &gathering,
            &values,
            super::ChangedBy::Organizer,
            None,
        )
        .await;
        assert_eq!(answer.status(), StatusCode::OK);
    }

    async fn in_line_up(pool: &PgPool) -> (i64, i64) {
        let (invitation, gathering_id): (i64, i64) =
            sqlx::query_as("SELECT id, gathering_id FROM invitations")
                .fetch_one(pool)
                .await
                .unwrap();
        sqlx::query("WITH project AS (INSERT INTO projects (name) VALUES ('Weihnachtsoratorium') RETURNING id), joined AS (INSERT INTO gathering_projects (gathering_id, project_id) SELECT $1, id FROM project) INSERT INTO line_ups (project_id, member_id) SELECT project.id, invitations.member_id FROM project, invitations WHERE invitations.id = $2")
            .bind(gathering_id)
            .bind(invitation)
            .execute(pool)
            .await
            .unwrap();
        (invitation, gathering_id)
    }

    async fn decline_waiting_for(
        pool: &PgPool,
        invitation: i64,
        secret: &str,
    ) -> (
        sqlx::Transaction<'static, sqlx::Postgres>,
        tokio::task::JoinHandle<(StatusCode, Value)>,
    ) {
        let mut holder = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM invitations WHERE id = $1 FOR UPDATE")
            .bind(invitation)
            .execute(&mut *holder)
            .await
            .unwrap();
        let declining = tokio::spawn({
            let pool = pool.clone();
            let secret = secret.to_owned();
            async move { answer(&pool, &secret, &json!({ "status": "declined" })).await }
        });
        until_requests_wait(pool, 1).await;
        assert!(!declining.is_finished(), "the decline waits for the lock");
        (holder, declining)
    }

    async fn stored_responses(pool: &PgPool) -> i64 {
        sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    async fn standing(pool: &PgPool, invitation: i64) -> (Option<String>, bool, bool) {
        sqlx::query_as(
            "SELECT taken_out, notified, secret_hash IS NOT NULL FROM invitations WHERE id = $1",
        )
        .bind(invitation)
        .fetch_one(pool)
        .await
        .unwrap()
    }

    #[tokio::test]
    async fn member_response_waiting_for_a_take_off_is_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id) = in_line_up(&pool).await;
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        assert_eq!(take_off(&mut holder, gathering_id, &[invitation]).await, 1);
        holder.commit().await.unwrap();
        let (status, body) = declining.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "gathering", "code": "takenOut" }] })
        );
        assert_eq!(stored_responses(&pool).await, 0);
        assert_eq!(
            standing(&pool, invitation).await,
            (Some("gathering".to_owned()), true, true)
        );
    }

    #[tokio::test]
    async fn member_response_waiting_for_a_take_off_and_back_is_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id) = in_line_up(&pool).await;
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        assert_eq!(take_off(&mut holder, gathering_id, &[invitation]).await, 1);
        assert_eq!(take_back(&mut holder, gathering_id, &[invitation]).await, 1);
        holder.commit().await.unwrap();
        assert_eq!(declining.await.unwrap().0, StatusCode::NOT_FOUND);
        assert_eq!(stored_responses(&pool).await, 0);
        assert_eq!(standing(&pool, invitation).await, (None, false, false));
    }

    #[tokio::test]
    async fn member_response_waiting_for_a_notification_of_others_is_stored() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id) = in_line_up(&pool).await;
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        let notified = notify(
            &mut holder,
            &api::testing::state(pool.clone()),
            gathering_id,
        )
        .await;
        assert_eq!(notified, 0);
        holder.commit().await.unwrap();
        assert_eq!(declining.await.unwrap().0, StatusCode::OK);
        assert_eq!(stored_responses(&pool).await, 1);
        assert_eq!(standing(&pool, invitation).await, (None, true, true));
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["status"], "declined");
    }

    #[tokio::test]
    async fn old_link_response_waiting_for_a_take_back_and_notification_is_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id) = in_line_up(&pool).await;
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        assert_eq!(take_off(&mut holder, gathering_id, &[invitation]).await, 1);
        assert_eq!(take_back(&mut holder, gathering_id, &[invitation]).await, 1);
        let notified = notify(
            &mut holder,
            &api::testing::state(pool.clone()),
            gathering_id,
        )
        .await;
        assert_eq!(notified, 1);
        holder.commit().await.unwrap();
        assert_eq!(declining.await.unwrap().0, StatusCode::NOT_FOUND);
        let responses: i64 =
            sqlx::query_scalar("SELECT count(*) FROM responses WHERE invitation_id = $1")
                .bind(invitation)
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(responses, 0);
        assert_eq!(standing(&pool, invitation).await, (None, true, true));
        assert_eq!(open(&pool, Some(&secret)).await.0, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn member_response_waiting_for_a_resend_or_revocation_is_refused() {
        for replaced_hash in [Some(secret::hash(&secret::generate())), None] {
            let database = fresh_database().await;
            let pool = database.pool();
            let secret = invited(&pool, 10, 12).await;
            let invitation: i64 = sqlx::query_scalar("SELECT id FROM invitations")
                .fetch_one(&pool)
                .await
                .unwrap();
            let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
            sqlx::query("UPDATE invitations SET secret_hash = $2 WHERE id = $1")
                .bind(invitation)
                .bind(&replaced_hash)
                .execute(&mut *holder)
                .await
                .unwrap();
            holder.commit().await.unwrap();
            assert_eq!(declining.await.unwrap().0, StatusCode::NOT_FOUND);
            assert_eq!(stored_responses(&pool).await, 0);
            assert_eq!(
                standing(&pool, invitation).await,
                (None, true, replaced_hash.is_some())
            );
        }
    }

    #[tokio::test]
    async fn refused_response_tells_a_taken_out_link_from_a_gone_one() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        take_out(&pool, "gathering").await;
        let invitation: i64 = sqlx::query_scalar("SELECT id FROM invitations")
            .fetch_one(&pool)
            .await
            .unwrap();
        let hash: Vec<u8> = sqlx::query_scalar("SELECT secret_hash FROM invitations")
            .fetch_one(&pool)
            .await
            .unwrap();
        let replaced = b"replaced".to_vec();
        let mut connection = pool.acquire().await.unwrap();
        for (id, changed_by, secret_hash, expected) in [
            (
                invitation,
                super::ChangedBy::Member,
                &hash,
                StatusCode::UNPROCESSABLE_ENTITY,
            ),
            (
                invitation,
                super::ChangedBy::Member,
                &replaced,
                StatusCode::NOT_FOUND,
            ),
            (
                invitation,
                super::ChangedBy::Organizer,
                &hash,
                StatusCode::NOT_FOUND,
            ),
            (
                invitation + 1,
                super::ChangedBy::Member,
                &hash,
                StatusCode::NOT_FOUND,
            ),
        ] {
            let answer = super::refused(
                &mut connection,
                id,
                changed_by,
                Some(secret_hash.as_slice()),
            )
            .await
            .unwrap();
            assert_eq!(answer.status(), expected, "{id} {changed_by:?}");
        }
        sqlx::query("UPDATE invitations SET secret_hash = NULL")
            .execute(&mut *connection)
            .await
            .unwrap();
        let answer = super::refused(
            &mut connection,
            invitation,
            super::ChangedBy::Member,
            Some(hash.as_slice()),
        )
        .await
        .unwrap();
        assert_eq!(answer.status(), StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn delete_of_keeps_the_responses_of_other_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
        let mut invitations = Vec::new();
        for first_name in ["Clara", "Ben"] {
            let member = member(&pool, first_name, "de").await;
            let invitation: i64 = sqlx::query_scalar("INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id")
                .bind(weekend)
                .bind(member)
                .fetch_one(&pool)
                .await
                .unwrap();
            sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) VALUES ($1, 'declined', 'member')")
                .bind(invitation)
                .execute(&pool)
                .await
                .unwrap();
            invitations.push(invitation);
        }
        let mut connection = pool.acquire().await.unwrap();
        super::delete_of(&mut connection, &invitations[..1])
            .await
            .unwrap();
        let left: Vec<i64> = sqlx::query_scalar("SELECT invitation_id FROM responses")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(left, vec![invitations[1]]);
    }

    #[tokio::test]
    async fn taken_out_member_is_missing_from_the_attendees() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let gathering: i64 = sqlx::query_scalar("SELECT id FROM gatherings")
            .fetch_one(&pool)
            .await
            .unwrap();
        for (first_name, status) in [("Ben", Some("accepted")), ("Dora", None)] {
            let member = member(&pool, first_name, "de").await;
            let invitation: i64 = sqlx::query_scalar("INSERT INTO invitations (gathering_id, member_id, notified, taken_out) VALUES ($1, $2, true, 'gathering') RETURNING id")
                .bind(gathering)
                .bind(member)
                .fetch_one(&pool)
                .await
                .unwrap();
            if let Some(status) = status {
                sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) VALUES ($1, $2, 'member')")
                    .bind(invitation)
                    .bind(status)
                    .execute(&pool)
                    .await
                    .unwrap();
            }
        }
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(
            page["attendees"],
            json!({ "coming": [], "declined": 0, "pending": 1 })
        );
    }
}
