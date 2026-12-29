use std::collections::HashMap;
use std::fmt;
use std::net::{IpAddr, SocketAddr};
use std::path::Path;

use axum::http::Uri;
use lettre::message::Mailbox;
use lettre::transport::smtp::extension::ClientId;
use roster_application::{
    MailAddress, PersonName, Refusal, holds_character_refused_in_mail_address,
};
use sqlx::postgres::PgConnectOptions;
use time::{Date, OffsetDateTime, PrimitiveDateTime};

use crate::time_zones::{time_zone_named, wall_clock_of};

const DEFAULT_LISTEN_ADDRESS: &str = "127.0.0.1:8080";
const DEFAULT_SMTP_PORT: &str = "587";
const DEFAULT_SMTP_ENCRYPTION: &str = "starttls";
const DEFAULT_MAIL_RETRY_HOURS: &str = "24";
const DEFAULT_LANGUAGE: &str = "en";
const DEFAULT_TRUSTED_PROXIES: &str = "127.0.0.1/32,::1/128";
const DEFAULT_RETENTION_COMMENT_DAYS: &str = "30";
const DEFAULT_RETENTION_RESPONSE_DAYS: &str = "365";
const FIRST_ORGANIZER_MAIL: &str = "ADNT_BOOTSTRAP_ORGANIZER_MAIL";
const MAIL_CONFINE: &str = "ADNT_MAIL_CONFINE";
const MAIL_CONFINE_TO: &str = "ADNT_MAIL_CONFINE_TO";
const ENSEMBLE_NAME: &str = "ADNT_ENSEMBLE_NAME";
const DATABASE_URL: &str = "database.url";
const TIME_ZONE: &str = "localization.time-zone";
const PREFIX: &str = "ADNT_";
pub const CONFIG_FILE: &str = "ADNT_CONFIG_FILE";
const PASSWORD_SET: &str = "set";
const PASSWORD_NOT_SET: &str = "not set";
const MASK: &str = "***";
const MAX_ENSEMBLE_NAME_LENGTH: usize = 60;
const MAX_WEB_ADDRESS_LENGTH: usize = 2000;
const MAX_DOMAIN_NAME_LENGTH: usize = 253;
const MAX_LABEL_LENGTH: usize = 63;
const IPV6_TAG: &str = "IPv6:";
const MAX_PERIOD_LENGTH: usize = 10;
const PERIOD_FORMAT: &str =
    "never or a whole number of days from 0 to 4294967295 with at most 10 digits";

pub const CHANGEABLE: [&str; 7] = [
    "ensemble.name",
    "contact.mail",
    "legal.privacy-url",
    "legal.imprint-url",
    "localization.default-language",
    "retention.comment-days",
    "retention.response-days",
];

const RETENTION_PERIODS: [&str; 2] = ["retention.comment-days", "retention.response-days"];

pub struct Configuration {
    pub listen_address: SocketAddr,
    pub public_url: PublicUrl,
    pub database: PgConnectOptions,
    pub smtp: Smtp,
    pub mail_sender: Mailbox,
    pub mail_retry_hours: u32,
    pub time_zone: InstanceTimeZone,
    pub trusted_proxies: Vec<Network>,
    pub first_organizer: Option<FirstOrganizer>,
    pub mail_confinement: MailConfinement,
    pub given: GivenSettings,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Changeable {
    pub default_language: String,
    pub retention: Retention,
    pub legal_links: LegalLinks,
    pub contact_mail: Option<lettre::Address>,
    pub ensemble_name: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Origin {
    Environment,
    ConfigurationFile,
    LocalSettingsFile,
    SharedSettingsFile,
    Database,
    Default,
}

const ORIGINS_OF_THE_OPERATOR: [Origin; 4] = [
    Origin::Environment,
    Origin::ConfigurationFile,
    Origin::LocalSettingsFile,
    Origin::SharedSettingsFile,
];

impl fmt::Display for Origin {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(match self {
            Self::Environment => "environment",
            Self::ConfigurationFile => "configuration file",
            Self::LocalSettingsFile => ".env.local",
            Self::SharedSettingsFile => ".env",
            Self::Database => "database",
            Self::Default => "default",
        })
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Applying {
    pub value: Option<String>,
    pub origin: Origin,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct StoredSettings(HashMap<String, String>);

impl StoredSettings {
    pub fn new(rows: Vec<(String, String)>) -> Self {
        Self(
            rows.into_iter()
                .filter_map(|(key, value)| {
                    let value = significant(&variable_of(&key), value)?;
                    Some((key, value))
                })
                .collect(),
        )
    }

    pub fn with_last_values_for_invalid_ones(self, last: &Self) -> Self {
        let usable = self.0.into_iter().filter_map(|(key, value)| {
            let value = match checked(&key, &value) {
                Ok(_) => value,
                Err(_) => last.0.get(&key)?.clone(),
            };
            Some((key, value))
        });
        Self(usable.collect())
    }
}

#[derive(Clone, Default)]
pub struct GivenSettings(HashMap<String, Applying>);

impl GivenSettings {
    fn from_sources(sources: &[Source]) -> Self {
        let mut given = HashMap::new();
        for key in setting_keys() {
            let variable = variable_of(&key);
            let first = sources
                .iter()
                .zip(ORIGINS_OF_THE_OPERATOR)
                .find_map(|(source, origin)| Some((value_in(source, &variable)?, origin)));
            if let Some((value, origin)) = first {
                let value = match key.as_str() {
                    DATABASE_URL => without_password(&value),
                    TIME_ZONE => name_in_the_database(value),
                    _ => value,
                };
                let value = Some(value);
                given.insert(key, Applying { value, origin });
            }
        }
        Self(given)
    }

    fn describe_password(&mut self, table: &str, sources: &[Source], is_set: bool) {
        let plain = variable_name(table, "password");
        let file = variable_name(table, "password-file");
        let origin = sources
            .iter()
            .zip(ORIGINS_OF_THE_OPERATOR)
            .find(|(source, _)| source(&plain).is_some() || source(&file).is_some())
            .map_or(Origin::Default, |(_, origin)| origin);
        let value = if is_set {
            PASSWORD_SET
        } else {
            PASSWORD_NOT_SET
        };
        self.0.insert(
            format!("{table}.password"),
            Applying {
                value: Some(value.to_owned()),
                origin,
            },
        );
    }

    pub fn has_mail_password(&self) -> bool {
        self.0
            .get("smtp.password")
            .is_some_and(|password| password.value.as_deref() == Some(PASSWORD_SET))
    }

    pub fn locks(&self, key: &str) -> bool {
        self.0.contains_key(key)
    }

    pub fn applying(&self, key: &str, stored: &StoredSettings) -> Applying {
        if let Some(given) = self.0.get(key) {
            return given.clone();
        }
        match stored.0.get(key) {
            Some(value) => Applying {
                value: Some(value.clone()),
                origin: Origin::Database,
            },
            None => Applying {
                value: default_of(key).map(str::to_owned),
                origin: Origin::Default,
            },
        }
    }

    pub fn shortened_periods(
        &self,
        before: &StoredSettings,
        after: &StoredSettings,
    ) -> Vec<&'static str> {
        let period = |key, stored| {
            self.applying(key, stored)
                .value
                .as_deref()
                .and_then(RetentionPeriod::parse)
        };
        RETENTION_PERIODS
            .into_iter()
            .filter(|key| period(key, after) < period(key, before))
            .collect()
    }

    pub fn changeable(&self, stored: &StoredSettings) -> Result<Changeable, Vec<Problem>> {
        let variable = |name: &str| {
            let key = CHANGEABLE.iter().find(|key| variable_of(key) == name)?;
            self.applying(key, stored).value
        };
        let mut problems = Vec::new();
        match Changeable::load(&mut problems, &variable) {
            Some(changeable) if problems.is_empty() => Ok(changeable),
            _ => Err(problems.into_iter().map(Problem::in_the_database).collect()),
        }
    }
}

pub fn checked(key: &str, value: &str) -> Result<Option<String>, &'static str> {
    let Some(value) =
        significant(&variable_of(key), value.to_owned()).filter(|value| !value.is_empty())
    else {
        return Ok(None);
    };
    let stored = StoredSettings(HashMap::from([(key.to_owned(), value.clone())]));
    let problems = GivenSettings::default().changeable(&stored).err();
    match problems.as_deref() {
        None if is_link(key) => Ok(Some(without_outer_spaces(&value).to_owned())),
        None => Ok(Some(value)),
        Some([Problem::InvalidInDatabase { expected, .. }, ..]) => Err(expected),
        Some(_) => Err("a valid value"),
    }
}

pub fn max_length_of(key: &str) -> Option<usize> {
    match key {
        "ensemble.name" => Some(MAX_ENSEMBLE_NAME_LENGTH),
        _ if is_link(key) => Some(MAX_WEB_ADDRESS_LENGTH),
        _ => None,
    }
}

fn is_link(key: &str) -> bool {
    matches!(key, "legal.privacy-url" | "legal.imprint-url")
}

fn without_outer_spaces(address: &str) -> &str {
    address.trim_matches(|c: char| c.is_whitespace() && !c.is_control())
}

pub fn setting_keys() -> Vec<String> {
    SETTINGS
        .iter()
        .map(|(table, key)| format!("{table}.{key}"))
        .collect()
}

fn variable_of(key: &str) -> String {
    let (table, key) = key.split_once('.').unwrap_or_default();
    variable_name(table, key)
}

pub fn default_of(key: &str) -> Option<&'static str> {
    match key {
        "http.listen-address" => Some(DEFAULT_LISTEN_ADDRESS),
        "http.trusted-proxies" => Some(DEFAULT_TRUSTED_PROXIES),
        "smtp.port" => Some(DEFAULT_SMTP_PORT),
        "smtp.encryption" => Some(DEFAULT_SMTP_ENCRYPTION),
        "mail.retry-hours" => Some(DEFAULT_MAIL_RETRY_HOURS),
        "localization.default-language" => Some(DEFAULT_LANGUAGE),
        "retention.comment-days" => Some(DEFAULT_RETENTION_COMMENT_DAYS),
        "retention.response-days" => Some(DEFAULT_RETENTION_RESPONSE_DAYS),
        _ => None,
    }
}

fn value_in(source: Source, variable: &str) -> Option<String> {
    significant(variable, source(variable)?)
}

fn significant(variable: &str, value: String) -> Option<String> {
    if variable != ENSEMBLE_NAME {
        return Some(value);
    }
    let name = value.trim();
    (!name.is_empty()).then(|| name.to_owned())
}

fn without_password(database_url: &str) -> String {
    let Ok(mut url) = url::Url::parse(database_url) else {
        return MASK.to_owned();
    };
    if url.password().is_some() && url.set_password(Some(MASK)).is_err() {
        return MASK.to_owned();
    }
    let query = url.query().map(|query| {
        query
            .split('&')
            .map(
                |pair| match url::form_urlencoded::parse(pair.as_bytes()).next() {
                    Some((name, _)) if name == "password" => format!("password={MASK}"),
                    _ => pair.to_owned(),
                },
            )
            .collect::<Vec<_>>()
            .join("&")
    });
    url.set_query(query.as_deref());
    url.into()
}

/// The confinement settings that are present, and the redirect address while confinement is on.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct MailConfinement {
    pub present_settings: Vec<&'static str>,
    pub redirect: Option<lettre::Address>,
}

/// How long Adunata keeps personal data after the last day of a gathering.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Retention {
    pub comments: RetentionPeriod,
    pub responses: RetentionPeriod,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum RetentionPeriod {
    Days(u32),
    Never,
}

impl RetentionPeriod {
    fn parse(value: &str) -> Option<Self> {
        if value == "never" {
            return Some(Self::Never);
        }
        if value.len() > MAX_PERIOD_LENGTH {
            return None;
        }
        value.parse().ok().map(Self::Days)
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct LegalLinks {
    pub privacy: Option<String>,
    pub imprint: Option<String>,
}

/// The member whom Adunata makes organizer when an instance has none.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct FirstOrganizer {
    pub mail: String,
    pub first_name: String,
    pub last_name: String,
}

/// A network in CIDR notation, such as the one of a trusted reverse proxy.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Network {
    address: IpAddr,
    prefix: u8,
}

impl Network {
    pub fn parse(value: &str) -> Option<Self> {
        let (address, prefix) = value.trim().split_once('/')?;
        let address: IpAddr = address.parse().ok()?;
        let prefix: u8 = prefix.parse().ok()?;
        let bits = if address.is_ipv4() { 32 } else { 128 };
        (prefix <= bits).then_some(Self { address, prefix })
    }

    pub fn contains(&self, candidate: IpAddr) -> bool {
        match (self.address, candidate.to_canonical()) {
            (IpAddr::V4(network), IpAddr::V4(candidate)) => {
                let mask = u32::MAX
                    .checked_shl(32 - u32::from(self.prefix))
                    .unwrap_or(0);
                u32::from(network) & mask == u32::from(candidate) & mask
            }
            (IpAddr::V6(network), IpAddr::V6(candidate)) => {
                let mask = u128::MAX
                    .checked_shl(128 - u32::from(self.prefix))
                    .unwrap_or(0);
                u128::from(network) & mask == u128::from(candidate) & mask
            }
            _ => false,
        }
    }
}

pub struct Smtp {
    pub host: String,
    pub port: u16,
    pub encryption: Encryption,
    pub hello_name: Option<ClientId>,
    pub username: Option<String>,
    pub password: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Encryption {
    /// Starts unencrypted and upgrades with STARTTLS. The mail is not sent if the server cannot upgrade.
    StartTls,
    /// Encrypts from the first byte, usually on port 465.
    Tls,
    /// Sends without encryption. Only an explicit setting allows this.
    None,
}

impl Encryption {
    fn parse(value: &str) -> Option<Self> {
        match value {
            "starttls" => Some(Self::StartTls),
            "tls" => Some(Self::Tls),
            "none" => Some(Self::None),
            _ => None,
        }
    }
}

/// The address under which people reach the instance. Every link in a mail starts with it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PublicUrl {
    base: String,
}

impl PublicUrl {
    #[cfg(test)]
    pub fn parse(value: &str) -> Option<Self> {
        parse_public_url(value)
    }

    /// Scheme, host and port, as a browser sends them in the `Origin` header.
    pub fn origin(&self) -> String {
        let uri: Uri = self
            .base
            .parse()
            .expect("public URL was checked at start-up");
        let scheme = uri
            .scheme_str()
            .expect("public URL has a scheme")
            .to_ascii_lowercase();
        let host = uri
            .host()
            .expect("public URL has a host")
            .to_ascii_lowercase();
        let default_port = if scheme == "https" { 443 } else { 80 };
        match uri.port_u16().filter(|port| *port != default_port) {
            Some(port) => format!("{scheme}://{host}:{port}"),
            None => format!("{scheme}://{host}"),
        }
    }

    /// The port of an instance that runs on `localhost`, where browsers share cookies across ports. `None` for every other host.
    pub fn localhost_port(&self) -> Option<u16> {
        let uri: Uri = self
            .base
            .parse()
            .expect("public URL was checked at start-up");
        (uri.host() == Some("localhost")).then(|| uri.port_u16().unwrap_or(80))
    }

    pub fn link(&self, path: &str) -> String {
        format!("{}/{}", self.base, path.trim_start_matches('/'))
    }
}

/// The time zone of the instance, which decides the present day and is the default of a gathering with times.
#[derive(Clone, Debug)]
pub struct InstanceTimeZone {
    zone: jiff::tz::TimeZone,
}

impl InstanceTimeZone {
    pub fn parse(name: &str) -> Option<Self> {
        time_zone_named(name).map(|zone| Self { zone })
    }

    pub fn name(&self) -> &str {
        self.zone
            .iana_name()
            .expect("a zone found by its name has one")
    }

    pub fn today(&self) -> Date {
        self.wall_clock(OffsetDateTime::now_utc()).date()
    }

    fn wall_clock(&self, instant: OffsetDateTime) -> PrimitiveDateTime {
        let timestamp = jiff::Timestamp::new(
            instant.unix_timestamp(),
            i32::try_from(instant.nanosecond()).expect("nanoseconds fit into i32"),
        )
        .expect("every instant of time lies within the range of jiff");
        wall_clock_of(self.zone.to_datetime(timestamp))
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Problem {
    Missing {
        setting: &'static str,
    },
    Malformed {
        setting: &'static str,
        expected: &'static str,
    },
    InvalidInDatabase {
        key: String,
        expected: &'static str,
    },
    TooLong {
        setting: &'static str,
        limit: usize,
    },
    Unreadable {
        setting: &'static str,
        path: String,
    },
    RequiredWith {
        setting: &'static str,
        with: &'static str,
    },
    BothForms {
        plain: &'static str,
        file: &'static str,
    },
    UnusableFile {
        file: String,
        reason: String,
    },
    UnknownKey {
        file: String,
        key: String,
    },
    UnsupportedValue {
        file: String,
        key: String,
        expected: &'static str,
    },
    UnreadableSettingsFile {
        path: String,
    },
    MalformedSettingsLine {
        path: String,
        line: usize,
    },
    UnsupportedDatabaseParameter {
        parameter: String,
    },
    UnreadableAuthority {
        parameter: String,
        path: String,
    },
    LibpqVariable {
        variable: String,
    },
}

impl Problem {
    fn in_the_database(self) -> Self {
        let Self::Malformed { setting, expected } = self else {
            return self;
        };
        let key = CHANGEABLE
            .into_iter()
            .find(|key| variable_of(key) == setting)
            .unwrap_or(setting);
        Self::InvalidInDatabase {
            key: key.to_owned(),
            expected,
        }
    }
}

impl fmt::Display for Problem {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Missing { setting } => write!(formatter, "{setting} is required but not set"),
            Self::Malformed { setting, expected } => {
                write!(formatter, "{setting} must be {expected}")
            }
            Self::InvalidInDatabase { key, expected } => {
                write!(formatter, "{key} in the database must be {expected}")
            }
            Self::TooLong { setting, limit } => {
                write!(formatter, "{setting} must have at most {limit} characters")
            }
            Self::RequiredWith { setting, with } => {
                write!(formatter, "{setting} is required when {with} is set")
            }
            Self::BothForms { plain, file } => {
                write!(
                    formatter,
                    "{plain} and {file} are both set in the same source, set only one of them"
                )
            }
            Self::Unreadable { setting, path } => {
                write!(
                    formatter,
                    "{setting} names the file {path}, which cannot be read"
                )
            }
            Self::UnusableFile { file, reason } => {
                write!(formatter, "the configuration file {file} {reason}")
            }
            Self::UnknownKey { file, key } => {
                write!(
                    formatter,
                    "the configuration file {file} sets {key}, which is no setting"
                )
            }
            Self::UnsupportedValue {
                file,
                key,
                expected,
            } => write!(
                formatter,
                "{key} in the configuration file {file} must be {expected}"
            ),
            Self::UnreadableSettingsFile { path } => {
                write!(formatter, "the settings file {path} cannot be read")
            }
            Self::MalformedSettingsLine { path, line } => {
                write!(
                    formatter,
                    "line {line} of {path} must have the form KEY=value without quotes or trailing comments"
                )
            }
            Self::UnsupportedDatabaseParameter { parameter } => {
                write!(
                    formatter,
                    "ADNT_DATABASE_URL sets the parameter {parameter}, which Adunata does not support"
                )
            }
            Self::UnreadableAuthority { parameter, path } => {
                write!(
                    formatter,
                    "{parameter} in ADNT_DATABASE_URL names the file {path}, which cannot be read"
                )
            }
            Self::LibpqVariable { variable } => {
                write!(
                    formatter,
                    "the environment sets {variable}, which Adunata does not support, set TLS for the database in the parameters of ADNT_DATABASE_URL instead"
                )
            }
        }
    }
}

/// Every setting as its table and key. The name of each variable derives from them.
const SETTINGS: [(&str, &str); 28] = [
    ("http", "public-url"),
    ("http", "listen-address"),
    ("http", "trusted-proxies"),
    ("database", "url"),
    ("database", "password"),
    ("database", "password-file"),
    ("smtp", "host"),
    ("smtp", "port"),
    ("smtp", "encryption"),
    ("smtp", "hello-name"),
    ("smtp", "username"),
    ("smtp", "password"),
    ("smtp", "password-file"),
    ("mail", "sender"),
    ("mail", "retry-hours"),
    ("mail", "confine"),
    ("mail", "confine-to"),
    ("localization", "default-language"),
    ("localization", "time-zone"),
    ("retention", "comment-days"),
    ("retention", "response-days"),
    ("legal", "privacy-url"),
    ("legal", "imprint-url"),
    ("contact", "mail"),
    ("ensemble", "name"),
    ("bootstrap", "organizer-mail"),
    ("bootstrap", "organizer-first-name"),
    ("bootstrap", "organizer-last-name"),
];

/// The only setting that takes a boolean, which Adunata turns into `true` or `false`.
const SWITCH_SETTING: (&str, &str) = ("mail", "confine");

/// The only setting that takes an array, whose strings Adunata joins with commas.
const LIST_SETTING: (&str, &str) = ("http", "trusted-proxies");

/// Settings that the file accepts only as strings, so that a credential reaches the server exactly as written.
const CREDENTIAL_SETTINGS: [(&str, &str); 3] = [
    ("database", "password"),
    ("smtp", "username"),
    ("smtp", "password"),
];

fn unknown_variables(names: impl Iterator<Item = String>) -> Vec<String> {
    let known: Vec<String> = setting_keys().iter().map(|key| variable_of(key)).collect();
    let mut unknown: Vec<String> = names
        .filter(|name| name.starts_with(PREFIX) && name != CONFIG_FILE && !known.contains(name))
        .collect();
    unknown.sort();
    unknown
}

pub fn warn_about_unknown_variables() {
    let names = std::env::vars_os().map(|(name, _)| name.to_string_lossy().into_owned());
    for variable in unknown_variables(names) {
        tracing::warn!(variable, "Adunata does not read this variable");
    }
}

/// The environment variable of a setting, such as `ADNT_HTTP_PUBLIC_URL` for `public-url` in the table `http`.
fn variable_name(table: &str, key: &str) -> String {
    format!("ADNT_{table}_{key}")
        .to_ascii_uppercase()
        .replace('-', "_")
}

pub type Source<'a> = &'a dyn Fn(&str) -> Option<String>;

/// The settings files `.env.local` and `.env` for development. Each file is a source of its own below the configuration file.
#[derive(Default)]
pub struct SettingsFiles {
    /// The values of each file, the one that wins first.
    files: Vec<HashMap<String, String>>,
    problems: Vec<Problem>,
}

impl SettingsFiles {
    /// Development builds read the settings files in the working directory. Release builds read none.
    pub fn of_working_directory() -> Self {
        let directory = std::env::current_dir().ok();
        Self::read(directory.as_deref().filter(|_| cfg!(debug_assertions)))
    }

    /// Reads `.env.local` and `.env` of a directory. A missing file counts as empty, and no directory reads no file.
    pub fn read(directory: Option<&Path>) -> Self {
        let mut files = Self::default();
        let Some(directory) = directory else {
            return files;
        };
        for name in [".env.local", ".env"] {
            let values = files.read_file(&directory.join(name));
            files.files.push(values);
        }
        files
    }

    fn read_file(&mut self, path: &Path) -> HashMap<String, String> {
        let content = match std::fs::read_to_string(path) {
            Ok(content) => content,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return HashMap::new(),
            Err(_) => {
                self.problems.push(Problem::UnreadableSettingsFile {
                    path: path.display().to_string(),
                });
                return HashMap::new();
            }
        };
        match parse_settings(&content) {
            Ok(values) => values.into_iter().collect(),
            Err(line) => {
                self.problems.push(Problem::MalformedSettingsLine {
                    path: path.display().to_string(),
                    line,
                });
                HashMap::new()
            }
        }
    }

    #[cfg(test)]
    fn layered(&self, name: &str, environment: Source) -> Option<String> {
        environment(name).or_else(|| {
            self.files
                .iter()
                .find_map(|values| values.get(name).cloned())
        })
    }
}

/// A setting for tests, which find their services through the settings of the server. The settings files are read once in every build profile and must be valid, so that a broken `.env.local` never sends tests to the services of another checkout.
#[cfg(test)]
pub fn test_setting(name: &str) -> Option<String> {
    static FILES: std::sync::LazyLock<SettingsFiles> = std::sync::LazyLock::new(|| {
        let files = SettingsFiles::read(std::env::current_dir().ok().as_deref());
        assert!(
            files.problems.is_empty(),
            "settings files are invalid: {:?}",
            files.problems
        );
        files
    });
    FILES.layered(name, &|name| {
        std::env::var(name).ok().filter(|value| !value.is_empty())
    })
}

/// Parses `KEY=value` lines, skipping blank lines and `#` comments and dropping empty values. Fails with the number of the first malformed line.
///
/// Quotes and trailing comments count as malformed, because other dotenv readers strip them while this parser would keep them.
fn parse_settings(content: &str) -> Result<Vec<(String, String)>, usize> {
    let mut values = Vec::new();
    for (index, line) in content.lines().enumerate() {
        let trimmed = line.trim_start();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let Some((key, value)) = trimmed
            .split_once('=')
            .filter(|(key, value)| is_variable_name(key) && is_plain_value(value))
        else {
            return Err(index + 1);
        };
        if !value.is_empty() {
            values.push((key.to_owned(), value.to_owned()));
        }
    }
    Ok(values)
}

fn is_plain_value(value: &str) -> bool {
    !value.starts_with(['"', '\''])
        && !value.ends_with(char::is_whitespace)
        && !value.contains(" #")
        && !value.contains("\t#")
}

fn is_variable_name(key: &str) -> bool {
    let mut characters = key.chars();
    characters
        .next()
        .is_some_and(|first| first == '_' || first.is_ascii_alphabetic())
        && characters.all(|character| character == '_' || character.is_ascii_alphanumeric())
}

impl Configuration {
    pub fn from_environment_and_file(file: Option<&str>) -> Result<Self, Vec<Problem>> {
        Self::from_sources(
            &|name| std::env::var(name).ok().filter(|value| !value.is_empty()),
            std::env::vars_os().map(|(name, _)| name.to_string_lossy().into_owned()),
            file,
            SettingsFiles::of_working_directory(),
        )
    }

    /// Reads the given environment, the named configuration file and the settings files for development, in this order of precedence.
    fn from_sources(
        environment: Source,
        environment_names: impl Iterator<Item = String>,
        file: Option<&str>,
        development: SettingsFiles,
    ) -> Result<Self, Vec<Problem>> {
        let SettingsFiles {
            files,
            mut problems,
        } = development;
        problems.extend(
            environment_names
                .filter(|name| name.starts_with("PGSSL"))
                .map(|variable| Problem::LibpqVariable { variable }),
        );
        let settings = match file.map(read_file) {
            Some(Ok((settings, mut file_problems))) => {
                problems.append(&mut file_problems);
                settings
            }
            Some(Err(problem)) => {
                problems.push(problem);
                return Err(problems);
            }
            None => HashMap::new(),
        };
        let from_file = |name: &str| settings.get(name).cloned();
        let from_files: Vec<_> = files
            .iter()
            .map(|values| move |name: &str| values.get(name).cloned())
            .collect();
        let mut sources: Vec<Source> = vec![environment, &from_file];
        sources.extend(from_files.iter().map(|source| source as Source));
        match Self::load(&sources) {
            Ok(configuration) if problems.is_empty() => Ok(configuration),
            Ok(_) => Err(problems),
            Err(mut others) => {
                problems.append(&mut others);
                Err(problems)
            }
        }
    }

    /// Takes each setting from the first source that sets it.
    pub fn load(sources: &[Source]) -> Result<Self, Vec<Problem>> {
        let first = |name: &str| sources.iter().find_map(|source| value_in(source, name));
        let variable: Source = &first;
        let mut problems = Vec::new();
        let listen_address = parse(
            &mut problems,
            "ADNT_HTTP_LISTEN_ADDRESS",
            "a socket address such as 127.0.0.1:8080",
            Some(
                with_default(variable, "ADNT_HTTP_LISTEN_ADDRESS", DEFAULT_LISTEN_ADDRESS).as_str(),
            ),
            |value| value.parse().ok(),
        );
        let public_url = parse(
            &mut problems,
            "ADNT_HTTP_PUBLIC_URL",
            "an absolute HTTPS URL such as https://adunata.example.org",
            variable("ADNT_HTTP_PUBLIC_URL").as_deref(),
            parse_public_url,
        );
        let database = load_database(&mut problems, variable);
        let database_password = secret(
            &mut problems,
            "ADNT_DATABASE_PASSWORD",
            "ADNT_DATABASE_PASSWORD_FILE",
            sources,
        );
        let smtp = load_smtp(&mut problems, sources, variable);
        let mail_sender = parse(
            &mut problems,
            "ADNT_MAIL_SENDER",
            "a mailbox such as Adunata <adunata@example.org>",
            variable("ADNT_MAIL_SENDER").as_deref(),
            sender_mailbox,
        );
        let mail_retry_hours = load_mail_retry_hours(&mut problems, variable);
        let time_zone = load_time_zone(&mut problems, variable);
        let trusted_proxies = load_trusted_proxies(&mut problems, variable);
        let changeable = Changeable::load(&mut problems, variable);
        let first_organizer = load_first_organizer(&mut problems, variable);
        let mail_confinement = load_mail_confinement(&mut problems, variable);

        match (
            listen_address,
            public_url,
            database,
            smtp,
            mail_sender,
            mail_retry_hours,
            time_zone,
            trusted_proxies,
            changeable,
        ) {
            (
                Some(listen_address),
                Some(public_url),
                Some(database),
                Some(smtp),
                Some(mail_sender),
                Some(mail_retry_hours),
                Some(time_zone),
                Some(trusted_proxies),
                Some(_),
            ) if problems.is_empty() => {
                let mut given = GivenSettings::from_sources(sources);
                given.describe_password("database", sources, database_password.is_some());
                given.describe_password("smtp", sources, smtp.password.is_some());
                let database = match database_password {
                    Some(password) => database.password(&password),
                    None => database,
                };
                Ok(Self {
                    listen_address,
                    public_url,
                    database,
                    smtp,
                    mail_sender,
                    mail_retry_hours,
                    time_zone,
                    trusted_proxies,
                    first_organizer,
                    mail_confinement,
                    given,
                })
            }
            _ => Err(problems),
        }
    }
}

impl Changeable {
    fn load(problems: &mut Vec<Problem>, variable: Source) -> Option<Self> {
        let default_language = load_default_language(problems, variable);
        let retention = load_retention(problems, variable);
        let legal_links = LegalLinks {
            privacy: optional_link(problems, "ADNT_LEGAL_PRIVACY_URL", variable),
            imprint: optional_link(problems, "ADNT_LEGAL_IMPRINT_URL", variable),
        };
        let contact_mail = load_contact_mail(problems, variable);
        let ensemble_name = load_ensemble_name(problems, variable);
        Some(Self {
            default_language: default_language?,
            retention: retention?,
            legal_links,
            contact_mail,
            ensemble_name,
        })
    }
}

fn load_default_language(problems: &mut Vec<Problem>, variable: Source) -> Option<String> {
    parse(
        problems,
        "ADNT_LOCALIZATION_DEFAULT_LANGUAGE",
        "a supported language: de or en",
        Some(
            with_default(
                variable,
                "ADNT_LOCALIZATION_DEFAULT_LANGUAGE",
                DEFAULT_LANGUAGE,
            )
            .as_str(),
        ),
        |value| crate::localization::is_supported(value).then(|| value.to_owned()),
    )
}

fn load_database(problems: &mut Vec<Problem>, variable: Source) -> Option<PgConnectOptions> {
    let url = variable("ADNT_DATABASE_URL");
    let parameters_accepted = url
        .as_deref()
        .is_none_or(|url| accepts_database_parameters(problems, url));
    if parameters_accepted {
        parse(
            problems,
            "ADNT_DATABASE_URL",
            "a PostgreSQL URL such as postgres://adunata@localhost/adunata",
            url.as_deref(),
            |value| value.parse::<PgConnectOptions>().ok(),
        )
    } else {
        None
    }
}

/// Checks the query of the database URL before sqlx parses it, because sqlx logs each parameter it does not know together with its value.
fn accepts_database_parameters(problems: &mut Vec<Problem>, url: &str) -> bool {
    let Ok(url) = url::Url::parse(url) else {
        return true;
    };
    let known = problems.len();
    for (parameter, value) in url.query_pairs() {
        if is_authority_parameter(&parameter) {
            if std::fs::read(&*value).is_err() {
                problems.push(Problem::UnreadableAuthority {
                    parameter: parameter.into_owned(),
                    path: value.into_owned(),
                });
            }
        } else if !is_supported_database_parameter(&parameter) {
            problems.push(Problem::UnsupportedDatabaseParameter {
                parameter: parameter.into_owned(),
            });
        }
    }
    problems.len() == known
}

fn is_authority_parameter(parameter: &str) -> bool {
    matches!(parameter, "sslrootcert" | "ssl-root-cert" | "ssl-ca")
}

/// The parameters that sqlx parses, without those of a client certificate.
fn is_supported_database_parameter(parameter: &str) -> bool {
    matches!(
        parameter,
        "sslmode"
            | "ssl-mode"
            | "statement-cache-capacity"
            | "host"
            | "hostaddr"
            | "port"
            | "dbname"
            | "user"
            | "password"
            | "application_name"
            | "options"
    ) || parameter.starts_with("options[") && parameter.ends_with(']')
}

fn load_smtp(problems: &mut Vec<Problem>, sources: &[Source], variable: Source) -> Option<Smtp> {
    let host = parse(
        problems,
        "ADNT_SMTP_HOST",
        "a host name",
        variable("ADNT_SMTP_HOST").as_deref(),
        |value| Some(value.to_owned()),
    );
    let port = parse(
        problems,
        "ADNT_SMTP_PORT",
        "a port number",
        Some(with_default(variable, "ADNT_SMTP_PORT", DEFAULT_SMTP_PORT).as_str()),
        |value| value.parse().ok(),
    );
    let encryption = parse(
        problems,
        "ADNT_SMTP_ENCRYPTION",
        "one of starttls, tls or none",
        Some(with_default(variable, "ADNT_SMTP_ENCRYPTION", DEFAULT_SMTP_ENCRYPTION).as_str()),
        Encryption::parse,
    );
    let hello_name = variable("ADNT_SMTP_HELLO_NAME").and_then(|value| {
        parse(
            problems,
            "ADNT_SMTP_HELLO_NAME",
            "a domain name in ASCII such as adunata.example.org or an address literal such as [192.0.2.1] or [IPv6:2001:db8::1]",
            Some(&value),
            client_id,
        )
    });
    let username = variable("ADNT_SMTP_USERNAME");
    let password = secret(
        problems,
        "ADNT_SMTP_PASSWORD",
        "ADNT_SMTP_PASSWORD_FILE",
        sources,
    );
    Some(Smtp {
        host: host?,
        port: port?,
        encryption: encryption?,
        hello_name,
        username,
        password,
    })
}

fn client_id(value: &str) -> Option<ClientId> {
    let literal = value
        .strip_prefix('[')
        .and_then(|rest| rest.strip_suffix(']'));
    match literal {
        Some(address) => address_literal(address),
        None => is_domain_name(value).then(|| ClientId::Domain(value.to_owned())),
    }
}

fn address_literal(address: &str) -> Option<ClientId> {
    match address.split_at_checked(IPV6_TAG.len()) {
        Some((tag, address)) if tag.eq_ignore_ascii_case(IPV6_TAG) => {
            address.parse().ok().map(ClientId::Ipv6)
        }
        _ => address.parse().ok().map(ClientId::Ipv4),
    }
}

fn is_domain_name(value: &str) -> bool {
    let ends_in_digits = value
        .rsplit('.')
        .next()
        .is_some_and(|label| label.bytes().all(|byte| byte.is_ascii_digit()));
    value.len() <= MAX_DOMAIN_NAME_LENGTH && value.split('.').all(is_label) && !ends_in_digits
}

fn is_label(label: &str) -> bool {
    (1..=MAX_LABEL_LENGTH).contains(&label.len())
        && label
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
        && !label.starts_with('-')
        && !label.ends_with('-')
}

fn load_mail_retry_hours(problems: &mut Vec<Problem>, variable: Source) -> Option<u32> {
    parse(
        problems,
        "ADNT_MAIL_RETRY_HOURS",
        "a whole number from 1 to 168",
        Some(with_default(variable, "ADNT_MAIL_RETRY_HOURS", DEFAULT_MAIL_RETRY_HOURS).as_str()),
        |value| {
            value
                .parse::<u32>()
                .ok()
                .filter(|hours| (1..=168).contains(hours))
        },
    )
}

fn load_mail_confinement(problems: &mut Vec<Problem>, variable: Source) -> MailConfinement {
    let present_settings = [MAIL_CONFINE, MAIL_CONFINE_TO]
        .into_iter()
        .filter(|setting| variable(setting).is_some())
        .collect();
    let confined = variable(MAIL_CONFINE).and_then(|value| {
        parse(
            problems,
            MAIL_CONFINE,
            "true or false",
            Some(&value),
            |value| match value {
                "true" => Some(true),
                "false" => Some(false),
                _ => None,
            },
        )
    });
    let redirect = if confined == Some(true) {
        parse(
            problems,
            MAIL_CONFINE_TO,
            "a mail address such as test@example.org",
            variable(MAIL_CONFINE_TO).as_deref(),
            mail_address,
        )
    } else {
        None
    };
    MailConfinement {
        present_settings,
        redirect,
    }
}

fn name_in_the_database(time_zone: String) -> String {
    InstanceTimeZone::parse(&time_zone).map_or(time_zone, |zone| zone.name().to_owned())
}

fn load_time_zone(problems: &mut Vec<Problem>, variable: Source) -> Option<InstanceTimeZone> {
    parse(
        problems,
        "ADNT_LOCALIZATION_TIME_ZONE",
        "an IANA time zone in the form Area/City, such as Europe/Berlin, or UTC",
        variable("ADNT_LOCALIZATION_TIME_ZONE").as_deref(),
        InstanceTimeZone::parse,
    )
}

fn load_trusted_proxies(problems: &mut Vec<Problem>, variable: Source) -> Option<Vec<Network>> {
    parse(
        problems,
        "ADNT_HTTP_TRUSTED_PROXIES",
        "a comma-separated list of networks such as 172.18.0.0/16,::1/128",
        Some(
            with_default(
                variable,
                "ADNT_HTTP_TRUSTED_PROXIES",
                DEFAULT_TRUSTED_PROXIES,
            )
            .as_str(),
        ),
        |value| value.split(',').map(Network::parse).collect(),
    )
}

fn load_retention(problems: &mut Vec<Problem>, variable: Source) -> Option<Retention> {
    let mut period = |setting, default| {
        parse(
            problems,
            setting,
            PERIOD_FORMAT,
            Some(with_default(variable, setting, default).as_str()),
            RetentionPeriod::parse,
        )
    };
    let comments = period(
        "ADNT_RETENTION_COMMENT_DAYS",
        DEFAULT_RETENTION_COMMENT_DAYS,
    );
    let responses = period(
        "ADNT_RETENTION_RESPONSE_DAYS",
        DEFAULT_RETENTION_RESPONSE_DAYS,
    );
    Some(Retention {
        comments: comments?,
        responses: responses?,
    })
}

fn optional_link(
    problems: &mut Vec<Problem>,
    setting: &'static str,
    variable: Source,
) -> Option<String> {
    let value = variable(setting)?;
    parse(
        problems,
        setting,
        "an absolute HTTP or HTTPS URL of at most 2000 characters such as https://example.org/privacy",
        Some(&value),
        |value| {
            let address = without_outer_spaces(value);
            (address.chars().count() <= MAX_WEB_ADDRESS_LENGTH && is_web_address(address))
                .then(|| address.replace(' ', "%20"))
        },
    )
}

fn load_contact_mail(problems: &mut Vec<Problem>, variable: Source) -> Option<lettre::Address> {
    let value = variable("ADNT_CONTACT_MAIL")?;
    parse(
        problems,
        "ADNT_CONTACT_MAIL",
        "a mail address such as orga@example.org, with only ASCII characters before the at sign",
        Some(&value),
        |value| mail_address(value).filter(|address| ascii_address(address).is_some()),
    )
}

pub fn mail_address(value: &str) -> Option<lettre::Address> {
    if holds_character_refused_in_mail_address(value) {
        return None;
    }
    value.parse().ok()
}

fn sender_mailbox(value: &str) -> Option<Mailbox> {
    let mailbox: Mailbox = value.parse().ok()?;
    let address = mailbox.email.as_ref();
    (names_address_as_written(value, address) && !holds_character_refused_in_mail_address(address))
        .then_some(mailbox)
}

fn names_address_as_written(mailbox: &str, address: &str) -> bool {
    let mailbox = mailbox.trim();
    mailbox == address || mailbox.ends_with(&format!("<{address}>"))
}

pub fn ascii_address(address: &lettre::Address) -> Option<lettre::Address> {
    if !address.user().is_ascii() {
        return None;
    }
    if address.domain().is_ascii() {
        return Some(address.clone());
    }
    let domain = idna::domain_to_ascii(address.domain()).ok()?;
    lettre::Address::new(address.user(), domain).ok()
}

fn load_ensemble_name(problems: &mut Vec<Problem>, variable: Source) -> Option<String> {
    let name = variable(ENSEMBLE_NAME)?;
    parse(
        problems,
        ENSEMBLE_NAME,
        "a name of at most 60 characters without control characters",
        Some(&name),
        |name| {
            (name.chars().count() <= MAX_ENSEMBLE_NAME_LENGTH
                && !name.chars().any(char::is_control))
            .then(|| name.to_owned())
        },
    )
}

fn is_web_address(value: &str) -> bool {
    let names_the_web = value.split_once("://").is_some_and(|(scheme, _)| {
        scheme.eq_ignore_ascii_case("http") || scheme.eq_ignore_ascii_case("https")
    });
    names_the_web && !value.chars().any(char::is_control) && url::Url::parse(value).is_ok()
}

fn load_first_organizer(problems: &mut Vec<Problem>, variable: Source) -> Option<FirstOrganizer> {
    let mail = variable(FIRST_ORGANIZER_MAIL)?;
    let mail = first_organizer_mail(problems, &mail);
    let first_name =
        first_organizer_name(problems, "ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", variable);
    let last_name = first_organizer_name(problems, "ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", variable);
    Some(FirstOrganizer {
        mail: mail?,
        first_name: first_name?,
        last_name: last_name?,
    })
}

fn first_organizer_mail(problems: &mut Vec<Problem>, value: &str) -> Option<String> {
    let problem = match MailAddress::new(value) {
        Ok(_) if mail_address(value).is_some() => return Some(value.to_owned()),
        Err(Refusal::TooLong) => Problem::TooLong {
            setting: FIRST_ORGANIZER_MAIL,
            limit: MailAddress::MAX_LENGTH,
        },
        Ok(_) | Err(Refusal::Required | Refusal::Invalid) => Problem::Malformed {
            setting: FIRST_ORGANIZER_MAIL,
            expected: "a mail address such as organizer@example.org",
        },
    };
    problems.push(problem);
    None
}

fn first_organizer_name(
    problems: &mut Vec<Problem>,
    setting: &'static str,
    variable: Source,
) -> Option<String> {
    let problem = match PersonName::new(&variable(setting).unwrap_or_default()) {
        Ok(name) => return Some(name.as_str().to_owned()),
        Err(Refusal::Required) => Problem::RequiredWith {
            setting,
            with: FIRST_ORGANIZER_MAIL,
        },
        Err(Refusal::TooLong) => Problem::TooLong {
            setting,
            limit: PersonName::MAX_LENGTH,
        },
        Err(Refusal::Invalid) => Problem::Malformed {
            setting,
            expected: "a name without control characters",
        },
    };
    problems.push(problem);
    None
}

fn with_default(variable: Source, setting: &str, default: &str) -> String {
    variable(setting).unwrap_or_else(|| default.to_owned())
}

fn parse<T>(
    problems: &mut Vec<Problem>,
    setting: &'static str,
    expected: &'static str,
    value: Option<&str>,
    parse: impl Fn(&str) -> Option<T>,
) -> Option<T> {
    let Some(value) = value else {
        problems.push(Problem::Missing { setting });
        return None;
    };
    let parsed = parse(value);
    if parsed.is_none() {
        problems.push(Problem::Malformed { setting, expected });
    }
    parsed
}

/// Takes a secret from the first source that sets its plain value or its file. An empty file means no secret.
fn secret(
    problems: &mut Vec<Problem>,
    plain: &'static str,
    file: &'static str,
    sources: &[Source],
) -> Option<String> {
    let (value, path) = sources
        .iter()
        .map(|source| (source(plain), source(file)))
        .find(|(value, path)| value.is_some() || path.is_some())?;
    let Some(path) = path else {
        return value;
    };
    if value.is_some() {
        problems.push(Problem::BothForms { plain, file });
        return None;
    }
    let Ok(content) = std::fs::read_to_string(&path) else {
        problems.push(Problem::Unreadable {
            setting: file,
            path,
        });
        return None;
    };
    let secret = content.trim_end_matches(['\r', '\n']);
    (!secret.is_empty()).then(|| secret.to_owned())
}

/// The settings of a configuration file by the names of their variables, together with the problems of its tables and keys.
type FileSettings = (HashMap<String, String>, Vec<Problem>);

fn read_file(file: &str) -> Result<FileSettings, Problem> {
    let text = std::fs::read_to_string(file).map_err(|error| Problem::UnusableFile {
        file: file.to_owned(),
        reason: format!("cannot be read: {error}"),
    })?;
    parse_file(file, &text)
}

/// Never uses the `Display` of a parser error, because it quotes the line and with it any secret on that line.
fn parse_file(file: &str, text: &str) -> Result<FileSettings, Problem> {
    let tables = text
        .parse::<toml::Table>()
        .map_err(|error| Problem::UnusableFile {
            file: file.to_owned(),
            reason: parse_failure(text, error.span(), error.message()),
        })?;
    let mut settings = HashMap::new();
    let mut problems = Vec::new();
    for (table, keys) in &tables {
        let Some(keys) = keys.as_table() else {
            problems.push(Problem::UnknownKey {
                file: file.to_owned(),
                key: table.clone(),
            });
            continue;
        };
        for (key, value) in keys {
            let name = format!("{table}.{key}");
            if !SETTINGS.contains(&(table.as_str(), key.as_str())) {
                problems.push(Problem::UnknownKey {
                    file: file.to_owned(),
                    key: name,
                });
                continue;
            }
            match setting_value(Shape::of((table, key)), value) {
                Ok(Some(value)) => {
                    settings.insert(variable_name(table, key), value);
                }
                Ok(None) => {}
                Err(expected) => problems.push(Problem::UnsupportedValue {
                    file: file.to_owned(),
                    key: name,
                    expected,
                }),
            }
        }
    }
    Ok((settings, problems))
}

#[derive(Clone, Copy)]
enum Shape {
    /// A string only, because TOML would turn a bare `0x1F` or `1_000` into another text.
    Text,
    TextOrNumber,
    TextOrList,
    TextOrBoolean,
}

impl Shape {
    fn of(setting: (&str, &str)) -> Self {
        if setting == LIST_SETTING {
            Self::TextOrList
        } else if setting == SWITCH_SETTING {
            Self::TextOrBoolean
        } else if CREDENTIAL_SETTINGS.contains(&setting) {
            Self::Text
        } else {
            Self::TextOrNumber
        }
    }

    fn expected(self) -> &'static str {
        match self {
            Self::Text => "a string",
            Self::TextOrNumber => "a string or a whole number",
            Self::TextOrList => "a string or a non-empty array of strings",
            Self::TextOrBoolean => "a string or a boolean",
        }
    }
}

/// Turns a value of the file into the text a variable would hold. An empty string counts as not set.
fn setting_value(shape: Shape, value: &toml::Value) -> Result<Option<String>, &'static str> {
    match (shape, value) {
        (_, toml::Value::String(text)) => Ok((!text.is_empty()).then(|| text.clone())),
        (Shape::TextOrNumber, toml::Value::Integer(number)) => Ok(Some(number.to_string())),
        (Shape::TextOrBoolean, toml::Value::Boolean(switch)) => Ok(Some(switch.to_string())),
        (Shape::TextOrList, toml::Value::Array(items)) => items
            .iter()
            .map(toml::Value::as_str)
            .collect::<Option<Vec<&str>>>()
            .filter(|items| !items.is_empty())
            .map(|items| Some(items.join(",")))
            .ok_or(shape.expected()),
        _ => Err(shape.expected()),
    }
}

/// Names the position of a parse error only when the parser knows it.
fn parse_failure(text: &str, span: Option<std::ops::Range<usize>>, message: &str) -> String {
    match span {
        Some(span) => {
            let (line, column) = position(text, span.start);
            format!("cannot be parsed at line {line}, column {column}: {message}")
        }
        None => format!("cannot be parsed: {message}"),
    }
}

/// Line and column, both counted from one, of a byte offset into a text.
fn position(text: &str, offset: usize) -> (usize, usize) {
    let before = text.get(..offset).unwrap_or(text);
    let line = before.matches('\n').count() + 1;
    let column = before
        .rsplit('\n')
        .next()
        .unwrap_or_default()
        .chars()
        .count()
        + 1;
    (line, column)
}

fn parse_public_url(value: &str) -> Option<PublicUrl> {
    let uri: Uri = value.parse().ok()?;
    let host = uri.host()?;
    let secure = match uri.scheme_str()? {
        "https" => true,
        "http" => host == "localhost",
        _ => false,
    };
    let plain = uri.query().is_none() && !value.contains('#');
    (secure && plain).then(|| PublicUrl {
        base: value.trim_end_matches('/').to_owned(),
    })
}

#[cfg(test)]
pub mod testing {
    use super::*;

    pub fn required() -> HashMap<&'static str, String> {
        HashMap::from([
            (
                "ADNT_HTTP_PUBLIC_URL",
                "https://adunata.example.org".to_owned(),
            ),
            (
                "ADNT_DATABASE_URL",
                "postgres://adunata@localhost/adunata".to_owned(),
            ),
            ("ADNT_SMTP_HOST", "mail.example.org".to_owned()),
            (
                "ADNT_MAIL_SENDER",
                "Adunata <adunata@example.org>".to_owned(),
            ),
            ("ADNT_LOCALIZATION_TIME_ZONE", "Europe/Berlin".to_owned()),
        ])
    }

    pub fn configuration(settings: &[(&str, &str)], database: PgConnectOptions) -> Configuration {
        let environment = |name: &str| {
            settings
                .iter()
                .find(|(variable, _)| *variable == name)
                .map(|(_, value)| (*value).to_owned())
                .or_else(|| required().remove(name))
        };
        let configuration =
            Configuration::load(&[&environment]).expect("test settings must be valid");
        Configuration {
            database,
            ..configuration
        }
    }
}

#[cfg(test)]
mod tests {
    use super::testing::required;
    use super::*;
    use std::collections::HashMap;

    fn load(variables: &HashMap<&'static str, String>) -> Result<Configuration, Vec<Problem>> {
        Configuration::load(&[&|name| variables.get(name).cloned()])
    }

    fn load_two(
        first: &HashMap<&'static str, String>,
        second: &HashMap<&'static str, String>,
    ) -> Result<Configuration, Vec<Problem>> {
        Configuration::load(&[&|name| first.get(name).cloned(), &|name| {
            second.get(name).cloned()
        }])
    }

    fn changeable(configuration: &Configuration) -> Changeable {
        configuration
            .given
            .changeable(&StoredSettings::default())
            .expect("settings of the operator were checked")
    }

    fn database_debug(configuration: &Configuration) -> String {
        format!("{:?}", configuration.database)
    }

    /// Loads once more without the public URL, so that `load` fails, and asserts that no problem shows the secret.
    fn assert_no_problem_shows(
        secret: &str,
        first: &HashMap<&'static str, String>,
        second: &HashMap<&'static str, String>,
    ) {
        let mut first = first.clone();
        let mut second = second.clone();
        first.remove("ADNT_HTTP_PUBLIC_URL");
        second.remove("ADNT_HTTP_PUBLIC_URL");
        let problems = load_two(&first, &second)
            .err()
            .expect("configuration without public URL must be rejected");
        for problem in problems {
            assert!(!problem.to_string().contains(secret), "{problem}");
        }
    }

    fn problems(variables: &HashMap<&'static str, String>) -> Vec<Problem> {
        load(variables)
            .err()
            .expect("configuration must be rejected")
    }

    fn derived_names() -> Vec<String> {
        SETTINGS
            .iter()
            .map(|(table, key)| variable_name(table, key))
            .collect()
    }

    #[test]
    fn variable_name_of_a_key_with_dashes() {
        assert_eq!(
            variable_name("bootstrap", "organizer-mail"),
            "ADNT_BOOTSTRAP_ORGANIZER_MAIL"
        );
    }

    #[test]
    fn derived_names_are_unique() {
        let names = derived_names();
        let unique: std::collections::BTreeSet<&String> = names.iter().collect();
        assert_eq!(unique.len(), names.len());
    }

    fn stored(rows: &[(&str, &str)]) -> StoredSettings {
        StoredSettings::new(
            rows.iter()
                .map(|(key, value)| ((*key).to_owned(), (*value).to_owned()))
                .collect(),
        )
    }

    #[test]
    fn first_of_the_sources_wins_and_the_database_comes_last() {
        let name = |value: &str| HashMap::from([("ADNT_ENSEMBLE_NAME", value.to_owned())]);
        let rows = stored(&[("ensemble.name", "Database")]);
        let resolved = |environment: HashMap<_, _>, file: HashMap<_, _>, rows: &StoredSettings| {
            let mut environment = environment;
            environment.extend(required());
            let given = load_two(&environment, &file).unwrap().given;
            let applying = given.applying("ensemble.name", rows);
            assert_eq!(
                given.changeable(rows).unwrap().ensemble_name,
                applying.value
            );
            (
                applying.value.unwrap_or_default(),
                applying.origin,
                given.locks("ensemble.name"),
            )
        };
        assert_eq!(
            resolved(name("Environment"), name("File"), &rows),
            ("Environment".to_owned(), Origin::Environment, true)
        );
        assert_eq!(
            resolved(HashMap::new(), name("File"), &rows),
            ("File".to_owned(), Origin::ConfigurationFile, true)
        );
        assert_eq!(
            resolved(HashMap::new(), HashMap::new(), &rows),
            ("Database".to_owned(), Origin::Database, false)
        );
        assert_eq!(
            resolved(HashMap::new(), HashMap::new(), &StoredSettings::default()),
            (String::new(), Origin::Default, false)
        );
        assert_eq!(
            resolved(name("  "), name(" \t"), &rows),
            ("Database".to_owned(), Origin::Database, false)
        );
    }

    #[test]
    fn invalid_stored_value_counts_only_when_it_applies() {
        let rows = stored(&[("retention.comment-days", "soon")]);
        let mut variables = required();
        let problems = load(&variables).unwrap().given.changeable(&rows);
        let messages: Vec<String> = problems
            .unwrap_err()
            .iter()
            .map(ToString::to_string)
            .collect();
        assert_eq!(
            messages,
            [format!(
                "retention.comment-days in the database must be {PERIOD_FORMAT}"
            )]
        );
        variables.insert("ADNT_RETENTION_COMMENT_DAYS", "10".to_owned());
        let changeable = load(&variables).unwrap().given.changeable(&rows).unwrap();
        assert_eq!(changeable.retention.comments, RetentionPeriod::Days(10));
    }

    #[test]
    fn value_for_the_database_passes_the_check_of_the_environment() {
        let long = "x".repeat(61);
        let longest_address = format!("https://example.org/{}", "a".repeat(1980));
        let long_address = format!("{longest_address}a");
        let padded_address = format!(" {longest_address}\u{a0} ");
        let long_period = "0".repeat(11);
        for (key, value) in [
            ("ensemble.name", long.as_str()),
            ("ensemble.name", "Vocal\nEnsemble"),
            ("legal.privacy-url", long_address.as_str()),
            ("retention.comment-days", long_period.as_str()),
            ("contact.mail", "büro@example.org"),
            ("contact.mail", "orga\0@example.org"),
            ("legal.privacy-url", "example.org/privacy"),
            ("legal.imprint-url", "https://example.org/\0"),
            ("legal.privacy-url", "https://example.org\t"),
            ("legal.imprint-url", "\nhttps://example.org"),
            ("legal.privacy-url", "https://example.org\u{a0}\n"),
            ("contact.mail", "orga@example.org\n"),
            ("retention.comment-days", "90\t"),
            ("localization.default-language", "de\n"),
            ("localization.default-language", "fr"),
            ("retention.comment-days", "-1"),
            ("retention.response-days", "4294967296"),
        ] {
            assert!(checked(key, value).is_err(), "{key} accepts {value:?}");
        }
        assert_eq!(
            checked("ensemble.name", "  Lindenhall "),
            Ok(Some("Lindenhall".to_owned()))
        );
        assert_eq!(checked("ensemble.name", "   "), Ok(None));
        assert_eq!(
            checked("retention.response-days", "4294967295"),
            Ok(Some("4294967295".to_owned()))
        );
        for address in [
            "https://bücher.example/privacy",
            "https://example.org/privacy notice",
            longest_address.as_str(),
        ] {
            assert_eq!(
                checked("legal.privacy-url", address),
                Ok(Some(address.to_owned()))
            );
        }
        assert_eq!(
            checked("legal.imprint-url", &padded_address),
            Ok(Some(longest_address))
        );
    }

    #[test]
    fn every_place_of_a_password_in_the_database_url_is_masked() {
        for (url, masked) in [
            (
                "postgres://adunata:s3cret@db.example.org/adunata",
                "postgres://adunata:***@db.example.org/adunata",
            ),
            (
                "postgres://adunata@db.example.org/adunata?password=s3cret&sslmode=require",
                "postgres://adunata@db.example.org/adunata?password=***&sslmode=require",
            ),
            (
                "postgres://adunata@db.example.org/adunata?p%61ssword=s3cret",
                "postgres://adunata@db.example.org/adunata?password=***",
            ),
            (
                "postgres://adunata@db.example.org/adunata",
                "postgres://adunata@db.example.org/adunata",
            ),
        ] {
            assert_eq!(without_password(url), masked);
        }
    }

    #[test]
    fn load_reads_exactly_the_derived_names() {
        let asked = std::cell::RefCell::new(std::collections::BTreeSet::new());
        let _ = Configuration::load(&[&|name| {
            asked.borrow_mut().insert(name.to_owned());
            Some("x".to_owned())
        }]);
        let derived: std::collections::BTreeSet<String> = derived_names().into_iter().collect();
        assert_eq!(asked.into_inner(), derived);
    }

    fn file_settings(text: &str) -> HashMap<String, String> {
        let (settings, problems) = parse_file("adunata.toml", text).expect("file must parse");
        assert_eq!(problems, vec![]);
        settings
    }

    fn file_problems(text: &str) -> Vec<String> {
        let (_, problems) = parse_file("adunata.toml", text).expect("file must parse");
        problems.iter().map(ToString::to_string).collect()
    }

    #[test]
    fn file_values_of_each_type() {
        let settings = file_settings(
            "[http]\npublic-url = \"https://adunata.example.org\"\ntrusted-proxies = [\"10.0.0.0/8\", \"::1/128\"]\n[smtp]\nport = 465\n",
        );
        assert_eq!(
            settings,
            HashMap::from([
                (
                    "ADNT_HTTP_PUBLIC_URL".to_owned(),
                    "https://adunata.example.org".to_owned()
                ),
                (
                    "ADNT_HTTP_TRUSTED_PROXIES".to_owned(),
                    "10.0.0.0/8,::1/128".to_owned()
                ),
                ("ADNT_SMTP_PORT".to_owned(), "465".to_owned()),
            ])
        );
    }

    #[test]
    fn empty_string_in_file_counts_as_unset() {
        assert_eq!(
            file_settings("[legal]\nprivacy-url = \"\"\n"),
            HashMap::new()
        );
    }

    #[test]
    fn unknown_table_and_key_in_file() {
        assert_eq!(
            file_problems(
                "[smpt]\nhost = \"mail.example.org\"\n[http]\npublic_url = \"https://adunata.example.org\"\n"
            ),
            vec![
                "the configuration file adunata.toml sets http.public_url, which is no setting",
                "the configuration file adunata.toml sets smpt.host, which is no setting",
            ]
        );
    }

    #[test]
    fn removed_limit_by_attempts_in_file() {
        assert_eq!(
            file_problems("[mail]\nmax-attempts = 8\n"),
            vec!["the configuration file adunata.toml sets mail.max-attempts, which is no setting"]
        );
    }

    #[test]
    fn hours_a_mail_waits_stay_between_an_hour_and_a_week() {
        for (hours, accepted) in [("0", false), ("1", true), ("168", true), ("169", false)] {
            let mut variables = required();
            variables.insert("ADNT_MAIL_RETRY_HOURS", hours.to_owned());
            match load(&variables) {
                Ok(configuration) => {
                    assert!(accepted, "{hours}");
                    assert_eq!(configuration.mail_retry_hours.to_string(), hours);
                }
                Err(problems) => {
                    assert!(!accepted, "{hours}");
                    assert_eq!(problems.len(), 1);
                    let message = problems[0].to_string();
                    assert!(message.contains("ADNT_MAIL_RETRY_HOURS"), "{message}");
                    assert!(message.contains("from 1 to 168"), "{message}");
                }
            }
        }
    }

    #[test]
    fn key_at_the_top_of_the_file() {
        assert_eq!(
            file_problems("smtp-host = \"mail.example.org\"\n"),
            vec!["the configuration file adunata.toml sets smtp-host, which is no setting"]
        );
    }

    #[test]
    fn unsupported_values_in_file() {
        let problems = file_problems(
            "[smtp]\nport = true\nhost = [\"mail.example.org\"]\n[http]\ntrusted-proxies = []\n",
        );
        assert_eq!(
            problems,
            vec![
                "http.trusted-proxies in the configuration file adunata.toml must be a string or a non-empty array of strings",
                "smtp.host in the configuration file adunata.toml must be a string or a whole number",
                "smtp.port in the configuration file adunata.toml must be a string or a whole number",
            ]
        );
        assert!(!problems.iter().any(|problem| problem.contains("true")));
    }

    #[test]
    fn parse_error_names_line_and_column_but_not_the_line() {
        let problem = parse_file("adunata.toml", "[database]\npassword = pa$$word\n")
            .expect_err("file must not parse")
            .to_string();
        assert!(
            problem.starts_with(
                "the configuration file adunata.toml cannot be parsed at line 2, column 12: "
            ),
            "{problem}"
        );
        assert!(!problem.contains("pa$$word"), "{problem}");
    }

    #[test]
    fn settings_parser_takes_plain_lines() {
        let content = "# comment\n\n  # indented comment\nA=1\nB=x=y\nEMPTY=\n  INDENTED=x\nHASH=a#b\nURL=postgres://a:b@c/d?e=f\r\n";
        assert_eq!(
            parse_settings(content),
            Ok(vec![
                ("A".to_owned(), "1".to_owned()),
                ("B".to_owned(), "x=y".to_owned()),
                ("INDENTED".to_owned(), "x".to_owned()),
                ("HASH".to_owned(), "a#b".to_owned()),
                ("URL".to_owned(), "postgres://a:b@c/d?e=f".to_owned()),
            ])
        );
    }

    #[test]
    fn settings_parser_names_the_malformed_line() {
        for line in [
            "export ADNT_SMTP_PORT=1025",
            "NO_EQUALS",
            "1KEY=x",
            "=x",
            "ADNT_MAIL_SENDER=\"Adunata <adunata@localhost>\"",
            "ADNT_LOCALIZATION_TIME_ZONE='Europe/Berlin'",
            "ADNT_SMTP_PORT=1025 # mailpit",
            "ADNT_SMTP_HOST=localhost\t# mailpit",
            "ADNT_SMTP_HOST=localhost ",
        ] {
            assert_eq!(
                parse_settings(&format!("A=1\n\n{line}\n")),
                Err(3),
                "{line}"
            );
        }
    }

    #[test]
    fn without_a_directory_no_file_is_read() {
        let files = SettingsFiles::read(None);
        assert!(files.files.iter().all(HashMap::is_empty));
        assert_eq!(files.problems, Vec::new());
    }

    #[test]
    fn credentials_in_the_file_take_only_strings() {
        let problems =
            file_problems("[database]\npassword = 0x1F\n[smtp]\nusername = 1_000\npassword = 5\n");
        assert_eq!(
            problems,
            vec![
                "database.password in the configuration file adunata.toml must be a string",
                "smtp.password in the configuration file adunata.toml must be a string",
                "smtp.username in the configuration file adunata.toml must be a string",
            ]
        );
        assert_eq!(
            file_settings("[database]\npassword = \"0x1F\"\n"),
            HashMap::from([("ADNT_DATABASE_PASSWORD".to_owned(), "0x1F".to_owned())])
        );
    }

    #[test]
    fn parse_error_without_position() {
        assert_eq!(
            parse_failure("a = 1\n", None, "invalid table"),
            "cannot be parsed: invalid table"
        );
    }

    #[test]
    fn start_with_all_required_settings() {
        let configuration = load(&required()).expect("configuration must be accepted");
        assert_eq!(
            configuration.listen_address.to_string(),
            DEFAULT_LISTEN_ADDRESS
        );
        assert_eq!(configuration.smtp.host, "mail.example.org");
        assert_eq!(configuration.smtp.port, 587);
        assert_eq!(configuration.smtp.encryption, Encryption::StartTls);
        assert_eq!(configuration.mail_retry_hours, 24);
        assert_eq!(
            changeable(&configuration).retention,
            Retention {
                comments: RetentionPeriod::Days(30),
                responses: RetentionPeriod::Days(365),
            }
        );
        assert_eq!(
            changeable(&configuration).legal_links,
            LegalLinks::default()
        );
        assert_eq!(configuration.first_organizer, None);
        assert_eq!(
            configuration.trusted_proxies,
            vec![
                Network::parse("127.0.0.1/32").unwrap(),
                Network::parse("::1/128").unwrap()
            ]
        );
        assert_eq!(
            configuration.mail_sender.email.to_string(),
            "adunata@example.org"
        );
    }

    #[test]
    fn secret_as_a_plain_value() {
        let mut variables = required();
        variables.insert("ADNT_DATABASE_PASSWORD", "db-pl41n".to_owned());
        variables.insert("ADNT_SMTP_PASSWORD", "mail-pl41n".to_owned());
        let configuration = load(&variables).expect("configuration must be accepted");
        assert_eq!(configuration.smtp.password.as_deref(), Some("mail-pl41n"));
        assert!(database_debug(&configuration).contains("db-pl41n"));
        assert_no_problem_shows("pl41n", &variables, &HashMap::new());
    }

    #[test]
    fn several_settings_missing() {
        let mut variables = required();
        variables.remove("ADNT_HTTP_PUBLIC_URL");
        variables.remove("ADNT_SMTP_HOST");
        variables.remove("ADNT_LOCALIZATION_TIME_ZONE");
        assert_eq!(
            problems(&variables),
            vec![
                Problem::Missing {
                    setting: "ADNT_HTTP_PUBLIC_URL"
                },
                Problem::Missing {
                    setting: "ADNT_SMTP_HOST"
                },
                Problem::Missing {
                    setting: "ADNT_LOCALIZATION_TIME_ZONE"
                },
            ]
        );
    }

    #[test]
    fn unknown_time_zone() {
        let mut variables = required();
        variables.insert(
            "ADNT_LOCALIZATION_TIME_ZONE",
            "Europe/Wernigerode".to_owned(),
        );
        variables.remove("ADNT_SMTP_HOST");
        let problems = problems(&variables);
        assert_eq!(
            problems,
            vec![
                Problem::Missing {
                    setting: "ADNT_SMTP_HOST"
                },
                Problem::Malformed {
                    setting: "ADNT_LOCALIZATION_TIME_ZONE",
                    expected: "an IANA time zone in the form Area/City, such as Europe/Berlin, or UTC"
                },
            ]
        );
    }

    #[test]
    fn a_time_zone_that_no_gathering_can_have_is_refused() {
        for name in ["Etc/Unknown", "Etc/GMT-1", "CET"] {
            assert!(InstanceTimeZone::parse(name).is_none(), "{name}");
        }
    }

    #[test]
    fn the_time_zone_is_shown_as_the_database_spells_it() {
        for (given, shown) in [
            ("europe/berlin", "Europe/Berlin"),
            ("Europe/Wernigerode", "Europe/Wernigerode"),
        ] {
            let settings = GivenSettings::from_sources(&[&|name| {
                (name == "ADNT_LOCALIZATION_TIME_ZONE").then(|| given.to_owned())
            }]);
            let applying = settings.applying(TIME_ZONE, &StoredSettings::new(vec![]));
            assert_eq!(applying.value.as_deref(), Some(shown));
        }
    }

    #[test]
    fn optional_settings() {
        let mut variables = required();
        variables.insert("ADNT_RETENTION_COMMENT_DAYS", "never".to_owned());
        variables.insert("ADNT_RETENTION_RESPONSE_DAYS", "90".to_owned());
        variables.insert(
            "ADNT_LEGAL_PRIVACY_URL",
            "https://choir.example.org/privacy".to_owned(),
        );
        variables.insert(
            "ADNT_LEGAL_IMPRINT_URL",
            "https://choir.example.org/our imprint".to_owned(),
        );
        variables.insert(
            "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
            "ada@example.org".to_owned(),
        );
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", "Ada".to_owned());
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", "Lovelace".to_owned());
        variables.insert("ADNT_HTTP_TRUSTED_PROXIES", "172.18.0.0/16".to_owned());
        let configuration = load(&variables).expect("configuration must be accepted");
        assert_eq!(
            changeable(&configuration).retention,
            Retention {
                comments: RetentionPeriod::Never,
                responses: RetentionPeriod::Days(90),
            }
        );
        assert_eq!(
            changeable(&configuration).legal_links.privacy.as_deref(),
            Some("https://choir.example.org/privacy")
        );
        assert_eq!(
            changeable(&configuration).legal_links.imprint.as_deref(),
            Some("https://choir.example.org/our%20imprint")
        );
        assert_eq!(
            configuration.first_organizer,
            Some(FirstOrganizer {
                mail: "ada@example.org".to_owned(),
                first_name: "Ada".to_owned(),
                last_name: "Lovelace".to_owned(),
            })
        );
        assert_eq!(configuration.trusted_proxies.len(), 1);
    }

    #[test]
    fn first_organizer_without_both_names() {
        let mut variables = required();
        variables.insert(
            "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
            "ada@example.org".to_owned(),
        );
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", "Ada".to_owned());
        let problems = problems(&variables);
        assert_eq!(
            problems,
            vec![Problem::RequiredWith {
                setting: "ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME",
                with: "ADNT_BOOTSTRAP_ORGANIZER_MAIL"
            }]
        );
        assert_eq!(
            problems[0].to_string(),
            "ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME is required when ADNT_BOOTSTRAP_ORGANIZER_MAIL is set"
        );
    }

    #[test]
    fn first_organizer_names_with_control_characters() {
        for (setting, first_name, last_name) in [
            (
                "ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME",
                "Ada\tAugusta",
                "Lovelace",
            ),
            ("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", "Ada", "Love\nlace"),
        ] {
            let mut variables = required();
            variables.remove("ADNT_HTTP_PUBLIC_URL");
            variables.insert(
                "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
                "ada@example.org".to_owned(),
            );
            variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", first_name.to_owned());
            variables.insert("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", last_name.to_owned());
            let problems = problems(&variables);
            assert!(
                problems.contains(&Problem::Malformed {
                    setting,
                    expected: "a name without control characters"
                }),
                "{problems:?}"
            );
            assert!(problems.contains(&Problem::Missing {
                setting: "ADNT_HTTP_PUBLIC_URL"
            }));
        }
    }

    #[test]
    fn first_organizer_name_with_trailing_line_break() {
        let mut variables = required();
        variables.insert(
            "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
            "ada@example.org".to_owned(),
        );
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", "Ada".to_owned());
        variables.insert(
            "ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME",
            "Lovelace\n".to_owned(),
        );
        let first_organizer = load(&variables).unwrap().first_organizer.unwrap();
        assert_eq!(first_organizer.last_name, "Lovelace");
    }

    #[test]
    fn first_organizer_last_name_of_spaces() {
        let mut variables = required();
        variables.insert(
            "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
            "ada@example.org".to_owned(),
        );
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", "Ada".to_owned());
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", "   ".to_owned());
        assert_eq!(
            problems(&variables),
            vec![Problem::RequiredWith {
                setting: "ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME",
                with: "ADNT_BOOTSTRAP_ORGANIZER_MAIL"
            }]
        );
    }

    #[test]
    fn first_organizer_names_without_mail() {
        let mut variables = required();
        variables.insert(
            "ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME",
            "Ada\tAugusta".to_owned(),
        );
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", "a".repeat(101));
        let configuration = load(&variables).expect("configuration must be accepted");
        assert_eq!(configuration.first_organizer, None);
    }

    #[test]
    fn first_organizer_name_of_101_characters() {
        let long_name = "a".repeat(101);
        for (setting, first_name, last_name) in [
            (
                "ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME",
                long_name.as_str(),
                "Lovelace",
            ),
            (
                "ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME",
                "Ada",
                long_name.as_str(),
            ),
        ] {
            let mut variables = required();
            variables.remove("ADNT_HTTP_PUBLIC_URL");
            variables.insert(
                "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
                "ada@example.org".to_owned(),
            );
            variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", first_name.to_owned());
            variables.insert("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", last_name.to_owned());
            let problems = problems(&variables);
            assert_eq!(
                problems,
                vec![
                    Problem::Missing {
                        setting: "ADNT_HTTP_PUBLIC_URL"
                    },
                    Problem::TooLong {
                        setting,
                        limit: 100
                    },
                ]
            );
            assert_eq!(
                problems[1].to_string(),
                format!("{setting} must have at most 100 characters")
            );
        }
    }

    #[test]
    fn first_organizer_names_of_100_characters_between_spaces() {
        let mut variables = required();
        let name = "ü".repeat(100);
        variables.insert(
            "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
            "ada@example.org".to_owned(),
        );
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", format!(" {name} "));
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", format!(" {name} "));
        let first_organizer = load(&variables).unwrap().first_organizer.unwrap();
        assert_eq!(first_organizer.first_name, name);
        assert_eq!(first_organizer.last_name, name);
    }

    fn mail_address_with_last_label(length: usize) -> String {
        let address = format!(
            "{}@{}.{}.{}",
            "a".repeat(64),
            "b".repeat(63),
            "c".repeat(63),
            "d".repeat(length)
        );
        assert!(address.parse::<lettre::Address>().is_ok());
        address
    }

    fn with_first_organizer_mail(mail: &str) -> HashMap<&'static str, String> {
        let mut variables = required();
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_MAIL", mail.to_owned());
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", "Ada".to_owned());
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", "Lovelace".to_owned());
        variables
    }

    #[test]
    fn first_organizer_mail_of_255_characters() {
        let mail = mail_address_with_last_label(62);
        assert_eq!(mail.len(), 255);
        assert_eq!(
            problems(&with_first_organizer_mail(&mail)),
            vec![Problem::TooLong {
                setting: "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
                limit: 254
            }]
        );
    }

    #[test]
    fn first_organizer_mail_of_254_characters() {
        let mail = mail_address_with_last_label(61);
        assert_eq!(mail.len(), 254);
        let configuration = load(&with_first_organizer_mail(&mail)).unwrap();
        assert_eq!(configuration.first_organizer.unwrap().mail, mail);
    }

    fn at_every_position(invisible: &str) -> [String; 4] {
        [
            format!("{invisible}ada@example.org"),
            format!("ada{invisible}@example.org"),
            format!("ada@exam{invisible}ple.org"),
            format!("ada@example.org{invisible}"),
        ]
    }

    #[test]
    fn invisible_character_in_a_mail_address_of_every_setting() {
        for setting in [
            "ADNT_MAIL_SENDER",
            "ADNT_BOOTSTRAP_ORGANIZER_MAIL",
            "ADNT_CONTACT_MAIL",
            "ADNT_MAIL_CONFINE_TO",
        ] {
            for address in at_every_position("\u{200b}") {
                let mut variables = with_first_organizer_mail("ada@example.org");
                variables.insert("ADNT_MAIL_CONFINE", "true".to_owned());
                variables.insert("ADNT_MAIL_CONFINE_TO", "test@example.org".to_owned());
                variables.insert(setting, address.clone());
                variables.remove("ADNT_HTTP_PUBLIC_URL");
                let problems = problems(&variables);
                assert_eq!(problems.len(), 2, "{setting} {address:?}: {problems:?}");
                assert!(
                    problems.iter().any(|problem| matches!(
                        problem,
                        Problem::Malformed { setting: malformed, .. } if *malformed == setting
                    )),
                    "{setting} {address:?}: {problems:?}"
                );
                for problem in problems {
                    assert!(!problem.to_string().contains(&address), "{problem}");
                }
            }
        }
    }

    #[test]
    fn white_space_around_the_first_organizer_mail_is_refused_and_not_stored() {
        assert_eq!(
            problems(&with_first_organizer_mail("\u{a0}ada@example.org")).len(),
            1
        );
    }

    #[test]
    fn display_name_of_the_sender_may_hold_spaces_but_its_address_no_refused_character() {
        let mut variables = required();
        variables.insert(
            "ADNT_MAIL_SENDER",
            " Vocal Ensemble <adunata@example.org> ".to_owned(),
        );
        let sender = load(&variables).unwrap().mail_sender;
        assert_eq!(sender.name.as_deref(), Some("Vocal Ensemble"));
        for refused in [
            "Adunata <adunata@exam\u{ad}ple.org>",
            "Adunata <„adunata@example.org>",
            "Adunata <adunata@\texample.org>",
            "Adunata <adunata@ example.org>",
            "Adunata <adunata@example. org>",
            "Adunata < adunata@example.org>",
            "adunata@ example.org",
            "\"adunata@example.org\" <adunata@ example.org>",
        ] {
            variables.insert("ADNT_MAIL_SENDER", refused.to_owned());
            assert!(
                matches!(
                    problems(&variables)[..],
                    [Problem::Malformed {
                        setting: "ADNT_MAIL_SENDER",
                        ..
                    }]
                ),
                "{refused:?}"
            );
        }
    }

    #[test]
    fn letters_outside_ascii_in_mail_addresses_stay_allowed() {
        let mut variables = with_first_organizer_mail("ädä@exämple.org");
        variables.insert("ADNT_CONTACT_MAIL", "orga@bücher.example".to_owned());
        assert!(load(&variables).is_ok());
    }

    #[test]
    fn retention_other_than_days_or_never() {
        for value in ["-1", "30d", "forever", "1.5"] {
            let mut variables = required();
            variables.insert("ADNT_RETENTION_COMMENT_DAYS", value.to_owned());
            assert_eq!(
                problems(&variables),
                vec![Problem::Malformed {
                    setting: "ADNT_RETENTION_COMMENT_DAYS",
                    expected: PERIOD_FORMAT
                }],
                "{value} must be rejected"
            );
        }
    }

    #[test]
    fn contact_mail_set() {
        let mut variables = required();
        variables.insert("ADNT_CONTACT_MAIL", "orga@example.org".to_owned());
        let configuration = load(&variables).expect("configuration must be accepted");
        assert_eq!(
            changeable(&configuration)
                .contact_mail
                .map(|mail| mail.to_string()),
            Some("orga@example.org".to_owned())
        );
    }

    #[test]
    fn contact_mail_absent_or_empty_in_file() {
        assert_eq!(changeable(&load(&required()).unwrap()).contact_mail, None);
        assert_eq!(file_settings("[contact]\nmail = \"\"\n"), HashMap::new());
    }

    #[test]
    fn contact_mail_from_file() {
        let settings = file_settings("[contact]\nmail = \"orga@example.org\"\n");
        let variables = required();
        let configuration = Configuration::load(&[&|name| variables.get(name).cloned(), &|name| {
            settings.get(name).cloned()
        }])
        .expect("configuration must be accepted");
        assert_eq!(
            changeable(&configuration)
                .contact_mail
                .map(|mail| mail.to_string()),
            Some("orga@example.org".to_owned())
        );
    }

    #[test]
    fn contact_mail_with_an_international_domain_stays_readable() {
        let mut variables = required();
        variables.insert("ADNT_CONTACT_MAIL", "orga@bücher.example".to_owned());
        let configuration = load(&variables).expect("configuration must be accepted");
        assert_eq!(
            changeable(&configuration)
                .contact_mail
                .map(|mail| mail.to_string()),
            Some("orga@bücher.example".to_owned())
        );
    }

    #[test]
    fn international_domain_is_converted_for_reply_to_as_lettre_reads_it() {
        for (value, sent) in [
            ("orga@bücher.123", "orga@xn--bcher-kva.123"),
            ("orga@bücher%41.example", "orga@xn--bcher%41-65a.example"),
        ] {
            let mut variables = required();
            variables.insert("ADNT_CONTACT_MAIL", value.to_owned());
            let configuration = load(&variables).expect("configuration must be accepted");
            assert_eq!(
                ascii_address(&changeable(&configuration).contact_mail.unwrap())
                    .map(|mail| mail.to_string()),
                Some(sent.to_owned())
            );
        }
    }

    #[test]
    fn contact_mail_that_no_header_can_carry_in_ascii() {
        for value in ["büro@example.org", "büro@bücher.example"] {
            let mut variables = required();
            variables.insert("ADNT_CONTACT_MAIL", value.to_owned());
            assert_eq!(
                problems(&variables),
                vec![Problem::Malformed {
                    setting: "ADNT_CONTACT_MAIL",
                    expected: "a mail address such as orga@example.org, with only ASCII characters before the at sign"
                }],
                "{value} must be rejected"
            );
        }
    }

    #[test]
    fn malformed_contact_mail_among_other_problems() {
        let mut variables = required();
        variables.remove("ADNT_HTTP_PUBLIC_URL");
        variables.insert("ADNT_CONTACT_MAIL", "not an address".to_owned());
        let problems = problems(&variables);
        assert!(problems.contains(&Problem::Malformed {
            setting: "ADNT_CONTACT_MAIL",
            expected: "a mail address such as orga@example.org, with only ASCII characters before the at sign"
        }));
        assert!(problems.len() > 1, "{problems:?}");
    }

    #[test]
    fn ensemble_name_set_and_trimmed() {
        let mut variables = required();
        variables.insert(
            "ADNT_ENSEMBLE_NAME",
            "  Vocal Ensemble Lindenhall ".to_owned(),
        );
        let configuration = load(&variables).expect("configuration must be accepted");
        assert_eq!(
            changeable(&configuration).ensemble_name.as_deref(),
            Some("Vocal Ensemble Lindenhall")
        );
    }

    #[test]
    fn ensemble_name_absent_or_empty() {
        assert_eq!(changeable(&load(&required()).unwrap()).ensemble_name, None);
        assert_eq!(file_settings("[ensemble]\nname = \"\"\n"), HashMap::new());
        let mut variables = required();
        variables.insert("ADNT_ENSEMBLE_NAME", "   ".to_owned());
        assert_eq!(changeable(&load(&variables).unwrap()).ensemble_name, None);
    }

    #[test]
    fn ensemble_name_from_file() {
        let settings = file_settings("[ensemble]\nname = \"Vocal Ensemble Lindenhall\"\n");
        let variables = required();
        let configuration = Configuration::load(&[&|name| variables.get(name).cloned(), &|name| {
            settings.get(name).cloned()
        }])
        .expect("configuration must be accepted");
        assert_eq!(
            changeable(&configuration).ensemble_name.as_deref(),
            Some("Vocal Ensemble Lindenhall")
        );
    }

    #[test]
    fn ensemble_name_of_60_characters() {
        let name = "ä".repeat(60);
        let mut variables = required();
        variables.insert("ADNT_ENSEMBLE_NAME", name.clone());
        assert_eq!(
            changeable(&load(&variables).unwrap()).ensemble_name,
            Some(name)
        );
    }

    #[test]
    fn ensemble_name_too_long_or_with_line_break() {
        for name in ["a".repeat(61), "Lindenhall\nBcc: x@example.org".to_owned()] {
            let mut variables = required();
            variables.remove("ADNT_HTTP_PUBLIC_URL");
            variables.insert("ADNT_ENSEMBLE_NAME", name.clone());
            let problems = problems(&variables);
            assert!(
                problems.contains(&Problem::Malformed {
                    setting: "ADNT_ENSEMBLE_NAME",
                    expected: "a name of at most 60 characters without control characters"
                }),
                "{name:?} must be rejected"
            );
            assert!(problems.len() > 1, "{problems:?}");
        }
    }

    #[test]
    fn spaces_around_an_address_of_a_page_stay_out_of_its_link() {
        let mut variables = required();
        variables.insert(
            "ADNT_LEGAL_PRIVACY_URL",
            "https://example.org/privacy\u{a0}".to_owned(),
        );
        variables.insert(
            "ADNT_LEGAL_IMPRINT_URL",
            " https://example.org/our imprint ".to_owned(),
        );
        let links = changeable(&load(&variables).unwrap()).legal_links;
        assert_eq!(
            links.privacy.as_deref(),
            Some("https://example.org/privacy")
        );
        assert_eq!(
            links.imprint.as_deref(),
            Some("https://example.org/our%20imprint")
        );
    }

    fn with_hello_name(value: &str) -> HashMap<&'static str, String> {
        let mut variables = required();
        variables.insert("ADNT_SMTP_HELLO_NAME", value.to_owned());
        variables
    }

    fn domain_name_of(length: usize) -> String {
        let label = "a".repeat(63);
        let name = [label.as_str(); 4].join(".");
        name[name.len() - length..].to_owned()
    }

    #[test]
    fn hello_name_is_a_domain_name_or_an_address_literal() {
        let longest = domain_name_of(253);
        for value in [
            "adunata.example.org",
            "server",
            "xn--bcher-kva.example",
            "[192.0.2.1]",
            "[IPv6:2001:db8::1]",
            &longest,
        ] {
            let sent = load(&with_hello_name(value))
                .unwrap_or_else(|problems| panic!("{value}: {problems:?}"))
                .smtp
                .hello_name
                .map(|name| name.to_string());
            assert_eq!(sent.as_deref(), Some(value));
        }
    }

    #[test]
    fn ipv6_tag_of_the_hello_name_ignores_case() {
        for value in ["[IPV6:2001:db8::1]", "[ipv6:2001:db8::1]"] {
            let configuration = load(&with_hello_name(value)).expect(value);
            assert_eq!(
                configuration.smtp.hello_name,
                Some(ClientId::Ipv6("2001:db8::1".parse().unwrap()))
            );
        }
    }

    #[test]
    fn hello_name_that_would_break_the_command_or_is_no_name_is_refused() {
        let long_label = format!("{}.example.org", "a".repeat(64));
        let too_long = domain_name_of(254);
        for value in [
            " adunata.example.org",
            "adunata.example.org ",
            "adunata .example.org",
            "adunata\t.example.org",
            "\nadunata.example.org",
            "adunata.example.org\n",
            "adunata.example.org\r\nMAIL FROM:<a@example.org>",
            "[192.0.2.1]\n",
            "adunata..example.org",
            "adunata.example.org.",
            "-adunata.example.org",
            "adunata-.example.org",
            "my_server.example.org",
            "bücher.example",
            &long_label,
            &too_long,
            "192.0.2.1",
            "2001:db8::1",
            "[2001:db8::1]",
            "[adunata.example.org]",
            "[IPv6:192.0.2.1]",
            "[]",
        ] {
            let problems = problems(&with_hello_name(value));
            assert!(
                matches!(
                    problems.as_slice(),
                    [Problem::Malformed {
                        setting: "ADNT_SMTP_HELLO_NAME",
                        ..
                    }]
                ),
                "{value:?}: {problems:?}"
            );
        }
    }

    #[test]
    fn hello_name_in_file_is_checked_and_its_message_hides_the_value() {
        let settings = file_settings("[smtp]\nhello-name = \"my server\"\n");
        let environment = required();
        let problems = Configuration::load(&[&|name| environment.get(name).cloned(), &|name| {
            settings.get(name).cloned()
        }])
        .err()
        .expect("configuration must be rejected");
        let messages: Vec<String> = problems.iter().map(ToString::to_string).collect();
        assert_eq!(
            messages,
            [
                "ADNT_SMTP_HELLO_NAME must be a domain name in ASCII such as adunata.example.org or an address literal such as [192.0.2.1] or [IPv6:2001:db8::1]"
            ]
        );
    }

    #[test]
    fn malformed_optional_settings() {
        let mut variables = required();
        variables.insert(
            "ADNT_LEGAL_PRIVACY_URL",
            "choir.example.org/privacy".to_owned(),
        );
        variables.insert("ADNT_HTTP_TRUSTED_PROXIES", "10.0.0.0/33".to_owned());
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_MAIL", "ada".to_owned());
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME", "Ada".to_owned());
        variables.insert("ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME", "Lovelace".to_owned());
        let settings: Vec<&str> = problems(&variables)
            .iter()
            .map(|problem| match problem {
                Problem::Malformed { setting, .. } => *setting,
                other => panic!("unexpected {other:?}"),
            })
            .collect();
        assert_eq!(
            settings,
            vec![
                "ADNT_HTTP_TRUSTED_PROXIES",
                "ADNT_LEGAL_PRIVACY_URL",
                "ADNT_BOOTSTRAP_ORGANIZER_MAIL"
            ]
        );
    }

    fn with_confinement(settings: &[(&'static str, &str)]) -> HashMap<&'static str, String> {
        let mut variables = required();
        for (name, value) in settings {
            variables.insert(name, (*value).to_owned());
        }
        variables
    }

    #[test]
    fn mail_confinement_on() {
        let configuration = load(&with_confinement(&[
            ("ADNT_MAIL_CONFINE", "true"),
            ("ADNT_MAIL_CONFINE_TO", "test@example.org"),
        ]))
        .unwrap();
        assert_eq!(
            configuration.mail_confinement,
            MailConfinement {
                present_settings: vec!["ADNT_MAIL_CONFINE", "ADNT_MAIL_CONFINE_TO"],
                redirect: Some("test@example.org".parse().unwrap()),
            }
        );
    }

    #[test]
    fn mail_confinement_settings_absent_or_off() {
        assert_eq!(
            load(&required()).unwrap().mail_confinement,
            MailConfinement::default()
        );
        let off = load(&with_confinement(&[("ADNT_MAIL_CONFINE", "false")])).unwrap();
        assert_eq!(off.mail_confinement.present_settings, ["ADNT_MAIL_CONFINE"]);
        assert_eq!(off.mail_confinement.redirect, None);
    }

    #[test]
    fn malformed_mail_confinement() {
        for (settings, setting) in [
            (
                vec![("ADNT_MAIL_CONFINE", "yes")],
                "ADNT_MAIL_CONFINE must be true or false",
            ),
            (
                vec![("ADNT_MAIL_CONFINE", "true")],
                "ADNT_MAIL_CONFINE_TO is required but not set",
            ),
            (
                vec![
                    ("ADNT_MAIL_CONFINE", "true"),
                    ("ADNT_MAIL_CONFINE_TO", "not an address"),
                ],
                "ADNT_MAIL_CONFINE_TO must be a mail address such as test@example.org",
            ),
        ] {
            let messages: Vec<String> = problems(&with_confinement(&settings))
                .iter()
                .map(ToString::to_string)
                .collect();
            assert_eq!(messages, [setting]);
        }
    }

    #[test]
    fn switch_in_file() {
        assert_eq!(
            file_settings("[mail]\nconfine = true\nconfine-to = \"test@example.org\"\n"),
            HashMap::from([
                ("ADNT_MAIL_CONFINE".to_owned(), "true".to_owned()),
                (
                    "ADNT_MAIL_CONFINE_TO".to_owned(),
                    "test@example.org".to_owned()
                ),
            ])
        );
        assert_eq!(
            file_problems("[mail]\nconfine = 1\nconfine-to = true\n"),
            vec![
                "mail.confine in the configuration file adunata.toml must be a string or a boolean",
                "mail.confine-to in the configuration file adunata.toml must be a string or a whole number",
            ]
        );
    }

    #[test]
    fn network_contains_its_addresses_only() {
        let docker = Network::parse("172.18.0.0/16").unwrap();
        assert!(docker.contains("172.18.4.2".parse().unwrap()));
        assert!(docker.contains("::ffff:172.18.4.2".parse().unwrap()));
        assert!(!docker.contains("172.19.0.1".parse().unwrap()));
        assert!(!docker.contains("::1".parse().unwrap()));
        let loopback = Network::parse("::1/128").unwrap();
        assert!(loopback.contains("::1".parse().unwrap()));
        assert!(!loopback.contains("::2".parse().unwrap()));
        assert!(
            Network::parse("0.0.0.0/0")
                .unwrap()
                .contains("203.0.113.9".parse().unwrap())
        );
    }

    fn berlin_wall_clock(instant: OffsetDateTime) -> PrimitiveDateTime {
        InstanceTimeZone::parse("Europe/Berlin")
            .unwrap()
            .wall_clock(instant)
    }

    #[test]
    fn wall_clock_around_the_start_of_summer_time() {
        use time::macros::datetime;
        assert_eq!(
            berlin_wall_clock(datetime!(2027-03-28 00:59:59 UTC)),
            datetime!(2027-03-28 01:59:59)
        );
        assert_eq!(
            berlin_wall_clock(datetime!(2027-03-28 01:00 UTC)),
            datetime!(2027-03-28 03:00)
        );
    }

    #[test]
    fn wall_clock_around_the_end_of_summer_time() {
        use time::macros::datetime;
        assert_eq!(
            berlin_wall_clock(datetime!(2027-10-31 00:30 UTC)),
            datetime!(2027-10-31 02:30)
        );
        assert_eq!(
            berlin_wall_clock(datetime!(2027-10-31 01:30 UTC)),
            datetime!(2027-10-31 02:30)
        );
        assert_eq!(
            berlin_wall_clock(datetime!(2027-10-31 02:00 UTC)),
            datetime!(2027-10-31 03:00)
        );
    }

    #[test]
    fn wall_clock_keeps_the_date_of_the_instance() {
        use time::macros::datetime;
        assert_eq!(
            berlin_wall_clock(datetime!(2027-03-13 23:30 UTC)),
            datetime!(2027-03-14 00:30)
        );
    }

    #[test]
    fn malformed_value() {
        for url in [
            "http://adunata.example.org",
            "adunata.example.org",
            "https://adunata.example.org/?a=b",
        ] {
            let mut variables = required();
            variables.insert("ADNT_HTTP_PUBLIC_URL", url.to_owned());
            let problems = problems(&variables);
            assert_eq!(problems.len(), 1, "{url} must be rejected");
            let message = problems[0].to_string();
            assert!(
                message.contains("ADNT_HTTP_PUBLIC_URL") && message.contains("HTTPS"),
                "{message}"
            );
        }
    }

    #[test]
    fn localhost_may_use_http() {
        let mut variables = required();
        variables.insert("ADNT_HTTP_PUBLIC_URL", "http://localhost:8080/".to_owned());
        let configuration = load(&variables).expect("configuration must be accepted");
        assert_eq!(
            configuration.public_url.link("/gatherings"),
            "http://localhost:8080/gatherings"
        );
    }

    fn with_database_url(url: &str) -> HashMap<&'static str, String> {
        let mut variables = required();
        variables.insert("ADNT_DATABASE_URL", url.to_owned());
        variables
    }

    #[test]
    fn unsupported_database_parameter_hides_its_value() {
        let logs = crate::test_logs::captured_logs();
        let problems = problems(&with_database_url(
            "postgres://adunata@db.example.org/adunata?sslmode=verify-full&sslpassword=s3cret",
        ));
        assert_eq!(
            problems,
            vec![Problem::UnsupportedDatabaseParameter {
                parameter: "sslpassword".to_owned()
            }]
        );
        assert!(problems[0].to_string().contains("sslpassword"));
        assert!(!problems[0].to_string().contains("s3cret"));
        assert!(!logs.text().contains("s3cret"));
    }

    #[test]
    fn client_certificate_is_unsupported() {
        let problems = problems(&with_database_url(
            "postgres://adunata@db.example.org/adunata?sslcert=client.crt&ssl-key=client.key",
        ));
        assert_eq!(
            problems,
            vec![
                Problem::UnsupportedDatabaseParameter {
                    parameter: "sslcert".to_owned()
                },
                Problem::UnsupportedDatabaseParameter {
                    parameter: "ssl-key".to_owned()
                },
            ]
        );
    }

    #[test]
    fn database_url_with_supported_parameters() {
        let configuration = load(&with_database_url(
            "postgres://adunata@db.example.org/adunata?sslmode=verify-full&options[search_path]=adunata&statement-cache-capacity=50",
        ))
        .expect("configuration must be accepted");
        let options = database_debug(&configuration);
        assert!(options.contains("VerifyFull"), "{options}");
        assert!(options.contains("search_path"), "{options}");
    }

    #[test]
    fn every_libpq_tls_variable_is_a_problem() {
        let variables = required();
        let problems = Configuration::from_sources(
            &|name| variables.get(name).cloned(),
            ["PATH", "PGSSLCERT", "PGSSLCRL", "PGHOST"]
                .into_iter()
                .map(str::to_owned),
            None,
            SettingsFiles::default(),
        )
        .err()
        .expect("configuration must be rejected");
        assert_eq!(
            problems,
            vec![
                Problem::LibpqVariable {
                    variable: "PGSSLCERT".to_owned()
                },
                Problem::LibpqVariable {
                    variable: "PGSSLCRL".to_owned()
                },
            ]
        );
        assert!(problems[0].to_string().contains("PGSSLCERT"));
    }

    mod integration {
        use super::*;
        use std::collections::HashMap;
        use std::sync::atomic::{AtomicU32, Ordering};

        static NEXT: AtomicU32 = AtomicU32::new(0);

        fn secret_file(content: &str) -> String {
            let path = std::env::temp_dir().join(format!(
                "adunata-secret-{}-{}",
                std::process::id(),
                NEXT.fetch_add(1, Ordering::Relaxed)
            ));
            std::fs::write(&path, content).unwrap();
            path.to_string_lossy().into_owned()
        }

        const REQUIRED_FILE: &str = "[http]\npublic-url = \"https://adunata.example.org\"\nlisten-address = \"no address\"\n[database]\nurl = \"postgres://adunata@localhost/adunata\"\n[smtp]\nhost = \"mail.example.org\"\n[mail]\nsender = \"Adunata <adunata@example.org>\"\n[localization]\ntime-zone = \"Europe/Berlin\"\n";

        struct SettingsDirectory {
            path: std::path::PathBuf,
        }

        impl Drop for SettingsDirectory {
            fn drop(&mut self) {
                let _ = std::fs::remove_dir_all(&self.path);
            }
        }

        fn settings_directory(files: &[(&str, &str)]) -> SettingsDirectory {
            let path = std::env::temp_dir().join(format!(
                "adunata-settings-{}-{}",
                std::process::id(),
                NEXT.fetch_add(1, Ordering::Relaxed)
            ));
            std::fs::create_dir(&path).unwrap();
            for (name, content) in files {
                std::fs::write(path.join(name), content).unwrap();
            }
            SettingsDirectory { path }
        }

        #[test]
        fn environment_wins_over_local_file_over_shared_file() {
            let directory = settings_directory(&[
                (
                    ".env",
                    "ALL=shared\nFILES=shared\nSHARED=shared\nBLANKED=shared\n",
                ),
                (
                    ".env.local",
                    "ALL=local\nFILES=first\nBLANKED=\nFILES=local\n",
                ),
            ]);
            let files = SettingsFiles::read(Some(&directory.path));
            let environment = |name: &str| (name == "ALL").then(|| "environment".to_owned());
            let lookup = |name| files.layered(name, &environment);
            assert_eq!(lookup("ALL").as_deref(), Some("environment"));
            assert_eq!(lookup("FILES").as_deref(), Some("local"));
            assert_eq!(lookup("SHARED").as_deref(), Some("shared"));
            assert_eq!(lookup("BLANKED").as_deref(), Some("shared"));
            assert_eq!(lookup("UNSET"), None);
            assert_eq!(files.problems, Vec::new());
        }

        #[test]
        fn configuration_file_wins_over_settings_files() {
            let file = secret_file(&REQUIRED_FILE.replace("listen-address = \"no address\"\n", ""));
            let directory = settings_directory(&[
                (".env", "ADNT_SMTP_HOST=localhost\nADNT_SMTP_PORT=1025\n"),
                (".env.local", "ADNT_HTTP_LISTEN_ADDRESS=127.0.0.1:18010\n"),
            ]);
            let configuration = Configuration::from_sources(
                &|_| None,
                std::iter::empty(),
                Some(&file),
                SettingsFiles::read(Some(&directory.path)),
            )
            .expect("configuration must be accepted");
            assert_eq!(configuration.smtp.host, "mail.example.org");
            assert_eq!(configuration.smtp.port, 1025);
            assert_eq!(configuration.listen_address.to_string(), "127.0.0.1:18010");
        }

        #[test]
        fn missing_settings_files_count_as_empty() {
            let files = SettingsFiles::read(Some(&settings_directory(&[]).path));
            assert!(files.files.iter().all(HashMap::is_empty));
            assert_eq!(files.problems, Vec::new());
        }

        #[test]
        fn malformed_settings_line_names_file_and_line() {
            let directory =
                settings_directory(&[(".env.local", "A=1\nexport ADNT_SMTP_PORT=1025\n")]);
            let files = SettingsFiles::read(Some(&directory.path));
            let path = directory.path.join(".env.local").display().to_string();
            assert_eq!(
                files.problems,
                vec![Problem::MalformedSettingsLine {
                    path: path.clone(),
                    line: 2
                }]
            );
            assert_eq!(
                files.problems[0].to_string(),
                format!(
                    "line 2 of {path} must have the form KEY=value without quotes or trailing comments"
                )
            );
        }

        #[test]
        fn start_from_a_configuration_file() {
            let file = secret_file(&REQUIRED_FILE.replace("listen-address = \"no address\"\n", ""));
            let configuration = Configuration::from_sources(
                &|_| None,
                std::iter::empty(),
                Some(&file),
                SettingsFiles::default(),
            )
            .expect("configuration must be accepted");
            assert_eq!(configuration.smtp.host, "mail.example.org");
        }

        #[test]
        fn environment_overrides_the_file() {
            let file = secret_file(REQUIRED_FILE);
            let configuration = Configuration::from_sources(
                &|name| (name == "ADNT_HTTP_LISTEN_ADDRESS").then(|| "127.0.0.1:9000".to_owned()),
                std::iter::empty(),
                Some(&file),
                SettingsFiles::default(),
            )
            .expect("configuration must be accepted");
            assert_eq!(configuration.listen_address.to_string(), "127.0.0.1:9000");

            let problems = Configuration::from_sources(
                &|_| None,
                std::iter::empty(),
                Some(&file),
                SettingsFiles::default(),
            )
            .err()
            .expect("listen address of the file must be rejected");
            assert_eq!(
                problems,
                vec![Problem::Malformed {
                    setting: "ADNT_HTTP_LISTEN_ADDRESS",
                    expected: "a socket address such as 127.0.0.1:8080"
                }]
            );
        }

        #[test]
        fn problems_of_the_file_join_the_others() {
            let file = secret_file("[smpt]\nhost = \"mail.example.org\"\n");
            let problems = Configuration::from_sources(
                &|_| None,
                std::iter::empty(),
                Some(&file),
                SettingsFiles::default(),
            )
            .err()
            .expect("configuration must be rejected");
            assert!(
                matches!(problems[0], Problem::UnknownKey { .. }),
                "{problems:?}"
            );
            assert!(problems.contains(&Problem::Missing {
                setting: "ADNT_HTTP_PUBLIC_URL"
            }));
        }

        #[test]
        fn read_a_secret_from_a_file() {
            let mut variables = required();
            variables.insert("ADNT_DATABASE_PASSWORD_FILE", secret_file("s3cret\n"));
            variables.insert("ADNT_SMTP_PASSWORD_FILE", secret_file("mail-s3cret"));
            let configuration = load(&variables).expect("configuration must be accepted");
            assert_eq!(configuration.smtp.password.as_deref(), Some("mail-s3cret"));
            let debug = format!("{:?}", configuration.database);
            assert!(
                debug.contains("s3cret"),
                "database password must come from the file"
            );
        }

        #[test]
        fn both_forms_in_one_source() {
            let mut variables = required();
            variables.insert("ADNT_DATABASE_PASSWORD", "db-pl41n".to_owned());
            variables.insert("ADNT_DATABASE_PASSWORD_FILE", secret_file("db-f1le"));
            let problems = problems(&variables);
            assert_eq!(
                problems,
                vec![Problem::BothForms {
                    plain: "ADNT_DATABASE_PASSWORD",
                    file: "ADNT_DATABASE_PASSWORD_FILE"
                }]
            );
            let message = problems[0].to_string();
            assert!(message.contains("ADNT_DATABASE_PASSWORD "), "{message}");
            assert!(message.contains("ADNT_DATABASE_PASSWORD_FILE"), "{message}");
            assert_no_problem_shows("pl41n", &variables, &HashMap::new());
            assert_no_problem_shows("f1le", &variables, &HashMap::new());
        }

        #[test]
        fn plain_value_in_first_source_wins_over_file_in_second() {
            let mut environment = required();
            environment.insert("ADNT_DATABASE_PASSWORD", "db-pl41n".to_owned());
            let file = HashMap::from([("ADNT_DATABASE_PASSWORD_FILE", secret_file("db-f1le"))]);
            let configuration =
                load_two(&environment, &file).expect("configuration must be accepted");
            let debug = database_debug(&configuration);
            assert!(debug.contains("db-pl41n"), "{debug}");
            assert!(!debug.contains("db-f1le"), "{debug}");
            assert_no_problem_shows("pl41n", &environment, &file);
            assert_no_problem_shows("f1le", &environment, &file);
        }

        #[test]
        fn empty_secret_file_does_not_fall_back() {
            let mut environment = required();
            environment.insert("ADNT_DATABASE_PASSWORD_FILE", secret_file("\n"));
            let file = HashMap::from([("ADNT_DATABASE_PASSWORD", "db-pl41n".to_owned())]);
            let configuration =
                load_two(&environment, &file).expect("configuration must be accepted");
            assert!(!database_debug(&configuration).contains("db-pl41n"));
            assert_no_problem_shows("pl41n", &environment, &file);
        }

        #[test]
        fn unreadable_secret_file_does_not_fall_back() {
            let mut environment = required();
            environment.insert(
                "ADNT_SMTP_PASSWORD_FILE",
                "/nonexistent/adunata-secret".to_owned(),
            );
            let file = HashMap::from([("ADNT_SMTP_PASSWORD", "mail-pl41n".to_owned())]);
            let problems = load_two(&environment, &file)
                .err()
                .expect("configuration must be rejected");
            assert_eq!(
                problems,
                vec![Problem::Unreadable {
                    setting: "ADNT_SMTP_PASSWORD_FILE",
                    path: "/nonexistent/adunata-secret".to_owned()
                }]
            );
            assert_no_problem_shows("pl41n", &environment, &file);
        }

        #[test]
        fn empty_secret_file_counts_as_unset() {
            let mut variables = required();
            variables.insert("ADNT_SMTP_USERNAME", "adunata@example.org".to_owned());
            variables.insert("ADNT_SMTP_PASSWORD_FILE", secret_file("\n"));
            let configuration = load(&variables).expect("configuration must be accepted");
            assert_eq!(configuration.smtp.password, None);
        }

        #[test]
        fn secret_file_unreadable() {
            let mut variables = required();
            variables.insert(
                "ADNT_SMTP_PASSWORD_FILE",
                "/nonexistent/adunata-secret".to_owned(),
            );
            let problems = problems(&variables);
            assert_eq!(
                problems,
                vec![Problem::Unreadable {
                    setting: "ADNT_SMTP_PASSWORD_FILE",
                    path: "/nonexistent/adunata-secret".to_owned()
                }]
            );
            assert!(problems[0].to_string().contains("ADNT_SMTP_PASSWORD_FILE"));
        }

        #[test]
        fn readable_authority_file() {
            let authority = secret_file("-----BEGIN CERTIFICATE-----\n");
            let configuration = load(&with_database_url(&format!(
                "postgres://adunata@db.example.org/adunata?sslmode=verify-full&sslrootcert={authority}"
            )))
            .expect("configuration must be accepted");
            assert!(database_debug(&configuration).contains(&authority));
        }

        #[test]
        fn authority_file_missing() {
            let problems = problems(&with_database_url(
                "postgres://adunata@db.example.org/adunata?sslmode=verify-full&sslrootcert=/nonexistent/authority.crt",
            ));
            assert_eq!(
                problems,
                vec![Problem::UnreadableAuthority {
                    parameter: "sslrootcert".to_owned(),
                    path: "/nonexistent/authority.crt".to_owned()
                }]
            );
            let message = problems[0].to_string();
            assert!(message.contains("sslrootcert"), "{message}");
            assert!(message.contains("/nonexistent/authority.crt"), "{message}");
        }

        #[test]
        fn authority_file_missing_under_an_alias() {
            let problems = problems(&with_database_url(
                "postgres://adunata@db.example.org/adunata?sslmode=verify-full&ssl-ca=/nonexistent/authority.crt",
            ));
            assert_eq!(
                problems,
                vec![Problem::UnreadableAuthority {
                    parameter: "ssl-ca".to_owned(),
                    path: "/nonexistent/authority.crt".to_owned()
                }]
            );
        }
    }

    fn unknown(names: &[&str]) -> Vec<String> {
        unknown_variables(names.iter().map(|name| (*name).to_owned()))
    }

    #[test]
    fn variable_of_a_removed_setting_is_unknown() {
        assert_eq!(
            unknown(&["ADNT_RETENTION_REMARK_DAYS"]),
            ["ADNT_RETENTION_REMARK_DAYS"]
        );
    }

    #[test]
    fn misspelled_variable_is_unknown() {
        assert_eq!(
            unknown(&["ADNT_SMTP_PORTT", "ADNT_SMTP_PORT"]),
            ["ADNT_SMTP_PORTT"]
        );
    }

    #[test]
    fn configuration_file_and_secret_files_are_known() {
        let names = [
            "ADNT_CONFIG_FILE",
            "ADNT_DATABASE_PASSWORD_FILE",
            "ADNT_SMTP_PASSWORD_FILE",
        ];
        assert_eq!(unknown(&names), Vec::<String>::new());
    }

    #[test]
    fn variable_of_another_program_is_left_alone() {
        assert_eq!(unknown(&["PATH", "SMTP_HOST"]), Vec::<String>::new());
    }
}

#[cfg(test)]
mod integration {
    use super::*;

    fn rows_of_the_reference() -> HashMap<String, [String; 3]> {
        let path = std::env::var("ADUNATA_CONFIGURATION_REFERENCE")
            .unwrap_or_else(|_| "../docs/operating/configuration.md".to_owned());
        let content =
            std::fs::read_to_string(&path).expect("configuration reference must be readable");
        let (_, section) = content
            .split_once("\n## Settings\n")
            .expect("configuration reference must have the section Settings");
        section
            .lines()
            .take_while(|line| !line.starts_with("## "))
            .filter(|line| line.starts_with('|'))
            .skip(2)
            .map(|line| {
                let cells: Vec<String> = line
                    .split('|')
                    .skip(1)
                    .map(|cell| cell.replace('`', ""))
                    .collect();
                let [table, key, variable, required, default, ..] = cells.as_slice() else {
                    panic!("row of the configuration reference lacks a column: {line}");
                };
                let row = [variable, required, default].map(Clone::clone);
                (format!("{table}.{key}"), row)
            })
            .collect()
    }

    fn variables_missing_in_an_empty_environment() -> Vec<&'static str> {
        let empty = |_: &str| None;
        let problems = Configuration::load(&[&empty])
            .err()
            .expect("an empty environment must not be enough");
        problems
            .iter()
            .filter_map(|problem| match problem {
                Problem::Missing { setting } => Some(*setting),
                _ => None,
            })
            .collect()
    }

    #[test]
    fn the_configuration_reference_names_the_settings_of_the_binary() {
        let mut rows = rows_of_the_reference();
        let missing = variables_missing_in_an_empty_environment();
        let mut differences = Vec::new();
        for key in setting_keys() {
            let Some([variable, required, default]) = rows.remove(&key) else {
                differences.push(format!("{key} has no row"));
                continue;
            };
            let expected = variable_of(&key);
            if variable != expected {
                differences.push(format!(
                    "{key} is read from {expected}, not from {variable}"
                ));
            }
            let expected = default_of(&key).unwrap_or_default();
            if default != expected {
                differences.push(format!(
                    "{key} has the default \"{expected}\", but the row says \"{default}\""
                ));
            }
            let is_required = missing.contains(&variable_of(&key).as_str());
            if is_required != (required == "yes") && (is_required || required == "yes") {
                differences.push(format!("{key} is wrongly marked as required: {required}"));
            }
        }
        differences.extend(rows.keys().map(|key| format!("{key} is no setting")));
        assert_eq!(differences, Vec::<String>::new());
    }
}
