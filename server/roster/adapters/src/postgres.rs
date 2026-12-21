use roster_application::{Failure, Transactions};
use sqlx::{PgConnection, PgPool, Postgres};

#[derive(Clone)]
pub struct Database {
    pool: PgPool,
}

#[derive(Clone, Copy, Default)]
pub struct Tables;

impl Database {
    #[must_use]
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl Transactions for Database {
    type Connection = PgConnection;
    type Transaction = sqlx::Transaction<'static, Postgres>;

    async fn begin(&self) -> Result<Self::Transaction, Failure> {
        self.pool.begin().await.map_err(Failure::new)
    }

    async fn commit(&self, transaction: Self::Transaction) -> Result<(), Failure> {
        transaction.commit().await.map_err(Failure::new)
    }
}

pub fn is_unique_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .is_some_and(sqlx::error::DatabaseError::is_unique_violation)
}

pub fn is_foreign_key_violation(error: &sqlx::Error) -> bool {
    error
        .as_database_error()
        .is_some_and(sqlx::error::DatabaseError::is_foreign_key_violation)
}

#[derive(Debug)]
pub struct StoredValueInvalid(pub &'static str);

impl std::fmt::Display for StoredValueInvalid {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(formatter, "a stored {} breaks a rule of the domain", self.0)
    }
}

impl std::error::Error for StoredValueInvalid {}
