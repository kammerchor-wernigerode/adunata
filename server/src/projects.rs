use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::validation::{ErrorCode, FieldError, field_error, invalid, is_unique_violation};

const MAX_NAME_LENGTH: usize = 100;
const MAX_DESCRIPTION_LENGTH: usize = 2000;
const COLUMNS: &str = "id, name, description";
/// How often a write runs again when the name it collided with is gone by the time the conflict is looked up.
const ATTEMPTS: usize = 3;

/// A collection of gatherings with a name and a description.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
}

/// What an organizer enters for a project.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ProjectChange {
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(create_project))
        .routes(routes!(get_project, change_project, delete_project))
}

#[utoipa::path(
    post,
    path = "/api/projects",
    request_body = ProjectChange,
    responses(
        (status = 201, description = "Project created", body = Project),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "Project invalid", body = crate::validation::ValidationErrors),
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
            Ok(stored) => return (StatusCode::CREATED, Json(stored)).into_response(),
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
    let query = format!("SELECT {COLUMNS} FROM projects WHERE id = $1");
    let found: Result<Option<Project>, sqlx::Error> = sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(id)
        .fetch_optional(&state.pool)
        .await;
    match found {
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
        (status = 422, description = "Project invalid", body = crate::validation::ValidationErrors),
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

async fn insert(pool: &PgPool, project: &ProjectChange) -> Result<Project, sqlx::Error> {
    let query =
        format!("INSERT INTO projects (name, description) VALUES ($1, $2) RETURNING {COLUMNS}");
    sqlx::query_as(sqlx::AssertSqlSafe(query))
        .bind(project.name.trim())
        .bind(stored_description(project))
        .fetch_one(pool)
        .await
}

async fn update(
    pool: &PgPool,
    id: i64,
    change: &ProjectChange,
) -> Result<Option<Project>, sqlx::Error> {
    let query = format!(
        "UPDATE projects SET name = $2, description = $3 WHERE id = $1 RETURNING {COLUMNS}"
    );
    sqlx::query_as(sqlx::AssertSqlSafe(query))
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
    let length = project.name.trim().chars().count();
    if length == 0 {
        errors.push(field_error("name", ErrorCode::Required));
    } else if length > MAX_NAME_LENGTH {
        errors.push(field_error("name", ErrorCode::TooLong));
    } else if project.name.contains('\0') {
        errors.push(field_error("name", ErrorCode::Invalid));
    }
    match stored_description(project) {
        Some(description) if description.chars().count() > MAX_DESCRIPTION_LENGTH => {
            errors.push(field_error("description", ErrorCode::TooLong));
        }
        Some(description) if description.contains('\0') => {
            errors.push(field_error("description", ErrorCode::Invalid));
        }
        _ => {}
    }
    errors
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
    use crate::database::testing::{FreshDatabase, fresh_database};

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
            ("GET", format!("/api/projects/{id}")),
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
            json!({ "id": id, "name": "Weihnachtsoratorium", "description": "Bach, BWV 248" })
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
            json!({ "id": id, "name": "Passion", "description": null })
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
                json!({ "name": "Passion", "description": "a\u{0}b" }),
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
}
