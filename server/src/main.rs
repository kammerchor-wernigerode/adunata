mod access;
mod actions;
#[cfg(test)]
mod address_changes;
mod api;
#[cfg(test)]
mod change_mails;
mod client;
mod config_command;
mod configuration;
mod database;
mod delivery;
mod gathering_lists;
mod gatherings;
mod health;
mod invitations;
mod joins;
mod legal;
mod line_ups;
mod localization;
mod localized_times;
mod member_export;
mod members;
#[cfg(test)]
mod migration_patterns;
mod participation;
mod planning;
mod project_links;
mod projects;
mod responses;
mod roster;
mod secret;
mod sections;
mod serving;
mod settings;
#[cfg(test)]
mod shortlists;
#[cfg(test)]
mod sign_in_mails;
#[cfg(test)]
mod test_logs;
mod time_zones;
mod unreadable_requests;

use std::net::SocketAddr;
use std::time::Duration;

use access_application::Applicant;
use clap::{CommandFactory, Parser, Subcommand};
use config_command::ConfigArguments;
use configuration::{Changeable, Configuration, FirstOrganizer};
use settings::CurrentSettings;
use tokio::net::TcpListener;

const INVALID_CONFIGURATION: i32 = 78;

/// Adunata organizes the gatherings of choirs and instrumental ensembles.
#[derive(Parser)]
#[command(version, about)]
struct Cli {
    /// Configuration file in TOML. A setting in the environment wins over the same setting in the file.
    #[arg(long, global = true, env = configuration::CONFIG_FILE, value_name = "PATH")]
    config: Option<String>,
    #[command(subcommand)]
    command: Option<Command>,
}

#[derive(Subcommand)]
enum Command {
    /// Serve the API and the client until the service manager stops the process.
    Serve {
        /// Start in local mode for a debug run on localhost
        ///
        /// Creates a default organizer if the instance has none and writes sign-in links to the log. Refuses to start unless the public URL is on localhost.
        #[arg(long)]
        local: bool,
        /// Allow mail confinement
        ///
        /// Allows the settings `ADNT_MAIL_CONFINE` and `ADNT_MAIL_CONFINE_TO`, which send every mail to one address instead of its recipient. Without this option, serve refuses to start when either setting is present.
        #[arg(long)]
        dev: bool,
    },
    /// Make a member an active organizer
    ///
    /// Creates the member if no member has the mail address. Meant for an operator who lost every organizer mailbox. The server of the same release must have started against the database before, because only `serve` migrates it. Reads the same settings as `serve`.
    GrantOrganizer {
        /// Mail address of the member
        #[arg(value_parser = mail_address)]
        mail: String,
        /// First name, used only when the member does not exist yet
        #[arg(value_parser = name)]
        first_name: String,
        /// Last name, used only when the member does not exist yet
        #[arg(value_parser = name)]
        last_name: String,
    },
    /// Read or change the settings
    ///
    /// Prints the value of a setting, stores one in the database or removes it from there. A setting in the environment or the configuration file wins over the database and cannot change here. The server of the same release must have started against the database before, because only `serve` migrates it. Reads the same settings as `serve`.
    Config(ConfigArguments),
    /// Check whether the instance on the listen address is ready
    ///
    /// Asks the health endpoint of the instance on `ADNT_HTTP_LISTEN_ADDRESS`, or on the loopback address when it listens on every interface. Exits with 0 when the instance is ready and with 1 otherwise, including no answer within ten seconds. Meant as the healthcheck of a container. Reads the same settings as `serve`.
    Healthcheck,
    #[command(about = "Print the OpenAPI document of the API")]
    Openapi,
}

fn mail_address(value: &str) -> Result<String, String> {
    configuration::mail_address(value)
        .map(|_| value.to_owned())
        .ok_or_else(|| "expected a mail address such as organizer@example.org".to_owned())
}

fn name(value: &str) -> Result<String, String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        Err("expected a name that is not blank".to_owned())
    } else {
        Ok(trimmed.to_owned())
    }
}

#[tokio::main]
async fn main() {
    let cli = Cli::parse();
    let Some(command) = cli.command else {
        eprint!("{}", Cli::command().render_help());
        std::process::exit(2);
    };
    let log = tracing_subscriber::fmt().json();
    if matches!(command, Command::Config(_) | Command::Openapi) {
        log.with_writer(std::io::stderr).init();
    } else {
        log.init();
    }
    configuration::warn_about_unknown_variables();
    let file = cli.config.filter(|path| !path.is_empty());
    match command {
        Command::Serve { local, dev } => {
            Box::pin(serve(configuration(file.as_deref()), local, dev)).await;
        }
        Command::GrantOrganizer {
            mail,
            first_name,
            last_name,
        } => {
            let organizer = FirstOrganizer {
                mail,
                first_name,
                last_name,
            };
            if let Err(status) = grant_organizer(configuration(file.as_deref()), organizer).await {
                std::process::exit(status);
            }
        }
        Command::Config(arguments) => config(arguments, file.as_deref()).await,
        Command::Healthcheck => healthcheck(file.as_deref()).await,
        Command::Openapi => {
            let document = api::document()
                .to_pretty_json()
                .expect("OpenAPI document must serialize");
            println!("{document}");
        }
    }
}

fn configuration(file: Option<&str>) -> Configuration {
    Configuration::from_environment_and_file(file).unwrap_or_else(|problems| {
        for problem in problems {
            tracing::error!(%problem, "configuration is invalid");
        }
        std::process::exit(INVALID_CONFIGURATION);
    })
}

async fn config(arguments: ConfigArguments, file: Option<&str>) {
    let request = arguments.request().unwrap_or_else(|message| {
        eprintln!("{message}");
        std::process::exit(config_command::WRONG_ARGUMENTS);
    });
    let printed = config_command::answer(request, configuration(file))
        .await
        .and_then(|output| config_command::print(&output, std::io::stdout()));
    if let Err(refusal) = printed {
        std::process::exit(refusal.report());
    }
}

/// Exits with 1 and one line that names the cause unless the instance is ready. The line never holds a setting value, so the problems of an invalid configuration stay with `serve`.
async fn healthcheck(file: Option<&str>) {
    let Ok(configuration) = Configuration::from_environment_and_file(file) else {
        eprintln!("the configuration is invalid, adunata serve names the problems");
        std::process::exit(1);
    };
    if let Err(cause) =
        health::check_readiness(configuration.listen_address, Duration::from_secs(10)).await
    {
        eprintln!("{cause}");
        std::process::exit(1);
    }
}

fn exit_status_of_refusal(error: &database::StartupError) -> i32 {
    tracing::error!(%error, "database is not ready");
    error.exit_status()
}

async fn grant_organizer(
    configuration: Configuration,
    organizer: FirstOrganizer,
) -> Result<(), i32> {
    let pool = database::connect_to_current_schema(configuration.database.clone())
        .await
        .map_err(|error| exit_status_of_refusal(&error))?;
    let changeable = first_settings(&pool, &configuration).await?.last();
    let applicant = Applicant {
        mail: organizer.mail,
        first_name: organizer.first_name,
        last_name: organizer.last_name,
        language: changeable.default_language.clone(),
    };
    let settings = participation_of(&configuration, changeable);
    let member = access::make_organizer(&pool, &applicant, &settings)
        .await
        .map_err(|error| {
            tracing::error!(%error, "organizer role could not be granted");
            exit_status_of(&error)
        })?;
    println!(
        "{} is an active organizer and can request a sign-in link",
        member.mail
    );
    Ok(())
}

async fn first_settings(
    pool: &sqlx::PgPool,
    configuration: &Configuration,
) -> Result<CurrentSettings, i32> {
    CurrentSettings::read_first(pool, configuration.given.clone())
        .await
        .map_err(|unusable| {
            unusable.log();
            unusable.exit_status()
        })
}

fn participation_of(
    configuration: &Configuration,
    changeable: Changeable,
) -> participation::Settings {
    participation::Settings::new(
        configuration.time_zone.clone(),
        configuration.public_url.clone(),
        changeable,
    )
}

async fn send_change_mails(state: api::AppState, interval: Duration) {
    loop {
        if let Err(unusable) = state.current.refresh(&state.pool).await {
            unusable.log();
        }
        participation::send_due_change_mails(&state.pool, &state.participation()).await;
        tokio::time::sleep(interval).await;
    }
}

async fn delete_expired_data(state: api::AppState, interval: Duration) {
    loop {
        delete_expired_data_once(&state).await;
        tokio::time::sleep(interval).await;
    }
}

async fn delete_expired_data_once(state: &api::AppState) {
    let of_access = access::delete_expired(&state.pool)
        .await
        .inspect_err(
            |error| tracing::error!(%error, "ended sessions and sign-in links could not be deleted"),
        )
        .ok();
    let of_participation = delete_expired_data_of_participation(state).await;
    log_deleted_rows(of_access, of_participation);
}

async fn delete_expired_data_of_participation(
    state: &api::AppState,
) -> Option<participation_application::DeletedRows> {
    let retention = match state.current.refresh(&state.pool).await {
        Ok(changeable) => changeable.retention,
        Err(unusable) => {
            unusable.log();
            tracing::error!("expired data stays until the settings can be read again");
            return None;
        }
    };
    let settings = state.participation();
    let today = settings.today();
    participation::delete_expired(&state.pool, &settings, retention, today)
        .await
        .inspect_err(|error| tracing::error!(%error, "expired personal data could not be deleted"))
        .ok()
}

fn log_deleted_rows(
    of_access: Option<access_application::DeletedRows>,
    of_participation: Option<participation_application::DeletedRows>,
) {
    let counts = [
        of_access.map(|rows| rows.sessions),
        of_access.map(|rows| rows.sign_in_links),
        of_participation.map(|rows| rows.comments),
        of_participation.map(|rows| rows.invitations_and_responses),
        of_participation.map(|rows| rows.pending_changes),
        of_participation.map(|rows| rows.line_ups_and_links),
        of_participation.map(|rows| rows.mails),
    ];
    let [
        sessions,
        sign_in_links,
        comments,
        invitations_and_responses,
        pending_changes,
        line_ups_and_links,
        mails,
    ] = counts;
    if counts.iter().flatten().any(|count| *count > 0) {
        tracing::info!(
            sessions,
            sign_in_links,
            comments,
            invitations_and_responses,
            pending_changes,
            line_ups_and_links,
            mails,
            "expired data deleted"
        );
    } else if counts.iter().any(Option::is_some) {
        tracing::debug!(
            sessions,
            sign_in_links,
            comments,
            invitations_and_responses,
            pending_changes,
            line_ups_and_links,
            mails,
            "expired data deleted"
        );
    }
}

async fn serve(configuration: Configuration, local_mode: bool, dev: bool) {
    if !dev && let Some(setting) = configuration.mail_confinement.present_settings.first() {
        tracing::error!(
            setting,
            "mail confinement needs serve --dev, so remove the setting or add the option"
        );
        std::process::exit(INVALID_CONFIGURATION);
    }
    if local_mode && !runs_only_on_this_machine(&configuration) {
        tracing::error!(
            "local mode needs ADNT_HTTP_PUBLIC_URL on localhost and ADNT_HTTP_LISTEN_ADDRESS on a loopback address, because it writes sign-in links to the log"
        );
        std::process::exit(INVALID_CONFIGURATION);
    }
    if configuration.mail_confinement.redirect.is_some() {
        tracing::warn!("mail confinement is on, so every mail goes to the redirect address");
    }
    let delivery = delivery::Delivery::new(
        &configuration.smtp,
        configuration.mail_sender.clone(),
        time::Duration::hours(configuration.mail_retry_hours.into()),
        configuration.mail_confinement.redirect.clone(),
    )
    .unwrap_or_else(|error| {
        tracing::error!(%error, "mail server settings are unusable");
        std::process::exit(INVALID_CONFIGURATION);
    });
    let pool = Box::pin(database::connect_and_migrate(
        configuration.database.clone(),
    ))
    .await
    .unwrap_or_else(|error| std::process::exit(exit_status_of_refusal(&error)));
    let current = first_settings(&pool, &configuration)
        .await
        .unwrap_or_else(|status| std::process::exit(status));
    let changeable = current.last();
    tokio::spawn(delivery::run(
        pool.clone(),
        delivery,
        current.clone(),
        Duration::from_secs(2),
    ));
    let state = api::AppState {
        pool,
        public_url: configuration.public_url,
        current,
        time_zone: configuration.time_zone,
        local_mode,
    };
    tokio::spawn(send_change_mails(state.clone(), Duration::from_secs(2)));
    tokio::spawn(delete_expired_data(state.clone(), Duration::from_hours(1)));
    let listener = listen(configuration.listen_address)
        .await
        .unwrap_or_else(|error| {
            tracing::error!(%error, "listen address is unusable");
            std::process::exit(1);
        });
    prepare_organizers(
        &state.pool,
        configuration.first_organizer,
        &changeable.default_language,
        local_mode,
        &state.participation(),
    )
    .await
    .unwrap_or_else(|error| {
        tracing::error!(%error, "organizers could not be prepared");
        std::process::exit(exit_status_of(&error));
    });
    tracing::info!(address = %listener.local_addr().expect("listener must have an address"), "accepting requests");
    serving::serve_until(listener, app(state), serving::termination_signal())
        .await
        .expect("server must keep running until it is asked to stop");
}

/// Opens the listen address. The error names the address.
async fn listen(address: SocketAddr) -> std::io::Result<TcpListener> {
    TcpListener::bind(address).await.map_err(|error| {
        std::io::Error::new(error.kind(), format!("cannot listen on {address}: {error}"))
    })
}

fn runs_only_on_this_machine(configuration: &Configuration) -> bool {
    configuration.public_url.is_on_localhost() && configuration.listen_address.ip().is_loopback()
}

async fn create_first_organizer(
    pool: &sqlx::PgPool,
    first_organizer: Option<&FirstOrganizer>,
    language: &str,
    settings: &participation::Settings,
) -> Result<(), use_case::Failure> {
    match access::ensure_first_organizer(pool, first_organizer, language, settings).await? {
        access_application::FirstOrganizer::Created => tracing::info!("first organizer created"),
        access_application::FirstOrganizer::AlreadyPresent => {}
        access_application::FirstOrganizer::NobodyCanSignIn => tracing::warn!(
            "the instance has no active organizer, so nobody can sign in. Set ADNT_BOOTSTRAP_ORGANIZER_MAIL with both names or run adunata grant-organizer"
        ),
    }
    Ok(())
}

/// Creates the first organizer if the instance has none. In local mode the default organizer stands in for a first organizer that the settings do not name, and a sign-in link for the oldest active organizer goes to the log and is returned.
async fn prepare_organizers(
    pool: &sqlx::PgPool,
    first_organizer: Option<FirstOrganizer>,
    language: &str,
    local_mode: bool,
    settings: &participation::Settings,
) -> Result<Option<String>, use_case::Failure> {
    if !local_mode {
        create_first_organizer(pool, first_organizer.as_ref(), language, settings).await?;
        return Ok(None);
    }
    tracing::warn!("local mode is on, so the log contains sign-in links");
    let first_organizer = first_organizer.unwrap_or_else(access::local_organizer);
    create_first_organizer(pool, Some(&first_organizer), language, settings).await?;
    let link = access::local_sign_in_link(pool, settings).await?;
    tracing::info!(link, "sign-in link for local mode");
    Ok(Some(link))
}

fn exit_status_of(failure: &use_case::Failure) -> i32 {
    failure
        .cause::<sqlx::Error>()
        .map_or(1, database::exit_status)
}

fn app(state: api::AppState) -> axum::Router {
    serving::with_security_headers(api::router(state).merge(client::router()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grant_organizer_refuses_an_invisible_character_wherever_it_stands() {
        let parsed =
            |mail: &str| Cli::try_parse_from(["adunata", "grant-organizer", mail, "Ada", "Love"]);
        for mail in [
            "\u{200b}ada@example.org",
            "ada\u{200b}@example.org",
            "ada@exam\u{200b}ple.org",
            "ada@example.org\u{200b}",
        ] {
            let error = parsed(mail).err().expect("address must be refused");
            assert_eq!(error.exit_code(), 2, "{mail:?}");
            assert!(
                error.to_string().contains("organizer@example.org"),
                "{error}"
            );
        }
        assert!(parsed("ädä@exämple.org").is_ok());
    }
}

#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::{HeaderMap, Request, header};
    use tower::ServiceExt;

    use super::*;

    async fn response(path: &str) -> axum::response::Response {
        let pool = sqlx::PgPool::connect_lazy("postgres://localhost").unwrap();
        app(api::testing::state(pool))
            .oneshot(Request::get(path).body(Body::empty()).unwrap())
            .await
            .unwrap()
    }

    async fn headers(path: &str) -> HeaderMap {
        response(path).await.headers().clone()
    }

    fn assert_security_headers(headers: &HeaderMap) {
        assert_eq!(headers[header::REFERRER_POLICY], "no-referrer");
        assert_eq!(headers[header::X_CONTENT_TYPE_OPTIONS], "nosniff");
    }

    const POLICY_WITHOUT_NONCE: &str = "default-src 'self'; frame-ancestors 'none'";

    #[tokio::test]
    async fn entry_page_carries_security_headers() {
        for path in ["/", "/index.html", "/gatherings/42"] {
            let headers = headers(path).await;
            assert_security_headers(&headers);
            let policy = headers[header::CONTENT_SECURITY_POLICY].to_str().unwrap();
            let nonce = policy
                .strip_prefix("default-src 'self'; style-src 'self' 'nonce-")
                .and_then(|rest| rest.strip_suffix("'; frame-ancestors 'none'"))
                .unwrap_or_else(|| panic!("policy with a nonce on {path}: {policy}"));
            assert!(
                nonce.len() == 64 && nonce.chars().all(|c| c.is_ascii_hexdigit()),
                "{path}: {nonce}"
            );
            assert_eq!(headers[header::CACHE_CONTROL], "no-cache", "{path}");
        }
    }

    fn has_extension(path: &str, extension: &str) -> bool {
        std::path::Path::new(path).extension() == Some(extension.as_ref())
    }

    async fn assets_linked_from(path: &str, open: &str, close: char) -> Vec<String> {
        let response = response(path).await;
        assert_eq!(response.status(), axum::http::StatusCode::OK, "{path}");
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        String::from_utf8_lossy(&body)
            .split(&format!("{open}/assets/"))
            .skip(1)
            .map(|rest| format!("/assets/{}", rest.split(close).next().unwrap()))
            .collect()
    }

    async fn assets_of_client() -> Vec<String> {
        let mut assets = assets_linked_from("/", "\"", '"').await;
        let styles: Vec<String> = assets
            .iter()
            .filter(|path| has_extension(path, "css"))
            .cloned()
            .collect();
        for style in styles {
            assets.extend(assets_linked_from(&style, "url(", ')').await);
        }
        assets
    }

    #[tokio::test]
    async fn asset_carries_policy_without_nonce() {
        let assets = assets_of_client().await;
        let links = |extension: &str| assets.iter().any(|path| has_extension(path, extension));
        assert!(links("js") && links("css") && links("woff2"), "{assets:?}");
        let notices = ["/licenses.txt", "/assets/LICENSE-literata.txt"];
        for path in assets.iter().map(String::as_str).chain(notices) {
            let response = response(path).await;
            assert_eq!(response.status(), axum::http::StatusCode::OK, "{path}");
            let headers = response.headers();
            assert_security_headers(headers);
            assert_eq!(
                headers[header::CONTENT_SECURITY_POLICY],
                POLICY_WITHOUT_NONCE,
                "{path}"
            );
        }
    }

    #[tokio::test]
    async fn missing_asset_carries_policy_without_nonce() {
        let response = response("/assets/missing.js").await;
        assert_eq!(response.status(), axum::http::StatusCode::NOT_FOUND);
        let headers = response.headers();
        assert_security_headers(headers);
        assert_eq!(
            headers[header::CONTENT_SECURITY_POLICY],
            POLICY_WITHOUT_NONCE
        );
    }

    mod local {
        use axum::body::Body;
        use axum::http::{Request, StatusCode, header};
        use sqlx::PgPool;
        use tower::ServiceExt;

        use super::super::*;
        use crate::database::testing::fresh_database;
        use crate::test_logs::captured_logs;

        fn localhost() -> participation::Settings {
            api::testing::settings_at("http://localhost:8080")
        }

        async fn organizers(pool: &PgPool) -> Vec<String> {
            sqlx::query_scalar("SELECT members.mail FROM roster.members JOIN access.organizers ON organizers.member_id = members.id WHERE members.active ORDER BY members.id")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        async fn count(pool: &PgPool, table: &str) -> i64 {
            sqlx::query_scalar(sqlx::AssertSqlSafe(format!("SELECT count(*) FROM {table}")))
                .fetch_one(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn start_on_an_empty_database() {
            let logs = captured_logs();
            let database = fresh_database().await;
            let pool = database.pool();

            let link = prepare_organizers(&pool, None, "en", true, &localhost())
                .await
                .unwrap()
                .expect("local mode must create a link");
            assert_eq!(organizers(&pool).await, ["organizer@example.org"]);
            let secret = link.split_once("/sign-in#").unwrap().1;
            assert!(logs.text().contains(secret), "{}", logs.text());
            assert!(logs.text().contains("local mode is on"), "{}", logs.text());

            let request = Request::post("/api/sessions")
                .header(header::AUTHORIZATION, format!("Bearer {secret}"))
                .body(Body::empty())
                .unwrap();
            let response = app(api::testing::state(pool.clone()))
                .oneshot(request)
                .await
                .unwrap();
            assert_eq!(response.status(), StatusCode::CREATED);
            assert_eq!(count(&pool, "delivery.messages").await, 0);
        }

        #[tokio::test]
        async fn bootstrap_settings_win() {
            let database = fresh_database().await;
            let pool = database.pool();
            let grace = FirstOrganizer {
                mail: "grace@example.org".to_owned(),
                first_name: "Grace".to_owned(),
                last_name: "Hopper".to_owned(),
            };
            prepare_organizers(&pool, Some(grace), "en", true, &localhost())
                .await
                .unwrap();
            assert_eq!(organizers(&pool).await, ["grace@example.org"]);
        }

        #[tokio::test]
        async fn instance_already_has_an_organizer() {
            let database = fresh_database().await;
            let pool = database.pool();
            sqlx::query("WITH member AS (INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'clara@example.org', 'en') RETURNING id) INSERT INTO access.organizers (member_id) SELECT id FROM member")
                .execute(&pool)
                .await
                .unwrap();
            prepare_organizers(&pool, None, "en", true, &localhost())
                .await
                .unwrap();
            assert_eq!(organizers(&pool).await, ["clara@example.org"]);
            assert_eq!(count(&pool, "roster.members").await, 1);
        }

        #[tokio::test]
        async fn start_without_local_mode_creates_no_link() {
            let database = fresh_database().await;
            let pool = database.pool();
            let link = prepare_organizers(&pool, None, "en", false, &localhost())
                .await
                .unwrap();
            assert_eq!(link, None);
            assert_eq!(organizers(&pool).await, Vec::<String>::new());
            assert_eq!(count(&pool, "access.sign_in_links").await, 0);
        }
    }

    mod grant {
        use serde_json::Value;
        use sqlx::PgPool;

        use super::super::*;
        use crate::database::testing::{
            database_one_migration_behind, empty_database, fresh_database,
            update_that_ends_the_support, update_to_next_release,
        };
        use crate::settings::testing::set;
        use crate::test_logs::logged_while;

        const HISTORY: &str =
            "SELECT to_jsonb(stored)::text FROM _sqlx_migrations AS stored ORDER BY version";
        const MEMBERS: &str =
            "SELECT to_jsonb(stored)::text FROM roster.members AS stored ORDER BY id";
        const ORGANIZERS: &str =
            "SELECT to_jsonb(stored)::text FROM access.organizers AS stored ORDER BY member_id";
        const SCHEMAS_AND_TABLES: &str = "SELECT nspname::text FROM pg_namespace WHERE nspname NOT LIKE 'pg\\_%' AND nspname NOT IN ('information_schema', 'public') UNION ALL SELECT relname::text FROM pg_class WHERE relnamespace = 'public'::regnamespace";

        async fn rows(pool: &PgPool, query: &'static str) -> Vec<String> {
            sqlx::query_scalar(query).fetch_all(pool).await.unwrap()
        }

        async fn stored(pool: &PgPool) -> [Vec<String>; 4] {
            [
                rows(pool, SCHEMAS_AND_TABLES).await,
                rows(pool, HISTORY).await,
                rows(pool, MEMBERS).await,
                rows(pool, ORGANIZERS).await,
            ]
        }

        async fn store_member(pool: &PgPool) {
            sqlx::query("INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Clara', 'Schumann', 'clara@example.org', 'en', false)")
                .execute(pool)
                .await
                .unwrap();
        }

        async fn grant_to_clara(pool: &PgPool) -> Result<(), i32> {
            let organizer = FirstOrganizer {
                mail: "clara@example.org".to_owned(),
                first_name: "Clara".to_owned(),
                last_name: "Schumann".to_owned(),
            };
            let options = pool.connect_options().as_ref().clone();
            grant_organizer(
                configuration::testing::configuration(&[], options),
                organizer,
            )
            .await
        }

        #[tokio::test]
        async fn member_becomes_organizer_when_the_schema_matches() {
            let database = fresh_database().await;
            let pool = database.pool();
            store_member(&pool).await;

            assert_eq!(grant_to_clara(&pool).await, Ok(()));
            let organizers = "SELECT members.mail FROM roster.members JOIN access.organizers ON organizers.member_id = members.id WHERE members.active";
            assert_eq!(rows(&pool, organizers).await, ["clara@example.org"]);
        }

        #[tokio::test]
        async fn new_organizer_gets_the_default_language_of_the_database() {
            let database = fresh_database().await;
            let pool = database.pool();
            set(&pool, "localization.default-language", Some("de")).await;

            assert_eq!(grant_to_clara(&pool).await, Ok(()));
            let languages = "SELECT language FROM roster.members";
            assert_eq!(rows(&pool, languages).await, ["de"]);
        }

        #[tokio::test]
        async fn invalid_stored_setting_grants_nothing_and_stays_out_of_the_log() {
            let database = fresh_database().await;
            let pool = database.pool();
            set(&pool, "retention.comment-days", Some("soon")).await;

            let (outcome, records) = logged_while(grant_to_clara(&pool)).await;
            assert_eq!(outcome, Err(65));
            let log = Value::from(records).to_string();
            assert!(log.contains("retention.comment-days"), "{log}");
            assert!(log.contains("database"), "{log}");
            assert!(!log.contains("soon"), "{log}");
            assert_eq!(rows(&pool, MEMBERS).await, Vec::<String>::new());
        }

        mod own_schema {
            use super::*;

            async fn newest_version(pool: &PgPool) -> i64 {
                sqlx::query_scalar("SELECT max(version) FROM _sqlx_migrations")
                    .fetch_one(pool)
                    .await
                    .unwrap()
            }

            async fn refusal(pool: &PgPool) -> String {
                let (outcome, records) = logged_while(grant_to_clara(pool)).await;
                assert_eq!(outcome, Err(65));
                records
                    .iter()
                    .find_map(|record| record["fields"]["error"].as_str())
                    .unwrap_or_else(|| panic!("no cause in {:?}", Value::from(records.clone())))
                    .to_owned()
            }

            #[tokio::test]
            async fn database_behind_the_release_stays_unchanged() {
                let required = newest_version(&fresh_database().await.pool()).await;
                let database = database_one_migration_behind().await;
                let pool = PgPool::connect_with(database.options()).await.unwrap();
                store_member(&pool).await;
                let before = stored(&pool).await;

                let cause = refusal(&pool).await;
                let versions = format!(
                    "has version {}, but this release needs version {required}",
                    newest_version(&pool).await
                );
                assert!(cause.contains(&versions), "{cause}");
                assert!(
                    cause.contains("Start the server of this release first"),
                    "{cause}"
                );
                assert_eq!(stored(&pool).await, before);
            }

            #[tokio::test]
            async fn empty_database_stays_empty() {
                let database = empty_database().await;
                let pool = PgPool::connect_with(database.options()).await.unwrap();

                let cause = refusal(&pool).await;
                assert!(cause.contains("has version 0, but"), "{cause}");
                assert!(
                    cause.contains("Start the server of this release first"),
                    "{cause}"
                );
                assert_eq!(rows(&pool, SCHEMAS_AND_TABLES).await, Vec::<String>::new());
            }

            #[tokio::test]
            async fn member_becomes_organizer_on_a_newer_schema() {
                let database = fresh_database().await;
                let pool = database.pool();
                store_member(&pool).await;
                update_to_next_release(&pool, &["CREATE TABLE public.added (id BIGINT)"]).await;
                let [schemas, history, ..] = stored(&pool).await;

                assert_eq!(grant_to_clara(&pool).await, Ok(()));
                assert_eq!(rows(&pool, ORGANIZERS).await.len(), 1);
                assert_eq!(rows(&pool, SCHEMAS_AND_TABLES).await, schemas);
                assert_eq!(rows(&pool, HISTORY).await, history);
            }

            #[tokio::test]
            async fn database_that_no_longer_supports_the_release_stays_unchanged() {
                let database = fresh_database().await;
                let pool = database.pool();
                store_member(&pool).await;
                let oldest = update_that_ends_the_support(&pool).await;
                let before = stored(&pool).await;

                let cause = refusal(&pool).await;
                let message_of_serve =
                    database::connect_and_migrate(pool.connect_options().as_ref().clone())
                        .await
                        .expect_err("start must be refused")
                        .to_string();
                assert_eq!(cause, message_of_serve);
                assert!(
                    cause.contains(&format!("support version {oldest} or newer")),
                    "{cause}"
                );
                assert_eq!(stored(&pool).await, before);
            }
        }
    }

    #[tokio::test]
    async fn listen_address_in_use() {
        let occupied = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let address = occupied.local_addr().unwrap();

        let error = listen(address).await.expect_err("address must be in use");
        assert_eq!(error.kind(), std::io::ErrorKind::AddrInUse);
        assert!(error.to_string().contains(&address.to_string()), "{error}");
    }

    #[tokio::test]
    async fn api_response_is_never_cached() {
        let headers = headers("/api/catalogs/de").await;
        assert_security_headers(&headers);
        assert_eq!(
            headers[header::CONTENT_SECURITY_POLICY],
            POLICY_WITHOUT_NONCE
        );
        assert_eq!(headers[header::CACHE_CONTROL], "no-store");
    }
}
