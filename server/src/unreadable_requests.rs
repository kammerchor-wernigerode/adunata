use axum::Json;
use axum::extract::Request;
use axum::http::header;
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use web::ValidationErrors;

pub async fn answer_without_text(request: Request, next: Next) -> Response {
    let response = next.run(request).await;
    let status = response.status();
    if status.is_client_error() && is_plain_text(&response) {
        (status, Json(ValidationErrors { errors: vec![] })).into_response()
    } else {
        response
    }
}

fn is_plain_text(response: &Response) -> bool {
    response
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.starts_with("text/plain"))
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use crate::api;
    use crate::line_ups::testing::{Instance, instance};

    async fn post(instance: &Instance, path: &str, body: &str) -> (StatusCode, String, Value) {
        let request = Request::post(path)
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::COOKIE, &instance.cookie)
            .body(Body::from(body.to_owned()))
            .unwrap();
        let response = api::router(api::testing::state(instance.pool.clone()))
            .oneshot(request)
            .await
            .unwrap();
        let status = response.status();
        let content_type = response.headers()[header::CONTENT_TYPE]
            .to_str()
            .unwrap()
            .to_owned();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let answer = serde_json::from_slice(&bytes).expect("answer must be JSON");
        (status, content_type, answer)
    }

    #[tokio::test]
    async fn a_body_the_api_cannot_read_keeps_its_status_and_names_no_detail() {
        let instance = instance().await;
        let empty = json!({ "errors": [] });
        let json_type = "application/json".to_owned();
        assert_eq!(
            post(&instance, "/api/gatherings", r#"{"title":1}"#).await,
            (
                StatusCode::UNPROCESSABLE_ENTITY,
                json_type.clone(),
                empty.clone()
            )
        );
        assert_eq!(
            post(&instance, "/api/projects", "{").await,
            (StatusCode::BAD_REQUEST, json_type, empty)
        );
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM planning.gatherings")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn a_refusal_by_a_rule_keeps_its_errors() {
        let instance = instance().await;
        let (status, _, answer) = post(&instance, "/api/projects", r#"{"name":""}"#).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            answer,
            json!({ "errors": [{ "field": "name", "code": "required" }] })
        );
    }
}
