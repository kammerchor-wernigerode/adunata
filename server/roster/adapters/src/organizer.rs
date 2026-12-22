use axum::extract::FromRequestParts;
use axum::http::StatusCode;
use axum::http::request::Parts;
use roster_application::OrganizerProof;

pub trait OrganizerCheck: Send + Sync {
    fn organizer(
        &self,
        parts: &mut Parts,
    ) -> impl Future<Output = Result<OrganizerProof, StatusCode>> + Send;
}

pub struct Organizer(pub OrganizerProof);

impl<S: OrganizerCheck> FromRequestParts<S> for Organizer {
    type Rejection = StatusCode;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        state.organizer(parts).await.map(Organizer)
    }
}
