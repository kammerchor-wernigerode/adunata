use axum::extract::FromRequestParts;
use axum::http::StatusCode;
use axum::http::request::Parts;

pub struct LinkSecret(pub String);

impl<S: Sync> FromRequestParts<S> for LinkSecret {
    type Rejection = StatusCode;

    fn from_request_parts(
        parts: &mut Parts,
        _: &S,
    ) -> impl Future<Output = Result<Self, Self::Rejection>> + Send {
        let secret = web::bearer_secret(&parts.headers).map(|secret| Self(secret.to_owned()));
        std::future::ready(secret.ok_or(StatusCode::NOT_FOUND))
    }
}
