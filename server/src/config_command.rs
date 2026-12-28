use std::io::{ErrorKind, Write};

use clap::Args;
use sqlx::PgPool;

use crate::configuration::{
    Applying, CHANGEABLE, Configuration, Origin, StoredSettings, checked, setting_keys,
};
use crate::settings::{self, Changes, Unusable};
use crate::{database, exit_status_of_refusal};

pub const WRONG_ARGUMENTS: i32 = 2;
const REFUSED: i32 = 1;
const OUTPUT_LOST: i32 = 1;

#[derive(Args)]
pub struct ConfigArguments {
    /// Print every setting with its key, its value and its source, separated by tabs
    #[arg(long)]
    list: bool,
    /// Remove the setting from the database
    #[arg(long, value_name = "TABLE.KEY")]
    unset: Option<String>,
    /// Setting as its table and key, such as ensemble.name
    #[arg(value_name = "TABLE.KEY")]
    key: Option<String>,
    /// Value to store in the database, prints the current value when left out. Put -- before a value that starts with a dash
    #[arg(allow_hyphen_values = true)]
    value: Option<String>,
    #[arg(hide = true, allow_hyphen_values = true)]
    surplus: Vec<String>,
    #[arg(hide = true, last = true)]
    escaped: Vec<String>,
}

#[derive(Debug, PartialEq)]
pub enum Request {
    Read(String),
    List,
    Write { key: String, value: String },
    Unset(String),
}

#[derive(Debug, PartialEq)]
pub enum Refusal {
    Logged(i32),
    Unchangeable(String),
}

impl Refusal {
    pub fn report(self) -> i32 {
        match self {
            Self::Logged(status) => status,
            Self::Unchangeable(message) => {
                eprintln!("{message}");
                REFUSED
            }
        }
    }
}

impl From<Unusable> for Refusal {
    fn from(unusable: Unusable) -> Self {
        unusable.log();
        Self::Logged(unusable.exit_status())
    }
}

impl From<sqlx::Error> for Refusal {
    fn from(error: sqlx::Error) -> Self {
        Unusable::Unreadable(error).into()
    }
}

impl ConfigArguments {
    pub fn request(self) -> Result<Request, String> {
        let has_option_as_value = self.value.as_deref().is_some_and(looks_like_an_option);
        let mut escaped = self.escaped.into_iter();
        let key = self.key.or_else(|| escaped.next());
        let value = self.value.or_else(|| escaped.next());
        if !self.surplus.is_empty() || escaped.next().is_some() {
            return Err(
                "a setting takes one value, so put quotes around a value with spaces".to_owned(),
            );
        }
        match (self.list, self.unset, key, value) {
            (true, None, None, None) => Ok(Request::List),
            (false, Some(key), None, None) => known(key).map(Request::Unset),
            (false, None, Some(key), None) => known(key).map(Request::Read),
            (false, None, Some(key), Some(value)) => {
                let key = known(key)?;
                if has_option_as_value && CHANGEABLE.contains(&key.as_str()) {
                    return Err(format!(
                        "{key} takes a value that starts with a dash only after --"
                    ));
                }
                write(key, &value)
            }
            _ => Err(
                "expected a setting, a setting with a value, --unset with a setting or --list"
                    .to_owned(),
            ),
        }
    }
}

fn looks_like_an_option(value: &str) -> bool {
    value.starts_with('-') && value.parse::<i64>().is_err()
}

fn known(key: String) -> Result<String, String> {
    if setting_keys().contains(&key) {
        return Ok(key);
    }
    let name = key.split('=').next().unwrap_or_default();
    Err(format!("{name} is no setting"))
}

fn write(key: String, value: &str) -> Result<Request, String> {
    if !CHANGEABLE.contains(&key.as_str()) {
        let value = String::new();
        return Ok(Request::Write { key, value });
    }
    if value.trim().is_empty() {
        return Err(format!(
            "{key} needs a value, adunata config --unset {key} removes it from the database"
        ));
    }
    match checked(&key, value) {
        Ok(value) => Ok(Request::Write {
            key,
            value: value.unwrap_or_default(),
        }),
        Err(expected) => Err(format!("{key} must be {expected}")),
    }
}

pub async fn answer(request: Request, configuration: Configuration) -> Result<String, Refusal> {
    let pool = database::connect_to_current_schema(configuration.database)
        .await
        .map_err(|error| Refusal::Logged(exit_status_of_refusal(&error)))?;
    let given = configuration.given;
    let change = match request {
        Request::Read(key) => {
            let applying = printable(&key, given.applying(&key, &settings::read(&pool).await?))?;
            return Ok(applying
                .value
                .map_or_else(String::new, |value| value + "\n"));
        }
        Request::List => {
            let stored: StoredSettings = settings::read(&pool).await?;
            return setting_keys()
                .into_iter()
                .map(|key| {
                    let Applying { value, origin } =
                        printable(&key, given.applying(&key, &stored))?;
                    let value = value.unwrap_or_default();
                    Ok(format!("{key}\t{value}\t{origin}\n"))
                })
                .collect();
        }
        Request::Write { key, value } => (key, Some(value)),
        Request::Unset(key) => (key, None),
    };
    let key = change.0.as_str();
    let changeable = CHANGEABLE.contains(&key);
    if given.locks(key) || !changeable {
        let origin = given.applying(key, &StoredSettings::default()).origin;
        let way_out = if changeable {
            ""
        } else {
            ". Only the environment or the configuration file can set it"
        };
        return Err(Refusal::Unchangeable(format!(
            "{key} stays as it is, because its value comes from this source: {origin}{way_out}"
        )));
    }
    store(&pool, &Changes::from([change]))
        .await
        .map_err(|error| {
            tracing::error!(%error, "setting could not be stored");
            Refusal::Logged(database::exit_status(&error))
        })?;
    Ok(String::new())
}

async fn store(pool: &PgPool, changes: &Changes) -> Result<(), sqlx::Error> {
    settings::store(&mut *pool.acquire().await?, changes).await
}

fn printable(key: &str, applying: Applying) -> Result<Applying, Refusal> {
    if applying.origin == Origin::Database
        && let Some(Err(expected)) = applying.value.as_deref().map(|value| checked(key, value))
    {
        return Err(
            Unusable::Invalid(vec![format!("{key} in the database must be {expected}")]).into(),
        );
    }
    Ok(Applying {
        value: applying.value.map(|value| {
            value
                .trim_end_matches(['\r', '\n'])
                .replace(char::is_control, " ")
        }),
        ..applying
    })
}

pub fn print(output: &str, mut target: impl Write) -> Result<(), Refusal> {
    let written = target
        .write_all(output.as_bytes())
        .and_then(|()| target.flush());
    match written {
        Err(error) if error.kind() != ErrorKind::BrokenPipe => {
            tracing::error!(%error, "output could not be written");
            Err(Refusal::Logged(OUTPUT_LOST))
        }
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use clap::Parser;

    use super::*;

    #[derive(Parser)]
    struct Line {
        #[arg(long)]
        config: Option<String>,
        #[command(flatten)]
        arguments: ConfigArguments,
    }

    fn request(arguments: &[&str]) -> Result<Request, String> {
        let line = ["config"].iter().chain(arguments);
        Line::try_parse_from(line)
            .map_err(|error| error.to_string())?
            .arguments
            .request()
    }

    struct Failing(ErrorKind);

    impl Write for Failing {
        fn write(&mut self, bytes: &[u8]) -> std::io::Result<usize> {
            Ok(bytes.len())
        }

        fn flush(&mut self) -> std::io::Result<()> {
            Err(self.0.into())
        }
    }

    #[test]
    fn lost_output_fails_unless_the_reader_closed_it() {
        assert_eq!(
            print("30\n", Failing(ErrorKind::StorageFull)),
            Err(Refusal::Logged(1))
        );
        assert_eq!(print("30\n", Failing(ErrorKind::BrokenPipe)), Ok(()));
    }

    #[test]
    fn each_form_is_understood() {
        let key = "retention.comment-days".to_owned();
        assert_eq!(request(&["--list"]), Ok(Request::List));
        assert_eq!(request(&[&key]), Ok(Request::Read(key.clone())));
        assert_eq!(request(&["--unset", &key]), Ok(Request::Unset(key.clone())));
        let value = "never".to_owned();
        assert_eq!(
            request(&[&key, "never"]),
            Ok(Request::Write {
                key: key.clone(),
                value
            })
        );
    }

    #[test]
    fn empty_value_of_a_setting_of_the_start_gets_no_advice_to_unset_it() {
        let key = "smtp.port".to_owned();
        let value = String::new();
        assert_eq!(request(&[&key, ""]), Ok(Request::Write { key, value }));
    }

    #[test]
    fn value_that_starts_with_a_dash_is_accepted_after_the_separator() {
        let write = |key: &str, value: &str| {
            Ok(Request::Write {
                key: key.to_owned(),
                value: value.to_owned(),
            })
        };
        let name = "ensemble.name";
        for arguments in [[name, "--", "-Choir"], ["--", name, "-Choir"]] {
            assert_eq!(request(&arguments), write(name, "-Choir"));
        }
        assert_eq!(request(&[name, "--", "--list"]), write(name, "--list"));
    }

    #[test]
    fn option_after_the_value_is_no_part_of_it() {
        let line = [
            "config",
            "ensemble.name",
            "Lindenhall",
            "--config",
            "a.toml",
        ];
        let line = Line::try_parse_from(line).unwrap();
        assert_eq!(line.config.as_deref(), Some("a.toml"));
        assert_eq!(line.arguments.value.as_deref(), Some("Lindenhall"));
    }

    #[test]
    fn wrong_arguments_name_the_key_and_the_format() {
        for (arguments, part) in [
            (vec!["ensemble.title"], "ensemble.title is no setting"),
            (
                vec!["--unset", "ensemble.title"],
                "ensemble.title is no setting",
            ),
            (
                vec!["retention.comment-days", "soon"],
                "retention.comment-days must be never or a whole number of days from 0",
            ),
            (
                vec!["retention.comment-days", "-1"],
                "retention.comment-days must be never or a whole number of days from 0",
            ),
            (vec!["ensemble.name", "--json"], "starts with a dash"),
            (vec!["contact.mail", "-q"], "starts with a dash"),
            (vec!["contact.mail", "--", "-q"], "contact.mail must be"),
            (
                vec!["contact.mail", "orga@example.org\u{feff}"],
                "contact.mail must be",
            ),
            (vec!["ensemble.name", ""], "--unset ensemble.name"),
            (vec!["ensemble.name", "  "], "--unset ensemble.name"),
            (vec![], "expected a setting"),
            (vec!["--list", "ensemble.name"], "expected a setting"),
            (vec!["ensemble.name", "--list"], "expected a setting"),
            (
                vec!["--list", "--unset", "ensemble.name"],
                "expected a setting",
            ),
        ] {
            let message = request(&arguments).unwrap_err();
            assert!(message.contains(part), "{arguments:?}: {message}");
        }
    }

    #[test]
    fn wrong_arguments_never_repeat_a_value() {
        for arguments in [
            vec!["smtp.password=s3cret"],
            vec!["smtp.password", "--", "one", "s3cret"],
            vec!["smtp.password", "one", "s3cret"],
            vec!["smtp.password", "one", "-s3cret"],
            vec!["--unset", "smtp.password", "s3cret"],
            vec!["contact.mail", "s3cret"],
            vec!["contact.mail", "--s3cret"],
            vec!["contact.mail", "--", "--s3cret"],
            vec!["--unset", "smtp.password", "--", "s3cret"],
        ] {
            let message = request(&arguments).unwrap_err();
            assert!(!message.contains("s3cret"), "{arguments:?}: {message}");
        }
    }
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::Request as HttpRequest;
    use serde_json::{Value, json};
    use tower::ServiceExt;

    use super::*;
    use crate::api;
    use crate::configuration::testing::configuration;
    use crate::database::testing::{
        database_one_migration_behind, fresh_database, update_that_ends_the_support,
        update_to_next_release,
    };
    use crate::settings::testing::set;
    use crate::test_logs::logged_while;

    fn read(key: &str) -> Request {
        Request::Read(key.to_owned())
    }

    fn write(key: &str, value: &str) -> Request {
        super::write(key.to_owned(), value).unwrap()
    }

    fn unset(key: &str) -> Request {
        Request::Unset(key.to_owned())
    }

    async fn answer_with(
        pool: &PgPool,
        environment: &[(&str, &str)],
        request: Request,
    ) -> Result<String, Refusal> {
        let options = pool.connect_options().as_ref().clone();
        answer(request, configuration(environment, options)).await
    }

    async fn stored(pool: &PgPool) -> Vec<(String, String)> {
        sqlx::query_as("SELECT name, value FROM configuration.settings ORDER BY name")
            .fetch_all(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn written_value_applies_until_it_is_removed() {
        let database = fresh_database().await;
        let pool = database.pool();
        let key = "retention.comment-days";
        for (request, output) in [
            (write(key, "never"), ""),
            (read(key), "never\n"),
            (unset(key), ""),
            (read(key), "30\n"),
            (unset(key), ""),
            (read("ensemble.name"), ""),
            (read("smtp.port"), "587\n"),
        ] {
            let form = format!("{request:?}");
            assert_eq!(
                answer_with(&pool, &[], request).await,
                Ok(output.to_owned()),
                "{form}"
            );
        }
    }

    #[tokio::test]
    async fn list_names_every_setting_with_value_and_source() {
        let database = fresh_database().await;
        let pool = database.pool();
        set(&pool, "retention.comment-days", Some("90")).await;
        let list = answer_with(&pool, &[], Request::List).await.unwrap();
        let lines: Vec<&str> = list.lines().collect();
        assert_eq!(lines.len(), setting_keys().len());
        for line in [
            "smtp.host\tmail.example.org\tenvironment",
            "retention.comment-days\t90\tdatabase",
            "smtp.port\t587\tdefault",
            "ensemble.name\t\tdefault",
            "smtp.password\tnot set\tdefault",
        ] {
            assert!(lines.contains(&line), "{line:?} is missing in {list}");
        }
    }

    #[tokio::test]
    async fn value_of_several_lines_is_printed_as_one_line() {
        let database = fresh_database().await;
        let environment = [(
            "ADNT_HTTP_TRUSTED_PROXIES",
            "10.0.0.0/8,\n\t172.18.0.0/16\r\n",
        )];
        let list = answer_with(&database.pool(), &environment, Request::List)
            .await
            .unwrap();
        assert_eq!(list.lines().count(), setting_keys().len());
        assert!(
            list.contains("http.trusted-proxies\t10.0.0.0/8,  172.18.0.0/16\tenvironment\n"),
            "{list}"
        );
        assert_eq!(
            answer_with(&database.pool(), &environment, read("http.trusted-proxies")).await,
            Ok("10.0.0.0/8,  172.18.0.0/16\n".to_owned())
        );
    }

    #[tokio::test]
    async fn no_output_holds_a_password() {
        let database = fresh_database().await;
        let pool = database.pool();
        let file = std::env::temp_dir().join(format!("adunata-config-{}", std::process::id()));
        std::fs::write(&file, "s3cret").unwrap();
        let path = file.to_str().unwrap();
        for url in [
            "postgres://adunata:s3cret@db.example.org/adunata",
            "postgres://adunata@db.example.org/adunata?password=s3cret",
        ] {
            let environment = [
                ("ADNT_DATABASE_URL", url),
                ("ADNT_DATABASE_PASSWORD", "s3cret"),
                ("ADNT_SMTP_USERNAME", "mailer"),
                ("ADNT_SMTP_PASSWORD_FILE", path),
            ];
            let list = answer_with(&pool, &environment, Request::List)
                .await
                .unwrap();
            assert!(!list.contains("s3cret"), "{list}");
            for line in [
                "database.password\tset\tenvironment\n".to_owned(),
                "smtp.password\tset\tenvironment\n".to_owned(),
                format!("smtp.password-file\t{path}\tenvironment\n"),
            ] {
                assert!(list.contains(&line), "{line:?} is missing in {list}");
            }
            let url = answer_with(&pool, &environment, read("database.url"))
                .await
                .unwrap();
            assert!(url.contains("***") && !url.contains("s3cret"), "{url}");
            assert_eq!(
                answer_with(&pool, &environment, read("smtp.password")).await,
                Ok("set\n".to_owned())
            );
        }
        std::fs::remove_file(&file).unwrap();
    }

    #[tokio::test]
    async fn refusal_names_setting_and_source_and_changes_nothing() {
        let database = fresh_database().await;
        let pool = database.pool();
        set(&pool, "ensemble.name", Some("Stored")).await;
        let environment = [("ADNT_ENSEMBLE_NAME", "Lindenhall")];
        let start = "Only the environment or the configuration file can set it";
        for (request, parts) in [
            (
                write("ensemble.name", "Other"),
                ["ensemble.name", "environment"],
            ),
            (unset("ensemble.name"), ["ensemble.name", "environment"]),
            (write("smtp.port", "25"), ["smtp.port", "default"]),
            (write("smtp.port", "25"), ["smtp.port", start]),
            (unset("smtp.host"), ["smtp.host", start]),
            (write("smtp.password", "s3cret"), ["smtp.password", start]),
        ] {
            let Err(Refusal::Unchangeable(message)) =
                answer_with(&pool, &environment, request).await
            else {
                panic!("{parts:?} must be refused");
            };
            for part in parts {
                assert!(message.contains(part), "{part} is missing in {message}");
            }
            assert!(!message.contains("s3cret"), "{message}");
        }
        assert_eq!(
            stored(&pool).await,
            [("ensemble.name".to_owned(), "Stored".to_owned())]
        );
    }

    #[tokio::test]
    async fn invalid_stored_value_is_never_printed_and_can_be_repaired() {
        let database = fresh_database().await;
        let pool = database.pool();
        let key = "retention.comment-days";
        set(&pool, key, Some("soon")).await;
        for request in [read(key), Request::List] {
            let (outcome, records) = logged_while(answer_with(&pool, &[], request)).await;
            assert_eq!(outcome, Err(Refusal::Logged(65)));
            let log = Value::from(records).to_string();
            assert!(log.contains(key) && !log.contains("soon"), "{log}");
        }
        assert_eq!(
            answer_with(&pool, &[], read("retention.response-days")).await,
            Ok("365\n".to_owned())
        );
        assert_eq!(answer_with(&pool, &[], unset(key)).await, Ok(String::new()));
        assert_eq!(
            answer_with(&pool, &[], read(key)).await,
            Ok("30\n".to_owned())
        );
    }

    #[tokio::test]
    async fn failed_store_is_not_logged_as_a_failed_read() {
        let database = fresh_database().await;
        let pool = database.pool();
        sqlx::query("ALTER TABLE configuration.settings ADD CHECK (value <> 'Lindenhall')")
            .execute(&pool)
            .await
            .unwrap();
        let request = write("ensemble.name", "Lindenhall");
        let (outcome, records) = logged_while(answer_with(&pool, &[], request)).await;
        assert_eq!(outcome, Err(Refusal::Logged(1)));
        let log = Value::from(records).to_string();
        assert!(log.contains("setting could not be stored"), "{log}");
        assert!(!log.contains("cannot be read"), "{log}");
        assert!(!log.contains("Lindenhall"), "{log}");
    }

    #[tokio::test]
    async fn running_server_shows_a_written_value_in_the_next_request() {
        let database = fresh_database().await;
        let pool = database.pool();
        let router = api::router(api::testing::state(pool.clone()));
        let links = async || {
            let request = HttpRequest::get("/api/legal-links")
                .body(Body::empty())
                .unwrap();
            let response = router.clone().oneshot(request).await.unwrap();
            let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
            serde_json::from_slice::<Value>(&bytes).unwrap()
        };
        assert_eq!(links().await, json!({}));
        answer_with(&pool, &[], write("ensemble.name", "Lindenhall"))
            .await
            .unwrap();
        assert_eq!(links().await, json!({ "ensembleName": "Lindenhall" }));
    }

    mod own_schema {
        use super::*;

        fn every_form() -> [Request; 5] {
            [
                read("smtp.port"),
                Request::List,
                write("ensemble.name", "Lindenhall"),
                write("smtp.port", "25"),
                unset("ensemble.name"),
            ]
        }

        #[tokio::test]
        async fn every_form_answers_on_a_newer_schema_as_on_its_own() {
            let own = fresh_database().await;
            let newer = fresh_database().await;
            update_to_next_release(&newer.pool(), &["CREATE TABLE public.added (id BIGINT)"]).await;
            for (on_own, on_newer) in every_form().into_iter().zip(every_form()) {
                assert_eq!(
                    answer_with(&newer.pool(), &[], on_newer).await,
                    answer_with(&own.pool(), &[], on_own).await
                );
                assert_eq!(stored(&newer.pool()).await, stored(&own.pool()).await);
            }
        }

        #[tokio::test]
        async fn every_form_refuses_a_database_that_does_not_fit_the_release() {
            let behind = database_one_migration_behind().await;
            let unsupported = fresh_database().await;
            update_that_ends_the_support(&unsupported.pool()).await;
            for pool in [
                PgPool::connect_with(behind.options()).await.unwrap(),
                unsupported.pool(),
            ] {
                for request in every_form() {
                    assert_eq!(
                        answer_with(&pool, &[], request).await,
                        Err(Refusal::Logged(65))
                    );
                }
            }
        }
    }
}
