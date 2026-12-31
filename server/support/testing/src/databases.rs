use std::sync::atomic::{AtomicU32, Ordering};
use std::thread;
use std::time::Duration;

use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use sqlx::{AssertSqlSafe, Connection, PgConnection, PgPool};

use crate::setting;

static NEXT: AtomicU32 = AtomicU32::new(0);

pub struct TestDatabase {
    server: PgConnectOptions,
    name: String,
}

impl TestDatabase {
    #[must_use]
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
    #[must_use]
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

pub async fn empty_database() -> TestDatabase {
    let server: PgConnectOptions = setting("ADNT_DATABASE_URL")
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

pub async fn fresh_database() -> FreshDatabase {
    let database = empty_database().await;
    let pool = PgPoolOptions::new()
        .max_connections(20)
        .acquire_timeout(Duration::from_secs(5))
        .connect_with(database.options())
        .await
        .expect("test database must be reachable");
    let mut migrator = sqlx::migrate!("../../migrations");
    migrator.set_ignore_missing(true);
    let mut connection = pool.acquire().await.unwrap();
    connection.close_on_drop();
    let mut transaction = connection.begin().await.unwrap();
    migrator
        .run(&mut *transaction)
        .await
        .expect("migrations must apply to an empty database");
    transaction.commit().await.unwrap();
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
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    panic!("fewer than {count} requests wait for a lock");
}
