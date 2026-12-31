use std::fmt;
use std::io;
use std::sync::LazyLock;
use std::time::Duration;

use crc::{CRC_32_ISO_HDLC, Crc};
use sqlx::error::DatabaseError;
use sqlx::migrate::{AppliedMigration, Migrate, MigrateError, Migrator};
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use sqlx::{Connection, PgConnection, PgPool};
use tokio::time::timeout;
use tracing::instrument::WithSubscriber;
use tracing::subscriber::NoSubscriber;
use use_case::Failure;

static MIGRATOR: LazyLock<Migrator> = LazyLock::new(|| {
    let mut migrator = sqlx::migrate!("./migrations");
    migrator.set_ignore_missing(true);
    migrator
});
const MIGRATIONS_TABLE: &str = "_sqlx_migrations";
const COMPATIBILITY_TABLE: &str = "configuration.schema_compatibility";
const ACQUIRE_TIMEOUT: Duration = Duration::from_secs(5);
const PING_TIMEOUT: Duration = Duration::from_secs(5);

pub const DATA_ERROR: i32 = 65;
const TEMPORARY_FAILURE: i32 = 75;
const FAILURE: i32 = 1;

#[derive(Debug)]
pub enum StartupError {
    Unreachable(sqlx::Error),
    SchemaTooNew { oldest: i64, supported: i64 },
    SchemaTooOld { database: i64, required: i64 },
    Migration(MigrateError),
    UnconfirmedCommit(sqlx::Error),
    SchemaCheck(MigrateError),
    MigrationLock(MigrateError),
}

impl StartupError {
    /// The exit status that tells a supervisor whether a restart can help.
    pub fn exit_status(&self) -> i32 {
        match self {
            Self::Unreachable(error) => exit_status(error),
            Self::UnconfirmedCommit(_) => TEMPORARY_FAILURE,
            Self::SchemaTooNew { .. } | Self::SchemaTooOld { .. } => DATA_ERROR,
            Self::Migration(error) | Self::SchemaCheck(error) | Self::MigrationLock(error) => {
                migration_exit_status(error)
            }
        }
    }
}

pub fn database_error_behind(failure: &Failure) -> Option<&dyn DatabaseError> {
    failure.cause::<sqlx::Error>()?.as_database_error()
}

/// The exit status for a database error outside a migration: 75 if it is temporary, 1 otherwise.
pub fn exit_status(error: &sqlx::Error) -> i32 {
    if is_temporary(&Cause::of(error)) {
        TEMPORARY_FAILURE
    } else {
        FAILURE
    }
}

fn migration_exit_status(error: &MigrateError) -> i32 {
    match error {
        MigrateError::VersionMissing(_)
        | MigrateError::VersionMismatch(_)
        | MigrateError::VersionNotPresent(_)
        | MigrateError::VersionTooOld(..)
        | MigrateError::VersionTooNew(..)
        | MigrateError::Dirty(_) => DATA_ERROR,
        MigrateError::Execute(error) | MigrateError::ExecuteMigration(error, _) => {
            statement_exit_status(&Cause::of(error))
        }
        _ => FAILURE,
    }
}

fn statement_exit_status(cause: &Cause) -> i32 {
    if is_temporary(cause) {
        TEMPORARY_FAILURE
    } else if violates_the_data(cause) {
        DATA_ERROR
    } else {
        FAILURE
    }
}

/// The parts of a `sqlx::Error` that decide its exit status.
#[derive(Debug, PartialEq)]
enum Cause {
    Io(io::ErrorKind),
    Pool,
    Database(Option<String>),
    Other,
}

impl Cause {
    fn of(error: &sqlx::Error) -> Self {
        match error {
            sqlx::Error::Io(error) => Self::Io(error.kind()),
            sqlx::Error::PoolTimedOut | sqlx::Error::PoolClosed | sqlx::Error::WorkerCrashed => {
                Self::Pool
            }
            sqlx::Error::Database(error) => {
                Self::Database(error.code().map(std::borrow::Cow::into_owned))
            }
            _ => Self::Other,
        }
    }
}

/// Whether a later attempt may succeed. `InvalidData` is the exception among I/O errors, because the connection was made and the peer was rejected.
fn is_temporary(cause: &Cause) -> bool {
    match cause {
        Cause::Io(kind) => *kind != io::ErrorKind::InvalidData,
        Cause::Pool => true,
        Cause::Database(code) => has_class(code.as_deref(), &["08", "53", "57"]),
        Cause::Other => false,
    }
}

/// Whether a statement failed on the data or the schema in the database. A missing privilege (`42501`) is excluded, because the operator fixes the role, not the data.
fn violates_the_data(cause: &Cause) -> bool {
    match cause {
        Cause::Database(code) => {
            has_class(code.as_deref(), &["22", "23", "42"]) && code.as_deref() != Some("42501")
        }
        _ => false,
    }
}

fn has_class(code: Option<&str>, classes: &[&str]) -> bool {
    code.and_then(|code| code.get(..2))
        .is_some_and(|class| classes.contains(&class))
}

impl fmt::Display for StartupError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Unreachable(error) => write!(formatter, "the database is unreachable: {error}"),
            Self::SchemaTooNew { oldest, supported } => write!(
                formatter,
                "the database schema runs only with releases that support version {oldest} or newer, but this release supports versions up to {supported}. Start a newer release or restore a backup that this release wrote."
            ),
            Self::SchemaTooOld { database, required } => write!(
                formatter,
                "the database schema has version {database}, but this release needs version {required}. Start the server of this release first, which migrates the database, and then run this command again."
            ),
            Self::Migration(error) => write!(formatter, "a migration failed: {error}"),
            Self::UnconfirmedCommit(error) => write!(
                formatter,
                "the database did not confirm the commit of the migrations: {error}. It holds either all of them or none. Start this release again, which applies them if they are missing."
            ),
            Self::SchemaCheck(error) => write!(
                formatter,
                "the check of the database schema failed: {}",
                without_claim_of_a_migration(error)
            ),
            Self::MigrationLock(error) => write!(
                formatter,
                "the lock for migrations could not be taken and no migration ran: {}",
                without_claim_of_a_migration(error)
            ),
        }
    }
}

fn without_claim_of_a_migration(error: &MigrateError) -> &dyn fmt::Display {
    match error {
        MigrateError::Execute(cause) => cause,
        refusal => refusal,
    }
}

/// Connects to the database and brings its schema to the latest version this release knows.
pub async fn connect_and_migrate(options: PgConnectOptions) -> Result<PgPool, StartupError> {
    let pool = open_pool(options).await?;
    migrate_as_one(&MIGRATOR, &pool).await?;
    Ok(pool)
}

async fn migrate_as_one(migrator: &Migrator, pool: &PgPool) -> Result<(), StartupError> {
    let mut connection = pool.acquire().await.map_err(StartupError::Unreachable)?;
    connection.close_on_drop();
    lock_migrations(&mut connection)
        .await
        .map_err(StartupError::MigrationLock)?;
    refuse_unsupported_release(migrator, &mut connection).await?;
    if current_schema_has_migrations_table(&mut connection)
        .await
        .map_err(|error| StartupError::SchemaCheck(error.into()))?
    {
        let applied = applied_migrations(&mut connection).await?;
        refuse_changed_migrations(migrator, &applied)?;
        warn_about_a_newer_schema(migrator, &applied);
    }
    run_in_one_transaction(migrator, &mut connection).await
}

async fn lock_migrations(connection: &mut PgConnection) -> Result<(), MigrateError> {
    if !try_lock_of_sqlx(connection).await? {
        tracing::info!("waiting for another instance that holds the lock for migrations");
    }
    connection.lock().await
}

async fn try_lock_of_sqlx(connection: &mut PgConnection) -> Result<bool, sqlx::Error> {
    let database: String = sqlx::query_scalar("SELECT current_database()")
        .fetch_one(&mut *connection)
        .await?;
    sqlx::query_scalar("SELECT pg_try_advisory_lock($1)")
        .bind(lock_key_of_sqlx(&database))
        .fetch_one(connection)
        .await
}

fn lock_key_of_sqlx(database: &str) -> i64 {
    const FACTOR: i64 = 0x3d32_ad9e;
    let checksum = Crc::<u32>::new(&CRC_32_ISO_HDLC).checksum(database.as_bytes());
    FACTOR * i64::from(checksum)
}

async fn run_in_one_transaction(
    migrator: &Migrator,
    connection: &mut PgConnection,
) -> Result<(), StartupError> {
    let mut transaction = connection
        .begin()
        .await
        .map_err(|error| StartupError::Migration(error.into()))?;
    migrator
        .run(&mut *transaction)
        .await
        .map_err(StartupError::Migration)?;
    let Err(error) = transaction.commit().await else {
        return Ok(());
    };
    let session_survived_the_answer =
        error.as_database_error().is_some() && answers_an_unlogged_ping(connection).await;
    Err(if session_survived_the_answer {
        StartupError::Migration(error.into())
    } else {
        StartupError::UnconfirmedCommit(error)
    })
}

async fn answers_an_unlogged_ping(connection: &mut PgConnection) -> bool {
    let unlogged_ping = connection.ping().with_subscriber(NoSubscriber::default());
    matches!(timeout(PING_TIMEOUT, unlogged_ping).await, Ok(Ok(())))
}

pub async fn connect_to_current_schema(options: PgConnectOptions) -> Result<PgPool, StartupError> {
    let pool = open_pool(options).await?;
    let mut connection = pool.acquire().await.map_err(StartupError::Unreachable)?;
    refuse_unsupported_release(&MIGRATOR, &mut connection).await?;
    refuse_other_history(&applied_migrations(&mut connection).await?)?;
    Ok(pool)
}

async fn open_pool(options: PgConnectOptions) -> Result<PgPool, StartupError> {
    PgPoolOptions::new()
        .max_connections(20)
        .acquire_timeout(ACQUIRE_TIMEOUT)
        .connect_with(options)
        .await
        .map_err(StartupError::Unreachable)
}

async fn refuse_unsupported_release(
    migrator: &Migrator,
    connection: &mut PgConnection,
) -> Result<(), StartupError> {
    let supported = newest_version(migrator);
    match oldest_version(connection)
        .await
        .map_err(failed_version_query)?
    {
        Some(oldest) if oldest > supported => Err(StartupError::SchemaTooNew { oldest, supported }),
        _ => Ok(()),
    }
}

async fn oldest_version(connection: &mut PgConnection) -> Result<Option<i64>, sqlx::Error> {
    match stored_oldest_version(connection).await? {
        Some(stored) => Ok(Some(stored)),
        None => applied_version(connection).await,
    }
}

async fn stored_oldest_version(connection: &mut PgConnection) -> Result<Option<i64>, sqlx::Error> {
    if !has_table(connection, COMPATIBILITY_TABLE).await? {
        return Ok(None);
    }
    sqlx::query_scalar("SELECT oldest_version FROM configuration.schema_compatibility")
        .fetch_optional(connection)
        .await
}

fn warn_about_a_newer_schema(migrator: &Migrator, applied: &[AppliedMigration]) {
    let supported = newest_version(migrator);
    if let Some(newest) = applied.iter().map(|migration| migration.version).max()
        && newest > supported
    {
        tracing::warn!(
            newest,
            supported,
            "a newer release has migrated the database, and this release runs on its schema"
        );
    }
}

fn failed_version_query(error: sqlx::Error) -> StartupError {
    match Cause::of(&error) {
        Cause::Io(_) | Cause::Pool => StartupError::Unreachable(error),
        Cause::Database(_) | Cause::Other => StartupError::SchemaCheck(error.into()),
    }
}

async fn applied_migrations(
    connection: &mut PgConnection,
) -> Result<Vec<AppliedMigration>, StartupError> {
    if !has_table(connection, MIGRATIONS_TABLE)
        .await
        .map_err(|error| StartupError::SchemaCheck(error.into()))?
    {
        return Ok(Vec::new());
    }
    let dirty = connection
        .dirty_version(MIGRATIONS_TABLE)
        .await
        .map_err(StartupError::SchemaCheck)?;
    if let Some(version) = dirty {
        return Err(StartupError::SchemaCheck(MigrateError::Dirty(version)));
    }
    connection
        .list_applied_migrations(MIGRATIONS_TABLE)
        .await
        .map_err(StartupError::SchemaCheck)
}

fn refuse_other_history(applied: &[AppliedMigration]) -> Result<(), StartupError> {
    refuse_changed_migrations(&MIGRATOR, applied)?;
    let required = latest_supported_version();
    let database = newest_version_without_a_gap(applied);
    if database < required {
        return Err(StartupError::SchemaTooOld { database, required });
    }
    Ok(())
}

fn refuse_changed_migrations(
    migrator: &Migrator,
    applied: &[AppliedMigration],
) -> Result<(), StartupError> {
    let changed = applied.iter().find(|migration| {
        migrator
            .iter()
            .filter(|known| !known.migration_type.is_down_migration())
            .any(|known| known.version == migration.version && known.checksum != migration.checksum)
    });
    if let Some(migration) = changed {
        return Err(StartupError::SchemaCheck(MigrateError::VersionMismatch(
            migration.version,
        )));
    }
    Ok(())
}

fn newest_version_without_a_gap(applied: &[AppliedMigration]) -> i64 {
    MIGRATOR
        .iter()
        .map(|migration| migration.version)
        .take_while(|version| {
            applied
                .iter()
                .any(|migration| migration.version == *version)
        })
        .last()
        .unwrap_or(0)
}

fn latest_supported_version() -> i64 {
    newest_version(&MIGRATOR)
}

fn newest_version(migrator: &Migrator) -> i64 {
    migrator
        .iter()
        .map(|migration| migration.version)
        .max()
        .unwrap_or(0)
}

async fn applied_version(connection: &mut PgConnection) -> Result<Option<i64>, sqlx::Error> {
    if !has_table(connection, MIGRATIONS_TABLE).await? {
        return Ok(None);
    }
    sqlx::query_scalar("SELECT max(version) FROM _sqlx_migrations WHERE success")
        .fetch_one(connection)
        .await
}

async fn has_table(connection: &mut PgConnection, name: &str) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar("SELECT to_regclass($1) IS NOT NULL")
        .bind(name)
        .fetch_one(connection)
        .await
}

async fn current_schema_has_migrations_table(
    connection: &mut PgConnection,
) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar("SELECT to_regclass(quote_ident(current_schema()) || '.' || $1) IS NOT NULL")
        .bind(MIGRATIONS_TABLE)
        .fetch_one(connection)
        .await
}

#[cfg(test)]
mod tests {
    use super::*;

    fn database(code: &str) -> Cause {
        Cause::Database(Some(code.to_owned()))
    }

    #[test]
    fn io_errors_are_temporary_except_invalid_data() {
        for kind in [
            io::ErrorKind::ConnectionRefused,
            io::ErrorKind::NotFound,
            io::ErrorKind::TimedOut,
            io::ErrorKind::Other,
        ] {
            let error = sqlx::Error::Io(io::Error::from(kind));
            assert_eq!(exit_status(&error), 75, "{kind:?}");
        }
        let invalid = sqlx::Error::Io(io::Error::from(io::ErrorKind::InvalidData));
        assert_eq!(exit_status(&invalid), 1);
    }

    #[test]
    fn pool_errors_are_temporary() {
        for error in [
            sqlx::Error::PoolTimedOut,
            sqlx::Error::PoolClosed,
            sqlx::Error::WorkerCrashed,
        ] {
            assert_eq!(exit_status(&error), 75, "{error}");
        }
    }

    #[test]
    fn other_errors_fail() {
        let tls = sqlx::Error::Tls("server does not support TLS".into());
        assert_eq!(exit_status(&tls), 1);
        assert_eq!(exit_status(&sqlx::Error::RowNotFound), 1);
    }

    #[test]
    fn sqlstates_of_connection_resources_and_shutdown_are_temporary() {
        for code in ["08006", "53300", "57P01", "57P03"] {
            assert!(is_temporary(&database(code)), "{code}");
        }
        for code in ["28P01", "3D000", "42501", "23505"] {
            assert!(!is_temporary(&database(code)), "{code}");
        }
        assert!(!is_temporary(&Cause::Database(None)));
    }

    #[test]
    fn migration_statuses_by_sqlstate() {
        assert_eq!(statement_exit_status(&database("22P02")), 65);
        assert_eq!(statement_exit_status(&database("23505")), 65);
        assert_eq!(statement_exit_status(&database("42P07")), 65);
        assert_eq!(statement_exit_status(&database("42501")), 1);
        assert_eq!(statement_exit_status(&database("57P01")), 75);
        assert_eq!(statement_exit_status(&database("28P01")), 1);
        assert_eq!(
            statement_exit_status(&Cause::Io(io::ErrorKind::ConnectionReset)),
            75
        );
        assert_eq!(
            statement_exit_status(&Cause::Io(io::ErrorKind::InvalidData)),
            1
        );
    }

    #[test]
    fn migration_errors_without_a_statement() {
        for error in [
            MigrateError::VersionMissing(1),
            MigrateError::VersionMismatch(1),
            MigrateError::VersionNotPresent(1),
            MigrateError::VersionTooOld(1, 2),
            MigrateError::VersionTooNew(2, 1),
            MigrateError::Dirty(1),
        ] {
            assert_eq!(StartupError::Migration(error).exit_status(), 65);
        }
        assert_eq!(
            StartupError::Migration(MigrateError::Execute(sqlx::Error::PoolTimedOut)).exit_status(),
            75
        );
        assert_eq!(
            StartupError::Migration(MigrateError::Source("unreadable".into())).exit_status(),
            1
        );
    }

    #[test]
    fn schema_check_that_loses_its_connection_names_only_the_cause() {
        let error = StartupError::SchemaCheck(MigrateError::Execute(sqlx::Error::PoolTimedOut));
        assert_eq!(error.exit_status(), 75);
        assert_eq!(
            error.to_string(),
            format!(
                "the check of the database schema failed: {}",
                sqlx::Error::PoolTimedOut
            )
        );
    }

    #[test]
    fn version_query_that_loses_its_connection_names_an_unreachable_database() {
        for cause in [
            sqlx::Error::PoolTimedOut,
            sqlx::Error::Io(io::Error::from(io::ErrorKind::ConnectionReset)),
        ] {
            let expected = format!("the database is unreachable: {cause}");
            let error = failed_version_query(cause);
            assert_eq!(error.to_string(), expected);
            assert_eq!(error.exit_status(), 75, "{error}");
        }
    }

    #[test]
    fn no_migration_opts_out_of_the_transaction_of_the_update() {
        let opted_out: Vec<i64> = MIGRATOR
            .iter()
            .filter(|migration| migration.no_tx)
            .map(|migration| migration.version)
            .collect();
        assert_eq!(
            opted_out, [0; 0],
            "all migrations of an update share one transaction, so none may opt out with -- no-transaction, see docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations"
        );
    }

    #[test]
    fn unconfirmed_commit_asks_for_another_start_whatever_its_cause() {
        let error = StartupError::UnconfirmedCommit(sqlx::Error::Protocol("unexpected".into()));
        assert_eq!(error.exit_status(), 75);
    }

    #[test]
    fn startup_errors() {
        let too_new = StartupError::SchemaTooNew {
            oldest: 2,
            supported: 1,
        };
        assert_eq!(too_new.exit_status(), 65);
        assert_eq!(
            too_new.to_string(),
            "the database schema runs only with releases that support version 2 or newer, but this release supports versions up to 1. Start a newer release or restore a backup that this release wrote."
        );
        let too_old = StartupError::SchemaTooOld {
            database: 1,
            required: 2,
        };
        assert_eq!(too_old.exit_status(), 65);
        assert_eq!(
            too_old.to_string(),
            "the database schema has version 1, but this release needs version 2. Start the server of this release first, which migrates the database, and then run this command again."
        );
        assert_eq!(
            StartupError::Unreachable(sqlx::Error::PoolTimedOut).exit_status(),
            75
        );
        assert_eq!(
            StartupError::Unreachable(sqlx::Error::Tls("rejected".into())).exit_status(),
            1
        );
        let lock = StartupError::MigrationLock(MigrateError::Execute(sqlx::Error::PoolTimedOut));
        assert_eq!(lock.exit_status(), 75);
        assert_eq!(
            lock.to_string(),
            format!(
                "the lock for migrations could not be taken and no migration ran: {}",
                sqlx::Error::PoolTimedOut
            )
        );
    }
}

#[cfg(test)]
pub mod testing {
    use std::sync::atomic::{AtomicU32, Ordering};
    use std::thread;

    use sqlx::migrate::{Migration, MigrationType, Migrator};
    use sqlx::postgres::PgConnectOptions;
    use sqlx::{AssertSqlSafe, Connection, PgConnection, PgPool};

    use crate::configuration::test_setting;

    static NEXT: AtomicU32 = AtomicU32::new(0);

    /// A database that exists for one test. Dropping it drops the database on the server.
    pub struct TestDatabase {
        server: PgConnectOptions,
        name: String,
    }

    impl TestDatabase {
        pub fn options(&self) -> PgConnectOptions {
            self.server.clone().database(&self.name)
        }
    }

    impl Drop for TestDatabase {
        fn drop(&mut self) {
            let server = self.server.clone();
            let statement = format!(r#"DROP DATABASE "{}" WITH (FORCE)"#, self.name);
            let outcome = thread::spawn(move || {
                tokio::runtime::Builder::new_current_thread()
                    .enable_all()
                    .build()?
                    .block_on(execute_on_server(&server, statement))
                    .map_err(std::io::Error::other)
            })
            .join();
            if !matches!(outcome, Ok(Ok(()))) {
                eprintln!("test database {} was not dropped", self.name);
            }
        }
    }

    pub struct FreshDatabase {
        pool: PgPool,
        _database: TestDatabase,
    }

    impl FreshDatabase {
        pub fn pool(&self) -> PgPool {
            self.pool.clone()
        }
    }

    async fn execute_on_server(
        server: &PgConnectOptions,
        statement: String,
    ) -> Result<(), sqlx::Error> {
        let mut admin = PgConnection::connect_with(server).await?;
        sqlx::raw_sql(AssertSqlSafe(statement))
            .execute(&mut admin)
            .await?;
        Ok(())
    }

    /// Creates a database as a copy of `template1` on the server of `ADNT_DATABASE_URL`. It is empty unless a check has loaded a schema into `template1`.
    pub async fn empty_database() -> TestDatabase {
        let server: PgConnectOptions = test_setting("ADNT_DATABASE_URL")
            .expect("ADNT_DATABASE_URL must name the test database server")
            .parse()
            .expect("ADNT_DATABASE_URL must be a PostgreSQL URL");
        let name = format!(
            "adunata_test_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        );
        let mut admin = PgConnection::connect_with(&server)
            .await
            .expect("test database server must be reachable through ADNT_DATABASE_URL");
        sqlx::raw_sql(AssertSqlSafe(format!(r#"CREATE DATABASE "{name}""#)))
            .execute(&mut admin)
            .await
            .expect("test user must be allowed to create databases");
        TestDatabase { server, name }
    }

    pub async fn database_one_migration_behind() -> TestDatabase {
        let database = empty_database().await;
        let pool = PgPool::connect_with(database.options()).await.unwrap();
        super::MIGRATOR
            .run_to(super::latest_supported_version() - 1, &pool)
            .await
            .expect("older migrations must apply to an empty database");
        pool.close().await;
        database
    }

    pub fn next_release(added: &[&'static str]) -> Migrator {
        let added =
            (super::latest_supported_version() + 1..)
                .zip(added)
                .map(|(version, statement)| {
                    Migration::new(
                        version,
                        "of the next release".into(),
                        MigrationType::Simple,
                        sqlx::SqlStr::from_static(statement),
                        false,
                    )
                });
        let mut migrator =
            Migrator::with_migrations(super::MIGRATOR.iter().cloned().chain(added).collect());
        migrator.set_ignore_missing(true);
        migrator
    }

    pub async fn update_to_next_release(pool: &PgPool, added: &[&'static str]) {
        super::migrate_as_one(&next_release(added), pool)
            .await
            .expect("migrations of the next release must apply");
    }

    pub fn end_support_below(version: i64) -> &'static str {
        format!("UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, {version});").leak()
    }

    pub async fn update_that_ends_the_support(pool: &PgPool) -> i64 {
        let oldest = super::latest_supported_version() + 1;
        update_to_next_release(pool, &["SELECT 1", end_support_below(oldest)]).await;
        oldest
    }

    pub async fn fresh_database() -> FreshDatabase {
        let database = empty_database().await;
        let pool = super::connect_and_migrate(database.options())
            .await
            .expect("migrations must apply to an empty database");
        FreshDatabase {
            pool,
            _database: database,
        }
    }

    pub async fn until_requests_wait(pool: &PgPool, count: i64) {
        for _ in 0..1000 {
            let waiting: i64 = sqlx::query_scalar("SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")
                .fetch_one(pool)
                .await
                .unwrap();
            if waiting >= count {
                return;
            }
            tokio::time::sleep(std::time::Duration::from_millis(10)).await;
        }
        panic!("fewer than {count} requests wait for a lock");
    }
}

#[cfg(test)]
mod integration {
    use super::testing::{
        TestDatabase, database_one_migration_behind, empty_database, end_support_below,
        fresh_database, next_release, until_requests_wait, update_that_ends_the_support,
        update_to_next_release,
    };
    use super::*;
    use crate::test_logs::logged_while;
    use planning_adapters::Wiring;
    use sqlx::migrate::{Migration, MigrationType};

    async fn table_exists(pool: &PgPool, name: &str) -> bool {
        sqlx::query_scalar("SELECT to_regclass($1) IS NOT NULL")
            .bind(name)
            .fetch_one(pool)
            .await
            .unwrap()
    }

    fn entries_about_a_wait(records: &[serde_json::Value]) -> usize {
        records
            .iter()
            .filter(|record| {
                record["fields"]["message"]
                    == "waiting for another instance that holds the lock for migrations"
            })
            .count()
    }

    #[tokio::test]
    async fn start_that_waits_for_another_instance_says_so_once() {
        let database = empty_database().await;
        let pool = open_pool(database.options()).await.unwrap();
        let mut other_instance = pool.acquire().await.unwrap();
        other_instance.lock().await.unwrap();
        let ((outcome, records), ()) = tokio::join!(
            logged_while(connect_and_migrate(database.options())),
            async {
                until_requests_wait(&pool, 1).await;
                other_instance.unlock().await.unwrap();
            }
        );
        outcome.unwrap();
        assert_eq!(entries_about_a_wait(&records), 1, "{records:?}");
    }

    #[tokio::test]
    async fn start_that_gets_the_lock_at_once_logs_no_wait() {
        let database = empty_database().await;
        let (outcome, records) = logged_while(connect_and_migrate(database.options())).await;
        outcome.unwrap();
        assert_eq!(entries_about_a_wait(&records), 0, "{records:?}");
    }

    /// Each invitation as gathering title, first name of the member and whether the member is notified.
    async fn invitations(pool: &PgPool) -> Vec<(String, String, bool)> {
        sqlx::query_as("SELECT gatherings.title, members.first_name, invitations.notified FROM participation.invitations JOIN planning.gatherings ON gatherings.id = invitations.gathering_id JOIN roster.members ON members.id = invitations.member_id ORDER BY gatherings.title, members.first_name")
            .fetch_all(pool)
            .await
            .unwrap()
    }

    const MEMBERS: &str = "INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Clara', 'Schumann', 'clara@example.org', 'de', true), ('Ben', 'Adler', 'ben@example.org', 'de', true), ('Erik', 'Berg', 'erik@example.org', 'de', false), ('Dora', 'Ohne', 'dora@example.org', 'de', true);";

    #[tokio::test]
    async fn taken_out_names_how_the_member_left() {
        let database = fresh_database().await;
        let pool = database.pool();
        sqlx::raw_sql(sqlx::AssertSqlSafe(MEMBERS))
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ('Probe', ARRAY['Wernigerode'], CURRENT_DATE + 5, CURRENT_DATE + 6)")
            .execute(&pool)
            .await
            .unwrap();
        let mark = |first_name: &'static str, taken_out: Option<&'static str>| {
            sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, notified, taken_out) SELECT gatherings.id, members.id, false, $2 FROM planning.gatherings, roster.members WHERE members.first_name = $1")
                .bind(first_name)
                .bind(taken_out)
                .execute(&pool)
        };
        mark("Clara", Some("gathering")).await.unwrap();
        mark("Ben", Some("line_up")).await.unwrap();
        mark("Erik", None).await.unwrap();
        assert!(mark("Dora", Some("project")).await.is_err());
    }

    #[tokio::test]
    async fn deleting_a_project_deletes_its_named_gatherings_and_waiting_mails() {
        let database = fresh_database().await;
        let pool = database.pool();
        assert!(table_exists(&pool, "participation.project_mail_gatherings").await);
        for statement in [
            MEMBERS,
            "INSERT INTO planning.projects (name) VALUES ('Weihnachtsoratorium')",
            "INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ('Probe', ARRAY['Wernigerode'], CURRENT_DATE + 5, CURRENT_DATE + 6)",
            "INSERT INTO participation.project_links (project_id, member_id, asked) SELECT projects.id, members.id, true FROM planning.projects, roster.members WHERE members.first_name = 'Clara'",
            "INSERT INTO participation.project_mail_gatherings (project_id, member_id, gathering_id) SELECT project_id, member_id, gatherings.id FROM participation.project_links, planning.gatherings",
            "INSERT INTO delivery.messages (recipient, subject, text_body, html_body, member_id, reference) SELECT 'clara@example.org', 'Einladung', 'Text', 'HTML', member_id, 'project/' || project_id FROM participation.project_links",
        ] {
            sqlx::raw_sql(sqlx::AssertSqlSafe(statement))
                .execute(&pool)
                .await
                .unwrap();
        }
        let count = |table: &'static str| {
            let pool = pool.clone();
            async move {
                sqlx::query_scalar::<_, i64>(sqlx::AssertSqlSafe(format!(
                    "SELECT count(*) FROM {table}"
                )))
                .fetch_one(&pool)
                .await
                .unwrap()
            }
        };
        assert_eq!(
            (
                count("participation.project_mail_gatherings").await,
                count("delivery.messages").await
            ),
            (1, 1)
        );
        let project: i64 = sqlx::query_scalar("SELECT id FROM planning.projects")
            .fetch_one(&pool)
            .await
            .unwrap();
        let state = crate::api::testing::state(pool.clone());
        planning_application::delete_project(
            &state.transactions(),
            &planning_adapters::Tables,
            &state.events(&state.clock()),
            &planning_application::OrganizerProof::issued_by_access(),
            planning_application::ProjectId(project),
        )
        .await
        .unwrap()
        .unwrap();
        assert_eq!(
            (
                count("participation.project_mail_gatherings").await,
                count("delivery.messages").await
            ),
            (0, 0)
        );
    }

    #[tokio::test]
    async fn deleting_a_gathering_or_a_member_deletes_its_named_gatherings() {
        let database = fresh_database().await;
        let pool = database.pool();
        for statement in [
            MEMBERS,
            "INSERT INTO planning.projects (name) VALUES ('Weihnachtsoratorium')",
            "INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ('Probe', ARRAY['Wernigerode'], CURRENT_DATE + 5, CURRENT_DATE + 6), ('Konzert', ARRAY['Wernigerode'], CURRENT_DATE + 9, CURRENT_DATE + 9)",
            "INSERT INTO participation.project_links (project_id, member_id, asked) SELECT projects.id, members.id, true FROM planning.projects, roster.members WHERE members.first_name IN ('Clara', 'Ben')",
            "INSERT INTO participation.project_mail_gatherings (project_id, member_id, gathering_id) SELECT project_id, member_id, gatherings.id FROM participation.project_links, planning.gatherings",
        ] {
            sqlx::raw_sql(sqlx::AssertSqlSafe(statement))
                .execute(&pool)
                .await
                .unwrap();
        }
        let named = || {
            let pool = pool.clone();
            async move {
                sqlx::query_scalar::<_, i64>(
                    "SELECT count(*) FROM participation.project_mail_gatherings",
                )
                .fetch_one(&pool)
                .await
                .unwrap()
            }
        };
        assert_eq!(named().await, 4);
        let probe: i64 =
            sqlx::query_scalar("SELECT id FROM planning.gatherings WHERE title = 'Probe'")
                .fetch_one(&pool)
                .await
                .unwrap();
        let state = crate::api::testing::state(pool.clone());
        planning_application::delete_gathering(
            &state.transactions(),
            &planning_adapters::Tables,
            &state.events(&state.clock()),
            &state.clock(),
            &planning_application::OrganizerProof::issued_by_access(),
            planning_application::GatheringId(probe),
        )
        .await
        .unwrap()
        .unwrap();
        assert_eq!(named().await, 2);
        let clara: i64 =
            sqlx::query_scalar("SELECT id FROM roster.members WHERE first_name = 'Clara'")
                .fetch_one(&pool)
                .await
                .unwrap();
        roster_application::delete_member(
            &roster_adapters::Database::new(pool.clone()),
            &roster_adapters::Tables,
            &crate::roster::Receivers::new(crate::api::testing::settings()),
            &roster_application::OrganizerProof::issued_by_access(),
            roster_application::MemberId(clara),
        )
        .await
        .unwrap()
        .unwrap();
        assert_eq!(named().await, 1);
    }

    async fn refusals_of_start_and_check(options: PgConnectOptions) -> [StartupError; 2] {
        [
            connect_and_migrate(options.clone())
                .await
                .expect_err("start must be refused"),
            connect_to_current_schema(options)
                .await
                .expect_err("check must be refused"),
        ]
    }

    #[tokio::test]
    async fn missing_privilege_on_a_table_of_the_check_is_no_unreachable_database() {
        for (table, revocation) in [
            (
                "_sqlx_migrations",
                "REVOKE ALL ON _sqlx_migrations FROM CURRENT_USER, PUBLIC",
            ),
            (
                "schema_compatibility",
                "REVOKE ALL ON configuration.schema_compatibility FROM CURRENT_USER, PUBLIC",
            ),
        ] {
            let database = fresh_database().await;
            let pool = database.pool();
            sqlx::raw_sql("GRANT USAGE ON SCHEMA configuration TO PUBLIC; GRANT SELECT ON _sqlx_migrations, configuration.schema_compatibility TO PUBLIC")
                .execute(&pool)
                .await
                .unwrap();
            sqlx::query(revocation).execute(&pool).await.unwrap();
            let role_bound_by_privileges: String = sqlx::query_scalar(
                "SELECT CASE WHEN rolsuper THEN 'pg_monitor' ELSE rolname::text END FROM pg_roles WHERE rolname = current_user",
            )
            .fetch_one(&pool)
            .await
            .unwrap();
            let without_privilege = pool
                .connect_options()
                .as_ref()
                .clone()
                .options([("role", role_bound_by_privileges)]);
            for error in refusals_of_start_and_check(without_privilege).await {
                let text = error.to_string();
                assert!(
                    text.starts_with("the check of the database schema failed: "),
                    "{text}"
                );
                assert!(
                    text.contains(&format!("permission denied for table {table}")),
                    "{text}"
                );
                assert_eq!(error.exit_status(), 1, "{text}");
            }
        }
    }

    #[tokio::test]
    async fn history_without_versions_is_no_unreachable_database() {
        let database = fresh_database().await;
        let pool = database.pool();
        sqlx::query("ALTER TABLE _sqlx_migrations DROP COLUMN version")
            .execute(&pool)
            .await
            .unwrap();
        let options = pool.connect_options().as_ref().clone();
        for error in refusals_of_start_and_check(options).await {
            let text = error.to_string();
            assert!(
                text.starts_with("the check of the database schema failed: "),
                "{text}"
            );
            assert!(text.contains("version"), "{text}");
            assert_eq!(error.exit_status(), 65, "{text}");
        }
    }

    #[tokio::test]
    async fn session_that_ends_during_the_wait_for_the_lock_is_no_failed_migration() {
        let database = empty_database().await;
        let pool = open_pool(database.options()).await.unwrap();
        let mut other_instance = pool.acquire().await.unwrap();
        other_instance.lock().await.unwrap();

        let (outcome, ()) = tokio::join!(connect_and_migrate(database.options()), async {
            until_requests_wait(&pool, 1).await;
            sqlx::query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")
                .execute(&pool)
                .await
                .unwrap();
        });
        let error = outcome.expect_err("start must fail");
        let text = error.to_string();
        assert!(
            text.starts_with("the lock for migrations could not be taken and no migration ran: "),
            "{text}"
        );
        assert_eq!(error.exit_status(), 75, "{text}");
    }

    async fn refusal_after(change: &'static str) -> StartupError {
        let database = fresh_database().await;
        let pool = database.pool();
        sqlx::query(change).execute(&pool).await.unwrap();
        let options = pool.connect_options().as_ref().clone();
        connect_to_current_schema(options)
            .await
            .expect_err("database must be refused")
    }

    #[tokio::test]
    async fn check_accepts_the_schema_of_this_release() {
        let database = fresh_database().await;
        let options = database.pool().connect_options().as_ref().clone();
        connect_to_current_schema(options).await.unwrap();
    }

    #[tokio::test]
    async fn check_refuses_a_history_of_another_build() {
        let changed =
            refusal_after("UPDATE _sqlx_migrations SET checksum = '\\x00' WHERE version = 3").await;
        assert!(
            matches!(
                changed,
                StartupError::SchemaCheck(MigrateError::VersionMismatch(3))
            ),
            "{changed}"
        );
        assert!(
            changed
                .to_string()
                .starts_with("the check of the database schema failed: migration 3 "),
            "{changed}"
        );
        assert_eq!(changed.exit_status(), 65);

        let unfinished =
            refusal_after("UPDATE _sqlx_migrations SET success = false WHERE version = 3").await;
        assert!(
            matches!(
                unfinished,
                StartupError::SchemaCheck(MigrateError::Dirty(3))
            ),
            "{unfinished}"
        );
        assert!(
            unfinished
                .to_string()
                .starts_with("the check of the database schema failed: migration 3 "),
            "{unfinished}"
        );
        assert_eq!(unfinished.exit_status(), 65);
    }

    #[tokio::test]
    async fn check_that_cannot_read_the_history_does_not_claim_a_migration() {
        let error = refusal_after("ALTER TABLE _sqlx_migrations DROP COLUMN checksum").await;
        let text = error.to_string();
        assert!(
            text.starts_with("the check of the database schema failed: "),
            "{text}"
        );
        assert!(text.contains("checksum"), "{text}");
        assert!(!text.contains("while executing migrations"), "{text}");
        assert_eq!(error.exit_status(), 65);
    }

    #[tokio::test]
    async fn check_refuses_a_missing_migration_in_the_middle() {
        let error = refusal_after("DELETE FROM _sqlx_migrations WHERE version = 3").await;
        assert!(
            matches!(
                error,
                StartupError::SchemaTooOld { database: 2, required } if required == latest_supported_version()
            ),
            "{error}"
        );
    }

    #[tokio::test]
    async fn start_against_a_database_that_does_not_exist() {
        let database = empty_database().await;
        let options = database.options().database("adunata_test_missing");

        let error = connect_and_migrate(options)
            .await
            .expect_err("start must be refused");
        assert_eq!(error.exit_status(), 1, "{error}");
    }

    type Shown = (
        Option<i64>,
        Option<i64>,
        Option<String>,
        Option<String>,
        i32,
        bool,
        bool,
    );

    mod own_schema {
        use super::*;

        #[tokio::test]
        async fn start_against_an_empty_database() {
            let database = empty_database().await;
            let pool = connect_and_migrate(database.options()).await.unwrap();
            assert!(table_exists(&pool, "participation.responses").await);
            assert!(table_exists(&pool, "delivery.messages").await);
        }

        #[tokio::test]
        async fn start_after_an_update() {
            let database = empty_database().await;
            let options = database.options();
            let first = MIGRATOR
                .iter()
                .map(|migration| migration.version)
                .min()
                .unwrap();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(first, &older).await.unwrap();
            assert!(!table_exists(&older, "public.responses").await);
            older.close().await;

            let pool = connect_and_migrate(options).await.unwrap();
            assert!(table_exists(&pool, "participation.responses").await);
            assert_eq!(
                applied_version(&mut pool.acquire().await.unwrap())
                    .await
                    .unwrap(),
                Some(latest_supported_version())
            );
        }

        const CHANGE_OF_SCHEMA_AND_DATA: &str = "CREATE TABLE public.added (id BIGINT); UPDATE planning.projects SET name = 'changed by the update';";

        async fn history(pool: &PgPool) -> Vec<String> {
            sqlx::query_scalar(
                "SELECT to_jsonb(stored)::text FROM _sqlx_migrations AS stored ORDER BY version",
            )
            .fetch_all(pool)
            .await
            .unwrap()
        }

        async fn failure_that_changes_nothing(second: &'static str) -> StartupError {
            let database = fresh_database().await;
            let pool = database.pool();
            sqlx::query("INSERT INTO planning.projects (name) VALUES ('Passion')")
                .execute(&pool)
                .await
                .unwrap();
            let history_before = history(&pool).await;
            let project_before = rows_of(&pool, "planning.projects").await;

            let error = migrate_as_one(&next_release(&[CHANGE_OF_SCHEMA_AND_DATA, second]), &pool)
                .await
                .expect_err("second migration must fail");

            assert!(!table_exists(&pool, "public.added").await);
            assert_eq!(rows_of(&pool, "planning.projects").await, project_before);
            assert_eq!(history(&pool).await, history_before);
            connect_and_migrate(pool.connect_options().as_ref().clone())
                .await
                .expect("release that ran before must start again");
            error
        }

        #[tokio::test]
        async fn failed_migration_takes_back_the_whole_update() {
            let error = failure_that_changes_nothing("SELECT 'text'::bigint").await;
            assert_eq!(error.exit_status(), 65, "{error}");
        }

        #[tokio::test]
        async fn lost_connection_takes_back_the_whole_update() {
            let error =
                failure_that_changes_nothing("SELECT pg_terminate_backend(pg_backend_pid())").await;
            assert_eq!(error.exit_status(), 75, "{error}");
        }

        #[tokio::test]
        async fn connection_lost_during_the_commit_is_no_failed_migration() {
            let error = failure_that_changes_nothing("CREATE FUNCTION public.end_session() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN PERFORM pg_terminate_backend(pg_backend_pid()); RETURN NULL; END'; CREATE TABLE public.checked (id BIGINT); CREATE CONSTRAINT TRIGGER at_commit AFTER INSERT ON public.checked DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.end_session(); INSERT INTO public.checked VALUES (1);").await;
            assert!(
                matches!(error, StartupError::UnconfirmedCommit(_)),
                "{error}"
            );
            assert_eq!(error.exit_status(), 75, "{error}");
        }

        #[tokio::test]
        async fn commit_that_the_database_refuses_is_a_failed_migration() {
            let (error, records) = logged_while(failure_that_changes_nothing("CREATE TABLE public.checked (id BIGINT UNIQUE DEFERRABLE INITIALLY DEFERRED); INSERT INTO public.checked VALUES (1), (1);")).await;
            assert!(matches!(error, StartupError::Migration(_)), "{error}");
            assert_eq!(error.exit_status(), 65, "{error}");
            let warnings: Vec<_> = records
                .iter()
                .filter(|record| {
                    record["target"] == "sqlx::postgres::notice" && record["level"] == "WARN"
                })
                .collect();
            assert!(warnings.is_empty(), "{warnings:?}");
        }

        #[tokio::test]
        async fn commit_refused_with_a_temporary_error_is_a_failed_migration() {
            for code in ["53100", "57014", "57P01"] {
                let second = format!(
                    "CREATE FUNCTION public.refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION USING ERRCODE = '{code}'; END $$; CREATE TABLE public.checked (id BIGINT); CREATE CONSTRAINT TRIGGER at_commit AFTER INSERT ON public.checked DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.refuse(); INSERT INTO public.checked VALUES (1);"
                );
                let error = failure_that_changes_nothing(second.leak()).await;
                assert!(matches!(error, StartupError::Migration(_)), "{error}");
                assert_eq!(error.exit_status(), 75, "{error}");
            }
        }

        #[tokio::test]
        async fn failed_migration_leaves_an_empty_database_empty() {
            let database = empty_database().await;
            let pool = open_pool(database.options()).await.unwrap();
            migrate_as_one(
                &next_release(&[CHANGE_OF_SCHEMA_AND_DATA, "SELECT 'text'::bigint"]),
                &pool,
            )
            .await
            .expect_err("last migration must fail");
            assert!(!table_exists(&pool, MIGRATIONS_TABLE).await);
            assert!(!table_exists(&pool, "public.added").await);
            assert!(!table_exists(&pool, "planning.projects").await);
        }

        #[tokio::test]
        async fn two_starts_at_the_same_time_apply_each_migration_once() {
            let database = empty_database().await;
            let pool = open_pool(database.options()).await.unwrap();
            let mut holder = pool.acquire().await.unwrap();
            holder.lock().await.unwrap();
            let (first, second, ()) = tokio::join!(
                connect_and_migrate(database.options()),
                connect_and_migrate(database.options()),
                async {
                    until_requests_wait(&pool, 2).await;
                    holder.unlock().await.unwrap();
                }
            );
            first.unwrap();
            second.unwrap();
            assert_eq!(history(&pool).await.len(), MIGRATOR.iter().count());
        }

        #[tokio::test]
        async fn gathering_created_before_its_changes_were_counted() {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(2, &older).await.unwrap();
            sqlx::query("INSERT INTO public.gatherings (title, location, first_day, last_day, created_at) VALUES ('Rehearsal weekend', 'Drübeck Abbey', '2027-03-12', '2027-03-14', '2027-01-10T09:00:00.123456Z')")
                .execute(&older)
                .await
                .unwrap();
            older.close().await;

            let pool = connect_and_migrate(options).await.unwrap();
            let (version, unchanged): (i32, bool) =
                sqlx::query_as("SELECT version, changed_at = created_at FROM planning.gatherings")
                    .fetch_one(&pool)
                    .await
                    .unwrap();
            assert_eq!((version, unchanged), (0, true));
        }

        #[tokio::test]
        async fn stored_locations_become_one_place_each() {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(6, &older).await.unwrap();
            sqlx::query("INSERT INTO public.gatherings (title, location, first_day, last_day) VALUES ('Rehearsal weekend', 'Köln / Düsseldorf', '2027-03-12', '2027-03-14'), ('Concert', 'Music academy, Springfield', '2027-04-02', '2027-04-02')")
                .execute(&older)
                .await
                .unwrap();
            older.close().await;

            let pool = connect_and_migrate(options).await.unwrap();
            let places: Vec<Vec<String>> =
                sqlx::query_scalar("SELECT places FROM planning.gatherings ORDER BY id")
                    .fetch_all(&pool)
                    .await
                    .unwrap();
            assert_eq!(
                places,
                [
                    vec!["Köln / Düsseldorf"],
                    vec!["Music academy, Springfield"]
                ]
            );
        }

        /// Migrates a new database to the version before the line-ups, runs the statements of the given seed and connects, which applies every later migration.
        async fn migrated_from_version_12(seed: &[&str]) -> (TestDatabase, PgPool) {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(12, &older).await.unwrap();
            sqlx::raw_sql(sqlx::AssertSqlSafe(seed.join("\n")))
                .execute(&older)
                .await
                .unwrap();
            older.close().await;
            let pool = connect_and_migrate(options).await.unwrap();
            (database, pool)
        }

        async fn line_ups(pool: &PgPool) -> Vec<(String, String)> {
            sqlx::query_as("SELECT projects.name, members.first_name FROM participation.line_ups JOIN planning.projects ON projects.id = line_ups.project_id JOIN roster.members ON members.id = line_ups.member_id ORDER BY projects.name, members.first_name")
                .fetch_all(pool)
                .await
                .unwrap()
        }

        fn entry(title: &str, name: &str, notified: bool) -> (String, String, bool) {
            (title.to_owned(), name.to_owned(), notified)
        }

        fn member_of(project: &str, name: &str) -> (String, String) {
            (project.to_owned(), name.to_owned())
        }

        #[tokio::test]
        async fn existing_invitations_fill_the_line_ups() {
            let (_database, pool) = migrated_from_version_12(&[
                &MEMBERS.replace("roster.", "public."),
                "INSERT INTO public.projects (name) VALUES ('Weihnachtsoratorium');",
                "INSERT INTO public.gatherings (title, places, first_day, last_day, cancelled_at) VALUES ('Past', ARRAY['Wernigerode'], CURRENT_DATE - 10, CURRENT_DATE - 8, NULL), ('Upcoming', ARRAY['Wernigerode'], CURRENT_DATE + 5, CURRENT_DATE + 6, NULL), ('Cancelled', ARRAY['Wernigerode'], CURRENT_DATE + 7, CURRENT_DATE + 8, now()), ('Running', ARRAY['Wernigerode'], CURRENT_DATE - 1, CURRENT_DATE, NULL), ('Yesterday', ARRAY['Wernigerode'], CURRENT_DATE - 2, CURRENT_DATE - 1, NULL), ('Elsewhere', ARRAY['Wernigerode'], CURRENT_DATE + 5, CURRENT_DATE + 6, NULL);",
                "INSERT INTO public.gathering_projects (gathering_id, project_id) SELECT gatherings.id, projects.id FROM public.gatherings, public.projects WHERE gatherings.title <> 'Elsewhere';",
                "INSERT INTO public.invitations (gathering_id, member_id, secret_hash) SELECT gatherings.id, members.id, members.mail::bytea FROM public.gatherings, public.members WHERE gatherings.title = 'Past' AND members.first_name IN ('Clara', 'Ben', 'Erik');",
                "INSERT INTO public.invitations (gathering_id, member_id) SELECT gatherings.id, members.id FROM public.gatherings, public.members WHERE gatherings.title = 'Elsewhere' AND members.first_name = 'Dora';",
                "INSERT INTO public.responses (invitation_id, status, changed_by) SELECT invitations.id, 'accepted', 'member' FROM public.invitations JOIN public.members ON members.id = invitations.member_id WHERE members.first_name = 'Clara';",
            ])
            .await;
            assert_eq!(
                line_ups(&pool).await,
                vec![
                    member_of("Weihnachtsoratorium", "Ben"),
                    member_of("Weihnachtsoratorium", "Clara"),
                    member_of("Weihnachtsoratorium", "Erik"),
                ]
            );
            assert_eq!(
                invitations(&pool).await,
                vec![
                    entry("Elsewhere", "Dora", true),
                    entry("Past", "Ben", true),
                    entry("Past", "Clara", true),
                    entry("Past", "Erik", true),
                    entry("Running", "Ben", false),
                    entry("Running", "Clara", false),
                    entry("Upcoming", "Ben", false),
                    entry("Upcoming", "Clara", false),
                    entry("Yesterday", "Ben", false),
                    entry("Yesterday", "Clara", false),
                ]
            );
            let accepted: i64 = sqlx::query_scalar(
                "SELECT count(*) FROM participation.responses WHERE status = 'accepted'",
            )
            .fetch_one(&pool)
            .await
            .unwrap();
            assert_eq!(accepted, 1);
        }

        #[tokio::test]
        async fn gathering_in_two_projects_fills_both_line_ups() {
            let (_database, pool) = migrated_from_version_12(&[
                &MEMBERS.replace("roster.", "public."),
                "INSERT INTO public.projects (name) VALUES ('Weihnachtsoratorium'), ('Passion');",
                "INSERT INTO public.gatherings (title, places, first_day, last_day) VALUES ('Shared', ARRAY['Wernigerode'], CURRENT_DATE + 5, CURRENT_DATE + 6), ('Passion only', ARRAY['Wernigerode'], CURRENT_DATE + 9, CURRENT_DATE + 9);",
                "INSERT INTO public.gathering_projects (gathering_id, project_id) SELECT gatherings.id, projects.id FROM public.gatherings, public.projects WHERE gatherings.title = 'Shared' OR projects.name = 'Passion';",
                "INSERT INTO public.invitations (gathering_id, member_id) SELECT gatherings.id, members.id FROM public.gatherings, public.members WHERE gatherings.title = 'Shared' AND members.first_name = 'Clara';",
            ])
            .await;
            assert_eq!(
                line_ups(&pool).await,
                vec![
                    member_of("Passion", "Clara"),
                    member_of("Weihnachtsoratorium", "Clara"),
                ]
            );
            assert_eq!(
                invitations(&pool).await,
                vec![
                    entry("Passion only", "Clara", false),
                    entry("Shared", "Clara", true),
                ]
            );
        }

        async fn oldest_version_in(pool: &PgPool) -> Option<i64> {
            stored_oldest_version(&mut pool.acquire().await.unwrap())
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn each_new_migration_decides_which_releases_still_run() {
            let database = fresh_database().await;
            let pool = database.pool();
            assert_eq!(
                (latest_supported_version(), oldest_version_in(&pool).await),
                (35, Some(34)),
                "decide whether the new migration ends the support of older releases, then change the expected pair of the newest migration and the oldest schema version, see CONTRIBUTING.md#migrations"
            );
        }

        #[tokio::test]
        async fn migrations_need_no_right_to_create_temporary_objects() {
            let database = fresh_database().await;
            let temporary_schemas: i64 = sqlx::query_scalar(
                "SELECT count(*) FROM pg_namespace WHERE nspname LIKE 'pg\\_temp\\_%'",
            )
            .fetch_one(&database.pool())
            .await
            .unwrap();
            assert_eq!(temporary_schemas, 0);
        }

        async fn start_that_waited_for(newer_release: &Migrator) -> Result<PgPool, StartupError> {
            let database = fresh_database().await;
            let pool = database.pool();
            let mut newer_instance = pool.acquire().await.unwrap();
            newer_instance.lock().await.unwrap();
            let (outcome, ()) = tokio::join!(
                connect_and_migrate(pool.connect_options().as_ref().clone()),
                async {
                    until_requests_wait(&pool, 1).await;
                    run_in_one_transaction(newer_release, &mut newer_instance)
                        .await
                        .unwrap();
                    newer_instance.unlock().await.unwrap();
                }
            );
            outcome
        }

        #[tokio::test]
        async fn older_release_that_waited_for_a_newer_one_starts() {
            start_that_waited_for(&next_release(&[CHANGE_OF_SCHEMA_AND_DATA]))
                .await
                .unwrap();
        }

        #[tokio::test]
        async fn older_release_that_waited_for_the_end_of_its_support_names_both_versions() {
            let newer = latest_supported_version() + 1;
            let error = start_that_waited_for(&next_release(&[end_support_below(newer)]))
                .await
                .expect_err("start must be refused");
            assert!(
                matches!(
                    error,
                    StartupError::SchemaTooNew { oldest, supported } if oldest == newer && supported == newer - 1
                ),
                "{error}"
            );
        }

        fn warnings_about_a_newer_schema(records: &[serde_json::Value]) -> Vec<(i64, i64)> {
            records
                .iter()
                .filter(|record| {
                    record["level"] == "WARN"
                        && record["fields"]["message"]
                            == "a newer release has migrated the database, and this release runs on its schema"
                })
                .map(|record| {
                    (
                        record["fields"]["newest"].as_i64().unwrap(),
                        record["fields"]["supported"].as_i64().unwrap(),
                    )
                })
                .collect()
        }

        #[tokio::test]
        async fn start_after_a_downgrade() {
            let database = fresh_database().await;
            let pool = database.pool();
            let added = [CHANGE_OF_SCHEMA_AND_DATA, "SELECT 1"];
            update_to_next_release(&pool, &added).await;
            let history_before = history(&pool).await;
            let supported = latest_supported_version();

            let options = pool.connect_options().as_ref().clone();
            let (outcome, records) = logged_while(connect_and_migrate(options)).await;
            outcome.unwrap();
            assert_eq!(
                warnings_about_a_newer_schema(&records),
                [(supported + 2, supported)]
            );
            assert_eq!(history(&pool).await, history_before);

            update_to_next_release(&pool, &added).await;
            assert_eq!(history(&pool).await, history_before);
        }

        #[tokio::test]
        async fn start_on_the_schema_of_its_own_release_logs_no_warning() {
            let database = fresh_database().await;
            let options = database.pool().connect_options().as_ref().clone();
            let (outcome, records) = logged_while(connect_and_migrate(options)).await;
            outcome.unwrap();
            assert_eq!(warnings_about_a_newer_schema(&records), []);
        }

        #[tokio::test]
        async fn start_after_a_downgrade_below_the_oldest_version() {
            let database = fresh_database().await;
            let pool = database.pool();
            let oldest = update_that_ends_the_support(&pool).await;
            let history_before = history(&pool).await;

            let options = pool.connect_options().as_ref().clone();
            for error in refusals_of_start_and_check(options).await {
                assert_eq!(error.exit_status(), 65, "{error}");
                let versions = format!(
                    "releases that support version {oldest} or newer, but this release supports versions up to {}.",
                    latest_supported_version()
                );
                assert!(error.to_string().contains(&versions), "{error}");
            }
            assert_eq!(history(&pool).await, history_before);
            assert_eq!(oldest_version_in(&pool).await, Some(oldest));
        }

        #[tokio::test]
        async fn release_at_the_oldest_version_still_starts() {
            let database = fresh_database().await;
            let pool = database.pool();
            let expand = "SELECT 1";
            let contract = end_support_below(latest_supported_version() + 1);
            update_to_next_release(&pool, &[expand, contract]).await;

            migrate_as_one(&next_release(&[expand]), &pool)
                .await
                .unwrap();
            connect_and_migrate(pool.connect_options().as_ref().clone())
                .await
                .expect_err("release before the expand migration must be refused");
        }

        #[tokio::test]
        async fn newer_schema_without_an_oldest_version_is_refused() {
            for loss in [
                "DELETE FROM configuration.schema_compatibility",
                "DROP TABLE configuration.schema_compatibility",
            ] {
                let database = fresh_database().await;
                let pool = database.pool();
                update_to_next_release(&pool, &["SELECT 1", loss]).await;
                let history_before = history(&pool).await;
                let options = pool.connect_options().as_ref().clone();
                for error in refusals_of_start_and_check(options).await {
                    assert!(
                        matches!(
                            error,
                            StartupError::SchemaTooNew { oldest, .. } if oldest == latest_supported_version() + 2
                        ),
                        "{loss}: {error}"
                    );
                }
                assert_eq!(history(&pool).await, history_before);
            }
        }

        #[tokio::test]
        async fn unfinished_migration_of_a_newer_release_is_refused() {
            let database = fresh_database().await;
            let pool = database.pool();
            update_to_next_release(&pool, &["SELECT 1"]).await;
            let newer = latest_supported_version() + 1;
            sqlx::query("UPDATE _sqlx_migrations SET success = false WHERE version = $1")
                .bind(newer)
                .execute(&pool)
                .await
                .unwrap();
            let history_before = history(&pool).await;
            let options = pool.connect_options().as_ref().clone();
            for error in refusals_of_start_and_check(options).await {
                assert!(
                    matches!(
                        error,
                        StartupError::SchemaCheck(MigrateError::Dirty(version)) if version == newer
                    ),
                    "{error}"
                );
                assert_eq!(error.exit_status(), 65, "{error}");
            }
            assert_eq!(history(&pool).await, history_before);
        }

        #[tokio::test]
        async fn changed_migration_is_refused_on_a_newer_schema_too() {
            let database = fresh_database().await;
            let pool = database.pool();
            update_to_next_release(&pool, &["SELECT 1"]).await;
            sqlx::query("UPDATE _sqlx_migrations SET checksum = '\\x00' WHERE version = 3")
                .execute(&pool)
                .await
                .unwrap();
            let options = pool.connect_options().as_ref().clone();
            for error in refusals_of_start_and_check(options).await {
                assert!(
                    matches!(
                        error,
                        StartupError::SchemaCheck(MigrateError::VersionMismatch(3))
                    ),
                    "{error}"
                );
            }
        }

        async fn start_refusal_with_a_pending_migration_after(
            change: &'static str,
        ) -> StartupError {
            let database = database_one_migration_behind().await;
            let pool = PgPoolOptions::new()
                .connect_with(database.options())
                .await
                .unwrap();
            sqlx::query(change).execute(&pool).await.unwrap();
            let history_before = history(&pool).await;

            let error = connect_and_migrate(database.options())
                .await
                .expect_err("start must be refused");
            assert_eq!(history(&pool).await, history_before, "{error}");
            error
        }

        #[tokio::test]
        async fn start_after_an_applied_migration_changed() {
            let error = start_refusal_with_a_pending_migration_after(
                "UPDATE _sqlx_migrations SET checksum = '\\x00' WHERE version = 1",
            )
            .await;
            assert!(
                matches!(
                    error,
                    StartupError::SchemaCheck(MigrateError::VersionMismatch(_))
                ),
                "{error}"
            );
            assert!(
                error
                    .to_string()
                    .starts_with("the check of the database schema failed: migration 1 "),
                "{error}"
            );
            assert_eq!(error.exit_status(), 65);
        }

        #[tokio::test]
        async fn start_after_an_unknown_migration_applies_the_pending_one() {
            let database = database_one_migration_behind().await;
            let older = open_pool(database.options()).await.unwrap();
            sqlx::query("INSERT INTO _sqlx_migrations (version, description, success, checksum, execution_time) VALUES (0, 'from another build', true, '\\x00', 0)")
                .execute(&older)
                .await
                .unwrap();

            let pool = connect_and_migrate(database.options()).await.unwrap();
            assert_eq!(
                applied_version(&mut pool.acquire().await.unwrap())
                    .await
                    .unwrap(),
                Some(latest_supported_version())
            );
        }

        #[tokio::test]
        async fn start_after_an_unfinished_migration_does_not_claim_a_failed_migration() {
            let error = start_refusal_with_a_pending_migration_after(
                "UPDATE _sqlx_migrations SET success = false WHERE version = 3",
            )
            .await;
            assert!(
                matches!(error, StartupError::SchemaCheck(MigrateError::Dirty(3))),
                "{error}"
            );
            assert!(
                error
                    .to_string()
                    .starts_with("the check of the database schema failed: migration 3 "),
                "{error}"
            );
            assert_eq!(error.exit_status(), 65);
        }

        #[tokio::test]
        async fn start_that_cannot_read_the_history_does_not_claim_a_failed_migration() {
            let error = start_refusal_with_a_pending_migration_after(
                "ALTER TABLE _sqlx_migrations DROP COLUMN checksum",
            )
            .await;
            let text = error.to_string();
            assert!(
                text.starts_with("the check of the database schema failed: "),
                "{text}"
            );
            assert!(text.contains("checksum"), "{text}");
            assert!(!text.contains("while executing migrations"), "{text}");
            assert_eq!(error.exit_status(), 65);
        }

        #[tokio::test]
        async fn lock_timeout_is_no_failed_migration() {
            let database = empty_database().await;
            let pool = open_pool(database.options()).await.unwrap();
            let mut other_instance = pool.acquire().await.unwrap();
            other_instance.lock().await.unwrap();

            let error =
                connect_and_migrate(database.options().options([("lock_timeout", "100ms")]))
                    .await
                    .expect_err("start must give up the wait");
            let text = error.to_string();
            assert!(
                text.starts_with(
                    "the lock for migrations could not be taken and no migration ran: error returned from database: "
                ),
                "{text}"
            );
            assert!(text.contains("lock timeout"), "{text}");
            assert_eq!(error.exit_status(), 1, "{text}");
            assert!(!table_exists(&pool, MIGRATIONS_TABLE).await);
        }

        #[tokio::test]
        async fn start_that_waited_for_another_build_does_not_claim_a_failed_migration() {
            let database = database_one_migration_behind().await;
            let pool = open_pool(database.options()).await.unwrap();
            let newest = latest_supported_version();
            let mut other_build = pool.acquire().await.unwrap();
            other_build.lock().await.unwrap();
            let (outcome, ()) = tokio::join!(connect_and_migrate(database.options()), async {
                until_requests_wait(&pool, 1).await;
                sqlx::query("INSERT INTO _sqlx_migrations (version, description, success, checksum, execution_time) VALUES ($1, 'from another build', true, '\\x00', 0)")
                    .bind(newest)
                    .execute(&pool)
                    .await
                    .unwrap();
                other_build.unlock().await.unwrap();
            });
            let error = outcome.expect_err("start must be refused");
            assert!(
                matches!(
                    error,
                    StartupError::SchemaCheck(MigrateError::VersionMismatch(version)) if version == newest
                ),
                "{error}"
            );
        }

        #[tokio::test]
        async fn start_after_a_reversible_migration_ignores_the_checksum_of_its_way_back() {
            let database = fresh_database().await;
            let way_back = Migration::new(
                latest_supported_version(),
                "way back".into(),
                MigrationType::ReversibleDown,
                sqlx::SqlStr::from_static("SELECT 1"),
                false,
            );
            let migrator =
                Migrator::with_migrations(MIGRATOR.iter().cloned().chain([way_back]).collect());
            migrate_as_one(&migrator, &database.pool()).await.unwrap();
        }

        #[tokio::test]
        async fn start_ignores_the_history_of_another_application_in_a_later_schema() {
            let database = empty_database().await;
            let other = PgPoolOptions::new()
                .connect_with(database.options())
                .await
                .unwrap();
            MIGRATOR.run_to(1, &other).await.unwrap();
            sqlx::raw_sql("UPDATE _sqlx_migrations SET checksum = '\\x00'; CREATE SCHEMA app")
                .execute(&other)
                .await
                .unwrap();

            let options = database.options().options([("search_path", "app,public")]);
            let pool = connect_and_migrate(options).await.unwrap();
            assert_eq!(
                count_of(&pool, "SELECT max(version) FROM app._sqlx_migrations").await,
                latest_supported_version()
            );
            assert_eq!(
                count_of(&other, "SELECT max(version) FROM public._sqlx_migrations").await,
                1
            );
        }

        #[tokio::test]
        async fn start_names_a_migration_that_fails_as_a_failed_migration() {
            let database = empty_database().await;
            let pool = PgPoolOptions::new()
                .connect_with(database.options())
                .await
                .unwrap();
            sqlx::query("CREATE TABLE public.mail_outbox (id bigint)")
                .execute(&pool)
                .await
                .unwrap();

            let error = connect_and_migrate(database.options())
                .await
                .expect_err("start must fail");
            assert!(matches!(error, StartupError::Migration(_)), "{error}");
            assert!(
                error.to_string().starts_with("a migration failed: "),
                "{error}"
            );
            assert_eq!(error.exit_status(), 65);
        }

        async fn count_of(pool: &PgPool, statement: &str) -> i64 {
            sqlx::query_scalar(sqlx::AssertSqlSafe(statement.to_owned()))
                .fetch_one(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn roster_moves_into_its_schema_and_the_role_into_a_table_of_its_own() {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(17, &older).await.unwrap();
            sqlx::raw_sql(sqlx::AssertSqlSafe(
                [
                    "INSERT INTO public.members (first_name, last_name, mail, language, active, organizer) VALUES ('Clara', 'Schumann', 'clara@example.org', 'de', true, true), ('Erik', 'Berg', 'erik@example.org', 'de', false, true);",
                    "INSERT INTO public.sections (name, position) VALUES ('Alto', 1);",
                    "UPDATE public.members SET section_id = (SELECT id FROM public.sections) WHERE first_name = 'Clara';",
                    "INSERT INTO public.projects (name) VALUES ('Passion');",
                    "INSERT INTO public.gatherings (title, places, first_day, last_day) VALUES ('Probe', ARRAY['Wernigerode'], CURRENT_DATE + 5, CURRENT_DATE + 6);",
                    "INSERT INTO public.sign_in_links (member_id, secret_hash, expires_at) SELECT id, '\\x01', now() FROM public.members WHERE first_name = 'Clara';",
                    "INSERT INTO public.sessions (member_id, secret_hash, expires_at) SELECT id, '\\x02', now() FROM public.members WHERE first_name = 'Clara';",
                    "INSERT INTO public.invitations (gathering_id, member_id, notified) SELECT gatherings.id, members.id, false FROM public.gatherings, public.members WHERE members.first_name = 'Clara';",
                    "INSERT INTO public.line_ups (project_id, member_id) SELECT projects.id, members.id FROM public.projects, public.members WHERE members.first_name = 'Clara';",
                    "INSERT INTO public.project_links (project_id, member_id, asked) SELECT projects.id, members.id, true FROM public.projects, public.members WHERE members.first_name = 'Clara';",
                    "INSERT INTO public.mail_outbox (recipient, member_id, subject, text_body, html_body) SELECT mail, id, 's', 't', 'h' FROM public.members WHERE first_name = 'Clara';",
                ]
                .join("\n"),
            ))
            .execute(&older)
            .await
            .unwrap();
            older.close().await;

            let pool = connect_and_migrate(options).await.unwrap();
            let members: Vec<(String, bool, bool)> = sqlx::query_as(
                "SELECT first_name, active, section_id IS NOT NULL FROM roster.members ORDER BY id",
            )
            .fetch_all(&pool)
            .await
            .unwrap();
            assert_eq!(
                members,
                [
                    ("Clara".to_owned(), true, true),
                    ("Erik".to_owned(), false, false)
                ]
            );
            let organizers: Vec<String> = sqlx::query_scalar(
                "SELECT members.first_name FROM access.organizers JOIN roster.members ON members.id = organizers.member_id",
            )
            .fetch_all(&pool)
            .await
            .unwrap();
            assert_eq!(organizers, ["Clara"]);
            for table in [
                "access.sign_in_links",
                "access.sessions",
                "participation.invitations",
                "participation.line_ups",
                "participation.project_links",
                "delivery.messages",
            ] {
                assert_eq!(
                    count_of(&pool, &format!("SELECT count(*) FROM {table}")).await,
                    1,
                    "{table}"
                );
            }
            assert_eq!(
                count_of(&pool, "SELECT count(*) FROM roster.members").await,
                2
            );
            assert_eq!(
                count_of(&pool, "SELECT count(*) FROM roster.sections").await,
                1
            );
        }

        #[tokio::test]
        async fn access_moves_into_its_schema_with_its_rows_and_foreign_keys() {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(18, &older).await.unwrap();
            sqlx::raw_sql(
                "INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'clara@example.org', 'de'); INSERT INTO public.organizers (member_id) SELECT id FROM roster.members; INSERT INTO public.sign_in_links (member_id, secret_hash, expires_at) SELECT id, '\\x01', now() FROM roster.members; INSERT INTO public.sessions (member_id, secret_hash, expires_at) SELECT id, '\\x02', now() FROM roster.members;",
            )
            .execute(&older)
            .await
            .unwrap();
            older.close().await;

            let pool = connect_and_migrate(options).await.unwrap();
            for table in ["organizers", "sign_in_links", "sessions"] {
                let rows = format!("SELECT count(*) FROM access.{table}");
                assert_eq!(count_of(&pool, &rows).await, 1, "{table}");
                let foreign_keys = format!(
                    "SELECT count(*) FROM pg_constraint WHERE conrelid = 'access.{table}'::regclass AND confrelid = 'roster.members'::regclass AND confdeltype = 'a'"
                );
                assert_eq!(count_of(&pool, &foreign_keys).await, 1, "{table}");
            }
            let without_instant = sqlx::query("INSERT INTO access.sign_in_links (member_id, secret_hash, expires_at) SELECT id, '\\x03', now() FROM roster.members")
                .execute(&pool)
                .await
                .unwrap_err();
            assert_eq!(
                without_instant
                    .as_database_error()
                    .and_then(sqlx::error::DatabaseError::code)
                    .as_deref(),
                Some("23502")
            );
        }

        const MESSAGES_WITH_OLD_COLUMNS: &str = "(SELECT id, recipient, subject, text_body, html_body, attempts, next_attempt_at, sent_at, failed_at, created_at, calendar, member_id, substring(reference FROM '^invitation/(.*)$')::bigint AS invitation_id, substring(reference FROM '^project/(.*)$')::bigint AS project_id FROM delivery.messages)";

        const GATHERINGS_WITH_OLD_COLUMNS: &str = "(SELECT id, title, description, first_day, last_day, cancelled_at, created_at, version, changed_at, response_deadline_days, places FROM planning.gatherings)";

        const PROJECT_MAIL_GATHERINGS_WITH_OLD_COLUMNS: &str = "(SELECT project_id, member_id, gathering_id FROM participation.project_mail_gatherings)";

        #[tokio::test]
        async fn planning_moves_into_its_schema_and_other_contexts_lose_their_cascades() {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(19, &older).await.unwrap();
            let tables = [
                ("public.gatherings", GATHERINGS_WITH_OLD_COLUMNS),
                ("public.projects", "planning.projects"),
                ("public.gathering_projects", "planning.gathering_projects"),
                ("public.invitations", "participation.invitations"),
                ("public.responses", "participation.responses"),
                ("public.line_ups", "participation.line_ups"),
                ("public.project_links", "participation.project_links"),
                ("public.asked_declines", "participation.asked_declines"),
                (
                    "public.project_mail_gatherings",
                    PROJECT_MAIL_GATHERINGS_WITH_OLD_COLUMNS,
                ),
                (
                    "public.project_link_old_links",
                    "participation.project_link_old_links",
                ),
                ("public.mail_outbox", MESSAGES_WITH_OLD_COLUMNS),
            ];
            sqlx::raw_sql(sqlx::AssertSqlSafe(
                [
                    "INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'clara@example.org', 'de');",
                    "INSERT INTO public.projects (name, description) VALUES ('Passion', 'Bach');",
                    "INSERT INTO public.gatherings (title, places, description, first_day, last_day, response_deadline_days, version, changed_at, cancelled_at) VALUES ('Probe', ARRAY['Köln', 'Bonn'], 'Einsingen', '2027-03-12', '2027-03-14', 7, 3, '2027-01-02', '2027-01-02');",
                    "INSERT INTO public.gathering_projects (gathering_id, project_id) SELECT gatherings.id, projects.id FROM public.gatherings, public.projects;",
                    "INSERT INTO public.invitations (gathering_id, member_id, notified) SELECT gatherings.id, members.id, true FROM public.gatherings, public.members;",
                    "INSERT INTO public.responses (invitation_id, status, changed_by) SELECT id, 'accepted', 'member' FROM public.invitations;",
                    "INSERT INTO public.line_ups (project_id, member_id) SELECT projects.id, members.id FROM public.projects, public.members;",
                    "INSERT INTO public.project_links (project_id, member_id, asked) SELECT projects.id, members.id, true FROM public.projects, public.members;",
                    "INSERT INTO public.asked_declines (project_id, member_id, gathering_id) SELECT project_id, member_id, gatherings.id FROM public.project_links, public.gatherings;",
                    "INSERT INTO public.project_mail_gatherings (project_id, member_id, gathering_id) SELECT project_id, member_id, gatherings.id FROM public.project_links, public.gatherings;",
                    "INSERT INTO public.project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) SELECT project_id, member_id, gatherings.id, 'old', 'link' FROM public.project_links, public.gatherings;",
                    "INSERT INTO public.mail_outbox (recipient, member_id, project_id, subject, text_body, html_body) SELECT 'clara@example.org', member_id, project_id, 's', 't', 'h' FROM public.project_links;",
                ]
                .join("\n"),
            ))
            .execute(&older)
            .await
            .unwrap();
            let mut before = Vec::new();
            for (old, _) in tables {
                before.push(rows_of(&older, old).await);
            }
            older.close().await;

            let pool = connect_and_migrate(options).await.unwrap();
            for ((_, table), before) in tables.iter().zip(before) {
                assert_eq!(rows_of(&pool, table).await, before, "{table}");
            }
            let foreign_keys: Vec<(String, String)> = sqlx::query_as(
                "SELECT conrelid::regclass::text, confdeltype::text FROM pg_constraint WHERE confrelid IN ('planning.gatherings'::regclass, 'planning.projects'::regclass) ORDER BY 1, 2",
            )
            .fetch_all(&pool)
            .await
            .unwrap();
            let expected = [
                ("participation.asked_declines", "a"),
                ("participation.heard_schedules", "a"),
                ("participation.invitations", "a"),
                ("participation.line_ups", "a"),
                ("participation.project_link_old_links", "a"),
                ("participation.project_links", "a"),
                ("participation.project_mail_gatherings", "a"),
                ("participation.shortlists", "a"),
                ("participation.waiting_change_mails", "a"),
                ("planning.gathering_projects", "c"),
                ("planning.gathering_projects", "c"),
            ]
            .map(|(table, on_delete)| (table.to_owned(), on_delete.to_owned()));
            assert_eq!(foreign_keys, expected);
        }

        #[tokio::test]
        async fn delivery_moves_into_its_schema_and_a_reference_holds_the_old_columns() {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(21, &older).await.unwrap();
            sqlx::raw_sql(
                "INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'new@example.org', 'de'); INSERT INTO public.mail_outbox (member_id, invitation_id, project_id, recipient, subject, text_body, html_body, calendar) SELECT id, 42, NULL::bigint, 'old@example.org', 'waiting', 't', 'h', 'c' FROM roster.members; INSERT INTO public.mail_outbox (member_id, invitation_id, attempts, sent_at) SELECT id, 42, 1, now() FROM roster.members; INSERT INTO public.mail_outbox (member_id, invitation_id, attempts, failed_at) SELECT id, 43, 8, now() FROM roster.members; INSERT INTO planning.projects (name) VALUES ('Passion'); INSERT INTO public.mail_outbox (member_id, project_id, sent_at) SELECT members.id, projects.id, now() FROM roster.members, planning.projects; INSERT INTO public.mail_outbox (recipient, subject, text_body, html_body) VALUES ('nobody@example.org', 'neither', 't', 'h');",
            )
            .execute(&older)
            .await
            .unwrap();
            older.close().await;

            let pool = connect_and_migrate(options).await.unwrap();
            let project: i64 = sqlx::query_scalar("SELECT id FROM planning.projects")
                .fetch_one(&pool)
                .await
                .unwrap();
            let shown: Vec<Shown> = sqlx::query_as(sqlx::AssertSqlSafe(format!(
                "SELECT invitation_id, project_id, recipient, calendar, attempts, sent_at IS NOT NULL, failed_at IS NOT NULL FROM {MESSAGES_WITH_OLD_COLUMNS} AS messages ORDER BY id"
            )))
            .fetch_all(&pool)
            .await
            .unwrap();
            let text = |value: &str| Some(value.to_owned());
            assert_eq!(
                shown,
                [
                    (
                        Some(42),
                        None,
                        text("new@example.org"),
                        text("c"),
                        0,
                        false,
                        false
                    ),
                    (Some(42), None, None, None, 1, true, false),
                    (Some(43), None, None, None, 8, false, true),
                    (None, Some(project), None, None, 0, true, false),
                    (
                        None,
                        None,
                        text("nobody@example.org"),
                        None,
                        0,
                        false,
                        false
                    ),
                ]
            );
            let names: Vec<Option<String>> =
                sqlx::query_scalar("SELECT recipient_name FROM delivery.messages ORDER BY id")
                    .fetch_all(&pool)
                    .await
                    .unwrap();
            assert_eq!(names, [text("Clara Schumann"), None, None, None, None]);
            assert_eq!(
                count_of(&pool, "SELECT count(*) FROM pg_constraint WHERE conrelid = 'delivery.messages'::regclass AND contype = 'f' AND confrelid = 'roster.members'::regclass AND confdeltype = 'a'").await,
                1
            );
        }

        const TABLES_OF_PARTICIPATION: [(&str, &str); 7] = [
            ("public.invitations", "participation.invitations"),
            ("public.responses", "participation.responses"),
            ("public.line_ups", "participation.line_ups"),
            ("public.project_links", "participation.project_links"),
            ("public.asked_declines", "participation.asked_declines"),
            (
                "public.project_mail_gatherings",
                PROJECT_MAIL_GATHERINGS_WITH_OLD_COLUMNS,
            ),
            (
                "public.project_link_old_links",
                "participation.project_link_old_links",
            ),
        ];

        #[tokio::test]
        async fn participation_moves_into_its_schema_and_still_protects_what_it_names() {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(23, &older).await.unwrap();
            sqlx::raw_sql(sqlx::AssertSqlSafe(
                [
                    "INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Clara', 'Schumann', 'clara@example.org', 'de');",
                    "INSERT INTO planning.projects (name) VALUES ('Passion');",
                    "INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ('Probe', ARRAY['Köln'], '2027-03-12', '2027-03-14');",
                    "INSERT INTO public.invitations (gathering_id, member_id, secret_hash, notified, taken_out) SELECT gatherings.id, members.id, 'link', true, 'line_up' FROM planning.gatherings, roster.members;",
                    "INSERT INTO public.responses (invitation_id, status, arrival, departure, beds, bed_count, car, needs_ride, comment, changed_by) SELECT id, 'accepted', '2027-03-12 18:00', '2027-03-14 15:00', 'need', 2, false, true, 'vegan', 'member' FROM public.invitations;",
                    "INSERT INTO public.line_ups (project_id, member_id) SELECT projects.id, members.id FROM planning.projects, roster.members;",
                    "INSERT INTO public.project_links (project_id, member_id, secret_hash, asked) SELECT projects.id, members.id, 'project', true FROM planning.projects, roster.members;",
                    "INSERT INTO public.asked_declines (project_id, member_id, gathering_id, comment) SELECT project_id, member_id, gatherings.id, 'ill' FROM public.project_links, planning.gatherings;",
                    "INSERT INTO public.project_mail_gatherings (project_id, member_id, gathering_id) SELECT project_id, member_id, gatherings.id FROM public.project_links, planning.gatherings;",
                    "INSERT INTO public.project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) SELECT project_id, member_id, gatherings.id, 'old', 'project' FROM public.project_links, planning.gatherings;",
                ]
                .join("\n"),
            ))
            .execute(&older)
            .await
            .unwrap();
            let mut before = Vec::new();
            for (old, _) in TABLES_OF_PARTICIPATION {
                before.push(rows_of(&older, old).await);
            }
            older.close().await;

            let pool = connect_and_migrate(options).await.unwrap();
            for ((_, table), before) in TABLES_OF_PARTICIPATION.iter().zip(before) {
                assert_eq!(rows_of(&pool, table).await, before, "{table}");
            }
            assert_eq!(
                count_of(&pool, "SELECT count(*) FROM participation.project_mail_gatherings WHERE in_newest_mail").await,
                1,
                "a mail that failed before the update must keep the gatherings it named"
            );
            for owner in ["roster.members", "planning.gatherings", "planning.projects"] {
                let refused = sqlx::query(sqlx::AssertSqlSafe(format!("DELETE FROM {owner}")))
                    .execute(&pool)
                    .await
                    .unwrap_err();
                let refused = refused.as_database_error().unwrap();
                assert!(refused.is_foreign_key_violation(), "{owner}: {refused}");
            }
        }

        async fn contact_mail_after_the_update(stored: &str) -> Option<String> {
            let database = empty_database().await;
            let options = database.options();
            let older = PgPoolOptions::new()
                .connect_with(options.clone())
                .await
                .unwrap();
            MIGRATOR.run_to(28, &older).await.unwrap();
            sqlx::query(
                "INSERT INTO configuration.settings (name, value) VALUES ('contact.mail', $1)",
            )
            .bind(stored)
            .execute(&older)
            .await
            .unwrap();
            older.close().await;

            let pool = connect_and_migrate(options.clone()).await.unwrap();
            let given = crate::configuration::testing::configuration(&[], options).given;
            crate::settings::CurrentSettings::read_first(&pool, given)
                .await
                .expect("the release must accept the repaired value")
                .last()
                .contact_mail
                .map(|mail| mail.to_string())
        }

        #[tokio::test]
        async fn stored_contact_mail_with_an_invisible_character_does_not_stop_the_start() {
            for (stored, repaired) in [
                ("orga@exam\u{200b}ple.org", Some("orga@example.org")),
                ("orga@example.org\u{e0041}", Some("orga@example.org")),
                ("orga@bücher.example", Some("orga@bücher.example")),
                ("orga@maría.example", Some("orga@maría.example")),
                ("\"orga team\"@example.org", None),
                ("orga@\u{2800}.org", None),
                ("orga@क्\u{200d}ष.example", None),
                ("orga@نامه\u{200c}ای.example", None),
            ] {
                assert_eq!(
                    contact_mail_after_the_update(stored).await.as_deref(),
                    repaired,
                    "{stored:?}"
                );
            }
        }

        async fn rows_of(pool: &PgPool, table: &str) -> Vec<String> {
            let rows: Vec<String> = sqlx::query_scalar(sqlx::AssertSqlSafe(format!(
                "SELECT to_jsonb(stored)::text FROM {table} AS stored"
            )))
            .fetch_all(pool)
            .await
            .unwrap();
            assert_eq!(rows.len(), 1, "{table}");
            rows
        }

        #[tokio::test]
        async fn the_old_schema_holds_only_the_table_of_the_migrations() {
            let database = fresh_database().await;
            let pool = database.pool();
            let left: Vec<String> = sqlx::query_scalar(
                "SELECT relname::text FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind NOT IN ('i', 'I')",
            )
            .fetch_all(&pool)
            .await
            .unwrap();
            assert_eq!(left, ["_sqlx_migrations"]);
            let indexes_of_the_view = "SELECT count(*) FROM pg_indexes WHERE schemaname = 'delivery' AND indexname LIKE '%\\_of\\_view'";
            assert_eq!(count_of(&pool, indexes_of_the_view).await, 0);
        }

        #[tokio::test]
        async fn roster_moves_into_its_schema_under_a_search_path_of_the_url() {
            let database = empty_database().await;
            let admin = PgPoolOptions::new()
                .connect_with(database.options())
                .await
                .unwrap();
            sqlx::query("CREATE SCHEMA app")
                .execute(&admin)
                .await
                .unwrap();
            admin.close().await;
            let pool = connect_and_migrate(database.options().options([("search_path", "app")]))
                .await
                .unwrap();
            let kinds: Vec<(String, String)> = sqlx::query_as(
                "SELECT relnamespace::regnamespace::text, relkind::text FROM pg_class WHERE relname IN ('members', 'organizers') ORDER BY relname, relnamespace::regnamespace::text",
            )
            .fetch_all(&pool)
            .await
            .unwrap();
            assert_eq!(
                kinds,
                [
                    ("roster".to_owned(), "r".to_owned()),
                    ("access".to_owned(), "r".to_owned())
                ]
            );
        }
    }
}
