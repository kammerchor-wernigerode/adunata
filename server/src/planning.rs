use axum::http::request::Parts;
use axum::response::Response;
use participation_adapters::PlanningEvents;
use planning_adapters::{OrganizerCheck, Wiring};
use planning_application::{Clock, OrganizerProof, TimeZones, ZoneAtTime};
use time::{Date, PrimitiveDateTime};

use crate::api::AppState;
use crate::participation::{Suppliers, SystemInstance};
use crate::time_zones::BundledTimeZones;

#[derive(Clone, Copy)]
pub struct Today(Date);

impl Clock for Today {
    fn today(&self) -> Date {
        self.0
    }
}

impl TimeZones for Today {
    fn at(&self, zone: &str, time: PrimitiveDateTime) -> Option<ZoneAtTime> {
        BundledTimeZones.at(zone, time)
    }
}

impl Wiring for AppState {
    type Transactions = roster_adapters::Database;
    type Clock = Today;
    type Events = PlanningEvents<Suppliers, SystemInstance>;

    fn transactions(&self) -> roster_adapters::Database {
        roster_adapters::Database::new(self.pool.clone())
    }

    fn clock(&self) -> Today {
        Today(self.time_zone.today())
    }

    fn events(&self, clock: &Today) -> Self::Events {
        self.participation().planning_events_on(clock.today())
    }
}

impl OrganizerCheck for AppState {
    async fn organizer(&self, parts: &mut Parts) -> Result<OrganizerProof, Response> {
        access_adapters::check(parts, self)
            .await
            .map(|_| OrganizerProof::issued_by_access())
    }
}
