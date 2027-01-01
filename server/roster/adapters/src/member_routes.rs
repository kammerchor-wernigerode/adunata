use axum::Json;
use axum::extract::{FromRef, Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use roster_application::{
    LinksToOldAddress, MailAddress, MemberEvents, MemberId, MemberOutcome, MemberRefusal,
    MemberView, PersonName, Refused, SupportedLanguages,
};
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{ErrorCode, FieldError, Wired, action, field_error, invalid};

use crate::sections::failed;
use crate::sheet_music::SheetMusicForm;
use crate::{Database, MemberInput, Organizer, OrganizerCheck, Tables, member_details};

pub trait MemberPorts: OrganizerCheck + Clone + 'static {
    type Events: MemberEvents<PgConnection> + LinksToOldAddress<PgConnection> + Send;
    type Languages: SupportedLanguages + Send;

    fn events(&self) -> Self::Events;

    fn languages(&self) -> Self::Languages;
}

/// A person in the ensemble whom organizers can invite.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Member {
    pub id: i64,
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    /// Language of the member's mail, `de` or `en`.
    pub language: String,
    pub active: bool,
    /// The section the member belongs to, if any. Only organizers see it.
    pub section_id: Option<i64>,
    /// The form in which the member uses sheet music, if specified. Only organizers see it.
    pub sheet_music_form: Option<SheetMusicForm>,
}

impl From<MemberView> for Member {
    fn from(member: MemberView) -> Self {
        Self {
            id: member.id.0,
            first_name: member.first_name,
            last_name: member.last_name,
            mail: member.mail,
            language: member.language,
            active: member.active,
            section_id: member.section.map(|section| section.0),
            sheet_music_form: member.sheet_music_form.map(SheetMusicForm::from),
        }
    }
}

/// What an organizer enters for a new member. A new member is active.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct NewMember {
    #[schema(schema_with = web::required_line::<{ PersonName::MAX_LENGTH }>)]
    pub first_name: String,
    #[schema(schema_with = web::required_line::<{ PersonName::MAX_LENGTH }>)]
    pub last_name: String,
    #[schema(schema_with = web::required_line::<{ MailAddress::MAX_LENGTH }>)]
    pub mail: String,
    pub language: String,
    pub section_id: Option<i64>,
    pub sheet_music_form: Option<SheetMusicForm>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct MemberChange {
    #[schema(schema_with = web::required_line::<{ PersonName::MAX_LENGTH }>)]
    pub first_name: String,
    #[schema(schema_with = web::required_line::<{ PersonName::MAX_LENGTH }>)]
    pub last_name: String,
    #[schema(schema_with = web::required_line::<{ MailAddress::MAX_LENGTH }>)]
    pub mail: String,
    pub language: String,
    pub active: bool,
    pub section_id: Option<i64>,
    pub sheet_music_form: Option<SheetMusicForm>,
    pub new_links: Option<bool>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, ToSchema)]
pub struct LinksThatStop {
    pub count: usize,
}

pub fn router<S>() -> OpenApiRouter<S>
where
    S: MemberPorts,
    Database: FromRef<S>,
{
    OpenApiRouter::new()
        .routes(routes!(list_members, add_member))
        .routes(routes!(change_member, delete_member))
}

#[utoipa::path(
    get,
    path = "/api/members",
    responses(
        (status = 200, description = "Every member, sorted by last name", body = Vec<Member>),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_members(_: Organizer, State(database): State<Database>) -> Response {
    let response = match roster_application::all_members(&database, &Tables).await {
        Ok(members) => {
            Json(members.into_iter().map(Member::from).collect::<Vec<_>>()).into_response()
        }
        Err(failure) => failed(failure),
    };
    action("list the members", response)
}

#[utoipa::path(
    post,
    path = "/api/members",
    request_body = NewMember,
    responses(
        (status = 201, description = "Member added as active", body = Member),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Member invalid", body = web::ValidationErrors),
    )
)]
async fn add_member<S: MemberPorts>(
    Organizer(organizer): Organizer,
    State(database): State<Database>,
    Wired(state): Wired<S>,
    Json(member): Json<NewMember>,
) -> Response {
    let input = MemberInput {
        first_name: member.first_name,
        last_name: member.last_name,
        mail: member.mail,
        language: member.language,
    };
    let languages = state.languages();
    let details = match member_details(
        &input,
        member.section_id,
        member.sheet_music_form.map(Into::into),
        &languages,
    ) {
        Ok(details) => details,
        Err(errors) => return action("add a member", invalid(errors)),
    };
    let added =
        roster_application::add_member(&database, &Tables, &languages, &organizer, details).await;
    let response = answered(added, "member", |member| {
        (StatusCode::CREATED, Json(Member::from(member))).into_response()
    });
    action("add a member", response)
}

#[utoipa::path(
    put,
    path = "/api/members/{id}",
    params(("id" = i64, Path, description = "Id of the member")),
    request_body = MemberChange,
    responses(
        (status = 200, description = "Member changed", body = Member),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such member"),
        (status = 409, description = "Links that went to the old mail address stop and the change holds no decision about new ones", body = LinksThatStop),
        (status = 422, description = "Change invalid or it would leave no active organizer", body = web::ValidationErrors),
    )
)]
async fn change_member<S: MemberPorts>(
    Organizer(organizer): Organizer,
    State(database): State<Database>,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
    Json(change): Json<MemberChange>,
) -> Response {
    let input = MemberInput {
        first_name: change.first_name,
        last_name: change.last_name,
        mail: change.mail,
        language: change.language,
    };
    let languages = state.languages();
    let details = match member_details(
        &input,
        change.section_id,
        change.sheet_music_form.map(Into::into),
        &languages,
    ) {
        Ok(details) => details,
        Err(errors) => return action("change a member", invalid(errors)),
    };
    let changed = roster_application::change_member(
        &database,
        &Tables,
        &state.events(),
        &languages,
        &organizer,
        MemberId(id),
        details,
        change.active,
        change.new_links,
    )
    .await;
    let response = answered(changed, "active", |member| {
        Json(Member::from(member)).into_response()
    });
    action("change a member", response)
}

#[utoipa::path(
    delete,
    path = "/api/members/{id}",
    params(("id" = i64, Path, description = "Id of the member")),
    responses(
        (status = 204, description = "Member deleted together with everything that belongs to the member"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such member"),
        (status = 422, description = "The member is the last active organizer", body = web::ValidationErrors),
    )
)]
async fn delete_member<S: MemberPorts>(
    Organizer(organizer): Organizer,
    State(database): State<Database>,
    Wired(state): Wired<S>,
    Path(id): Path<i64>,
) -> Response {
    let deleted = roster_application::delete_member(
        &database,
        &Tables,
        &state.events(),
        &organizer,
        MemberId(id),
    )
    .await;
    let response = answered(deleted, "member", |()| {
        StatusCode::NO_CONTENT.into_response()
    });
    action("delete a member", response)
}

fn answered<T>(
    outcome: MemberOutcome<T>,
    field_of_refused_event: &str,
    done: impl FnOnce(T) -> Response,
) -> Response {
    match outcome {
        Ok(Ok(value)) => done(value),
        Ok(Err(refusal)) => refused(refusal, field_of_refused_event),
        Err(failure) => failed(failure),
    }
}

fn refused(refusal: MemberRefusal, field_of_refused_event: &str) -> Response {
    match refusal {
        MemberRefusal::NotFound => StatusCode::NOT_FOUND.into_response(),
        MemberRefusal::MailTaken(conflict) => invalid(vec![FieldError {
            conflict: Some(conflict),
            ..field_error("mail", ErrorCode::Taken)
        }]),
        MemberRefusal::UnknownSection => {
            invalid(vec![field_error("sectionId", ErrorCode::Invalid)])
        }
        MemberRefusal::UnsupportedLanguage => {
            invalid(vec![field_error("language", ErrorCode::Invalid)])
        }
        MemberRefusal::Refused(reason) => invalid(vec![field_error(
            field_of_refused_event,
            code_of_refused_event(reason),
        )]),
        MemberRefusal::LinksStop(count) => {
            (StatusCode::CONFLICT, Json(LinksThatStop { count })).into_response()
        }
    }
}

fn code_of_refused_event(Refused(_): Refused) -> ErrorCode {
    ErrorCode::LastOrganizer
}
