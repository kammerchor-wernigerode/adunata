mod answers;
mod calendar_file;
mod change_letter;
mod change_store;
mod contexts;
mod deletion;
mod export;
mod gathering_head;
mod identifiers;
mod invitation_letter;
mod invitation_store;
mod invitations;
mod joins;
mod letters;
mod line_up_store;
mod line_ups;
mod lists;
mod members;
mod messages;
mod organizer;
mod overview;
mod overview_file;
mod personal_link;
mod planning_events;
mod project_letter;
mod record_store;
mod representation;
mod roster_events;
mod schedule;
mod shortlists;
mod snapshot;
mod texts;
mod wiring;

pub use calendar_file::calendar_with;
pub use contexts::Contexts;
pub use export::ExportedParticipation;
pub use letters::Letters;
pub use organizer::{Organizer, OrganizerCheck};
pub use overview_file::csv;
pub use planning_events::PlanningEvents;
pub use roster_events::RosterEvents;
pub use snapshot::Snapshots;
pub use texts::{Probable, TextValue, Texts, TimesForm};
pub use wiring::Wiring;

use utoipa_axum::router::OpenApiRouter;

#[must_use]
pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    lists::router()
        .merge(joins::router())
        .merge(invitations::router())
        .merge(answers::router())
        .merge(overview::router())
        .merge(line_ups::router())
        .merge(shortlists::router())
}

#[derive(Clone, Copy, Default)]
pub struct Tables;
