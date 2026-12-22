use axum::Router;
use axum::extract::{Request, State};
use axum::http::{Method, StatusCode, header};
use axum::middleware::{Next, from_fn_with_state};
use axum::response::{IntoResponse, Response};

pub fn with_origin_check(api: Router, origin: String) -> Router {
    api.layer(from_fn_with_state(origin, check_origin))
}

async fn check_origin(State(origin): State<String>, request: Request, next: Next) -> Response {
    let safe = matches!(*request.method(), Method::GET | Method::HEAD);
    let foreign = request
        .headers()
        .get(header::ORIGIN)
        .is_some_and(|sent| sent.as_bytes() != origin.as_bytes());
    if !safe && foreign {
        return StatusCode::FORBIDDEN.into_response();
    }
    next.run(request).await
}
