use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sqlx::{Connection, PgConnection};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::gatherings;
use crate::invitations;
use crate::localization;
use crate::projects;
use crate::validation::{
    ErrorCode, FieldError, field_error, holds_control_character, invalid, is_foreign_key_violation,
    is_unique_violation, only_in,
};

const MAX_NAME_LENGTH: usize = 100;
const MAX_MAIL_LENGTH: usize = 254;
const COLUMNS: &str = "id, first_name, last_name, mail, language, active, organizer, section_id";

/// A person in the ensemble whom organizers can invite.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Member {
    pub id: i64,
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    /// Language of the member's mail, `de` or `en`.
    pub language: String,
    pub active: bool,
    pub organizer: bool,
    /// The section the member belongs to, if any. Only organizers see it.
    pub section_id: Option<i64>,
}

/// What an organizer enters for a new member. A new member is active and holds no role.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct NewMember {
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    pub language: String,
    pub section_id: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct MemberChange {
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    pub language: String,
    pub active: bool,
    pub organizer: bool,
    pub section_id: Option<i64>,
}

pub fn router() -> OpenApiRouter<AppState> {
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
async fn list_members(_: Organizer, State(state): State<AppState>) -> Response {
    let query =
        format!("SELECT {COLUMNS} FROM members ORDER BY lower(last_name), lower(first_name), id");
    match sqlx::query_as::<_, Member>(sqlx::AssertSqlSafe(query))
        .fetch_all(&state.pool)
        .await
    {
        Ok(members) => Json(members).into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

#[utoipa::path(
    post,
    path = "/api/members",
    request_body = NewMember,
    responses(
        (status = 201, description = "Member added as active", body = Member),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Member invalid", body = crate::validation::ValidationErrors),
    )
)]
async fn add_member(
    _: Organizer,
    State(state): State<AppState>,
    Json(member): Json<NewMember>,
) -> Response {
    let member = MemberChange {
        first_name: member.first_name,
        last_name: member.last_name,
        mail: member.mail,
        language: member.language,
        active: true,
        organizer: false,
        section_id: member.section_id,
    };
    let errors = validate(&member);
    if !errors.is_empty() {
        return invalid(errors);
    }
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    match insert(&mut connection, &member).await {
        Ok(stored) => (StatusCode::CREATED, Json(stored)).into_response(),
        Err(error) => rejected(&mut connection, &member.mail, &error).await,
    }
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
        (status = 422, description = "Change invalid or it would leave no active organizer", body = crate::validation::ValidationErrors),
    )
)]
async fn change_member(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(change): Json<MemberChange>,
) -> Response {
    let errors = validate(&change);
    if !errors.is_empty() {
        return invalid(errors);
    }
    match change_guarded(&state.pool, id, &change, state.time_zone.today()).await {
        Ok(Outcome::Done(stored)) => Json(stored).into_response(),
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::LastOrganizer) => {
            let field = if change.organizer {
                "active"
            } else {
                "organizer"
            };
            invalid(vec![field_error(field, ErrorCode::LastOrganizer)])
        }
        Err(error) => match state.pool.acquire().await {
            Ok(mut connection) => rejected(&mut connection, &change.mail, &error).await,
            Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
        },
    }
}

#[utoipa::path(
    delete,
    path = "/api/members/{id}",
    params(("id" = i64, Path, description = "Id of the member")),
    responses(
        (status = 204, description = "Member deleted together with everything that belongs to the member"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such member"),
        (status = 422, description = "The member is the last active organizer", body = crate::validation::ValidationErrors),
    )
)]
async fn delete_member(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    match delete_guarded(&state.pool, id).await {
        Ok(Outcome::Done(())) => StatusCode::NO_CONTENT.into_response(),
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::LastOrganizer) => {
            invalid(vec![field_error("member", ErrorCode::LastOrganizer)])
        }
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

/// Deletes a member. Foreign keys delete everything that references the member in the same statement. See [`is_last_organizer`] for the lock mode of its guard and why a writer that references an organizer never waits for it. The `DELETE` itself locks the row of the deleted member. So it waits for every writer that holds a key-share lock on that member, and it keeps the locks of the guard while it waits. A writer that references that member once the `DELETE` holds the row waits for it and fails its foreign key once the deletion commits. A writer that takes its key-share lock while the `DELETE` still waits for an earlier one gets the lock at once, and the `DELETE` waits for that writer too.
async fn delete_guarded(pool: &sqlx::PgPool, id: i64) -> Result<Outcome<()>, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    if is_last_organizer(&mut transaction, id).await? {
        return Ok(Outcome::LastOrganizer);
    }
    let deleted = sqlx::query("DELETE FROM members WHERE id = $1")
        .bind(id)
        .execute(&mut *transaction)
        .await?
        .rows_affected();
    if deleted == 0 {
        return Ok(Outcome::NotFound);
    }
    transaction.commit().await?;
    Ok(Outcome::Done(()))
}

enum Outcome<T> {
    Done(T),
    NotFound,
    LastOrganizer,
}

/// Changes a member. Only a change that takes the role or the activity from an active organizer takes the guard of the last organizer, [`is_last_organizer`], which locks the organizers before the own row, in the order of every other guard. Any other change locks only the own row, `FOR NO KEY UPDATE`, so that a writer that holds a gathering and inserts a row that references the member never waits for it. When the locked row shows that the unlocked read chose the wrong path, because a concurrent change of the member committed in between, the change starts again. So a guarded change never places a member and an unguarded one never locks the organizers. A member who turns active is placed at the open gatherings of the member's line-ups.
async fn change_guarded(
    pool: &sqlx::PgPool,
    id: i64,
    change: &MemberChange,
    today: time::Date,
) -> Result<Outcome<Member>, sqlx::Error> {
    let removes_organizer = !(change.active && change.organizer);
    loop {
        let mut transaction = pool.begin().await?;
        let guarded = removes_organizer && is_active_organizer(&mut transaction, id).await?;
        if guarded && is_last_organizer(&mut transaction, id).await? {
            return Ok(Outcome::LastOrganizer);
        }
        let locked: Option<(bool, bool)> =
            sqlx::query_as("SELECT active, organizer FROM members WHERE id = $1 FOR NO KEY UPDATE")
                .bind(id)
                .fetch_optional(&mut *transaction)
                .await?;
        let Some((was_active, was_organizer)) = locked else {
            return Ok(Outcome::NotFound);
        };
        if guarded != (removes_organizer && was_active && was_organizer) {
            continue;
        }
        let Some(stored) = update(&mut transaction, id, change).await? else {
            return Ok(Outcome::NotFound);
        };
        if stored.active && !was_active {
            place_in_line_ups(&mut transaction, id, today).await?;
        }
        transaction.commit().await?;
        return Ok(Outcome::Done(stored));
    }
}

/// Whether the member is an active organizer, read without a lock to decide whether a change needs the guard of the last organizer.
async fn is_active_organizer(connection: &mut PgConnection, id: i64) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM members WHERE id = $1 AND active AND organizer)",
    )
    .bind(id)
    .fetch_one(connection)
    .await
}

/// Locks the rows of every active organizer `FOR NO KEY UPDATE`, in the order of their ids, and tells whether the member is the only one. Revoking the role of an active organizer, deactivating one and deleting a member call it before they change anything, so two organizers who remove each other at once cannot leave the instance without one. The lock mode lets two guards exclude each other, while a writer that inserts a row that references an organizer never waits for a guard.
async fn is_last_organizer(connection: &mut PgConnection, id: i64) -> Result<bool, sqlx::Error> {
    let organizers: Vec<i64> = sqlx::query_scalar(
        "SELECT id FROM members WHERE active AND organizer ORDER BY id FOR NO KEY UPDATE",
    )
    .fetch_all(connection)
    .await?;
    Ok(organizers == [id])
}

/// The active organizer with this mail address, ignoring case.
pub async fn active_organizer_by_mail(
    connection: &mut PgConnection,
    mail: &str,
) -> Result<Option<Member>, sqlx::Error> {
    let query = format!(
        "SELECT {COLUMNS} FROM members WHERE lower(mail) = lower($1) AND active AND organizer"
    );
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(mail.trim())
        .fetch_optional(connection)
        .await
}

/// The active organizer with the lowest id, who has been in the database the longest.
pub async fn oldest_active_organizer(
    connection: &mut PgConnection,
) -> Result<Option<Member>, sqlx::Error> {
    let query =
        format!("SELECT {COLUMNS} FROM members WHERE active AND organizer ORDER BY id LIMIT 1");
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .fetch_optional(connection)
        .await
}

pub async fn find(connection: &mut PgConnection, id: i64) -> Result<Option<Member>, sqlx::Error> {
    let query = format!("SELECT {COLUMNS} FROM members WHERE id = $1");
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(id)
        .fetch_optional(connection)
        .await
}

pub async fn active_organizer(
    connection: &mut PgConnection,
    id: i64,
) -> Result<Option<Member>, sqlx::Error> {
    let query = format!("SELECT {COLUMNS} FROM members WHERE id = $1 AND active AND organizer");
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(id)
        .fetch_optional(connection)
        .await
}

pub async fn has_active_organizer(connection: &mut PgConnection) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM members WHERE active AND organizer)")
        .fetch_one(connection)
        .await
}

/// Makes the member with this mail address an active organizer, judged against the given date. Creates the member with the given names and language if no member has the address in any case. A member who was inactive is placed at the open gatherings of the member's line-ups. A member who was active already locks no gathering, so the command never waits for one while it holds the row of an organizer.
pub async fn grant_organizer(
    connection: &mut PgConnection,
    mail: &str,
    first_name: &str,
    last_name: &str,
    language: &str,
    today: time::Date,
) -> Result<Member, sqlx::Error> {
    let mut transaction = connection.begin().await?;
    let was_active: Option<bool> = sqlx::query_scalar(
        "SELECT active FROM members WHERE lower(mail) = lower($1) FOR NO KEY UPDATE",
    )
    .bind(mail.trim())
    .fetch_optional(&mut *transaction)
    .await?;
    let query = format!(
        "INSERT INTO members (first_name, last_name, mail, language, active, organizer) VALUES ($1, $2, $3, $4, true, true) ON CONFLICT ((lower(mail))) DO UPDATE SET active = true, organizer = true RETURNING {COLUMNS}"
    );
    let member: Member = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(first_name.trim())
        .bind(last_name.trim())
        .bind(mail.trim())
        .bind(language)
        .fetch_one(&mut *transaction)
        .await?;
    if was_active == Some(false) {
        place_in_line_ups(&mut transaction, member.id, today).await?;
    }
    transaction.commit().await?;
    Ok(member)
}

/// Places an active member at every gathering of the member's line-ups that is neither cancelled nor ended and where the member has no invitation, not notified yet unless a mail of a project named the gathering to the member. Locks the projects of the line-ups before their gatherings, so a gathering that joins one of them at the same time either waits and then draws the member, or commits first and is found here.
async fn place_in_line_ups(
    connection: &mut PgConnection,
    member_id: i64,
    today: time::Date,
) -> Result<(), sqlx::Error> {
    let project_ids = projects::lock_of_line_up_member(connection, member_id).await?;
    let gathering_ids =
        gatherings::lock_unended_in_projects(connection, &project_ids, today).await?;
    invitations::place_line_ups(connection, &gathering_ids, Some(&[member_id]), today)
        .await
        .map(|_| ())
}

/// Puts the given members into the section and takes the removed members out of it where they still are in it. An id in both lists, an unknown id, a deleted member and a member already in the section change nothing, and two empty lists touch no row. Locks the rows of the members first, in the order of their ids, so two saves of the same members wait for each other instead of deadlocking.
pub async fn assign_section(
    connection: &mut PgConnection,
    section_id: i64,
    member_ids: &[i64],
    removed_member_ids: &[i64],
) -> Result<(), sqlx::Error> {
    let joining = only_in(member_ids, removed_member_ids);
    let leaving = only_in(removed_member_ids, member_ids);
    if joining.is_empty() && leaving.is_empty() {
        return Ok(());
    }
    sqlx::query(
        "SELECT id FROM members WHERE id = ANY($1) OR id = ANY($2) ORDER BY id FOR NO KEY UPDATE",
    )
    .bind(&joining)
    .bind(&leaving)
    .execute(&mut *connection)
    .await?;
    sqlx::query(
        "UPDATE members SET section_id = $1 WHERE id = ANY($2) AND section_id IS DISTINCT FROM $1",
    )
    .bind(section_id)
    .bind(&joining)
    .execute(&mut *connection)
    .await?;
    sqlx::query("UPDATE members SET section_id = NULL WHERE section_id = $1 AND id = ANY($2)")
        .bind(section_id)
        .bind(&leaving)
        .execute(connection)
        .await?;
    Ok(())
}

pub async fn lock_in_section(
    connection: &mut PgConnection,
    section_id: i64,
) -> Result<(), sqlx::Error> {
    sqlx::query("SELECT id FROM members WHERE section_id = $1 ORDER BY id FOR NO KEY UPDATE")
        .bind(section_id)
        .execute(connection)
        .await?;
    Ok(())
}

/// The active members, the only ones that new invitations reach.
pub async fn active_members(connection: &mut PgConnection) -> Result<Vec<Member>, sqlx::Error> {
    let query = format!("SELECT {COLUMNS} FROM members WHERE active ORDER BY id");
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .fetch_all(connection)
        .await
}

async fn insert(
    connection: &mut PgConnection,
    member: &MemberChange,
) -> Result<Member, sqlx::Error> {
    let query = format!(
        "INSERT INTO members (first_name, last_name, mail, language, active, organizer, section_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING {COLUMNS}"
    );
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(member.first_name.trim())
        .bind(member.last_name.trim())
        .bind(member.mail.trim())
        .bind(&member.language)
        .bind(member.active)
        .bind(member.organizer)
        .bind(member.section_id)
        .fetch_one(connection)
        .await
}

async fn update(
    connection: &mut PgConnection,
    id: i64,
    change: &MemberChange,
) -> Result<Option<Member>, sqlx::Error> {
    let query = format!(
        "UPDATE members SET first_name = $2, last_name = $3, mail = $4, language = $5, active = $6, organizer = $7, section_id = $8 WHERE id = $1 RETURNING {COLUMNS}"
    );
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(id)
        .bind(change.first_name.trim())
        .bind(change.last_name.trim())
        .bind(change.mail.trim())
        .bind(&change.language)
        .bind(change.active)
        .bind(change.organizer)
        .bind(change.section_id)
        .fetch_optional(connection)
        .await
}

/// Turns a failed write into a response. A taken mail address names the stored address it collides with. A section that does not exist, or no longer does, is invalid.
async fn rejected(connection: &mut PgConnection, mail: &str, error: &sqlx::Error) -> Response {
    if is_foreign_key_violation(error) {
        return invalid(vec![field_error("sectionId", ErrorCode::Invalid)]);
    }
    if !is_unique_violation(error) {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    }
    let conflict: Option<String> =
        sqlx::query_scalar("SELECT mail FROM members WHERE lower(mail) = lower($1)")
            .bind(mail.trim())
            .fetch_optional(connection)
            .await
            .ok()
            .flatten();
    invalid(vec![FieldError {
        conflict,
        ..field_error("mail", ErrorCode::Taken)
    }])
}

fn validate(member: &MemberChange) -> Vec<FieldError> {
    let mut errors = Vec::new();
    for (field, value) in [
        ("firstName", &member.first_name),
        ("lastName", &member.last_name),
    ] {
        let value = value.trim();
        let length = value.chars().count();
        if length == 0 {
            errors.push(field_error(field, ErrorCode::Required));
        } else if length > MAX_NAME_LENGTH {
            errors.push(field_error(field, ErrorCode::TooLong));
        } else if holds_control_character(value, false) {
            errors.push(field_error(field, ErrorCode::Invalid));
        }
    }
    let mail = member.mail.trim();
    if mail.is_empty() {
        errors.push(field_error("mail", ErrorCode::Required));
    } else if mail.chars().count() > MAX_MAIL_LENGTH {
        errors.push(field_error("mail", ErrorCode::TooLong));
    } else if mail.parse::<lettre::Address>().is_err() {
        errors.push(field_error("mail", ErrorCode::Invalid));
    }
    if !localization::is_supported(&member.language) {
        errors.push(field_error("language", ErrorCode::Invalid));
    }
    if member.organizer && !member.active {
        errors.push(field_error("organizer", ErrorCode::Invalid));
    }
    errors
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, header};
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tower::ServiceExt;

    use super::*;
    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{FreshDatabase, fresh_database, until_requests_wait};

    /// A test database with one signed-in organizer, Root Organizer, who sends every request.
    struct Instance {
        _database: FreshDatabase,
        pool: PgPool,
        root: i64,
        cookie: String,
    }

    async fn instance() -> Instance {
        let database = fresh_database().await;
        let pool = database.pool();
        let (root, cookie) = signed_in_organizer(&pool).await;
        Instance {
            _database: database,
            pool,
            root,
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

        async fn add(&self, member: &Value) -> Value {
            let (status, added) = self.send("POST", "/api/members", member).await;
            assert_eq!(status, StatusCode::CREATED, "{added}");
            added
        }

        async fn change(&self, member: &Value) -> (StatusCode, Value) {
            self.send("PUT", &format!("/api/members/{}", member["id"]), member)
                .await
        }

        async fn root(&self) -> Value {
            let (_, list) = self.send("GET", "/api/members", &Value::Null).await;
            list.as_array()
                .unwrap()
                .iter()
                .find(|member| member["id"] == self.root)
                .unwrap()
                .clone()
        }

        async fn organizer(&self, first_name: &str) -> Value {
            let added = self
                .add(&json!({ "firstName": first_name, "lastName": "Organizer", "mail": format!("{first_name}@example.org"), "language": "de" }))
                .await;
            let mut change = added.clone();
            change["organizer"] = json!(true);
            let (status, stored) = self.change(&change).await;
            assert_eq!(status, StatusCode::OK);
            stored
        }

        async fn active_organizers(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM members WHERE active AND organizer")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn active_mail_addresses(&self) -> Vec<String> {
            let mut connection = self.pool.acquire().await.unwrap();
            active_members(&mut connection)
                .await
                .unwrap()
                .into_iter()
                .map(|member| member.mail)
                .collect()
        }
    }

    fn ada() -> Value {
        json!({ "firstName": "Ada", "lastName": "Lovelace", "mail": "Ada@Example.org", "language": "en" })
    }

    #[tokio::test]
    async fn request_without_a_session() {
        let instance = instance().await;
        let request = Request::get("/api/members").body(Body::empty()).unwrap();
        let response = api::router(api::testing::state(instance.pool.clone()))
            .oneshot(request)
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn add_a_member() {
        let instance = instance().await;
        let added = instance.add(&ada()).await;
        assert_eq!(added["active"], true);
        assert_eq!(added["organizer"], false);
        assert!(
            instance
                .active_mail_addresses()
                .await
                .contains(&"Ada@Example.org".to_owned())
        );
    }

    #[tokio::test]
    async fn duplicate_address() {
        let instance = instance().await;
        instance.add(&ada()).await;
        let mut twin = ada();
        twin["mail"] = json!("ada@example.ORG");
        twin["firstName"] = json!("Augusta");
        let (status, body) = instance.send("POST", "/api/members", &twin).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "mail", "code": "taken", "conflict": "Ada@Example.org" }] })
        );
    }

    #[tokio::test]
    async fn change_the_mail_address() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["mail"] = json!("countess@example.org");
        let (status, body) = instance.change(&change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["mail"], "countess@example.org");
        let addresses = instance.active_mail_addresses().await;
        assert!(addresses.contains(&"countess@example.org".to_owned()));
        assert!(!addresses.contains(&"Ada@Example.org".to_owned()));
    }

    #[tokio::test]
    async fn deactivate_a_member() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["active"] = json!(false);
        let (status, _) = instance.change(&change).await;
        assert_eq!(status, StatusCode::OK);
        let (_, list) = instance.send("GET", "/api/members", &Value::Null).await;
        assert!(
            list.as_array()
                .unwrap()
                .iter()
                .any(|member| member["id"] == change["id"] && member["active"] == false)
        );
        assert!(
            !instance
                .active_mail_addresses()
                .await
                .contains(&"Ada@Example.org".to_owned())
        );
    }

    #[tokio::test]
    async fn list_is_sorted_by_last_name() {
        let instance = instance().await;
        for (first, last, mail) in [
            ("Clara", "schumann", "clara@example.org"),
            ("Johannes", "Brahms", "jb@example.org"),
        ] {
            instance
                .add(&json!({ "firstName": first, "lastName": last, "mail": mail, "language": "de" }))
                .await;
        }
        let (_, list) = instance.send("GET", "/api/members", &Value::Null).await;
        let names: Vec<&str> = list
            .as_array()
            .unwrap()
            .iter()
            .map(|member| member["lastName"].as_str().unwrap())
            .collect();
        assert_eq!(names, vec!["Brahms", "Organizer", "schumann"]);
    }

    #[tokio::test]
    async fn invalid_fields() {
        let instance = instance().await;
        let (status, body) = instance
            .send(
                "POST",
                "/api/members",
                &json!({ "firstName": " ", "lastName": "x".repeat(101), "mail": "no-address", "language": "fr" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [
                { "field": "firstName", "code": "required" },
                { "field": "lastName", "code": "tooLong" },
                { "field": "mail", "code": "invalid" },
                { "field": "language", "code": "invalid" },
            ] })
        );
    }

    #[tokio::test]
    async fn control_characters_in_the_names() {
        let instance = instance().await;
        let mut anna = ada();
        anna["firstName"] = json!("An\u{0}na");
        let (status, body) = instance.send("POST", "/api/members", &anna).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "firstName", "code": "invalid" }] })
        );
        let mut stored = instance.add(&ada()).await;
        stored["lastName"] = json!("Mül\u{1b}ler");
        let (status, body) = instance.change(&stored).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "lastName", "code": "invalid" }] })
        );
        let (_, list) = instance.send("GET", "/api/members", &Value::Null).await;
        let last_names: Vec<&str> = list
            .as_array()
            .unwrap()
            .iter()
            .map(|member| member["lastName"].as_str().unwrap())
            .collect();
        assert_eq!(last_names, ["Lovelace", "Organizer"]);
    }

    #[tokio::test]
    async fn trimmed_line_break_in_a_name_is_allowed() {
        let instance = instance().await;
        let mut member = ada();
        member["lastName"] = json!("Müller\n");
        let added = instance.add(&member).await;
        assert_eq!(added["lastName"], "Müller");
    }

    #[tokio::test]
    async fn nul_in_the_mail_address() {
        let instance = instance().await;
        let mut member = ada();
        member["mail"] = json!("an\u{0}na@example.org");
        let (status, body) = instance.send("POST", "/api/members", &member).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "mail", "code": "invalid" }] })
        );
        assert_eq!(instance.active_mail_addresses().await.len(), 1);
    }

    #[tokio::test]
    async fn revoke_the_last_organizer() {
        let instance = instance().await;
        let mut only = instance.root().await;
        only["organizer"] = json!(false);
        let (status, body) = instance.change(&only).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "organizer", "code": "lastOrganizer" }] })
        );
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn deactivate_the_last_organizer() {
        let instance = instance().await;
        let mut only = instance.root().await;
        only["active"] = json!(false);
        only["organizer"] = json!(false);
        let (status, _) = instance.change(&only).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn revoke_one_of_two_organizers() {
        let instance = instance().await;
        let mut second = instance.organizer("clara").await;
        second["organizer"] = json!(false);
        let (status, _) = instance.change(&second).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.active_organizers().await, 1);
    }

    fn revoked(member: &Value) -> MemberChange {
        MemberChange {
            organizer: false,
            ..serde_json::from_value(member.clone()).unwrap()
        }
    }

    fn deactivated(member: &Value) -> MemberChange {
        MemberChange {
            active: false,
            organizer: false,
            ..serde_json::from_value(member.clone()).unwrap()
        }
    }

    #[tokio::test]
    async fn two_concurrent_revocations_leave_one_organizer() {
        let instance = instance().await;
        let first = instance.root().await;
        let second = instance.organizer("clara").await;
        let pool = instance.pool.clone();
        let second_id = second["id"].as_i64().unwrap();

        let mut transaction = pool.begin().await.unwrap();
        assert!(
            !is_last_organizer(&mut transaction, instance.root)
                .await
                .unwrap()
        );
        let other = tokio::spawn({
            let pool = pool.clone();
            let change = revoked(&second);
            async move { change_guarded(&pool, second_id, &change, api::testing::day(0)).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        update(&mut transaction, instance.root, &revoked(&first))
            .await
            .unwrap();
        transaction.commit().await.unwrap();

        let outcome = other.await.unwrap().unwrap();
        assert!(matches!(outcome, Outcome::LastOrganizer));
        assert_eq!(instance.active_organizers().await, 1);
    }

    async fn project(pool: &PgPool) -> i64 {
        sqlx::query_scalar("INSERT INTO projects (name) VALUES ('Passion') RETURNING id")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    /// An open transaction that holds the project and has put the members in its line-up, so it holds a key-share lock on each of them.
    async fn writer_of_line_up(
        pool: &PgPool,
        project: i64,
        members: &[i64],
    ) -> sqlx::Transaction<'static, sqlx::Postgres> {
        let mut writer = pool.begin().await.unwrap();
        assert!(projects::lock(&mut writer, project).await.unwrap());
        projects::join_line_up(&mut writer, project, members, api::testing::day(0))
            .await
            .unwrap();
        writer
    }

    /// A member of the line-up of a project with one upcoming gathering at which the member has no invitation yet, as after an activation that placed nothing.
    async fn member_missing_from_a_gathering(instance: &Instance) -> (Value, i64) {
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let project = project(&instance.pool).await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        sqlx::query("INSERT INTO gathering_projects (gathering_id, project_id) VALUES ($1, $2)")
            .bind(gathering)
            .bind(project)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO line_ups (project_id, member_id) VALUES ($1, $2)")
            .bind(project)
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        (member, gathering)
    }

    async fn invited(instance: &Instance, gathering: i64) -> i64 {
        sqlx::query_scalar("SELECT count(*) FROM invitations WHERE gathering_id = $1")
            .bind(gathering)
            .fetch_one(&instance.pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn activation_after_a_concurrent_deactivation_places_the_member() {
        let instance = instance().await;
        let (member, gathering) = member_missing_from_a_gathering(&instance).await;
        let id = member["id"].as_i64().unwrap();
        let mut deactivating = instance.pool.begin().await.unwrap();
        sqlx::query("UPDATE members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&mut *deactivating)
            .await
            .unwrap();
        let activating = tokio::spawn({
            let pool = instance.pool.clone();
            let change: MemberChange = serde_json::from_value(member.clone()).unwrap();
            async move { change_guarded(&pool, id, &change, api::testing::day(0)).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        deactivating.commit().await.unwrap();
        assert!(matches!(
            activating.await.unwrap().unwrap(),
            Outcome::Done(_)
        ));
        assert_eq!(invited(&instance, gathering).await, 1);
    }

    #[tokio::test]
    async fn activating_a_member_leaves_the_organizers_unlocked() {
        let instance = instance().await;
        let (mut member, gathering) = member_missing_from_a_gathering(&instance).await;
        let id = member["id"].as_i64().unwrap();
        sqlx::query("UPDATE members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        let mut holding = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT id FROM members WHERE active AND organizer FOR UPDATE")
            .execute(&mut *holding)
            .await
            .unwrap();
        member["active"] = json!(true);
        let change: MemberChange = serde_json::from_value(member).unwrap();
        let outcome = tokio::time::timeout(
            std::time::Duration::from_secs(5),
            change_guarded(&instance.pool, id, &change, api::testing::day(0)),
        )
        .await
        .expect("the activation must not wait for the rows of the organizers")
        .unwrap();
        assert!(matches!(outcome, Outcome::Done(_)));
        holding.rollback().await.unwrap();
        assert_eq!(invited(&instance, gathering).await, 1);
    }

    #[tokio::test]
    async fn activation_lets_a_writer_of_the_gathering_reference_the_member() {
        let instance = instance().await;
        let (mut member, gathering) = member_missing_from_a_gathering(&instance).await;
        let id = member["id"].as_i64().unwrap();
        sqlx::query("UPDATE members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        let mut writer = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
            .bind(gathering)
            .execute(&mut *writer)
            .await
            .unwrap();
        member["active"] = json!(true);
        let change: MemberChange = serde_json::from_value(member).unwrap();
        let activating = tokio::spawn({
            let pool = instance.pool.clone();
            async move { change_guarded(&pool, id, &change, api::testing::day(0)).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("INSERT INTO sign_in_links (member_id, secret_hash, expires_at) VALUES ($1, '\\x03', now())")
            .bind(id)
            .execute(&mut *writer)
            .await
            .expect("the writer must reference the member while the activation waits");
        writer.commit().await.unwrap();
        assert!(matches!(
            activating.await.unwrap().unwrap(),
            Outcome::Done(_)
        ));
        assert_eq!(invited(&instance, gathering).await, 1);
    }

    #[tokio::test]
    async fn revocation_after_a_concurrent_promotion_keeps_the_last_organizer() {
        let instance = instance().await;
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let mut promoting = instance.pool.begin().await.unwrap();
        sqlx::query("UPDATE members SET organizer = (id = $1) WHERE id IN ($1, $2)")
            .bind(id)
            .bind(instance.root)
            .execute(&mut *promoting)
            .await
            .unwrap();
        let revoking = tokio::spawn({
            let pool = instance.pool.clone();
            let change = revoked(&member);
            async move { change_guarded(&pool, id, &change, api::testing::day(0)).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        promoting.commit().await.unwrap();
        assert!(matches!(
            revoking.await.unwrap().unwrap(),
            Outcome::LastOrganizer
        ));
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn deletion_lets_a_writer_of_a_line_up_reference_an_organizer() {
        let instance = instance().await;
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let organizer = instance.organizer("clara").await;
        let organizer_id = organizer["id"].as_i64().unwrap();
        let project = project(&instance.pool).await;
        let mut writer = writer_of_line_up(&instance.pool, project, &[id]).await;
        let deleting = tokio::spawn({
            let pool = instance.pool.clone();
            async move { delete_guarded(&pool, id).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        projects::join_line_up(&mut writer, project, &[organizer_id], api::testing::day(0))
            .await
            .expect("the writer must reference the organizer while the deletion waits");
        writer.commit().await.unwrap();
        assert!(matches!(
            deleting.await.unwrap().unwrap(),
            Outcome::Done(())
        ));
        let line_up: Vec<i64> =
            sqlx::query_scalar("SELECT member_id FROM line_ups WHERE project_id = $1")
                .bind(project)
                .fetch_all(&instance.pool)
                .await
                .unwrap();
        assert_eq!(line_up, vec![organizer_id]);
        assert_eq!(count(&instance.pool, "line_ups", id).await, 0);
        let remaining: i64 = sqlx::query_scalar("SELECT count(*) FROM members WHERE id = $1")
            .bind(id)
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(remaining, 0);
    }

    #[tokio::test]
    async fn deleting_an_organizer_lets_a_writer_of_a_line_up_reference_another_organizer() {
        let instance = instance().await;
        let organizer = instance.organizer("clara").await;
        let id = organizer["id"].as_i64().unwrap();
        let project = project(&instance.pool).await;
        let mut writer = writer_of_line_up(&instance.pool, project, &[id]).await;
        let deleting = tokio::spawn({
            let pool = instance.pool.clone();
            async move { delete_guarded(&pool, id).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        projects::join_line_up(&mut writer, project, &[instance.root], api::testing::day(0))
            .await
            .expect("the writer must reference the other organizer while the deletion waits");
        writer.commit().await.unwrap();
        assert!(matches!(
            deleting.await.unwrap().unwrap(),
            Outcome::Done(())
        ));
        let line_up: Vec<i64> =
            sqlx::query_scalar("SELECT member_id FROM line_ups WHERE project_id = $1")
                .bind(project)
                .fetch_all(&instance.pool)
                .await
                .unwrap();
        assert_eq!(line_up, vec![instance.root]);
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn removing_an_organizer_ignores_key_share_locks_on_the_organizers() {
        type Removal = fn(&Value) -> MemberChange;
        let removals: [(&str, Removal); 2] =
            [("revocation", revoked), ("deactivation", deactivated)];
        for (case, removal) in removals {
            let instance = instance().await;
            let second = instance.organizer("clara").await;
            let second_id = second["id"].as_i64().unwrap();
            let project = project(&instance.pool).await;
            let writer =
                writer_of_line_up(&instance.pool, project, &[second_id, instance.root]).await;
            let outcome = tokio::time::timeout(
                std::time::Duration::from_secs(5),
                change_guarded(
                    &instance.pool,
                    second_id,
                    &removal(&second),
                    api::testing::day(0),
                ),
            )
            .await
            .unwrap_or_else(|_| {
                panic!("the {case} waits for a writer that references the organizers")
            })
            .unwrap();
            assert!(matches!(outcome, Outcome::Done(_)), "{case}");
            writer.commit().await.unwrap();
            assert_eq!(instance.active_organizers().await, 1, "{case}");
            let line_up: Vec<i64> = sqlx::query_scalar(
                "SELECT member_id FROM line_ups WHERE project_id = $1 ORDER BY member_id",
            )
            .bind(project)
            .fetch_all(&instance.pool)
            .await
            .unwrap();
            assert_eq!(line_up, vec![instance.root, second_id], "{case}");
        }
    }

    async fn standing_at(instance: &Instance, gathering: i64) -> (Option<String>, bool, bool) {
        sqlx::query_as("SELECT taken_out, notified, secret_hash IS NOT NULL FROM invitations WHERE gathering_id = $1")
            .bind(gathering)
            .fetch_one(&instance.pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn reactivation_brings_back_only_gatherings_left_with_the_line_up() {
        let instance = instance().await;
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let project = project(&instance.pool).await;
        let taken_off = invitations::testing::gathering(&instance.pool, "Stimmprobe", 3, 4).await;
        let left = invitations::testing::gathering(&instance.pool, "Probe", 5, 6).await;
        let answered = invitations::testing::gathering(&instance.pool, "Konzert", 7, 8).await;
        sqlx::query("INSERT INTO gathering_projects (gathering_id, project_id) SELECT unnest($1::bigint[]), $2")
            .bind([taken_off, left, answered])
            .bind(project)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO line_ups (project_id, member_id) VALUES ($1, $2)")
            .bind(project)
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO invitations (gathering_id, member_id, notified, secret_hash, taken_out) VALUES ($1, $4, true, '\\x01', 'gathering'), ($2, $4, true, '\\x02', 'line_up'), ($3, $4, true, '\\x03', NULL)")
            .bind(taken_off)
            .bind(left)
            .bind(answered)
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO responses (invitation_id, status, changed_by) SELECT id, 'accepted', 'member' FROM invitations WHERE gathering_id = $1")
            .bind(answered)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("UPDATE members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        let (status, _) = instance.change(&member).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            standing_at(&instance, taken_off).await,
            (Some("gathering".to_owned()), true, true)
        );
        assert_eq!(standing_at(&instance, left).await, (None, false, false));
        assert_eq!(standing_at(&instance, answered).await, (None, true, true));
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(responses, 1);
    }

    #[tokio::test]
    async fn activation_waits_for_a_gathering_that_joins_the_project() {
        let instance = instance().await;
        let (mut member, _) = member_missing_from_a_gathering(&instance).await;
        let id = member["id"].as_i64().unwrap();
        sqlx::query("UPDATE members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        let mut joining = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM projects FOR SHARE")
            .execute(&mut *joining)
            .await
            .unwrap();
        let joined: i64 = sqlx::query_scalar("INSERT INTO gatherings (title, places, first_day, last_day) VALUES ('Konzert', ARRAY['Wernigerode'], $1, $1) RETURNING id")
            .bind(api::testing::day(6))
            .fetch_one(&mut *joining)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO gathering_projects (gathering_id, project_id) SELECT $1, id FROM projects",
        )
        .bind(joined)
        .execute(&mut *joining)
        .await
        .unwrap();
        member["active"] = json!(true);
        let change: MemberChange = serde_json::from_value(member).unwrap();
        let activating = tokio::spawn({
            let pool = instance.pool.clone();
            async move { change_guarded(&pool, id, &change, api::testing::day(0)).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        joining.commit().await.unwrap();
        assert!(matches!(
            activating.await.unwrap().unwrap(),
            Outcome::Done(_)
        ));
        assert_eq!(invited(&instance, joined).await, 1);
    }

    #[tokio::test]
    async fn role_only_for_active_members() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["active"] = json!(false);
        change["organizer"] = json!(true);
        let (status, body) = instance.change(&change).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "organizer", "code": "invalid" }] })
        );
    }

    #[tokio::test]
    async fn delete_the_last_organizer() {
        let instance = instance().await;
        let (status, body) = instance
            .send(
                "DELETE",
                &format!("/api/members/{}", instance.root),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "member", "code": "lastOrganizer" }] })
        );
        assert_eq!(instance.active_organizers().await, 1);
    }

    async fn count(pool: &PgPool, table: &str, member_id: i64) -> i64 {
        sqlx::query_scalar(sqlx::AssertSqlSafe(format!(
            "SELECT count(*) FROM {table} WHERE member_id = $1"
        )))
        .bind(member_id)
        .fetch_one(pool)
        .await
        .unwrap()
    }

    /// Covers the scenarios "Delete a member" and "Member deleted while a mail waits". Each table that references a member adds its rows here.
    #[tokio::test]
    async fn delete_a_member_with_everything_that_belongs_to_it() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await;
        let id = clara["id"].as_i64().unwrap();
        let pool = &instance.pool;
        sqlx::query("INSERT INTO mail_outbox (recipient, member_id, subject, text_body, html_body) VALUES ('clara@example.org', $1, 's', 't', 'h')")
            .bind(id)
            .execute(pool)
            .await
            .unwrap();
        crate::access::testing::session_cookie(pool, id).await;
        sqlx::query("INSERT INTO sign_in_links (member_id, secret_hash, expires_at) VALUES ($1, '\\x01', now())")
            .bind(id)
            .execute(pool)
            .await
            .unwrap();

        let gathering = invitations::testing::gathering(pool, "Rehearsal weekend", 10, 12).await;
        sqlx::query("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, '\\x02', true)")
            .bind(gathering)
            .bind(id)
            .execute(pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO responses (invitation_id, status, beds, changed_by) SELECT id, 'accepted', 'none', 'member' FROM invitations WHERE member_id = $1")
            .bind(id)
            .execute(pool)
            .await
            .unwrap();

        let (status, _) = instance
            .send("DELETE", &format!("/api/members/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (_, list) = instance.send("GET", "/api/members", &Value::Null).await;
        assert!(
            list.as_array()
                .unwrap()
                .iter()
                .all(|member| member["id"] != id)
        );
        for table in ["mail_outbox", "sessions", "sign_in_links", "invitations"] {
            assert_eq!(count(pool, table, id).await, 0, "{table}");
        }
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(pool)
            .await
            .unwrap();
        assert_eq!(responses, 0);
    }

    async fn section(pool: &PgPool, name: &str) -> i64 {
        sqlx::query_scalar("INSERT INTO sections (name, position) VALUES ($1, (SELECT count(*) FROM sections)) RETURNING id")
            .bind(name)
            .fetch_one(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn new_member_has_no_section() {
        let instance = instance().await;
        let added = instance.add(&ada()).await;
        assert_eq!(added["sectionId"], Value::Null);
        assert_eq!(instance.root().await["sectionId"], Value::Null);
    }

    #[tokio::test]
    async fn add_change_and_remove_a_section() {
        let instance = instance().await;
        let alto = section(&instance.pool, "Alto").await;
        let tenor = section(&instance.pool, "Tenor").await;
        let mut member = ada();
        member["sectionId"] = json!(alto);
        let mut change = instance.add(&member).await;
        assert_eq!(change["sectionId"], alto);
        change["sectionId"] = json!(tenor);
        let (status, stored) = instance.change(&change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(stored["sectionId"], tenor);
        change["sectionId"] = Value::Null;
        let (status, stored) = instance.change(&change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(stored["sectionId"], Value::Null);
    }

    #[tokio::test]
    async fn unknown_section() {
        let instance = instance().await;
        let unknown = json!({ "errors": [{ "field": "sectionId", "code": "invalid" }] });
        let mut member = ada();
        member["sectionId"] = json!(999);
        let (status, body) = instance.send("POST", "/api/members", &member).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, unknown);
        assert!(
            !instance
                .active_mail_addresses()
                .await
                .contains(&"Ada@Example.org".to_owned())
        );

        let alto = section(&instance.pool, "Alto").await;
        member["sectionId"] = json!(alto);
        let mut change = instance.add(&member).await;
        change["sectionId"] = json!(999);
        let (status, body) = instance.change(&change).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, unknown);
        assert_eq!(
            instance.send("GET", "/api/members", &Value::Null).await.1[0]["sectionId"],
            alto
        );
    }

    #[tokio::test]
    async fn delete_an_unknown_member() {
        let instance = instance().await;
        let (status, _) = instance
            .send("DELETE", "/api/members/999", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn change_an_unknown_member() {
        let instance = instance().await;
        let mut change = ada();
        change["active"] = json!(true);
        change["organizer"] = json!(false);
        let (status, _) = instance.send("PUT", "/api/members/999", &change).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }
}
