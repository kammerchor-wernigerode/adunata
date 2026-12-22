use access_application::{LastOrganizer, OrganizerRole, RoleRepository, take_role_in};
use axum::Extension;
use axum::Json;
use axum::extract::{FromRef, Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use roster_adapters::{Database, MemberInput, Organizer, Tables};
use roster_application::{MemberDetails, MemberId, MemberRefusal, MemberView, OrganizerProof};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access;
use crate::api::AppState;
use crate::roster::{Catalogs, Receivers};
use crate::validation::{ErrorCode, FieldError, field_error, invalid};
use web::action;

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
    pub organizer: bool,
    /// The section the member belongs to, if any. Only organizers see it.
    pub section_id: Option<i64>,
}

impl Member {
    pub fn of(member: MemberView, organizer: bool) -> Self {
        Self {
            id: member.id.0,
            first_name: member.first_name,
            last_name: member.last_name,
            mail: member.mail,
            language: member.language,
            active: member.active,
            organizer,
            section_id: member.section.map(|section| section.0),
        }
    }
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

#[deprecated(
    note = "translating layer that keeps the field organizer in /api/members, removed by the change that moves Access"
)]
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
    let response = match listed(&state.pool).await {
        Ok(members) => Json(members).into_response(),
        Err(failure) => failed(failure),
    };
    action("list the members", response)
}

async fn listed(pool: &PgPool) -> Result<Vec<Member>, use_case::Failure> {
    let mut transaction = pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let members = roster_application::all_members_in(&Tables, &mut transaction).await?;
    let organizers = access_adapters::Tables.holders(&mut transaction).await?;
    transaction.commit().await?;
    Ok(members
        .into_iter()
        .map(|member| {
            let organizer = organizers.contains(&member.id);
            Member::of(member, organizer)
        })
        .collect())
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
    Organizer(organizer): Organizer,
    State(state): State<AppState>,
    Json(member): Json<NewMember>,
) -> Response {
    let input = MemberInput {
        first_name: member.first_name.clone(),
        last_name: member.last_name.clone(),
        mail: member.mail.clone(),
        language: member.language.clone(),
    };
    let details = match roster_adapters::member_details(&input, member.section_id, &Catalogs) {
        Ok(details) => details,
        Err(errors) => return invalid(errors),
    };
    let added = roster_application::add_member(
        &Database::from_ref(&state),
        &Tables,
        &Catalogs,
        &organizer,
        details,
    )
    .await;
    let response = match added {
        Ok(Ok(member)) => (StatusCode::CREATED, Json(Member::of(member, false))).into_response(),
        Ok(Err(refusal)) => refused(refusal, "member"),
        Err(failure) => failed(failure),
    };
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
        (status = 422, description = "Change invalid or it would leave no active organizer", body = crate::validation::ValidationErrors),
    )
)]
async fn change_member(
    Organizer(organizer): Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(change): Json<MemberChange>,
) -> Response {
    let field = if change.organizer {
        "active"
    } else {
        "organizer"
    };
    let changed = change_guarded(
        &state.pool,
        &organizer,
        id,
        &change,
        state.time_zone.today(),
    )
    .await;
    let response = answer(changed, field, |member| Json(member).into_response());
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
        (status = 422, description = "The member is the last active organizer", body = crate::validation::ValidationErrors),
    )
)]
async fn delete_member(
    Organizer(organizer): Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    let deleted = delete_guarded(&state.pool, &organizer, id, state.time_zone.today()).await;
    let response = answer(deleted, "member", |()| {
        StatusCode::NO_CONTENT.into_response()
    });
    action("delete a member", response)
}

enum Outcome<T> {
    Done(T),
    NotFound,
    LastOrganizer,
    Refused(MemberRefusal),
    Rejected(Vec<FieldError>),
}

impl<T> From<MemberRefusal> for Outcome<T> {
    fn from(refusal: MemberRefusal) -> Self {
        match refusal {
            MemberRefusal::NotFound => Self::NotFound,
            MemberRefusal::Refused(_) => Self::LastOrganizer,
            refusal => Self::Refused(refusal),
        }
    }
}

fn answer<T>(
    outcome: Result<Outcome<T>, use_case::Failure>,
    field_of_last_organizer: &str,
    done: impl FnOnce(T) -> Response,
) -> Response {
    match outcome {
        Ok(Outcome::Done(value)) => done(value),
        Ok(Outcome::NotFound) => StatusCode::NOT_FOUND.into_response(),
        Ok(Outcome::Refused(refusal)) => refused(refusal, field_of_last_organizer),
        Ok(Outcome::LastOrganizer) => invalid(vec![field_error(
            field_of_last_organizer,
            ErrorCode::LastOrganizer,
        )]),
        Ok(Outcome::Rejected(errors)) => invalid(errors),
        Err(failure) => failed(failure),
    }
}

fn failed(failure: use_case::Failure) -> Response {
    (StatusCode::INTERNAL_SERVER_ERROR, Extension(failure)).into_response()
}

fn refused(refusal: MemberRefusal, field_of_last_organizer: &str) -> Response {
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
        MemberRefusal::Refused(_) => invalid(vec![field_error(
            field_of_last_organizer,
            ErrorCode::LastOrganizer,
        )]),
    }
}

fn details_of(change: &MemberChange) -> Result<MemberDetails, Vec<FieldError>> {
    let input = MemberInput {
        first_name: change.first_name.clone(),
        last_name: change.last_name.clone(),
        mail: change.mail.clone(),
        language: change.language.clone(),
    };
    let details = roster_adapters::member_details(&input, change.section_id, &Catalogs);
    let mut errors = details.as_ref().err().cloned().unwrap_or_default();
    if change.organizer && !change.active {
        errors.push(field_error("organizer", ErrorCode::Invalid));
    }
    match details {
        Ok(details) if errors.is_empty() => Ok(details),
        _ => Err(errors),
    }
}

async fn change_guarded(
    pool: &PgPool,
    organizer: &OrganizerProof,
    id: i64,
    change: &MemberChange,
    today: time::Date,
) -> Result<Outcome<Member>, use_case::Failure> {
    let details = match details_of(change) {
        Ok(details) => details,
        Err(errors) => return Ok(Outcome::Rejected(errors)),
    };
    let mut transaction = pool.begin().await?;
    let changed = roster_application::change_member_in(
        &Tables,
        &Receivers::on(today),
        &Catalogs,
        &mut transaction,
        organizer,
        MemberId(id),
        details,
        change.active,
    )
    .await?;
    let member = match changed {
        Ok(member) => member,
        Err(refusal) => return Ok(refusal.into()),
    };
    let role = if change.organizer {
        grant_role(&mut transaction, id).await?
    } else {
        take_role_in(
            &access_adapters::Tables,
            &access::members(today),
            &mut transaction,
            MemberId(id),
        )
        .await?
    };
    if role == Err(LastOrganizer) {
        return Ok(Outcome::LastOrganizer);
    }
    transaction.commit().await?;
    Ok(Outcome::Done(Member::of(member, change.organizer)))
}

async fn grant_role(
    connection: &mut sqlx::PgConnection,
    id: i64,
) -> Result<Result<(), LastOrganizer>, use_case::Failure> {
    if let Ok(role) = OrganizerRole::granted_to(MemberId(id), true) {
        access_adapters::Tables
            .store_role(connection, &role)
            .await?;
    }
    Ok(Ok(()))
}

async fn delete_guarded(
    pool: &PgPool,
    organizer: &OrganizerProof,
    id: i64,
    today: time::Date,
) -> Result<Outcome<()>, use_case::Failure> {
    let mut transaction = pool.begin().await?;
    let deleted = roster_application::delete_member_in(
        &Tables,
        &Receivers::on(today),
        &mut transaction,
        organizer,
        MemberId(id),
    )
    .await?;
    match deleted {
        Ok(()) => {
            transaction.commit().await?;
            Ok(Outcome::Done(()))
        }
        Err(refusal) => Ok(refusal.into()),
    }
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
    use crate::{invitations, projects};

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
            sqlx::query_scalar("SELECT count(*) FROM access.organizers JOIN members ON members.id = organizers.member_id WHERE members.active")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn active_mail_addresses(&self) -> Vec<String> {
            let mut connection = self.pool.acquire().await.unwrap();
            crate::roster::active_members(&mut connection)
                .await
                .unwrap()
                .into_iter()
                .map(|member| member.mail)
                .collect()
        }
    }

    fn proof() -> OrganizerProof {
        OrganizerProof::issued_by_access()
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
    async fn an_action_whose_event_reaches_a_receiver_writes_one_entry() {
        let instance = instance().await;
        let mut change = instance.organizer("clara").await;
        change["active"] = json!(false);
        change["organizer"] = json!(false);
        let ((status, _), records) = crate::test_logs::logged_while(instance.change(&change)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "change a member");
        assert_eq!(records[0]["fields"]["status"], 200);
    }

    #[tokio::test]
    async fn a_change_that_fails_in_the_database_stores_nothing_and_logs_one_identifier() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["lastName"] = json!("Byron");
        sqlx::raw_sql(
            "CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Ada Lovelace may not change'; END $$; CREATE TRIGGER refuse_change BEFORE UPDATE ON roster.members FOR EACH ROW EXECUTE FUNCTION refuse_change();",
        )
        .execute(&instance.pool)
        .await
        .unwrap();

        let request = Request::builder()
            .method("PUT")
            .uri(format!("/api/members/{}", change["id"]))
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::COOKIE, &instance.cookie)
            .body(Body::from(change.to_string()))
            .unwrap();
        let (response, records) = crate::test_logs::logged_while(
            api::router(api::testing::state(instance.pool.clone())).oneshot(request),
        )
        .await;
        let response = response.unwrap();
        assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let body = String::from_utf8(body.to_vec()).unwrap();

        assert_eq!(records.len(), 1, "{records:?}");
        let fields = &records[0]["fields"];
        assert_eq!(fields["use_case"], "change a member");
        assert_eq!(fields["error_id"], json!(body));
        assert_eq!(body.len(), 16);
        let entry = records[0].to_string();
        assert!(
            !entry.contains("Ada") && !entry.contains("Lovelace") && !entry.contains("Byron"),
            "{entry}"
        );
        let stored: String =
            sqlx::query_scalar("SELECT last_name FROM roster.members WHERE id = $1")
                .bind(change["id"].as_i64().unwrap())
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert_eq!(stored, "Lovelace");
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
        let second = instance.organizer("clara").await;
        let pool = instance.pool.clone();
        let second_id = second["id"].as_i64().unwrap();

        let mut transaction = pool.begin().await.unwrap();
        let locked: Vec<i64> = sqlx::query_scalar(
            "SELECT member_id FROM access.organizers ORDER BY member_id FOR UPDATE",
        )
        .fetch_all(&mut *transaction)
        .await
        .unwrap();
        assert_eq!(locked.len(), 2);
        let other = tokio::spawn({
            let pool = pool.clone();
            let change = revoked(&second);
            async move {
                change_guarded(&pool, &proof(), second_id, &change, api::testing::day(0)).await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("DELETE FROM access.organizers WHERE member_id = $1")
            .bind(instance.root)
            .execute(&mut *transaction)
            .await
            .unwrap();
        transaction.commit().await.unwrap();

        let outcome = other.await.unwrap().unwrap();
        assert!(matches!(outcome, Outcome::LastOrganizer));
        assert_eq!(instance.active_organizers().await, 1);
    }

    fn details(member: &Value) -> MemberDetails {
        let change: MemberChange = serde_json::from_value(member.clone()).unwrap();
        details_of(&change).unwrap()
    }

    async fn deactivate_through_roster(
        connection: &mut sqlx::PgConnection,
        member: &Value,
    ) -> roster_application::MemberOutcome<MemberView> {
        roster_application::change_member_in(
            &Tables,
            &Receivers::on(api::testing::day(0)),
            &Catalogs,
            connection,
            &proof(),
            MemberId(member["id"].as_i64().unwrap()),
            details(member),
            false,
        )
        .await
    }

    #[tokio::test]
    async fn a_member_stored_under_older_rules_can_still_be_changed_and_deleted() {
        let instance = instance().await;
        let id: i64 = sqlx::query_scalar("INSERT INTO members (first_name, last_name, mail, language) VALUES (E'Ad\\u0007a', 'Lovelace', 'ada', 'en') RETURNING id")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        let mut member = ada();
        member["id"] = json!(id);
        member["active"] = json!(true);
        member["organizer"] = json!(false);
        member["sectionId"] = Value::Null;
        let (status, _) = instance.change(&member).await;
        assert_eq!(status, StatusCode::OK);
        let (status, _) = instance
            .send("DELETE", &format!("/api/members/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
    }

    #[tokio::test]
    async fn two_concurrent_deactivations_leave_one_organizer() {
        let instance = instance().await;
        let first = instance.root().await;
        let second = instance.organizer("clara").await;
        let second_id = second["id"].as_i64().unwrap();

        let mut transaction = instance.pool.begin().await.unwrap();
        deactivate_through_roster(&mut transaction, &first)
            .await
            .unwrap()
            .unwrap();
        let other = tokio::spawn({
            let pool = instance.pool.clone();
            let change = deactivated(&second);
            async move {
                change_guarded(&pool, &proof(), second_id, &change, api::testing::day(0)).await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        transaction.commit().await.unwrap();

        let outcome = other.await.unwrap().unwrap();
        assert!(matches!(outcome, Outcome::LastOrganizer));
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn deactivating_another_organizer_takes_the_role_away() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await;
        let mut connection = instance.pool.acquire().await.unwrap();
        let deactivated = deactivate_through_roster(&mut connection, &clara)
            .await
            .unwrap()
            .unwrap();
        assert!(!deactivated.active);
        let roles: Vec<i64> = sqlx::query_scalar("SELECT member_id FROM access.organizers")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(roles, vec![instance.root]);
    }

    #[tokio::test]
    async fn refused_removal_of_the_last_organizer_changes_nothing() {
        let instance = instance().await;
        let mut only = instance.root().await;
        only["firstName"] = json!("Renamed");
        only["active"] = json!(false);
        only["organizer"] = json!(false);
        let (status, _) = instance.change(&only).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        let (status, _) = instance
            .send(
                "DELETE",
                &format!("/api/members/{}", instance.root),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        let root = instance.root().await;
        assert_eq!(
            (&root["firstName"], &root["active"], &root["organizer"]),
            (&json!("Root"), &json!(true), &json!(true))
        );
        assert_eq!(
            count(&instance.pool, "access.sessions", instance.root).await,
            1
        );
    }

    #[tokio::test]
    async fn deletion_lets_a_writer_of_an_invitation_reference_an_organizer() {
        let instance = instance().await;
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let organizer = instance.organizer("clara").await;
        let organizer_id = organizer["id"].as_i64().unwrap();
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        let mut writer = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
            .bind(gathering)
            .execute(&mut *writer)
            .await
            .unwrap();
        let invite =
            "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, false)";
        sqlx::query(invite)
            .bind(gathering)
            .bind(id)
            .execute(&mut *writer)
            .await
            .unwrap();
        let deleting = tokio::spawn({
            let pool = instance.pool.clone();
            async move { delete_guarded(&pool, &proof(), id, api::testing::day(0)).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query(invite)
            .bind(gathering)
            .bind(organizer_id)
            .execute(&mut *writer)
            .await
            .expect("the writer must reference the organizer while the deletion waits");
        writer.commit().await.unwrap();
        assert!(matches!(
            deleting.await.unwrap().unwrap(),
            Outcome::Done(())
        ));
        let invited: Vec<i64> =
            sqlx::query_scalar("SELECT member_id FROM invitations WHERE gathering_id = $1")
                .bind(gathering)
                .fetch_all(&instance.pool)
                .await
                .unwrap();
        assert_eq!(invited, vec![organizer_id]);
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
            async move { change_guarded(&pool, &proof(), id, &change, api::testing::day(0)).await }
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
        sqlx::query("SELECT member_id FROM access.organizers FOR UPDATE")
            .execute(&mut *holding)
            .await
            .unwrap();
        member["active"] = json!(true);
        let change: MemberChange = serde_json::from_value(member).unwrap();
        let outcome = tokio::time::timeout(
            std::time::Duration::from_secs(5),
            change_guarded(&instance.pool, &proof(), id, &change, api::testing::day(0)),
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
            async move { change_guarded(&pool, &proof(), id, &change, api::testing::day(0)).await }
        });
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("INSERT INTO access.sign_in_links (member_id, secret_hash, created_at, expires_at) VALUES ($1, '\\x03', now(), now())")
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
        sqlx::query("SELECT id FROM roster.members WHERE id = $1 FOR NO KEY UPDATE")
            .bind(id)
            .execute(&mut *promoting)
            .await
            .unwrap();
        sqlx::query("INSERT INTO access.organizers (member_id) VALUES ($1)")
            .bind(id)
            .execute(&mut *promoting)
            .await
            .unwrap();
        sqlx::query("DELETE FROM access.organizers WHERE member_id = $1")
            .bind(instance.root)
            .execute(&mut *promoting)
            .await
            .unwrap();
        let revoking = tokio::spawn({
            let pool = instance.pool.clone();
            let change = revoked(&member);
            async move { change_guarded(&pool, &proof(), id, &change, api::testing::day(0)).await }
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
            async move { delete_guarded(&pool, &proof(), id, api::testing::day(0)).await }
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
            async move { delete_guarded(&pool, &proof(), id, api::testing::day(0)).await }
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
                    &proof(),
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
            async move { change_guarded(&pool, &proof(), id, &change, api::testing::day(0)).await }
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
        sqlx::query("INSERT INTO access.sign_in_links (member_id, secret_hash, created_at, expires_at) VALUES ($1, '\\x01', now(), now())")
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
        for statement in [
            "INSERT INTO mail_outbox (member_id, sent_at) VALUES ($1, now())",
            "INSERT INTO mail_outbox (member_id, failed_at) VALUES ($1, now())",
        ] {
            sqlx::query(statement).bind(id).execute(pool).await.unwrap();
        }
        let project = project(pool).await;
        for statement in [
            "INSERT INTO line_ups (project_id, member_id) VALUES ($2, $1)",
            "INSERT INTO project_links (project_id, member_id, asked) VALUES ($2, $1, true)",
        ] {
            sqlx::query(statement)
                .bind(id)
                .bind(project)
                .execute(pool)
                .await
                .unwrap();
        }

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
        for table in [
            "mail_outbox",
            "access.sessions",
            "access.sign_in_links",
            "invitations",
            "line_ups",
            "project_links",
            "access.organizers",
        ] {
            assert_eq!(count(pool, table, id).await, 0, "{table}");
        }
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(pool)
            .await
            .unwrap();
        assert_eq!(responses, 0);
    }

    async fn section(pool: &PgPool, name: &str) -> i64 {
        sqlx::query_scalar("INSERT INTO roster.sections (name, position) VALUES ($1, (SELECT count(*) FROM roster.sections)) RETURNING id")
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
