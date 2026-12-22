use crate::{Failure, Transactions};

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
