use sqlx::{PgConnection, PgPool, Postgres};
use use_case::{Failure, Transactions};

#[derive(Clone)]
pub struct Snapshots {
    pool: PgPool,
}

impl Snapshots {
    #[must_use]
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl Transactions for Snapshots {
    type Connection = PgConnection;
    type Transaction = sqlx::Transaction<'static, Postgres>;

    async fn begin(&self) -> Result<Self::Transaction, Failure> {
        self.pool
            .begin_with("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY")
            .await
            .map_err(Failure::new)
    }

    async fn commit(&self, transaction: Self::Transaction) -> Result<(), Failure> {
        transaction.commit().await.map_err(Failure::new)
    }
}
