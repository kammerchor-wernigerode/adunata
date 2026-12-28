mod check;
mod cookie;
mod export;
mod limiter;
mod member_events;
mod members;
mod organizers;
mod origin;
mod record_store;
mod role_store;
mod session_store;
mod sign_in;
mod sign_in_link_store;
mod sign_in_mail;
mod wiring;

pub use check::{SignedIn, check, failed};
pub use export::ExportedOrganizer;
pub use limiter::SignInLimiter;
pub use member_events::{LAST_ORGANIZER, RosterEvents, SignInMailWithdrawal};
pub use members::RosterMembers;
pub use origin::with_origin_check;
pub use sign_in::{SignInRequest, SignedInOrganizer};
pub use sign_in_mail::{SignInMails, WaitingSignInMails};
pub use wiring::{Texts, Wiring};

use utoipa_axum::router::OpenApiRouter;

#[must_use]
pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    sign_in::sign_in_router().merge(organizers::router())
}

#[derive(Clone, Copy, Default)]
pub struct Tables;
