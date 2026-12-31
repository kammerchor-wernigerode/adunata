mod day_or_time;
mod gathering_store;
mod gatherings;
#[cfg(test)]
mod integration;
mod organizer;
mod project_store;
mod projects;
mod wiring;

pub use day_or_time::DayOrTimeInput;
pub use gatherings::{Gathering, GatheringInput, GatheringProject, field_errors};
pub use organizer::{Organizer, OrganizerCheck};
pub use projects::{Project, ProjectChange};
pub use wiring::Wiring;

use utoipa_axum::router::OpenApiRouter;

#[must_use]
pub fn router<S: Wiring>() -> OpenApiRouter<S> {
    gatherings::router().merge(projects::router())
}

#[derive(Clone, Copy, Default)]
pub struct Tables;
