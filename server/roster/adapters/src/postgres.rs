use roster_application::{Failure, SectionId, SectionRepository, SectionView, Transactions};
use sqlx::{PgConnection, PgPool, Postgres};

const SECTION_ORDER_LOCK: i64 = 0x5EC7_1045;

#[derive(Clone)]
pub struct Store {
    pool: PgPool,
}

impl Store {
    #[must_use]
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

impl Transactions for Store {
    type Connection = PgConnection;
    type Transaction = sqlx::Transaction<'static, Postgres>;

    async fn begin(&self) -> Result<Self::Transaction, Failure> {
        self.pool.begin().await.map_err(Failure::new)
    }

    async fn commit(&self, transaction: Self::Transaction) -> Result<(), Failure> {
        transaction.commit().await.map_err(Failure::new)
    }
}

impl SectionRepository<PgConnection> for Store {
    async fn lock_order(&self, connection: &mut PgConnection) -> Result<(), Failure> {
        sqlx::query("SELECT pg_advisory_xact_lock($1)")
            .bind(SECTION_ORDER_LOCK)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn ordered(&self, connection: &mut PgConnection) -> Result<Vec<SectionView>, Failure> {
        let rows: Vec<(i64, String)> =
            sqlx::query_as("SELECT id, name FROM sections ORDER BY position")
                .fetch_all(connection)
                .await
                .map_err(Failure::new)?;
        Ok(rows
            .into_iter()
            .map(|(id, name)| SectionView {
                id: SectionId(id),
                name,
            })
            .collect())
    }

    async fn swap_positions(
        &self,
        connection: &mut PgConnection,
        first: SectionId,
        second: SectionId,
    ) -> Result<(), Failure> {
        sqlx::query(
            "UPDATE sections SET position = CASE id WHEN $1 THEN other.position ELSE mine.position END FROM (SELECT position FROM sections WHERE id = $1) AS mine, (SELECT position FROM sections WHERE id = $2) AS other WHERE id IN ($1, $2)",
        )
        .bind(first.0)
        .bind(second.0)
        .execute(connection)
        .await
        .map(|_| ())
        .map_err(Failure::new)
    }
}
