use axum::Json;
use axum::extract::{Path, Query};
use axum::http::header;
use axum::response::{IntoResponse, Response};
use participation_application as application;
use participation_application::{Answer, GatheringId, OrganizerProof};
use serde::{Deserialize, Serialize};
use time::serde::rfc3339;
use time::{OffsetDateTime, PrimitiveDateTime};
use use_case::Failure;
use utoipa::{IntoParams, ToSchema};
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{Wired, action};

use crate::overview_file::{content_disposition, csv};
use crate::representation::{Beds, Car, InvitationStatus, MailState, Section};
use crate::wiring::found;
use crate::{Organizer, Tables, Wiring};

time::serde::format_description!(
    wall_clock,
    PrimitiveDateTime,
    "[year]-[month]-[day]T[hour]:[minute]"
);

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum ChangedBy {
    Member,
    Organizer,
}

impl From<application::ChangedBy> for ChangedBy {
    fn from(changed_by: application::ChangedBy) -> Self {
        match changed_by {
            application::ChangedBy::Member => Self::Member,
            application::ChangedBy::Organizer => Self::Organizer,
        }
    }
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
    /// When the response changed last, as an instant in UTC.
    #[serde(with = "rfc3339::option")]
    #[schema(value_type = Option<String>, format = DateTime, example = "2027-02-20T08:30:00Z")]
    pub changed_at: Option<OffsetDateTime>,
    /// Whether the stated period lies partly or wholly outside the days of the gathering, after organizers changed them.
    pub outside_span: bool,
    pub link_active: bool,
    /// Whether the member was notified, by a mail about the gathering or by answering it through a link to a project.
    pub notified: bool,
    pub active: bool,
    pub mail: Option<MailState>,
    /// Whether the member receives the reminder of the gathering now. False in every row while Adunata refuses the reminder.
    pub remindable: bool,
    /// Whether the member receives the notification of the gathering now. False in every row while Adunata refuses the notification.
    pub notifiable: bool,
}

impl From<application::OverviewRow> for OverviewRow {
    fn from(row: application::OverviewRow) -> Self {
        let (member, standing) = (row.member, row.standing);
        let response = standing.response();
        let period = response
            .map(application::Response::period)
            .unwrap_or_default();
        let (beds, bed_count) = Beds::stated(response.and_then(application::Response::beds));
        let (car, free_seats) = Car::stated(response.and_then(application::Response::car));
        Self {
            invitation_id: standing.id.map(|id| id.0).unwrap_or_default(),
            first_name: member.first_name,
            last_name: member.last_name,
            section_id: member.section.map(|section| section.0),
            status: standing.status().into(),
            arrival: period.arrival,
            departure: period.departure,
            beds,
            bed_count,
            car,
            free_seats,
            comment: response.and_then(|response| response.comment().map(str::to_owned)),
            changed_by: standing
                .answer
                .as_ref()
                .map(|Answer { changed_by, .. }| (*changed_by).into()),
            changed_at: standing
                .answer
                .as_ref()
                .map(|Answer { changed_at, .. }| *changed_at),
            outside_span: row.outside_span,
            link_active: standing.link_active,
            notified: standing.notified,
            active: member.active,
            mail: row.mail.map(MailState::from),
            remindable: row.remindable,
            notifiable: row.notifiable,
        }
    }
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

impl From<application::Totals> for Totals {
    fn from(totals: application::Totals) -> Self {
        Self {
            accepted: totals.counts.accepted,
            tentative: totals.counts.tentative,
            declined: totals.counts.declined,
            pending: totals.counts.pending,
            beds_needed: totals.beds_needed,
            beds_offered: totals.beds_offered,
            cars: totals.cars,
            free_seats: totals.free_seats,
            rides: totals.rides,
        }
    }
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
    /// How many active members have no row, also for a gathering that takes no invitations.
    #[serde(rename = "leftToInvite")]
    pub left_to_invite: usize,
}

impl From<application::Overview> for Overview {
    fn from(overview: application::Overview) -> Self {
        Self {
            rows: overview.rows.into_iter().map(OverviewRow::from).collect(),
            totals: overview.totals.into(),
            sections: overview.sections.into_iter().map(Section::from).collect(),
            cancellation_mails: overview.cancellation_mails,
            left_to_invite: overview.left_to_invite,
        }
    }
}

pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    OpenApiRouter::new()
        .routes(routes!(overview))
        .routes(routes!(overview_csv))
}

async fn overview_of<S: Wiring>(
    state: &S,
    organizer: &OrganizerProof,
    id: i64,
) -> Result<Option<application::Overview>, Failure> {
    application::overview(
        &state.snapshots(),
        &Tables,
        &state.suppliers(),
        &state.instance(),
        organizer,
        GatheringId(id),
    )
    .await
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
async fn overview<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let response = found(overview_of(&state, &organizer, id).await, |overview| {
        Json(Overview::from(overview)).into_response()
    });
    action("read the overview of a gathering", response)
}

#[derive(Deserialize, IntoParams)]
#[into_params(parameter_in = Query)]
struct CsvLanguage {
    /// Language of headings and statuses, such as de. Missing or unsupported languages yield English.
    language: Option<String>,
}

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
async fn overview_csv<S: Wiring>(
    Organizer(organizer): Organizer,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Query(query): Query<CsvLanguage>,
) -> Response {
    let response = found(overview_of(&state, &organizer, id).await, |overview| {
        let language = query.language.as_deref().unwrap_or("en");
        let first_day = overview.gathering.gathering.first_day;
        (
            [
                (header::CONTENT_TYPE, "text/csv; charset=utf-8".to_owned()),
                (
                    header::CONTENT_DISPOSITION,
                    content_disposition(&overview.gathering.title, first_day),
                ),
            ],
            csv(&overview.rows, &overview.sections, &state.texts(), language),
        )
            .into_response()
    });
    action("export the overview of a gathering", response)
}
