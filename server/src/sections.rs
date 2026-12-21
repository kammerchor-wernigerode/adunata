use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sqlx::{PgConnection, PgPool};
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::members;
use crate::validation::{
    ErrorCode, FieldError, field_error, holds_control_character, invalid, is_unique_violation,
};

const MAX_NAME_LENGTH: usize = 100;
const COLUMNS: &str = "id, name";
/// How often a write runs again when the name it collided with is gone by the time the conflict is looked up.
const ATTEMPTS: usize = 3;
/// Key of the advisory lock that serializes every write to the order of the sections.
const ORDER_LOCK: i64 = 0x5EC7_1045;

/// A voice or instrument group of the ensemble.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    pub id: i64,
    pub name: String,
}

/// What an organizer enters for a section, with the members to put into it and those to take out of it.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct SectionChange {
    pub name: String,
    #[serde(default)]
    pub member_ids: Vec<i64>,
    #[serde(default)]
    pub removed_member_ids: Vec<i64>,
}

/// Where a section moves by one place in the order.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum Direction {
    Up,
    Down,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Move {
    pub direction: Direction,
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(list_sections, add_section))
        .routes(routes!(change_section, delete_section))
        .routes(routes!(move_section))
}

#[utoipa::path(
    get,
    path = "/api/sections",
    responses(
        (status = 200, description = "Every section in its order", body = Vec<Section>),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn list_sections(_: Organizer, State(state): State<AppState>) -> Response {
    let Ok(mut connection) = state.pool.acquire().await else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    match ordered(&mut connection).await {
        Ok(sections) => Json(sections).into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

#[utoipa::path(
    post,
    path = "/api/sections",
    request_body = SectionChange,
    responses(
        (status = 201, description = "Section added as the last one, with the given members moved into it. A member in both lists, an unknown id and a deleted member change nothing", body = Section),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Section invalid", body = crate::validation::ValidationErrors),
    )
)]
async fn add_section(
    _: Organizer,
    State(state): State<AppState>,
    Json(section): Json<SectionChange>,
) -> Response {
    let errors = validate(&section);
    if !errors.is_empty() {
        return invalid(errors);
    }
    for _ in 0..ATTEMPTS {
        match insert(&state.pool, &section).await {
            Ok(stored) => return (StatusCode::CREATED, Json(stored)).into_response(),
            Err(error) => {
                if let Some(response) = rejected(&state.pool, &section.name, &error).await {
                    return response;
                }
            }
        }
    }
    StatusCode::INTERNAL_SERVER_ERROR.into_response()
}

#[utoipa::path(
    put,
    path = "/api/sections/{id}",
    params(("id" = i64, Path, description = "Id of the section")),
    request_body = SectionChange,
    responses(
        (status = 200, description = "Section renamed, with the given members moved into it and the removed members taken out of it where they still are in it. A member in both lists, an unknown id and a deleted member change nothing", body = Section),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such section"),
        (status = 422, description = "Section invalid", body = crate::validation::ValidationErrors),
    )
)]
async fn change_section(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(change): Json<SectionChange>,
) -> Response {
    let errors = validate(&change);
    if !errors.is_empty() {
        return invalid(errors);
    }
    for _ in 0..ATTEMPTS {
        match rename(&state.pool, id, &change).await {
            Ok(Some(stored)) => return Json(stored).into_response(),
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

async fn rename(
    pool: &PgPool,
    id: i64,
    change: &SectionChange,
) -> Result<Option<Section>, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    let query = format!("UPDATE sections SET name = $2 WHERE id = $1 RETURNING {COLUMNS}");
    let stored: Option<Section> = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(id)
        .bind(change.name.trim())
        .fetch_optional(&mut *transaction)
        .await?;
    if stored.is_some() {
        members::assign_section(
            &mut transaction,
            id,
            &change.member_ids,
            &change.removed_member_ids,
        )
        .await?;
        transaction.commit().await?;
    }
    Ok(stored)
}

#[utoipa::path(
    delete,
    path = "/api/sections/{id}",
    params(("id" = i64, Path, description = "Id of the section")),
    responses(
        (status = 204, description = "Section deleted, the others keep their order"),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such section"),
    )
)]
async fn delete_section(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Response {
    match delete(&state.pool, id).await {
        Ok(true) => StatusCode::NO_CONTENT.into_response(),
        Ok(false) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

#[utoipa::path(
    post,
    path = "/api/sections/{id}/move",
    params(("id" = i64, Path, description = "Id of the section")),
    request_body = Move,
    responses(
        (status = 200, description = "Every section in its new order. A move past either end changes nothing", body = Vec<Section>),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such section"),
    )
)]
async fn move_section(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(request): Json<Move>,
) -> Response {
    match shift(&state.pool, id, request.direction).await {
        Ok(Some(sections)) => Json(sections).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

pub async fn ordered(connection: &mut PgConnection) -> Result<Vec<Section>, sqlx::Error> {
    let query = format!("SELECT {COLUMNS} FROM sections ORDER BY position");
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .fetch_all(connection)
        .await
}

async fn lock_order(connection: &mut PgConnection) -> Result<(), sqlx::Error> {
    sqlx::query("SELECT pg_advisory_xact_lock($1)")
        .bind(ORDER_LOCK)
        .execute(connection)
        .await?;
    Ok(())
}

async fn insert(pool: &PgPool, section: &SectionChange) -> Result<Section, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    lock_order(&mut transaction).await?;
    let query = format!(
        "INSERT INTO sections (name, position) SELECT $1, coalesce(max(position), 0) + 1 FROM sections RETURNING {COLUMNS}"
    );
    let stored: Section = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(section.name.trim())
        .fetch_one(&mut *transaction)
        .await?;
    members::assign_section(
        &mut transaction,
        stored.id,
        &section.member_ids,
        &section.removed_member_ids,
    )
    .await?;
    transaction.commit().await?;
    Ok(stored)
}

async fn delete(pool: &PgPool, id: i64) -> Result<bool, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    lock_order(&mut transaction).await?;
    let found = sqlx::query("SELECT id FROM sections WHERE id = $1 FOR UPDATE")
        .bind(id)
        .fetch_optional(&mut *transaction)
        .await?;
    if found.is_none() {
        return Ok(false);
    }
    members::lock_in_section(&mut transaction, id).await?;
    sqlx::query("DELETE FROM sections WHERE id = $1")
        .bind(id)
        .execute(&mut *transaction)
        .await?;
    transaction.commit().await?;
    Ok(true)
}

/// Swaps the position of the section with its neighbour in the direction. Answers with the whole order, or nothing if no such section exists.
async fn shift(
    pool: &PgPool,
    id: i64,
    direction: Direction,
) -> Result<Option<Vec<Section>>, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    lock_order(&mut transaction).await?;
    let mut sections = ordered(&mut transaction).await?;
    let Some(index) = sections.iter().position(|section| section.id == id) else {
        return Ok(None);
    };
    let neighbour = match direction {
        Direction::Up => index.checked_sub(1),
        Direction::Down => Some(index + 1).filter(|next| *next < sections.len()),
    };
    if let Some(neighbour) = neighbour {
        sqlx::query(
            "UPDATE sections SET position = CASE id WHEN $1 THEN other.position ELSE mine.position END FROM (SELECT position FROM sections WHERE id = $1) AS mine, (SELECT position FROM sections WHERE id = $2) AS other WHERE id IN ($1, $2)",
        )
        .bind(id)
        .bind(sections[neighbour].id)
        .execute(&mut *transaction)
        .await?;
        sections.swap(index, neighbour);
    }
    transaction.commit().await?;
    Ok(Some(sections))
}

/// Turns a failed write into a response. A taken name names the stored name it collides with. Answers nothing when that name is gone by now, so the caller can try the write again.
async fn rejected(pool: &PgPool, name: &str, error: &sqlx::Error) -> Option<Response> {
    if !is_unique_violation(error) {
        return Some(StatusCode::INTERNAL_SERVER_ERROR.into_response());
    }
    let conflict: Result<Option<String>, sqlx::Error> =
        sqlx::query_scalar("SELECT name FROM sections WHERE lower(name) = lower($1)")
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

fn validate(section: &SectionChange) -> Vec<FieldError> {
    let name = section.name.trim();
    let length = name.chars().count();
    if length == 0 {
        vec![field_error("name", ErrorCode::Required)]
    } else if length > MAX_NAME_LENGTH {
        vec![field_error("name", ErrorCode::TooLong)]
    } else if holds_control_character(name, false) {
        vec![field_error("name", ErrorCode::Invalid)]
    } else {
        Vec::new()
    }
}

#[cfg(test)]
mod integration {
    use std::sync::Arc;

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

        async fn add(&self, name: &str) -> i64 {
            let (status, added) = self
                .send("POST", "/api/sections", &json!({ "name": name }))
                .await;
            assert_eq!(status, StatusCode::CREATED, "{added}");
            added["id"].as_i64().unwrap()
        }

        async fn choir(&self) -> Vec<i64> {
            let mut ids = Vec::new();
            for name in ["Soprano", "Alto", "Tenor", "Bass"] {
                ids.push(self.add(name).await);
            }
            ids
        }

        async fn member(&self, first_name: &str, section_id: Option<i64>) -> i64 {
            let (status, added) = self
                .send(
                    "POST",
                    "/api/members",
                    &json!({ "firstName": first_name, "lastName": "Bergmann", "mail": format!("{first_name}@example.org"), "language": "de", "sectionId": section_id }),
                )
                .await;
            assert_eq!(status, StatusCode::CREATED, "{added}");
            added["id"].as_i64().unwrap()
        }

        async fn section_of(&self, member: i64) -> Value {
            let (_, members) = self.send("GET", "/api/members", &Value::Null).await;
            members
                .as_array()
                .unwrap()
                .iter()
                .find(|stored| stored["id"] == member)
                .unwrap()["sectionId"]
                .clone()
        }

        async fn row_version(&self, member: i64) -> (String, String) {
            sqlx::query_as("SELECT xmin::text, xmax::text FROM members WHERE id = $1")
                .bind(member)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn change(&self, id: i64, body: &Value) -> (StatusCode, Value) {
            self.send("PUT", &format!("/api/sections/{id}"), body).await
        }

        async fn names(&self) -> Vec<String> {
            let (_, list) = self.send("GET", "/api/sections", &Value::Null).await;
            names(&list)
        }

        async fn shift(&self, id: i64, direction: &str) -> (StatusCode, Value) {
            self.send(
                "POST",
                &format!("/api/sections/{id}/move"),
                &json!({ "direction": direction }),
            )
            .await
        }
    }

    fn names(list: &Value) -> Vec<String> {
        list.as_array()
            .unwrap()
            .iter()
            .map(|section| section["name"].as_str().unwrap().to_owned())
            .collect()
    }

    #[tokio::test]
    async fn request_without_a_session() {
        let instance = instance().await;
        let id = instance.add("Alto").await;
        for (method, path) in [
            ("GET", "/api/sections".to_owned()),
            ("POST", "/api/sections".to_owned()),
            ("PUT", format!("/api/sections/{id}")),
            ("DELETE", format!("/api/sections/{id}")),
            ("POST", format!("/api/sections/{id}/move")),
        ] {
            let request = Request::builder()
                .method(method)
                .uri(&path)
                .header(header::CONTENT_TYPE, "application/json")
                .body(Body::from(r#"{"name":"Bass","direction":"up"}"#))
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
        assert_eq!(instance.names().await, ["Alto"]);
    }

    #[tokio::test]
    async fn add_a_section_as_the_last_one() {
        let instance = instance().await;
        for name in ["Soprano", "Tenor", "Bass"] {
            instance.add(name).await;
        }
        instance.add(" Alto ").await;
        assert_eq!(instance.names().await, ["Soprano", "Tenor", "Bass", "Alto"]);
    }

    #[tokio::test]
    async fn rename_a_section() {
        let instance = instance().await;
        let id = instance.add("Alto").await;
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/sections/{id}"),
                &json!({ "name": "Alto 1" }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body, json!({ "id": id, "name": "Alto 1" }));
    }

    #[tokio::test]
    async fn add_a_section_with_members() {
        let instance = instance().await;
        let tenor = instance.add("Tenor").await;
        let anna = instance.member("Anna", None).await;
        let ben = instance.member("Ben", Some(tenor)).await;
        let (status, added) = instance
            .send(
                "POST",
                "/api/sections",
                &json!({ "name": "Alto", "memberIds": [anna, ben] }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        for member in [anna, ben] {
            assert_eq!(instance.section_of(member).await, added["id"]);
        }
    }

    #[tokio::test]
    async fn take_members_out() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let (status, _) = instance
            .change(alto, &json!({ "name": "Alto", "removedMemberIds": [anna] }))
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, Value::Null);
    }

    #[tokio::test]
    async fn member_moved_elsewhere_meanwhile_stays_there() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let tenor = instance.add("Tenor").await;
        let anna = instance.member("Anna", Some(tenor)).await;
        let (status, _) = instance
            .change(alto, &json!({ "name": "Alto", "removedMemberIds": [anna] }))
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, json!(tenor));
    }

    #[tokio::test]
    async fn deleted_and_unknown_members_are_skipped() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", None).await;
        let ben = instance.member("Ben", None).await;
        let (status, _) = instance
            .send("DELETE", &format!("/api/members/{ben}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (status, _) = instance
            .change(
                alto,
                &json!({ "name": "Alto", "memberIds": [anna, ben, 999], "removedMemberIds": [998] }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, json!(alto));
    }

    #[tokio::test]
    async fn member_in_both_lists_changes_nothing() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let tenor = instance.add("Tenor").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", Some(tenor)).await;
        let (status, _) = instance
            .change(
                alto,
                &json!({ "name": "Alto", "memberIds": [anna, ben], "removedMemberIds": [anna, ben] }),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, json!(alto));
        assert_eq!(instance.section_of(ben).await, json!(tenor));
    }

    #[tokio::test]
    async fn taken_name_stores_no_member() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let tenor = instance.add("Tenor").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", None).await;
        let (status, body) = instance
            .change(tenor, &json!({ "name": "alto", "memberIds": [anna, ben] }))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body["errors"][0]["code"], "taken");
        let (status, _) = instance
            .send(
                "POST",
                "/api/sections",
                &json!({ "name": "ALTO", "memberIds": [ben] }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(instance.section_of(anna).await, json!(alto));
        assert_eq!(instance.section_of(ben).await, Value::Null);
    }

    #[tokio::test]
    async fn rename_without_members_keeps_them() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", None).await;
        let (status, _) = instance.change(alto, &json!({ "name": "Alto 1" })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.section_of(anna).await, json!(alto));
        assert_eq!(instance.section_of(ben).await, Value::Null);
    }

    #[tokio::test]
    async fn rename_without_ticks_leaves_member_rows_untouched() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let before = instance.row_version(anna).await;
        let (status, _) = instance.change(alto, &json!({ "name": "Alto 1" })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.row_version(anna).await, before);
    }

    #[tokio::test]
    async fn member_already_in_the_section_is_not_rewritten() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let (xmin, _) = instance.row_version(anna).await;
        let (status, _) = instance
            .change(alto, &json!({ "name": "Alto", "memberIds": [anna] }))
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(instance.row_version(anna).await.0, xmin);
    }

    #[tokio::test]
    async fn rename_an_unknown_section() {
        let instance = instance().await;
        let (status, _) = instance
            .send("PUT", "/api/sections/999", &json!({ "name": "Alto" }))
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn name_taken_in_any_case() {
        let instance = instance().await;
        instance.add("Alto").await;
        let tenor = instance.add("Tenor").await;
        let taken = json!({ "errors": [{ "field": "name", "code": "taken", "conflict": "Alto" }] });
        let (status, body) = instance
            .send("POST", "/api/sections", &json!({ "name": "alto" }))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, taken);
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/sections/{tenor}"),
                &json!({ "name": "ALTO" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, taken);
    }

    #[tokio::test]
    async fn invalid_names() {
        let instance = instance().await;
        for (name, code) in [("   ".to_owned(), "required"), ("x".repeat(101), "tooLong")] {
            let (status, body) = instance
                .send("POST", "/api/sections", &json!({ "name": name }))
                .await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(
                body,
                json!({ "errors": [{ "field": "name", "code": code }] })
            );
        }
        instance.add(&format!(" {} ", "x".repeat(100))).await;
    }

    #[tokio::test]
    async fn control_characters_in_the_name() {
        let instance = instance().await;
        let invalid = json!({ "errors": [{ "field": "name", "code": "invalid" }] });
        let (status, body) = instance
            .send("POST", "/api/sections", &json!({ "name": "Al\u{0}t" }))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, invalid);
        assert_eq!(instance.names().await, Vec::<String>::new());
        let id = instance.add("Alt").await;
        let (status, body) = instance.change(id, &json!({ "name": "Alt\nTenor" })).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, invalid);
        assert_eq!(instance.names().await, ["Alt"]);
    }

    #[tokio::test]
    async fn trimmed_line_break_and_format_character_are_allowed() {
        let instance = instance().await;
        instance.add("Sopran\n").await;
        instance.add("A\u{200d}lt").await;
        assert_eq!(instance.names().await, ["Sopran", "A\u{200d}lt"]);
    }

    #[tokio::test]
    async fn move_up_and_down() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let (status, list) = instance.shift(ids[2], "up").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(names(&list), ["Soprano", "Tenor", "Alto", "Bass"]);
        let (_, list) = instance.shift(ids[0], "down").await;
        assert_eq!(names(&list), ["Tenor", "Soprano", "Alto", "Bass"]);
        assert_eq!(instance.names().await, names(&list));
    }

    #[tokio::test]
    async fn move_past_either_end() {
        let instance = instance().await;
        let ids = instance.choir().await;
        for (id, direction) in [(ids[0], "up"), (ids[3], "down")] {
            let (status, list) = instance.shift(id, direction).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(names(&list), ["Soprano", "Alto", "Tenor", "Bass"]);
        }
    }

    #[tokio::test]
    async fn move_an_unknown_section() {
        let instance = instance().await;
        let (status, _) = instance.shift(999, "up").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn delete_keeps_the_order() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let (status, _) = instance
            .send("DELETE", &format!("/api/sections/{}", ids[1]), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(instance.names().await, ["Soprano", "Tenor", "Bass"]);
        let (_, list) = instance.shift(ids[2], "up").await;
        assert_eq!(names(&list), ["Tenor", "Soprano", "Bass"]);
        instance.add("Alto").await;
        assert_eq!(instance.names().await, ["Tenor", "Soprano", "Bass", "Alto"]);
    }

    #[tokio::test]
    async fn delete_a_section_with_members() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let (status, anna) = instance
            .send(
                "POST",
                "/api/members",
                &json!({ "firstName": "Anna", "lastName": "Bergmann", "mail": "anna@example.org", "language": "de", "sectionId": alto }),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED);
        let gathering =
            crate::invitations::testing::gathering(&instance.pool, "Rehearsal weekend", 10, 12)
                .await;
        sqlx::query("INSERT INTO invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, '\\x02', true)")
            .bind(gathering)
            .bind(anna["id"].as_i64().unwrap())
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO responses (invitation_id, status, beds, changed_by) SELECT id, 'accepted', 'none', 'member' FROM invitations")
            .execute(&instance.pool)
            .await
            .unwrap();

        let (status, _) = instance
            .send("DELETE", &format!("/api/sections/{alto}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (_, members) = instance.send("GET", "/api/members", &Value::Null).await;
        let stored = members
            .as_array()
            .unwrap()
            .iter()
            .find(|member| member["id"] == anna["id"])
            .unwrap();
        assert_eq!(stored["sectionId"], Value::Null);
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM responses")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(responses, 1);
    }

    #[tokio::test]
    async fn delete_while_another_section_takes_its_members() {
        let instance = Arc::new(instance().await);
        let tenor = instance.add("Tenor").await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", None).await;
        let ben = instance.member("Ben", Some(tenor)).await;
        let (status, _) = instance
            .change(tenor, &json!({ "name": "Tenor", "memberIds": [anna] }))
            .await;
        assert_eq!(status, StatusCode::OK);

        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT id FROM members WHERE id = $1 FOR NO KEY UPDATE")
            .bind(anna)
            .execute(&mut *holder)
            .await
            .unwrap();
        let save = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .change(alto, &json!({ "name": "Alto", "memberIds": [anna, ben] }))
                    .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        let deletion = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .send("DELETE", &format!("/api/sections/{tenor}"), &Value::Null)
                    .await
            }
        });
        until_requests_wait(&instance.pool, 2).await;
        holder.commit().await.unwrap();

        assert_eq!(save.await.unwrap().0, StatusCode::OK);
        assert_eq!(deletion.await.unwrap().0, StatusCode::NO_CONTENT);
        assert_eq!(instance.names().await, ["Alto"]);
        for member in [anna, ben] {
            assert_eq!(instance.section_of(member).await, json!(alto));
        }
    }

    async fn deletion_waiting_for_a_member(
        instance: &Arc<Instance>,
        section: i64,
        member: i64,
    ) -> (
        sqlx::Transaction<'static, sqlx::Postgres>,
        tokio::task::JoinHandle<(StatusCode, Value)>,
    ) {
        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT id FROM members WHERE id = $1 FOR NO KEY UPDATE")
            .bind(member)
            .execute(&mut *holder)
            .await
            .unwrap();
        let deletion = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .send("DELETE", &format!("/api/sections/{section}"), &Value::Null)
                    .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        (holder, deletion)
    }

    #[tokio::test]
    async fn member_changed_into_a_section_under_deletion_is_refused() {
        let instance = Arc::new(instance().await);
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", None).await;
        let (holder, deletion) = deletion_waiting_for_a_member(&instance, alto, anna).await;
        let change = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .send(
                        "PUT",
                        &format!("/api/members/{ben}"),
                        &json!({ "firstName": "Ben", "lastName": "Bergmann", "mail": "Ben@example.org", "language": "de", "active": true, "organizer": false, "sectionId": alto }),
                    )
                    .await
            }
        });
        until_requests_wait(&instance.pool, 2).await;
        holder.commit().await.unwrap();

        assert_eq!(deletion.await.unwrap().0, StatusCode::NO_CONTENT);
        let (status, refused) = change.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "{refused}");
        assert_eq!(
            refused,
            json!({ "errors": [{ "field": "sectionId", "code": "invalid" }] })
        );
        assert_eq!(instance.section_of(ben).await, Value::Null);
    }

    #[tokio::test]
    async fn save_of_a_section_under_deletion_finds_no_section() {
        let instance = Arc::new(instance().await);
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let (holder, deletion) = deletion_waiting_for_a_member(&instance, alto, anna).await;
        let save = tokio::spawn({
            let instance = instance.clone();
            async move {
                instance
                    .change(alto, &json!({ "name": "Alto 1", "memberIds": [anna] }))
                    .await
            }
        });
        until_requests_wait(&instance.pool, 2).await;
        holder.commit().await.unwrap();

        assert_eq!(deletion.await.unwrap().0, StatusCode::NO_CONTENT);
        assert_eq!(save.await.unwrap().0, StatusCode::NOT_FOUND);
        assert_eq!(instance.section_of(anna).await, Value::Null);
    }

    #[tokio::test]
    async fn failed_change_of_members_keeps_name_and_members() {
        let instance = instance().await;
        let alto = instance.add("Alto").await;
        let anna = instance.member("Anna", Some(alto)).await;
        let ben = instance.member("Ben", None).await;
        sqlx::raw_sql(
            "CREATE FUNCTION refuse_leaving() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused'; END $$; CREATE TRIGGER refuse_leaving BEFORE UPDATE ON members FOR EACH ROW WHEN (OLD.section_id IS NOT NULL AND NEW.section_id IS NULL) EXECUTE FUNCTION refuse_leaving();",
        )
        .execute(&instance.pool)
        .await
        .unwrap();

        let (status, _) = instance
            .change(
                alto,
                &json!({ "name": "Alto 1", "memberIds": [ben], "removedMemberIds": [anna] }),
            )
            .await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(instance.names().await, ["Alto"]);
        assert_eq!(instance.section_of(anna).await, json!(alto));
        assert_eq!(instance.section_of(ben).await, Value::Null);
    }

    #[tokio::test]
    async fn delete_an_unknown_section() {
        let instance = instance().await;
        let (status, _) = instance
            .send("DELETE", "/api/sections/999", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn concurrent_moves_leave_distinct_positions() {
        let instance = instance().await;
        let ids = instance.choir().await;
        let moves = [
            (ids[1], Direction::Up),
            (ids[2], Direction::Up),
            (ids[1], Direction::Down),
            (ids[3], Direction::Up),
            (ids[0], Direction::Down),
            (ids[2], Direction::Down),
        ];
        let tasks: Vec<_> = moves
            .into_iter()
            .map(|(id, direction)| {
                let pool = instance.pool.clone();
                tokio::spawn(async move { shift(&pool, id, direction).await })
            })
            .collect();
        for task in tasks {
            assert!(task.await.unwrap().unwrap().is_some());
        }
        let positions: Vec<i32> = sqlx::query_scalar("SELECT position FROM sections")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        let mut distinct = positions.clone();
        distinct.sort_unstable();
        distinct.dedup();
        assert_eq!(distinct.len(), 4);
        let mut names = instance.names().await;
        names.sort();
        assert_eq!(names, ["Alto", "Bass", "Soprano", "Tenor"]);
    }
}
