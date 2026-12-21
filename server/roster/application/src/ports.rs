use std::ops::DerefMut;

use roster_domain::SectionId;

use crate::{Failure, SectionView};

pub trait Transactions: Sync {
    type Connection: Send;
    type Transaction: DerefMut<Target = Self::Connection> + Send;

    fn begin(&self) -> impl Future<Output = Result<Self::Transaction, Failure>> + Send;

    fn commit(
        &self,
        transaction: Self::Transaction,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

pub trait SectionRepository<C>: Sync {
    fn lock_order(&self, connection: &mut C) -> impl Future<Output = Result<(), Failure>> + Send;

    fn ordered(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<SectionView>, Failure>> + Send;

    fn swap_positions(
        &self,
        connection: &mut C,
        first: SectionId,
        second: SectionId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}
