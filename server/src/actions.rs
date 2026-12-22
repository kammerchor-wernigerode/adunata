use axum::Json;
use axum::extract::Request;
use axum::http::StatusCode;
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use use_case::Failure;
use web::UseCase;

use crate::secret;

const ERROR_ID_LENGTH: usize = 16;

pub async fn log_action(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    let use_case = response
        .extensions_mut()
        .remove::<UseCase>()
        .map(|UseCase(name)| name);
    let Some(failure) = response.extensions_mut().remove::<Failure>() else {
        if let Some(use_case) = use_case {
            tracing::info!(
                use_case,
                status = response.status().as_u16(),
                "action finished"
            );
        }
        return response;
    };
    let error_id = log_failure(use_case, &failure);
    if response.status() == StatusCode::INTERNAL_SERVER_ERROR {
        (StatusCode::INTERNAL_SERVER_ERROR, Json(error_id)).into_response()
    } else {
        response
    }
}

fn log_failure(use_case: Option<&str>, failure: &Failure) -> String {
    let error_id = secret::try_generate().map_or_else(
        |_| "unavailable".to_owned(),
        |secret| secret[..ERROR_ID_LENGTH].to_owned(),
    );
    if let Some(database) = failure
        .cause::<sqlx::Error>()
        .and_then(sqlx::Error::as_database_error)
    {
        tracing::error!(
            error_id,
            use_case,
            code = database.code().as_deref(),
            constraint = database.constraint(),
            "action failed in the database"
        );
    } else {
        tracing::error!(error_id, use_case, cause = %failure, "action failed");
    }
    error_id
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::Request;
    use axum::middleware::from_fn;
    use axum::routing::get;
    use axum::{Extension, Router};
    use tower::ServiceExt;

    use super::*;
    use crate::test_logs::logged_while;

    async fn answer_of(status: StatusCode) -> (StatusCode, String, Vec<serde_json::Value>) {
        let failing = move || async move {
            let failure = Failure::new(std::io::Error::other("out of order"));
            web::action(
                "try something",
                (status, Extension(failure), "own body").into_response(),
            )
        };
        let app = Router::new()
            .route("/", get(failing))
            .layer(from_fn(log_action));
        let request = Request::get("/").body(Body::empty()).unwrap();
        let (response, records) = logged_while(app.oneshot(request)).await;
        let response = response.unwrap();
        let status = response.status();
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (status, String::from_utf8(body.to_vec()).unwrap(), records)
    }

    #[tokio::test]
    async fn an_answer_with_another_status_than_500_stays_and_its_error_is_logged() {
        let (status, body, records) = answer_of(StatusCode::ACCEPTED).await;
        assert_eq!((status, body.as_str()), (StatusCode::ACCEPTED, "own body"));
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "try something");
        assert_eq!(records[0]["fields"]["error_id"].as_str().unwrap().len(), 16);
    }

    #[tokio::test]
    async fn an_answer_with_status_500_holds_only_the_identifier() {
        let (status, body, records) = answer_of(StatusCode::INTERNAL_SERVER_ERROR).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(
            records[0]["fields"]["error_id"],
            serde_json::from_str::<serde_json::Value>(&body).unwrap()
        );
    }
}
