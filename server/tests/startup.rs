use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU32, Ordering};

const UNREACHABLE_DATABASE: &str = "postgres://adunata@127.0.0.1:1/adunata";

static NEXT: AtomicU32 = AtomicU32::new(0);

/// A fresh empty directory, so that no settings file of the checkout reaches the binary. Dropping it removes the directory.
struct WorkingDirectory {
    path: PathBuf,
}

impl WorkingDirectory {
    fn new() -> Self {
        let path = std::env::temp_dir().join(format!(
            "adunata-startup-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir(&path).expect("temporary directory must be creatable");
        Self { path }
    }
}

impl Drop for WorkingDirectory {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.path);
    }
}

/// Runs the binary in a fresh empty directory with only the given arguments and variables. Returns the exit code, standard output and standard error.
fn run(arguments: &[&str], variables: &[(&str, &str)]) -> (Option<i32>, String, String) {
    run_in(&WorkingDirectory::new().path, arguments, variables)
}

/// The binary under test. Nix points `ADUNATA_TEST_BINARY` at the installed binary, because the path that Cargo compiles in belongs to another build directory there.
fn binary() -> String {
    std::env::var("ADUNATA_TEST_BINARY")
        .unwrap_or_else(|_| env!("CARGO_BIN_EXE_adunata").to_owned())
}

fn run_in(
    directory: &Path,
    arguments: &[&str],
    variables: &[(&str, &str)],
) -> (Option<i32>, String, String) {
    let output = Command::new(binary())
        .current_dir(directory)
        .env_clear()
        .envs(variables.iter().copied())
        .args(arguments)
        .output()
        .expect("binary must run");
    (
        output.status.code(),
        String::from_utf8_lossy(&output.stdout).into_owned(),
        String::from_utf8_lossy(&output.stderr).into_owned(),
    )
}

/// Runs `serve` and returns the exit code and everything the binary printed.
fn serve(arguments: &[&str], variables: &[(&str, &str)]) -> (Option<i32>, String) {
    let arguments: Vec<&str> = arguments.iter().copied().chain(["serve"]).collect();
    let (code, output, error) = run(&arguments, variables);
    (code, format!("{output}{error}"))
}

fn configuration_file(name: &str, content: &str) -> String {
    let directory = std::env::temp_dir().join(format!("adunata-startup-{}", std::process::id()));
    std::fs::create_dir_all(&directory).expect("temporary directory must be writable");
    let path = directory.join(name);
    std::fs::write(&path, content).expect("configuration file must be writable");
    path.to_string_lossy().into_owned()
}

/// Starts without the public URL, the mail server host and the time zone. The database URL points to a server that does not exist, so a start that touched the database would report it instead.
#[test]
fn several_settings_missing_stops_before_anything_opens() {
    let (code, log) = serve(
        &[],
        &[
            ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
        ],
    );
    assert_eq!(code, Some(78));
    assert!(log.contains("ADNT_HTTP_PUBLIC_URL"), "{log}");
    assert!(log.contains("ADNT_SMTP_HOST"), "{log}");
    assert!(log.contains("ADNT_LOCALIZATION_TIME_ZONE"), "{log}");
    assert!(!log.contains("database is not ready"), "{log}");
    assert!(!log.contains("accepting requests"), "{log}");
}

#[test]
fn malformed_value_names_setting_and_format() {
    let (code, log) = serve(
        &[],
        &[
            ("ADNT_HTTP_PUBLIC_URL", "ftp://adunata.example.org"),
            ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
            ("ADNT_SMTP_HOST", "mail.example.org"),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ],
    );
    assert_eq!(code, Some(78));
    assert!(
        log.contains("ADNT_HTTP_PUBLIC_URL must be an absolute HTTP or HTTPS URL"),
        "{log}"
    );
}

#[test]
fn local_mode_refuses_http_on_another_host() {
    let (code, output, error) = run(
        &["serve", "--local"],
        &[
            ("ADNT_HTTP_PUBLIC_URL", "http://adunata.example.org:8080"),
            ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
            ("ADNT_SMTP_HOST", "mail.example.org"),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ],
    );
    let log = format!("{output}{error}");
    assert_eq!(code, Some(78), "{log}");
    assert!(
        log.contains("local mode needs ADNT_HTTP_PUBLIC_URL on localhost"),
        "{log}"
    );
    assert!(!log.contains("database is not ready"), "{log}");
}

#[test]
fn unknown_time_zone_stops_before_the_database() {
    let (code, log) = serve(
        &[],
        &[
            ("ADNT_HTTP_PUBLIC_URL", "https://adunata.example.org"),
            ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
            ("ADNT_SMTP_HOST", "mail.example.org"),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Wernigerode"),
        ],
    );
    assert_eq!(code, Some(78));
    assert!(
        log.contains("ADNT_LOCALIZATION_TIME_ZONE must be an IANA time zone"),
        "{log}"
    );
    assert!(!log.contains("database is not ready"), "{log}");
}

/// A development build reports the malformed line. A release build never opens the file and misses the settings in it instead.
#[test]
fn settings_file_in_the_working_directory() {
    let directory = WorkingDirectory::new();
    std::fs::write(
        directory.path.join(".env"),
        "ADNT_DATABASE_URL=postgres://adunata@127.0.0.1:1/adunata\n",
    )
    .expect("settings file must be writable");
    std::fs::write(
        directory.path.join(".env.local"),
        "ADNT_SMTP_HOST=localhost\nexport ADNT_SMTP_PORT=1025\n",
    )
    .expect("settings file must be writable");
    let (code, output, error) = run_in(&directory.path, &["serve"], &[]);
    let log = format!("{output}{error}");

    assert_eq!(code, Some(78));
    if cfg!(debug_assertions) {
        assert!(log.contains("line 2 of"), "{log}");
        assert!(log.contains(".env.local"), "{log}");
        assert!(!log.contains("ADNT_DATABASE_URL"), "{log}");
    } else {
        assert!(!log.contains(".env"), "{log}");
        assert!(
            log.contains("ADNT_DATABASE_URL is required but not set"),
            "{log}"
        );
    }
}

#[test]
fn option_wins_over_variable() {
    let file = configuration_file("option.toml", "[smpt]\nhost = \"mail.example.org\"\n");
    let (code, log) = serve(
        &["--config", &file],
        &[("ADNT_CONFIG_FILE", "/nonexistent/adunata.toml")],
    );
    assert_eq!(code, Some(78));
    assert!(log.contains(&file), "{log}");
    assert!(log.contains("smpt.host"), "{log}");
    assert!(!log.contains("/nonexistent/adunata.toml"), "{log}");
}

#[test]
fn empty_variable_names_no_file() {
    let (code, log) = serve(&[], &[("ADNT_CONFIG_FILE", "")]);
    assert_eq!(code, Some(78));
    assert!(log.contains("is required but not set"), "{log}");
    assert!(!log.contains("configuration file"), "{log}");
}

#[test]
fn named_file_missing() {
    let (code, log) = serve(&[], &[("ADNT_CONFIG_FILE", "/nonexistent/adunata.toml")]);
    assert_eq!(code, Some(78));
    assert!(log.contains("/nonexistent/adunata.toml"), "{log}");
    assert!(!log.contains("is required but not set"), "{log}");
}

#[test]
fn parse_error_never_shows_the_line() {
    let file = configuration_file(
        "secret.toml",
        "[http]\npublic-url = \"https://adunata.example.org\"\n\n[database]\npassword = pa$$word\n",
    );
    let (code, log) = serve(&["--config", &file], &[]);
    assert_eq!(code, Some(78));
    assert!(log.contains(&file), "{log}");
    assert!(log.contains("line 5, column 12"), "{log}");
    assert!(!log.contains("pa$$word"), "{log}");
    assert!(!log.contains("is required but not set"), "{log}");
}

#[test]
fn grant_organizer_needs_mail_and_both_names() {
    let (code, _, error) = run(&["grant-organizer", "ada@example.org", "Ada"], &[]);
    assert_eq!(code, Some(2));
    assert!(error.contains("<LAST_NAME>"), "{error}");
    assert!(error.contains("Usage: adunata grant-organizer"), "{error}");
}

#[test]
fn grant_organizer_rejects_a_malformed_address() {
    let (code, _, error) = run(&["grant-organizer", "ada", "Ada", "Lovelace"], &[]);
    assert_eq!(code, Some(2));
    assert!(error.contains("expected a mail address"), "{error}");
}

#[test]
fn without_a_command_the_binary_prints_its_help() {
    for variables in [
        &[][..],
        &[("ADNT_CONFIG_FILE", "/etc/adunata/adunata.toml")],
    ] {
        let (code, _, error) = run(&[], variables);
        assert_eq!(code, Some(2));
        for command in [
            "serve",
            "grant-organizer",
            "config",
            "healthcheck",
            "openapi",
        ] {
            let listed = error
                .lines()
                .any(|line| line.split_whitespace().next() == Some(command));
            assert!(listed, "{command} is missing in {error}");
        }
        assert!(error.contains("Usage: adunata"), "{error}");
    }
}

#[test]
fn help_and_version_succeed() {
    let (code, help, _) = run(&["help", "grant-organizer"], &[]);
    assert_eq!(code, Some(0));
    assert!(help.contains("lost every organizer mailbox"), "{help}");
    let (code, version, _) = run(&["--version"], &[]);
    assert_eq!(code, Some(0));
    assert!(version.starts_with("adunata "), "{version}");
}

#[test]
fn serve_offers_local_mode_and_dev() {
    let (code, help, _) = run(&["help", "serve"], &[]);
    assert_eq!(code, Some(0));
    assert!(help.contains("--local"), "{help}");
    assert!(help.contains("local mode"), "{help}");
    assert!(help.contains("--dev"), "{help}");
    assert!(help.contains("mail confinement"), "{help}");
}

#[test]
fn local_mode_needs_a_public_url_on_localhost() {
    let (code, output, error) = run(
        &["serve", "--local"],
        &[
            ("ADNT_HTTP_PUBLIC_URL", "https://adunata.example.org"),
            ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
            ("ADNT_SMTP_HOST", "mail.example.org"),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ],
    );
    let log = format!("{output}{error}");
    assert_eq!(code, Some(78));
    assert!(log.contains("ADNT_HTTP_PUBLIC_URL on localhost"), "{log}");
    assert!(!log.contains("database is not ready"), "{log}");
}

#[test]
fn local_mode_needs_a_loopback_listen_address() {
    let (code, output, error) = run(
        &["serve", "--local"],
        &[
            ("ADNT_HTTP_PUBLIC_URL", "http://localhost:8080"),
            ("ADNT_HTTP_LISTEN_ADDRESS", "0.0.0.0:8080"),
            ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
            ("ADNT_SMTP_HOST", "mail.example.org"),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ],
    );
    let log = format!("{output}{error}");
    assert_eq!(code, Some(78));
    assert!(
        log.contains("ADNT_HTTP_LISTEN_ADDRESS on a loopback address"),
        "{log}"
    );
    assert!(!log.contains("database is not ready"), "{log}");
}

/// Starts with `--dev` and a public URL on another host. The start passes the check of local mode and reaches the database, which does not exist.
#[test]
fn dev_starts_without_local_mode_on_another_host() {
    let (code, output, error) = run(
        &["serve", "--dev"],
        &[
            ("ADNT_HTTP_PUBLIC_URL", "https://adunata.example.org"),
            ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
            ("ADNT_SMTP_HOST", "mail.example.org"),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ],
    );
    let log = format!("{output}{error}");
    assert_eq!(code, Some(75), "{log}");
    assert!(log.contains("database is not ready"), "{log}");
    assert!(!log.contains("local mode"), "{log}");
    assert!(!log.contains("sign-in link"), "{log}");
    assert!(!log.contains("/sign-in#"), "{log}");
}

const SETTINGS_ON_ANOTHER_HOST: [(&str, &str); 5] = [
    ("ADNT_HTTP_PUBLIC_URL", "https://test.example.org"),
    ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
    ("ADNT_SMTP_HOST", "mail.example.org"),
    ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
    ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
];

fn serve_with(arguments: &[&str], confinement: &[(&str, &str)]) -> (Option<i32>, String) {
    let variables: Vec<(&str, &str)> = SETTINGS_ON_ANOTHER_HOST
        .iter()
        .chain(confinement)
        .copied()
        .collect();
    let (code, output, error) = run(arguments, &variables);
    (code, format!("{output}{error}"))
}

#[test]
fn confinement_setting_without_dev_stops_before_the_database() {
    let (code, log) = serve_with(&["serve"], &[("ADNT_MAIL_CONFINE_TO", "test@example.org")]);
    assert_eq!(code, Some(78), "{log}");
    assert!(log.contains("ADNT_MAIL_CONFINE_TO"), "{log}");
    assert!(!log.contains("test@example.org"), "{log}");
    assert!(!log.contains("database is not ready"), "{log}");
}

#[test]
fn confinement_switched_off_without_dev_stops() {
    let (code, log) = serve_with(&["serve"], &[("ADNT_MAIL_CONFINE", "false")]);
    assert_eq!(code, Some(78), "{log}");
    assert!(log.contains("ADNT_MAIL_CONFINE"), "{log}");
}

#[test]
fn confinement_without_a_valid_redirect_address_stops() {
    for confinement in [
        vec![("ADNT_MAIL_CONFINE", "true")],
        vec![
            ("ADNT_MAIL_CONFINE", "true"),
            ("ADNT_MAIL_CONFINE_TO", "not an address"),
        ],
    ] {
        let (code, log) = serve_with(&["serve", "--dev"], &confinement);
        assert_eq!(code, Some(78), "{log}");
        assert!(log.contains("ADNT_MAIL_CONFINE_TO"), "{log}");
        assert!(!log.contains("not an address"), "{log}");
    }
}

#[test]
fn malformed_confinement_switch_stops() {
    let (code, log) = serve_with(&["serve", "--dev"], &[("ADNT_MAIL_CONFINE", "yes")]);
    assert_eq!(code, Some(78), "{log}");
    assert!(
        log.contains("ADNT_MAIL_CONFINE must be true or false"),
        "{log}"
    );
}

/// Starts with confinement on. The warning comes before the database, which does not exist.
#[test]
fn confinement_on_warns_without_the_address() {
    let (code, log) = serve_with(
        &["serve", "--dev"],
        &[
            ("ADNT_MAIL_CONFINE", "true"),
            ("ADNT_MAIL_CONFINE_TO", "test@example.org"),
        ],
    );
    assert_eq!(code, Some(75), "{log}");
    let warnings = log
        .lines()
        .filter(|line| line.contains("\"WARN\"") && line.contains("mail confinement is on"))
        .count();
    assert_eq!(warnings, 1, "{log}");
    assert!(!log.contains("test@example.org"), "{log}");
}

#[test]
fn dev_without_confinement_warns_about_nothing() {
    let (code, log) = serve_with(&["serve", "--dev"], &[]);
    assert_eq!(code, Some(75), "{log}");
    assert!(!log.contains("confinement"), "{log}");
}

/// Runs `healthcheck` and returns the exit code and everything the binary printed.
fn healthcheck(variables: &[(&str, &str)]) -> (Option<i32>, String) {
    let (code, output, error) = run(&["healthcheck"], variables);
    (code, format!("{output}{error}"))
}

#[test]
fn healthcheck_without_an_instance_fails() {
    let (code, log) = healthcheck(&[
        ("ADNT_HTTP_LISTEN_ADDRESS", "127.0.0.1:1"),
        ("ADNT_HTTP_PUBLIC_URL", "https://adunata.example.org"),
        ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
        ("ADNT_SMTP_HOST", "mail.example.org"),
        ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
        ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
    ]);
    assert_eq!(code, Some(1));
    assert_eq!(log.lines().count(), 1, "{log}");
    assert!(log.contains("cannot be reached"), "{log}");
    assert!(!log.contains("127.0.0.1:1"), "{log}");
}

#[test]
fn healthcheck_with_settings_missing_fails() {
    let (code, log) = healthcheck(&[("ADNT_DATABASE_URL", UNREACHABLE_DATABASE)]);
    assert_eq!(code, Some(1));
    assert_eq!(log.lines().count(), 1, "{log}");
    assert!(log.contains("configuration is invalid"), "{log}");
    assert!(!log.contains(UNREACHABLE_DATABASE), "{log}");
}

#[test]
fn unknown_command() {
    let (code, _, error) = run(&["serv"], &[]);
    assert_eq!(code, Some(2));
    assert!(error.contains("serve"), "{error}");
}

/// Nothing listens on port 1, so the connection is refused until the timeout, which a later attempt may not meet.
#[test]
fn unreachable_database_is_a_temporary_failure() {
    let (code, log) = serve(
        &[],
        &[
            ("ADNT_HTTP_PUBLIC_URL", "https://adunata.example.org"),
            ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
            ("ADNT_SMTP_HOST", "mail.example.org"),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ],
    );
    assert_eq!(code, Some(75));
    assert!(log.contains("database is not ready"), "{log}");
}

/// The settings of a confined instance reach the readiness check instead of failing as a configuration problem.
#[test]
fn healthcheck_accepts_confinement_settings() {
    let (code, log) = healthcheck(&[
        ("ADNT_HTTP_LISTEN_ADDRESS", "127.0.0.1:1"),
        ("ADNT_HTTP_PUBLIC_URL", "https://test.example.org"),
        ("ADNT_DATABASE_URL", UNREACHABLE_DATABASE),
        ("ADNT_SMTP_HOST", "mail.example.org"),
        ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
        ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ("ADNT_MAIL_CONFINE", "true"),
        ("ADNT_MAIL_CONFINE_TO", "test@example.org"),
    ]);
    assert_eq!(code, Some(1));
    assert!(log.contains("cannot be reached"), "{log}");
}

#[test]
fn config_checks_its_arguments_before_the_configuration_and_the_database() {
    let settings = [
        ("ADNT_HTTP_PUBLIC_URL", "https://adunata.example.org"),
        (
            "ADNT_DATABASE_URL",
            "postgres://adunata@localhost/adunata?host=/nonexistent",
        ),
        ("ADNT_SMTP_HOST", "mail.example.org"),
        ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
        ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ("ADNT_MAIL_CONFINE", "true"),
        ("ADNT_MAIL_CONFINE_TO", "test@example.org"),
    ];
    for (arguments, variables, code) in [
        (vec!["config", "ensemble.title"], &[][..], 2),
        (vec!["config", "retention.comment-days", "soon"], &[], 2),
        (vec!["config", "smtp.password", "s3cret"], &[], 78),
        (vec!["config", "--list"], &[], 78),
        (vec!["config", "smtp.password", "s3cret"], &settings, 75),
        (vec!["config", "smtp.port"], &settings, 75),
    ] {
        let (found, output, error) = run(&arguments, variables);
        assert_eq!(found, Some(code), "{arguments:?}: {output}{error}");
        assert!(!format!("{output}{error}").contains("s3cret"));
        assert_eq!(output, "", "{arguments:?}");
        if code == 2 {
            assert!(error.contains(arguments[1]), "{error}");
        }
    }
}

#[test]
fn unknown_variable_is_named_without_its_value_in_every_command() {
    let (code, document, log) = run(
        &["openapi"],
        &[("ADNT_RETENTION_REMARK_DAYS", "kept-to-myself")],
    );
    assert_eq!(code, Some(0));
    assert!(document.starts_with('{'), "{document}");
    assert_eq!(
        log.matches("ADNT_RETENTION_REMARK_DAYS").count(),
        1,
        "{log}"
    );
    assert!(!log.contains("kept-to-myself"), "{log}");
}

mod integration {
    use sqlx::postgres::{PgConnectOptions, PgPool};
    use sqlx::{AssertSqlSafe, Connection, PgConnection};

    use super::*;

    fn server_url() -> url::Url {
        let from_files = || {
            [".env.local", ".env"].iter().find_map(|name| {
                std::fs::read_to_string(name)
                    .ok()?
                    .lines()
                    .find_map(|line| line.strip_prefix("ADNT_DATABASE_URL="))
                    .filter(|url| !url.is_empty())
                    .map(str::to_owned)
            })
        };
        std::env::var("ADNT_DATABASE_URL")
            .ok()
            .filter(|url| !url.is_empty())
            .or_else(from_files)
            .expect("ADNT_DATABASE_URL must name the test database server")
            .parse()
            .expect("ADNT_DATABASE_URL must be a PostgreSQL URL")
    }

    fn url_of_database(name: &str) -> url::Url {
        let mut url = server_url();
        let kept: Vec<(String, String)> = url
            .query_pairs()
            .filter(|(key, _)| key != "dbname")
            .map(|(key, value)| (key.into_owned(), value.into_owned()))
            .collect();
        url.set_query(None);
        if !kept.is_empty() {
            url.query_pairs_mut().extend_pairs(kept);
        }
        url.set_path(name);
        url
    }

    type Case<'a> = (&'a [&'a str], &'a [(&'a str, &'a str)], &'a str);

    async fn execute(statement: String) {
        let mut server = PgConnection::connect(server_url().as_str())
            .await
            .expect("test database server must be reachable");
        sqlx::raw_sql(AssertSqlSafe(statement))
            .execute(&mut server)
            .await
            .expect("test user must be allowed to manage databases");
    }

    struct TestDatabase(String);

    impl Drop for TestDatabase {
        fn drop(&mut self) {
            let statement = format!(r#"DROP DATABASE "{}" WITH (FORCE)"#, self.0);
            let dropped = std::thread::spawn(move || {
                tokio::runtime::Runtime::new()
                    .expect("runtime must start")
                    .block_on(execute(statement));
            });
            dropped.join().expect("test database must be droppable");
        }
    }

    async fn applied_migrations(pool: &PgPool) -> Vec<(i64, Vec<u8>)> {
        sqlx::query_as("SELECT version, checksum FROM _sqlx_migrations ORDER BY version")
            .fetch_all(pool)
            .await
            .expect("table of applied migrations must be readable")
    }

    #[tokio::test]
    async fn refused_setting_stops_before_a_pending_migration() {
        let name = format!("adunata_test_startup_{}", std::process::id());
        execute(format!(r#"CREATE DATABASE "{name}""#)).await;
        let _database = TestDatabase(name.clone());
        let url = url_of_database(&name);
        let options: PgConnectOptions = url.as_str().parse().unwrap();
        assert_eq!(options.get_database(), Some(name.as_str()));
        let pool = PgPool::connect_with(options).await.unwrap();
        let migrator = sqlx::migrate!();
        let newest = migrator.iter().map(|migration| migration.version).max();
        let pending = newest.expect("at least one migration must exist");
        migrator.run_to(pending - 1, &pool).await.unwrap();
        let before = applied_migrations(&pool).await;

        let file = configuration_file("unknown-key.toml", "[smpt]\nhost = \"localhost\"\n");
        let occupied = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = occupied.local_addr().unwrap().to_string();
        let settings = [
            ("ADNT_HTTP_PUBLIC_URL", "https://adunata.example.org"),
            ("ADNT_HTTP_LISTEN_ADDRESS", address.as_str()),
            ("ADNT_DATABASE_URL", url.as_str()),
            ("ADNT_MAIL_SENDER", "Adunata <adunata@example.org>"),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin"),
        ];
        let host = ("ADNT_SMTP_HOST", "mail.example.org");
        let cases: [Case; 4] = [
            (&["--config", &file], &[host], "smpt.host"),
            (&[], &[], "ADNT_SMTP_HOST is required"),
            (
                &[],
                &[host, ("ADNT_SMTP_ENCRYPTION", "ssl")],
                "ADNT_SMTP_ENCRYPTION must be",
            ),
            (
                &[],
                &[host, ("ADNT_SMTP_PASSWORD_FILE", "/nonexistent/password")],
                "which cannot be read",
            ),
        ];
        for (arguments, mail_server, refusal) in cases {
            let variables = [&settings[..], mail_server].concat();
            let (code, log) = serve(arguments, &variables);
            assert_eq!(code, Some(78), "{log}");
            assert!(log.contains(refusal), "{log}");
            assert_eq!(applied_migrations(&pool).await, before, "{refusal}");
        }

        pool.close().await;
    }
}
