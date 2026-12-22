use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use axum::response::Response;
use participation_application::OrganizerProof;

pub trait OrganizerCheck: Send + Sync {
    fn organizer(
        &self,
        parts: &mut Parts,
    ) -> impl Future<Output = Result<OrganizerProof, Response>> + Send;
}

pub struct Organizer(pub OrganizerProof);

impl<S: OrganizerCheck> FromRequestParts<S> for Organizer {
    type Rejection = Response;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        state.organizer(parts).await.map(Organizer)
    }
}
