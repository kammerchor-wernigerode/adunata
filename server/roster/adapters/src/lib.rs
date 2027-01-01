mod export;
mod member_routes;
mod member_store;
mod members;
mod organizer;
mod postgres;
mod section_store;
mod sections;
mod sheet_music;

pub use export::ExportedMember;
pub use member_routes::{Member, MemberChange, MemberPorts, NewMember};
pub use members::{MemberInput, applicant, mail_address, member_details, refusal_code};
pub use organizer::{Organizer, OrganizerCheck};
pub use postgres::{Database, Tables};
pub use sections::{Section, SectionChange};

use axum::extract::FromRef;
use utoipa_axum::router::OpenApiRouter;

#[must_use]
pub fn router<S>() -> OpenApiRouter<S>
where
    S: MemberPorts,
    Database: FromRef<S>,
{
    member_routes::router().merge(sections::section_router())
}
