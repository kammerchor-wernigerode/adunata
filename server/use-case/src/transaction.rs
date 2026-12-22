use std::ops::DerefMut;

use crate::Failure;

pub trait Transactions: Sync {
    type Connection: Send;
    type Transaction: DerefMut<Target = Self::Connection> + Send;

    fn begin(&self) -> impl Future<Output = Result<Self::Transaction, Failure>> + Send;

    fn commit(
        &self,
        transaction: Self::Transaction,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub async fn finish<P: Transactions, T, R>(
    ports: &P,
    transaction: P::Transaction,
    outcome: Result<T, R>,
) -> Result<Result<T, R>, Failure> {
    if outcome.is_ok() {
        ports.commit(transaction).await?;
    }
    Ok(outcome)
}
