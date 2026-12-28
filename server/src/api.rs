use access_adapters::SignInLimiter;
use axum::Router;
use axum::extract::FromRef;
use axum::middleware::{from_fn, from_fn_with_state};
use sqlx::PgPool;
use utoipa::OpenApi;
use utoipa::openapi::OpenApi as Document;
use utoipa_axum::router::OpenApiRouter;

use crate::configuration::{InstanceTimeZone, Network, PublicUrl};
use crate::participation::Settings;
use crate::settings::CurrentSettings;
use crate::{
    actions, health, legal, localization, member_export, serving, settings, unreadable_requests,
};

#[derive(Clone)]
pub struct AppState {
    pub pool: PgPool,
    pub public_url: PublicUrl,
    pub current: CurrentSettings,
    pub trusted_proxies: Vec<Network>,
    pub sign_in_limiter: SignInLimiter,
    pub time_zone: InstanceTimeZone,
    pub local_mode: bool,
}

impl FromRef<AppState> for roster_adapters::Database {
    fn from_ref(state: &AppState) -> Self {
        Self::new(state.pool.clone())
    }
}

impl AppState {
    pub fn participation(&self) -> Settings {
        Settings::new(
            self.time_zone.clone(),
            self.public_url.clone(),
            self.current.last(),
        )
    }
}

#[derive(OpenApi)]
#[openapi(info(title = "Adunata"))]
struct ApiDoc;

fn routes_without_settings() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .merge(health::router())
        .merge(localization::router())
}

fn routes_with_settings() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .merge(legal::router())
        .merge(settings::router())
        .merge(access_adapters::router())
        .merge(planning_adapters::router())
        .merge(participation_adapters::router())
        .merge(roster_adapters::router())
        .merge(member_export::router())
}

fn routes() -> OpenApiRouter<AppState> {
    OpenApiRouter::with_openapi(ApiDoc::openapi())
        .merge(routes_without_settings())
        .merge(routes_with_settings())
}

pub fn router(state: AppState) -> Router {
    let public_url = state.public_url.clone();
    let with_settings = routes_with_settings()
        .split_for_parts()
        .0
        .route_layer(from_fn_with_state(state.clone(), settings::refresh));
    let api = routes_without_settings()
        .split_for_parts()
        .0
        .merge(with_settings)
        .layer(from_fn(actions::log_action))
        .layer(from_fn(unreadable_requests::answer_without_text))
        .with_state(state);
    serving::without_caching(access_adapters::with_origin_check(api, public_url.origin()))
}

pub fn document() -> Document {
    routes().split_for_parts().1
}

#[cfg(test)]
pub mod testing {
    use sqlx::PgPool;
    use time::{Date, Duration};

    use super::AppState;
    use crate::configuration::{GivenSettings, InstanceTimeZone, LegalLinks, Network, PublicUrl};
    use crate::participation::Settings;
    use crate::settings::testing::current;
    use access_adapters::SignInLimiter;

    pub const PUBLIC_URL: &str = "https://adunata.example.org";

    pub fn state(pool: PgPool) -> AppState {
        AppState {
            pool,
            public_url: PublicUrl::parse(PUBLIC_URL).expect("test URL must be valid"),
            current: current(GivenSettings::default(), &[]),
            trusted_proxies: vec![Network::parse("127.0.0.1/32").expect("loopback is a network")],
            sign_in_limiter: SignInLimiter::default(),
            time_zone: time_zone(),
            local_mode: false,
        }
    }

    pub fn settings() -> Settings {
        settings_at(PUBLIC_URL)
    }

    pub fn settings_at(public_url: &str) -> Settings {
        Settings {
            time_zone: time_zone(),
            public_url: PublicUrl::parse(public_url).expect("test URL must be valid"),
            legal_links: LegalLinks::default(),
            contact_mail: None,
            ensemble_name: None,
        }
    }

    pub fn time_zone() -> InstanceTimeZone {
        InstanceTimeZone::parse("Europe/Berlin").expect("Berlin is a known time zone")
    }

    pub fn day(offset: i32) -> Date {
        time_zone().today() + Duration::days(offset.into())
    }
}

#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::{Method, Request, StatusCode, header};
    use participation_application::{Beds, Car, Response, ResponseProposal, ResponseStatus};
    use planning_application::{
        GatheringDescription, Places, ProjectDescription, ProjectName, Title,
    };
    use regex::Regex;
    use roster_application::{PersonName, SectionName};
    use serde_json::{Value, json};
    use time::macros::date;
    use tower::ServiceExt;
    use utoipa_axum::routes;

    use super::*;

    /// Operations that answer without an organizer session: health, catalogs, the links every page shows, sign-in and sign-out and the routes behind an invitation link and a link to a project.
    const PUBLIC: [&str; 12] = [
        "GET /api/health",
        "GET /api/catalogs/{locale}",
        "GET /api/legal-links",
        "POST /api/sign-in-requests",
        "POST /api/sessions",
        "DELETE /api/session",
        "GET /api/invitation",
        "GET /api/invitation/calendar",
        "PUT /api/invitation/response",
        "GET /api/project",
        "GET /api/project/gatherings/{id}/calendar",
        "PUT /api/project/gatherings/{id}/response",
    ];

    fn with_example_parameters(path: &str) -> String {
        path.split('/')
            .map(|segment| {
                if segment.starts_with('{') {
                    "1"
                } else {
                    segment
                }
            })
            .collect::<Vec<_>>()
            .join("/")
    }

    /// Calls every operation of the document without a session and returns those that do not answer with status 401 and are not public.
    async fn unprotected(operations: OpenApiRouter<AppState>) -> Vec<String> {
        let (router, document) = operations.split_for_parts();
        let pool = PgPool::connect_lazy("postgres://localhost").unwrap();
        let app = router.with_state(testing::state(pool));
        let mut found = Vec::new();
        for (path, item) in &document.paths.paths {
            let verbs = [
                (Method::GET, &item.get),
                (Method::PUT, &item.put),
                (Method::POST, &item.post),
                (Method::DELETE, &item.delete),
                (Method::PATCH, &item.patch),
            ];
            for (verb, _) in verbs
                .into_iter()
                .filter(|(_, operation)| operation.is_some())
            {
                let name = format!("{verb} {path}");
                if PUBLIC.contains(&name.as_str()) {
                    continue;
                }
                let uri = with_example_parameters(path);
                let request = Request::builder()
                    .method(verb)
                    .uri(uri)
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from("{}"))
                    .unwrap();
                let status = app.clone().oneshot(request).await.unwrap().status();
                if status != StatusCode::UNAUTHORIZED {
                    found.push(format!("{name} answered {status}"));
                }
            }
        }
        found
    }

    #[tokio::test]
    async fn every_organizer_operation_requires_a_session() {
        assert_eq!(unprotected(routes()).await, Vec::<String>::new());
    }

    #[test]
    fn the_client_holds_the_current_document() {
        let path = std::env::var("ADUNATA_OPENAPI_DOCUMENT")
            .unwrap_or_else(|_| "../client/openapi.json".to_owned());
        let committed = std::fs::read_to_string(&path).expect("OpenAPI document must be readable");
        let current = document()
            .to_pretty_json()
            .expect("OpenAPI document must serialize")
            + "\n";
        let first_difference = committed
            .lines()
            .zip(current.lines())
            .position(|(found, expected)| found != expected)
            .unwrap_or(committed.lines().count().min(current.lines().count()))
            + 1;
        assert!(
            committed == current,
            "{path} differs from the server from line {first_difference} on. Run in server/: cargo run -- openapi > ../client/openapi.json"
        );
    }

    #[test]
    fn contexts_that_name_a_schema_alike_describe_it_alike() {
        let schemas = |router: OpenApiRouter<AppState>| {
            let components = router.split_for_parts().1.components;
            components.map(|known| known.schemas).unwrap_or_default()
        };
        let others = [
            schemas(planning_adapters::router()),
            schemas(roster_adapters::router()),
        ];
        let mut shared = Vec::new();
        for (name, schema) in schemas(participation_adapters::router()) {
            for other in others.iter().filter_map(|known| known.get(&name)) {
                assert_eq!(
                    serde_json::to_value(&schema).unwrap(),
                    serde_json::to_value(other).unwrap(),
                    "{name}"
                );
                shared.push(name.clone());
            }
        }
        for name in ["Gathering", "GatheringProject", "Project", "Section"] {
            assert!(shared.iter().any(|known| known == name), "{name}");
        }
    }

    #[utoipa::path(post, path = "/api/forgotten", responses((status = 204, description = "Changes data without asking who")))]
    async fn forgotten() -> StatusCode {
        StatusCode::NO_CONTENT
    }

    #[tokio::test]
    async fn a_route_without_the_extractor_is_found() {
        let routes = routes().merge(OpenApiRouter::new().routes(routes!(forgotten)));
        assert_eq!(
            unprotected(routes).await,
            vec!["POST /api/forgotten answered 204 No Content".to_owned()]
        );
    }

    fn property(schema: &str, name: &str) -> Value {
        let document = serde_json::to_value(document()).unwrap();
        document["components"]["schemas"][schema]["properties"][name].clone()
    }

    fn comment(value: &str) -> bool {
        let day = date!(2027 - 03 - 14);
        let proposal = ResponseProposal {
            status: ResponseStatus::Declined,
            arrival: None,
            departure: None,
            beds: None,
            bed_count: None,
            car: None,
            free_seats: None,
            comment: Some(value.to_owned()),
        };
        Response::new(&proposal, day, day).is_ok()
    }

    #[test]
    fn ranges_of_the_document_are_those_of_the_domain() {
        for (name, minimum, maximum) in [
            ("bedCount", Beds::MIN_COUNT, Beds::MAX_COUNT),
            ("freeSeats", Car::MIN_FREE_SEATS, Car::MAX_FREE_SEATS),
        ] {
            let range = property("ResponseValues", name);
            assert_eq!(range["minimum"], json!(minimum), "{name}");
            assert_eq!(range["maximum"], json!(maximum), "{name}");
        }
    }

    #[test]
    fn patterns_of_the_document_refuse_the_control_characters_that_the_domains_refuse() {
        type Accepts = fn(&str) -> bool;
        let place = property("GatheringInput", "places")["items"].clone();
        let texts: [(&str, Value, Accepts); 9] = [
            ("title", property("GatheringInput", "title"), |text| {
                Title::new(text).is_ok()
            }),
            ("place", place, |text| {
                Places::new(&[text.to_owned()]).is_ok()
            }),
            (
                "gathering description",
                property("GatheringInput", "description"),
                |text| GatheringDescription::new(text).is_ok(),
            ),
            ("project", property("ProjectChange", "name"), |text| {
                ProjectName::new(text).is_ok()
            }),
            (
                "project description",
                property("ProjectChange", "description"),
                |text| ProjectDescription::new(text).is_ok(),
            ),
            ("first name", property("NewMember", "firstName"), |text| {
                PersonName::new(text).is_ok()
            }),
            ("last name", property("MemberChange", "lastName"), |text| {
                PersonName::new(text).is_ok()
            }),
            ("section", property("SectionChange", "name"), |text| {
                SectionName::new(text).is_ok()
            }),
            ("comment", property("ResponseValues", "comment"), comment),
        ];
        for (name, schema, accepts) in texts {
            let pattern = Regex::new(schema["pattern"].as_str().unwrap()).unwrap();
            for character in '\0'..='\u{a0}' {
                let text = format!("a{character}b");
                if character != ',' {
                    assert_eq!(pattern.is_match(&text), accepts(&text), "{name} {text:?}");
                }
            }
        }
    }
}
