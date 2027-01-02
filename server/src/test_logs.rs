//! Captures what Adunata logs during tests, so tests can assert that no secret or personal data reaches the log.

#[derive(Clone, Default)]
pub struct CapturedLogs(std::sync::Arc<std::sync::Mutex<Vec<u8>>>);

impl std::io::Write for CapturedLogs {
    fn write(&mut self, bytes: &[u8]) -> std::io::Result<usize> {
        self.0.lock().unwrap().extend_from_slice(bytes);
        Ok(bytes.len())
    }

    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

/// Captures the logs of every test in this binary. A thread-local subscriber would miss events whose callsites other test threads registered first.
pub fn captured_logs() -> &'static CapturedLogs {
    static LOGS: std::sync::OnceLock<CapturedLogs> = std::sync::OnceLock::new();
    LOGS.get_or_init(|| {
        let logs = CapturedLogs::default();
        let writer = logs.clone();
        let subscriber = tracing_subscriber::fmt()
            .json()
            .with_writer(move || writer.clone())
            .finish();
        tracing::subscriber::set_global_default(subscriber)
            .expect("no other test may set a global subscriber");
        logs
    })
}

impl CapturedLogs {
    pub fn text(&self) -> String {
        String::from_utf8(self.0.lock().unwrap().clone()).unwrap()
    }

    /// The JSON records logged so far by every test of this binary. Skips lines that are no JSON.
    pub fn records(&self) -> Vec<serde_json::Value> {
        self.text()
            .lines()
            .filter_map(|line| serde_json::from_str(line).ok())
            .collect()
    }
}

const SQLX_TARGETS_ABOUT_SLOW_WORK: [&str; 2] = ["sqlx::query", "sqlx::pool::acquire"];

pub async fn logged_while<F: Future>(future: F) -> (F::Output, Vec<serde_json::Value>) {
    logged_while_at(tracing::Level::INFO, Box::pin(future)).await
}

pub async fn logged_while_at<F: Future>(
    level: tracing::Level,
    future: F,
) -> (F::Output, Vec<serde_json::Value>) {
    use tracing::instrument::WithSubscriber;
    captured_logs();
    let logs = CapturedLogs::default();
    let writer = logs.clone();
    let subscriber = tracing_subscriber::fmt()
        .json()
        .with_max_level(level)
        .with_writer(move || writer.clone())
        .finish();
    let output = Box::pin(future).with_subscriber(subscriber).await;
    let mut records = logs.records();
    records.retain(|record| {
        !SQLX_TARGETS_ABOUT_SLOW_WORK
            .iter()
            .any(|target| record["target"] == *target)
    });
    (output, records)
}

mod integration {
    use std::time::Duration;

    use sqlx::ConnectOptions;
    use sqlx::postgres::PgPoolOptions;

    use super::logged_while;
    use crate::database::testing::empty_database;

    #[tokio::test]
    async fn slow_database_work_does_not_change_the_count_of_records() {
        let database = empty_database().await;
        let options = database
            .options()
            .log_slow_statements("warn".parse().unwrap(), Duration::ZERO);
        let pool = PgPoolOptions::new()
            .acquire_slow_threshold(Duration::ZERO)
            .connect_with(options)
            .await
            .unwrap();

        let ((), records) = logged_while(async {
            tracing::info!("first");
            sqlx::query("SELECT 1").execute(&pool).await.unwrap();
            tracing::info!("second");
        })
        .await;

        let messages: Vec<_> = records
            .iter()
            .map(|record| &record["fields"]["message"])
            .collect();
        assert_eq!(messages, ["first", "second"], "{records:?}");
    }
}
