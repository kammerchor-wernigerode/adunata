use std::collections::{BTreeMap, BTreeSet};
use std::fmt;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, PoisonError};

use access_adapters::{SignedIn, failed};
use axum::Json;
use axum::extract::{Request, State};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sqlx::{PgConnection, PgPool};
use use_case::Failure;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;
use web::{ErrorCode, FieldError, action, field_error, invalid};

use crate::api::AppState;
use crate::configuration::{
    CHANGEABLE, Changeable, GivenSettings, Origin, Problem, StoredSettings, checked, default_of,
    max_length_of,
};
use crate::database;

const SHOWN_SETTINGS_OF_THE_START: [&str; 8] = [
    "http.public-url",
    "localization.time-zone",
    "mail.sender",
    "mail.retry-hours",
    "smtp.host",
    "smtp.port",
    "smtp.encryption",
    "smtp.username",
];

pub type Changes = BTreeMap<String, Option<String>>;

#[derive(Debug)]
pub enum Unusable {
    Unreadable(sqlx::Error),
    Invalid(Vec<String>),
}

impl Unusable {
    pub fn exit_status(&self) -> i32 {
        match self {
            Self::Unreadable(error) => database::exit_status(error),
            Self::Invalid(_) => database::DATA_ERROR,
        }
    }

    pub fn log(&self) {
        tracing::error!(cause = %self, "settings in the database are unusable");
    }
}

fn invalid_values(problems: &[Problem]) -> Unusable {
    Unusable::Invalid(problems.iter().map(ToString::to_string).collect())
}

impl fmt::Display for Unusable {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Unreadable(error) => write!(formatter, "they cannot be read: {error}"),
            Self::Invalid(problems) => formatter.write_str(&problems.join(", ")),
        }
    }
}

#[derive(Clone)]
struct Known {
    number: u64,
    stored: StoredSettings,
    changeable: Changeable,
}

#[derive(Clone)]
pub struct CurrentSettings {
    given: GivenSettings,
    started_reads: Arc<AtomicU64>,
    known: Arc<Mutex<Known>>,
}

impl CurrentSettings {
    pub async fn read_first(pool: &PgPool, given: GivenSettings) -> Result<Self, Unusable> {
        let stored = read(pool).await.map_err(Unusable::Unreadable)?;
        Self::new(given, stored)
    }

    fn new(given: GivenSettings, stored: StoredSettings) -> Result<Self, Unusable> {
        let changeable = given
            .changeable(&stored)
            .map_err(|problems| invalid_values(&problems))?;
        Ok(Self {
            given,
            started_reads: Arc::default(),
            known: Arc::new(Mutex::new(Known {
                number: 0,
                stored,
                changeable,
            })),
        })
    }

    pub fn last(&self) -> Changeable {
        self.known().changeable
    }

    pub async fn refresh(&self, pool: &PgPool) -> Result<Changeable, Unusable> {
        self.refresh_as(self.start_read(), pool).await
    }

    async fn refresh_as(&self, number: u64, pool: &PgPool) -> Result<Changeable, Unusable> {
        let stored = read(pool).await.map_err(Unusable::Unreadable)?;
        let read = self.given.changeable(&stored);
        self.keep(number, stored);
        read.map_err(|problems| invalid_values(&problems))
    }

    async fn refresh_after_change(&self, pool: &PgPool, committed: StoredSettings) {
        let number = self.start_read();
        if let Err(unusable) = self.refresh_as(number, pool).await {
            unusable.log();
            if let Unusable::Unreadable(_) = unusable {
                self.keep(number, committed);
            }
        }
    }

    fn start_read(&self) -> u64 {
        self.started_reads.fetch_add(1, Ordering::SeqCst) + 1
    }

    fn keep(&self, number: u64, stored: StoredSettings) {
        let mut known = self.known.lock().unwrap_or_else(PoisonError::into_inner);
        if number <= known.number {
            return;
        }
        let stored = stored.with_last_values_for_invalid_ones(&known.stored);
        if let Ok(changeable) = self.given.changeable(&stored) {
            *known = Known {
                number,
                stored,
                changeable,
            };
        }
    }

    fn known(&self) -> Known {
        self.known
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
    }
}

pub async fn read(executor: impl sqlx::PgExecutor<'_>) -> Result<StoredSettings, sqlx::Error> {
    sqlx::query_as("SELECT name, value FROM configuration.settings")
        .fetch_all(executor)
        .await
        .map(StoredSettings::new)
}

pub async fn store(connection: &mut PgConnection, changes: &Changes) -> Result<(), sqlx::Error> {
    for (key, value) in changes {
        let statement = match value {
            Some(value) => sqlx::query("INSERT INTO configuration.settings (name, value) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET value = excluded.value")
                .bind(key)
                .bind(value),
            None => sqlx::query("DELETE FROM configuration.settings WHERE name = $1").bind(key),
        };
        statement.execute(&mut *connection).await?;
    }
    Ok(())
}

pub async fn refresh(State(state): State<AppState>, request: Request, next: Next) -> Response {
    if let Err(unusable) = state.current.refresh(&state.pool).await {
        unusable.log();
    }
    next.run(request).await
}

/// Where the value of a setting comes from. `operator` stands for the environment and the configuration file, which lock a setting.
#[derive(Clone, Copy, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
enum SettingSource {
    Operator,
    Database,
    Default,
}

impl From<Origin> for SettingSource {
    fn from(origin: Origin) -> Self {
        match origin {
            Origin::Environment
            | Origin::ConfigurationFile
            | Origin::LocalSettingsFile
            | Origin::SharedSettingsFile => Self::Operator,
            Origin::Database => Self::Database,
            Origin::Default => Self::Default,
        }
    }
}

#[derive(Debug, Serialize, ToSchema)]
struct Setting {
    /// Table and key of the setting, such as `ensemble.name`.
    key: String,
    /// The value that applies. Missing when no source sets one and the setting has no default.
    #[serde(skip_serializing_if = "Option::is_none")]
    value: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    default: Option<String>,
    source: SettingSource,
}

#[derive(Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
struct InstanceSettings {
    settings: Vec<Setting>,
    /// Whether the operator set a password for the mail server.
    mail_password_set: bool,
}

#[derive(Debug, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
struct SettingChange {
    /// Table and key of a setting that can change while Adunata runs.
    key: String,
    /// The new value. A missing or empty value removes the setting from the database.
    value: Option<String>,
    /// Whether the organizer confirmed that this change deletes data earlier. Without it a shorter retention period is refused with the code `unconfirmed`.
    #[serde(default)]
    confirms_earlier_deletion: bool,
}

#[derive(Debug, Deserialize, ToSchema)]
struct SettingChanges {
    changes: Vec<SettingChange>,
}

fn shown(given: &GivenSettings, stored: &StoredSettings) -> InstanceSettings {
    let settings = CHANGEABLE
        .into_iter()
        .chain(SHOWN_SETTINGS_OF_THE_START)
        .map(|key| {
            let applying = given.applying(key, stored);
            Setting {
                key: key.to_owned(),
                value: applying.value,
                default: default_of(key).map(str::to_owned),
                source: applying.origin.into(),
            }
        })
        .collect();
    InstanceSettings {
        settings,
        mail_password_set: given.has_mail_password(),
    }
}

fn accepted(
    given: &GivenSettings,
    changes: Vec<SettingChange>,
) -> Result<Changes, Vec<FieldError>> {
    let mut accepted = Changes::new();
    let mut errors = Vec::new();
    for SettingChange { key, value, .. } in changes {
        match accepted_value(given, &key, &value.unwrap_or_default()) {
            Ok(value) => {
                accepted.insert(key, value);
            }
            Err(code) => errors.push(field_error(&key, code)),
        }
    }
    if errors.is_empty() {
        Ok(accepted)
    } else {
        Err(errors)
    }
}

fn accepted_value(
    given: &GivenSettings,
    key: &str,
    value: &str,
) -> Result<Option<String>, ErrorCode> {
    if !CHANGEABLE.contains(&key) {
        return Err(ErrorCode::Invalid);
    }
    if given.locks(key) {
        return Err(ErrorCode::Locked);
    }
    checked(key, value).map_err(|_| {
        if max_length_of(key).is_some_and(|limit| value.trim().chars().count() > limit) {
            ErrorCode::TooLong
        } else {
            ErrorCode::Invalid
        }
    })
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new().routes(routes!(read_settings, change_settings))
}

#[utoipa::path(
    get,
    path = "/api/settings",
    responses(
        (status = 200, description = "The settings that can change while Adunata runs and those of the start that organizers may see", body = InstanceSettings),
        (status = 401, description = "No valid organizer session"),
    )
)]
async fn read_settings(_: SignedIn, State(state): State<AppState>) -> Response {
    let settings = shown(&state.current.given, &state.current.known().stored);
    action("read the settings", Json(settings).into_response())
}

#[utoipa::path(
    patch,
    path = "/api/settings",
    request_body = SettingChanges,
    responses(
        (status = 200, description = "All changes stored, settings that no change names stay as they are", body = InstanceSettings),
        (status = 401, description = "No valid organizer session"),
        (status = 422, description = "A setting locked by the operator, a value refused or a shorter retention period not confirmed, nothing stored", body = web::ValidationErrors),
    )
)]
async fn change_settings(
    _: SignedIn,
    State(state): State<AppState>,
    Json(change): Json<SettingChanges>,
) -> Response {
    let given = &state.current.given;
    let confirmed = confirmed_periods(&change.changes);
    let response = match accepted(given, change.changes) {
        Ok(changes) => match store_all(&state.current, &state.pool, &changes, &confirmed).await {
            Ok(Ok(stored)) => {
                state
                    .current
                    .refresh_after_change(&state.pool, stored.clone())
                    .await;
                let used = stored.with_last_values_for_invalid_ones(&state.current.known().stored);
                Json(shown(given, &used)).into_response()
            }
            Ok(Err(unconfirmed)) => invalid(unconfirmed),
            Err(error) => failed(Failure::new(error)),
        },
        Err(errors) => invalid(errors),
    };
    action("change the settings", response)
}

fn confirmed_periods(changes: &[SettingChange]) -> BTreeSet<String> {
    changes
        .iter()
        .filter(|change| change.confirms_earlier_deletion)
        .map(|change| change.key.clone())
        .collect()
}

async fn store_all(
    current: &CurrentSettings,
    pool: &PgPool,
    changes: &Changes,
    confirmed: &BTreeSet<String>,
) -> Result<Result<StoredSettings, Vec<FieldError>>, sqlx::Error> {
    let mut transaction = pool.begin().await?;
    sqlx::query("LOCK TABLE configuration.settings IN SHARE ROW EXCLUSIVE MODE")
        .execute(&mut *transaction)
        .await?;
    let last = current.known().stored;
    let before = read(&mut *transaction).await?;
    store(&mut transaction, changes).await?;
    let after = read(&mut *transaction).await?;
    let unconfirmed: Vec<FieldError> = current
        .given
        .shortened_periods(
            &before.with_last_values_for_invalid_ones(&last),
            &after.clone().with_last_values_for_invalid_ones(&last),
        )
        .into_iter()
        .filter(|key| !confirmed.contains(*key))
        .map(|key| field_error(key, ErrorCode::Unconfirmed))
        .collect();
    if !unconfirmed.is_empty() {
        transaction.rollback().await?;
        return Ok(Err(unconfirmed));
    }
    transaction.commit().await?;
    Ok(Ok(after))
}

#[cfg(test)]
pub mod testing {
    use super::*;

    pub fn current(given: GivenSettings, stored: &[(&str, &str)]) -> CurrentSettings {
        let rows = stored
            .iter()
            .map(|(key, value)| ((*key).to_owned(), (*value).to_owned()))
            .collect();
        CurrentSettings::new(given, StoredSettings::new(rows)).expect("test settings must be valid")
    }

    pub fn named(name: &str) -> StoredSettings {
        StoredSettings::new(vec![("ensemble.name".to_owned(), name.to_owned())])
    }

    pub async fn set(pool: &PgPool, key: &str, value: Option<&str>) {
        let changes = Changes::from([(key.to_owned(), value.map(str::to_owned))]);
        store(&mut pool.acquire().await.unwrap(), &changes)
            .await
            .unwrap();
    }
}

#[cfg(test)]
mod tests {
    use super::testing::{current, named};
    use super::*;

    #[test]
    fn older_read_that_finishes_last_does_not_bring_back_an_old_value() {
        let current = current(GivenSettings::default(), &[]);
        let older = current.start_read();
        let newer = current.start_read();
        current.keep(newer, named("New"));
        current.keep(older, named("Old"));
        assert_eq!(current.last().ensemble_name.as_deref(), Some("New"));
    }

    #[test]
    fn invalid_value_falls_back_to_the_value_that_a_parallel_read_brought() {
        let current = current(GivenSettings::default(), &[("ensemble.name", "First")]);
        let older = current.start_read();
        let newer = current.start_read();
        current.keep(older, named("Second"));
        current.keep(newer, named("Bell\u{7}"));
        assert_eq!(current.last().ensemble_name.as_deref(), Some("Second"));
    }
}

#[cfg(test)]
mod integration {
    use axum::Router;
    use axum::body::{Body, to_bytes};
    use axum::http::{StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::{Postgres, Transaction};
    use tower::ServiceExt;

    use super::testing::{current, named, set};
    use super::*;
    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::configuration::testing::configuration;
    use crate::database::testing::{FreshDatabase, fresh_database, until_requests_wait};
    use crate::invitations::testing::{gathering, member};
    use crate::test_logs::logged_while;

    struct Instance {
        _database: FreshDatabase,
        pool: PgPool,
        cookie: String,
        current: CurrentSettings,
        router: Router,
    }

    async fn instance(environment: &[(&str, &str)]) -> Instance {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let options = pool.connect_options().as_ref().clone();
        let given = configuration(environment, options).given;
        let current = CurrentSettings::read_first(&pool, given).await.unwrap();
        let state = AppState {
            current: current.clone(),
            ..api::testing::state(pool.clone())
        };
        Instance {
            _database: database,
            pool,
            cookie,
            current,
            router: api::router(state),
        }
    }

    impl Instance {
        async fn send(&self, method: &str, path: &str, body: &Value) -> (StatusCode, Value) {
            let request = Request::builder()
                .method(method)
                .uri(path)
                .header(header::CONTENT_TYPE, "application/json")
                .header(header::COOKIE, &self.cookie)
                .body(Body::from(body.to_string()))
                .unwrap();
            let response = self.router.clone().oneshot(request).await.unwrap();
            let status = response.status();
            let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
            let body = serde_json::from_slice(&bytes).unwrap_or(Value::Null);
            (status, body)
        }

        async fn change(&self, changes: &[(&str, Value)]) -> (StatusCode, Value) {
            let changes: Vec<Value> = changes
                .iter()
                .map(|(key, value)| json!({ "key": key, "value": value }))
                .collect();
            self.send("PATCH", "/api/settings", &json!({ "changes": changes }))
                .await
        }

        async fn legal_links(&self) -> Value {
            self.send("GET", "/api/legal-links", &Value::Null).await.1
        }

        async fn stored(&self) -> Vec<(String, String)> {
            sqlx::query_as("SELECT name, value FROM configuration.settings ORDER BY name")
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }
    }

    async fn locked_ensemble_name(pool: &PgPool) -> Transaction<'static, Postgres> {
        let mut transaction = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM configuration.settings WHERE name = 'ensemble.name' FOR UPDATE")
            .execute(&mut *transaction)
            .await
            .unwrap();
        transaction
    }

    fn entry<'a>(body: &'a Value, key: &str) -> &'a Value {
        body["settings"]
            .as_array()
            .unwrap()
            .iter()
            .find(|setting| setting["key"] == key)
            .unwrap_or_else(|| panic!("{key} is missing in {body}"))
    }

    #[tokio::test]
    async fn table_refuses_another_name_and_an_empty_value() {
        let instance = instance(&[]).await;
        for (name, value) in [("smtp.password", "s3cret"), ("ensemble.name", "")] {
            let refusal =
                sqlx::query("INSERT INTO configuration.settings (name, value) VALUES ($1, $2)")
                    .bind(name)
                    .bind(value)
                    .execute(&instance.pool)
                    .await
                    .unwrap_err();
            let code = refusal.as_database_error().unwrap().code().unwrap();
            assert_eq!(code, "23514", "{name}");
        }
    }

    #[tokio::test]
    async fn running_server_shows_a_change_in_the_next_request_and_mail() {
        let instance = instance(&[]).await;
        set(&instance.pool, "ensemble.name", Some("Lindenhall")).await;
        set(&instance.pool, "contact.mail", Some("orga@example.org")).await;
        assert_eq!(
            instance.legal_links().await,
            json!({ "ensembleName": "Lindenhall", "contactMail": "orga@example.org" })
        );
        set(&instance.pool, "contact.mail", None).await;
        assert_eq!(
            instance.legal_links().await,
            json!({ "ensembleName": "Lindenhall" })
        );

        set(&instance.pool, "ensemble.name", Some("Vocal Ensemble")).await;
        let weekend = gathering(&instance.pool, "Probe", 3, 4).await;
        let clara = member(&instance.pool, "Clara", "en").await;
        let path = format!("/api/gatherings/{weekend}/invitations");
        let (status, _) = instance
            .send("POST", &path, &json!({ "memberIds": [clara] }))
            .await;
        assert_eq!(status, StatusCode::CREATED);
        let text: String = sqlx::query_scalar("SELECT text_body FROM delivery.messages")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert!(text.starts_with("Vocal Ensemble\n\n"), "{text}");
    }

    #[tokio::test]
    async fn last_values_stay_while_the_settings_are_unusable() {
        let instance = instance(&[]).await;
        let links = json!({ "privacyUrl": "https://example.org/privacy" });
        set(
            &instance.pool,
            "legal.privacy-url",
            Some("https://example.org/privacy"),
        )
        .await;
        assert_eq!(instance.legal_links().await, links);
        set(&instance.pool, "legal.privacy-url", Some("nowhere")).await;
        let (answer, records) = logged_while(instance.legal_links()).await;
        assert_eq!(answer, links);
        let log = Value::from(records).to_string();
        assert!(log.contains("legal.privacy-url in the database"), "{log}");
        assert!(!log.contains("nowhere"), "{log}");
        instance.pool.close().await;
        assert_eq!(instance.legal_links().await, links);
    }

    #[tokio::test]
    async fn invalid_value_holds_back_only_its_own_setting() {
        let instance = instance(&[]).await;
        set(&instance.pool, "retention.comment-days", Some("90")).await;
        set(&instance.pool, "contact.mail", Some("orga@example.org")).await;
        instance.legal_links().await;
        set(&instance.pool, "retention.comment-days", Some("soon")).await;
        set(&instance.pool, "contact.mail", None).await;
        let (status, body) = instance
            .change(&[("ensemble.name", json!("Lindenhall"))])
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(entry(&body, "retention.comment-days")["value"], "90");
        assert_eq!(
            instance.legal_links().await,
            json!({ "ensembleName": "Lindenhall" })
        );
        let (_, body) = instance.send("GET", "/api/settings", &Value::Null).await;
        assert_eq!(entry(&body, "retention.comment-days")["value"], "90");
        assert_eq!(entry(&body, "ensemble.name")["value"], "Lindenhall");
    }

    #[tokio::test]
    async fn answer_names_each_source_and_leaves_out_what_organizers_may_not_see() {
        let directory = std::env::temp_dir();
        let file = directory.join(format!("adunata-mail-password-{}", std::process::id()));
        std::fs::write(&file, "s3cret").unwrap();
        let instance = instance(&[
            ("ADNT_LEGAL_PRIVACY_URL", "https://example.org/privacy"),
            ("ADNT_SMTP_USERNAME", "mailer"),
            ("ADNT_SMTP_PASSWORD_FILE", file.to_str().unwrap()),
            ("ADNT_MAIL_CONFINE", "true"),
            ("ADNT_MAIL_CONFINE_TO", "redirect@example.org"),
        ])
        .await;
        std::fs::remove_file(&file).unwrap();
        set(&instance.pool, "retention.comment-days", Some("90")).await;
        let (status, body) = instance.send("GET", "/api/settings", &Value::Null).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            entry(&body, "legal.privacy-url"),
            &json!({ "key": "legal.privacy-url", "value": "https://example.org/privacy", "source": "operator" })
        );
        assert_eq!(
            entry(&body, "retention.comment-days"),
            &json!({ "key": "retention.comment-days", "value": "90", "default": "30", "source": "database" })
        );
        assert_eq!(
            entry(&body, "smtp.port"),
            &json!({ "key": "smtp.port", "value": "587", "default": "587", "source": "default" })
        );
        assert_eq!(
            entry(&body, "contact.mail"),
            &json!({ "key": "contact.mail", "source": "default" })
        );
        assert_eq!(body["mailPasswordSet"], true);
        let keys: Vec<&str> = body["settings"]
            .as_array()
            .unwrap()
            .iter()
            .map(|setting| setting["key"].as_str().unwrap())
            .collect();
        let shown: Vec<&str> = CHANGEABLE
            .into_iter()
            .chain(SHOWN_SETTINGS_OF_THE_START)
            .collect();
        assert_eq!(keys, shown);
        for hidden in ["s3cret", "adunata-mail-password", "redirect@example.org"] {
            assert!(!body.to_string().contains(hidden), "{hidden}");
        }
    }

    #[tokio::test]
    async fn request_without_a_session_changes_nothing() {
        let instance = Instance {
            cookie: String::new(),
            ..instance(&[]).await
        };
        let (status, _) = instance.send("GET", "/api/settings", &Value::Null).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
        let (status, _) = instance.change(&[("ensemble.name", json!("Other"))]).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
        let (status, _) = instance.send("PATCH", "/api/settings", &json!([])).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert_eq!(instance.stored().await, []);
    }

    #[tokio::test]
    async fn one_refused_value_keeps_every_change_out() {
        let instance = instance(&[("ADNT_CONTACT_MAIL", "orga@example.org")]).await;
        let (status, body) = instance
            .change(&[
                ("localization.default-language", json!("de")),
                ("ensemble.name", json!("x".repeat(61))),
                ("legal.privacy-url", json!("example.org/privacy")),
                (
                    "legal.imprint-url",
                    json!(format!("https://example.org/{}", "a".repeat(2000))),
                ),
                ("contact.mail", Value::Null),
                ("smtp.port", json!("25")),
                ("retention.comment-days", json!("4\u{0}")),
            ])
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body["errors"],
            json!([
                { "field": "ensemble.name", "code": "tooLong" },
                { "field": "legal.privacy-url", "code": "invalid" },
                { "field": "legal.imprint-url", "code": "tooLong" },
                { "field": "contact.mail", "code": "locked" },
                { "field": "smtp.port", "code": "invalid" },
                { "field": "retention.comment-days", "code": "invalid" },
            ])
        );
        assert_eq!(instance.stored().await, []);
    }

    #[tokio::test]
    async fn contact_mail_with_an_invisible_character_is_not_stored() {
        let instance = instance(&[]).await;
        let (status, body) = instance
            .change(&[("contact.mail", json!("orga@exam\u{200b}ple.org"))])
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body["errors"],
            json!([{ "field": "contact.mail", "code": "invalid" }])
        );
        assert_eq!(instance.stored().await, []);
    }

    #[tokio::test]
    async fn change_touches_only_the_settings_it_names() {
        let instance = instance(&[]).await;
        set(
            &instance.pool,
            "legal.imprint-url",
            Some("https://example.org/imprint"),
        )
        .await;
        set(&instance.pool, "contact.mail", Some("orga@example.org")).await;
        set(&instance.pool, "retention.response-days", Some("90")).await;
        let (status, body) = instance
            .change(&[
                ("ensemble.name", json!("  Lindenhall ")),
                ("contact.mail", json!("")),
                ("retention.response-days", Value::Null),
            ])
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(entry(&body, "ensemble.name")["value"], "Lindenhall");
        assert_eq!(entry(&body, "retention.response-days")["value"], "365");
        assert_eq!(
            instance.stored().await,
            [
                ("ensemble.name".to_owned(), "Lindenhall".to_owned()),
                (
                    "legal.imprint-url".to_owned(),
                    "https://example.org/imprint".to_owned()
                ),
            ]
        );
    }

    #[tokio::test]
    async fn shorter_period_needs_a_confirmation_of_its_own() {
        let instance = instance(&[]).await;
        set(&instance.pool, "retention.comment-days", Some("365")).await;
        set(&instance.pool, "retention.response-days", Some("never")).await;
        let stored = instance.stored().await;
        let change = |confirmed: &[&str]| {
            json!({ "changes": [
                { "key": "ensemble.name", "value": "Lindenhall" },
                { "key": "retention.comment-days", "value": "90", "confirmsEarlierDeletion": confirmed.contains(&"comments") },
                { "key": "retention.response-days", "value": null, "confirmsEarlierDeletion": confirmed.contains(&"responses") },
            ] })
        };
        let comments = json!({ "field": "retention.comment-days", "code": "unconfirmed" });
        let responses = json!({ "field": "retention.response-days", "code": "unconfirmed" });
        for (confirmed, refused) in [
            (&[][..], json!([comments, responses])),
            (&["comments"], json!([responses])),
            (&["responses"], json!([comments])),
        ] {
            let (status, body) = instance
                .send("PATCH", "/api/settings", &change(confirmed))
                .await;
            assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(body["errors"], refused);
            assert_eq!(instance.stored().await, stored);
        }
        let (status, body) = instance
            .send(
                "PATCH",
                "/api/settings",
                &change(&["comments", "responses"]),
            )
            .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(entry(&body, "retention.comment-days")["value"], "90");
        assert_eq!(entry(&body, "retention.response-days")["value"], "365");
    }

    #[tokio::test]
    async fn period_that_another_save_extends_at_the_same_time_is_not_shortened_unasked() {
        let instance = instance(&[]).await;
        let mut other = instance.pool.begin().await.unwrap();
        let longer = Changes::from([("retention.comment-days".to_owned(), Some("365".to_owned()))]);
        store(&mut other, &longer).await.unwrap();
        let change = [("retention.comment-days", json!("90"))];
        let ((status, _), ()) = tokio::join!(instance.change(&change), async {
            until_requests_wait(&instance.pool, 1).await;
            other.commit().await.unwrap();
        });
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            instance.stored().await,
            [("retention.comment-days".to_owned(), "365".to_owned())]
        );
    }

    #[tokio::test]
    async fn read_that_ends_during_a_save_does_not_look_like_a_shorter_period() {
        let database = fresh_database().await;
        let pool = database.pool();
        let key = "retention.comment-days";
        set(&pool, "ensemble.name", Some("Old")).await;
        set(&pool, key, Some("soon")).await;
        let current = current(GivenSettings::default(), &[(key, "365")]);
        let other = locked_ensemble_name(&pool).await;
        let changes = Changes::from([("ensemble.name".to_owned(), Some("New".to_owned()))]);
        let confirmed = BTreeSet::new();
        let (saved, ()) = tokio::join!(store_all(&current, &pool, &changes, &confirmed), async {
            until_requests_wait(&pool, 1).await;
            let shorter = StoredSettings::new(vec![(key.to_owned(), "90".to_owned())]);
            current.keep(current.start_read(), shorter);
            other.commit().await.unwrap();
        });
        assert!(saved.unwrap().is_ok());
    }

    #[tokio::test]
    async fn answer_of_a_save_shows_the_value_that_a_parallel_read_brought() {
        let instance = instance(&[]).await;
        let key = "legal.privacy-url";
        let second = "https://example.org/second";
        set(&instance.pool, "ensemble.name", Some("Old")).await;
        set(&instance.pool, key, Some("https://example.org/first")).await;
        instance.legal_links().await;
        set(&instance.pool, key, Some("nowhere")).await;
        let other = locked_ensemble_name(&instance.pool).await;
        let change = [("ensemble.name", json!("New"))];
        let ((status, answer), ()) = tokio::join!(instance.change(&change), async {
            until_requests_wait(&instance.pool, 1).await;
            let newer = StoredSettings::new(vec![(key.to_owned(), second.to_owned())]);
            instance.current.keep(instance.current.start_read(), newer);
            other.commit().await.unwrap();
        });
        assert_eq!(status, StatusCode::OK);
        assert_eq!(entry(&answer, key)["value"], second);
        assert_eq!(entry(&answer, "ensemble.name")["value"], "New");
        let (_, shown) = instance.send("GET", "/api/settings", &Value::Null).await;
        assert_eq!(entry(&shown, key)["value"], second);
    }

    #[tokio::test]
    async fn failed_read_after_a_save_keeps_the_value_that_a_parallel_read_brought() {
        let database = fresh_database().await;
        let pool = database.pool();
        let key = "contact.mail";
        set(&pool, key, Some("nowhere")).await;
        let current = current(GivenSettings::default(), &[(key, "first@example.org")]);
        let changes = Changes::from([("ensemble.name".to_owned(), Some("Saved".to_owned()))]);
        let saved = store_all(&current, &pool, &changes, &BTreeSet::new())
            .await
            .unwrap()
            .unwrap();
        let newer = StoredSettings::new(vec![(key.to_owned(), "second@example.org".to_owned())]);
        current.keep(current.start_read(), newer);
        pool.close().await;
        current.refresh_after_change(&pool, saved).await;
        let last = current.last();
        assert_eq!(last.contact_mail.unwrap().to_string(), "second@example.org");
        assert_eq!(last.ensemble_name.as_deref(), Some("Saved"));
    }

    #[tokio::test]
    async fn saved_value_stays_when_the_database_is_lost_right_after_the_save() {
        let instance = instance(&[]).await;
        let address = "https://example.org/privacy";
        instance
            .change(&[("legal.privacy-url", json!(address))])
            .await;
        instance.pool.close().await;
        assert_eq!(
            instance.legal_links().await,
            json!({ "privacyUrl": address })
        );
    }

    #[tokio::test]
    async fn saved_value_stays_when_the_read_after_the_save_fails() {
        let database = fresh_database().await;
        let pool = database.pool();
        let current = current(GivenSettings::default(), &[("ensemble.name", "Old")]);
        pool.close().await;
        current.refresh_after_change(&pool, named("Saved")).await;
        assert_eq!(current.last().ensemble_name.as_deref(), Some("Saved"));
    }

    #[tokio::test]
    async fn failed_read_after_a_save_does_not_replace_the_value_of_a_later_save() {
        let database = fresh_database().await;
        let pool = database.pool();
        let current = current(GivenSettings::default(), &[]);
        let mut other = pool.begin().await.unwrap();
        sqlx::query("DROP TABLE configuration.settings")
            .execute(&mut *other)
            .await
            .unwrap();
        tokio::join!(
            current.refresh_after_change(&pool, named("Earlier save")),
            async {
                until_requests_wait(&pool, 1).await;
                current.keep(current.start_read(), named("Later save"));
                other.commit().await.unwrap();
            }
        );
        assert_eq!(current.last().ensemble_name.as_deref(), Some("Later save"));
    }

    #[tokio::test]
    async fn log_of_a_change_names_the_action_and_no_value() {
        let instance = instance(&[]).await;
        let change = [("contact.mail", json!("orga@example.org"))];
        let (_, records) = logged_while(instance.change(&change)).await;
        let actions: Vec<_> = records
            .iter()
            .filter(|record| record["fields"]["use_case"] == "change the settings")
            .collect();
        assert_eq!(actions.len(), 1);
        assert_eq!(actions[0]["fields"]["status"], 200);
        let log = Value::from(records).to_string();
        assert!(!log.contains("orga@example.org"), "{log}");
    }

    #[tokio::test]
    async fn failed_store_answers_with_the_id_of_the_logged_error() {
        let instance = instance(&[]).await;
        sqlx::query("ALTER TABLE configuration.settings ADD CHECK (value <> 'Lindenhall')")
            .execute(&instance.pool)
            .await
            .unwrap();
        let change = [
            ("contact.mail", json!("orga@example.org")),
            ("ensemble.name", json!("Lindenhall")),
        ];
        let ((status, id), records) = logged_while(instance.change(&change)).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert!(id.is_string());
        assert!(
            records
                .iter()
                .any(|record| record["fields"]["error_id"] == id)
        );
        assert_eq!(instance.stored().await, []);
    }
}
