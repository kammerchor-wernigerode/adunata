#![allow(
    clippy::unused_async_trait_impl,
    reason = "mocks implement ports whose futures are ready at once"
)]

use std::ops::{Deref, DerefMut};
use std::pin::pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};

use roster_domain::SectionId;

use crate::{Failure, SectionRepository, SectionView, Transactions};

pub fn run<F: Future>(future: F) -> F::Output {
    let mut future = pin!(future);
    let mut context = Context::from_waker(Waker::noop());
    loop {
        if let Poll::Ready(output) = future.as_mut().poll(&mut context) {
            return output;
        }
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Journal(Vec<String>);

impl Journal {
    pub fn of(steps: &[&str]) -> Self {
        Self(steps.iter().map(|step| (*step).to_owned()).collect())
    }

    pub fn holds(&self, step: &str) -> bool {
        self.0.iter().any(|written| written == step)
    }
}

#[derive(Debug)]
pub struct StepFailed(String);

impl std::fmt::Display for StepFailed {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(formatter, "{} failed", self.0)
    }
}

impl std::error::Error for StepFailed {}

pub struct Connection {
    journal: Arc<Mutex<Journal>>,
    failing: Option<String>,
}

impl Connection {
    fn write(&mut self, step: String) -> Result<(), Failure> {
        if self.failing.as_ref() == Some(&step) {
            return Err(Failure::new(StepFailed(step)));
        }
        self.journal.lock().unwrap().0.push(step);
        Ok(())
    }
}

pub struct Transaction(Connection);

impl Deref for Transaction {
    type Target = Connection;

    fn deref(&self) -> &Connection {
        &self.0
    }
}

impl DerefMut for Transaction {
    fn deref_mut(&mut self) -> &mut Connection {
        &mut self.0
    }
}

#[derive(Default)]
pub struct Ports {
    journal: Arc<Mutex<Journal>>,
    failing: Option<String>,
    sections: Vec<SectionView>,
}

impl Ports {
    pub fn with_sections(sections: Vec<SectionView>) -> Self {
        Self {
            sections,
            ..Self::default()
        }
    }

    pub fn failing_at(self, step: &str) -> Self {
        Self {
            failing: Some(step.to_owned()),
            ..self
        }
    }

    pub fn journal(&self) -> Journal {
        self.journal.lock().unwrap().clone()
    }
}

impl Transactions for Ports {
    type Connection = Connection;
    type Transaction = Transaction;

    async fn begin(&self) -> Result<Transaction, Failure> {
        Ok(Transaction(Connection {
            journal: Arc::clone(&self.journal),
            failing: self.failing.clone(),
        }))
    }

    async fn commit(&self, mut transaction: Transaction) -> Result<(), Failure> {
        transaction.write("commit".to_owned())
    }
}

impl SectionRepository<Connection> for Ports {
    async fn lock_order(&self, connection: &mut Connection) -> Result<(), Failure> {
        connection.write("lock order".to_owned())
    }

    async fn ordered(&self, connection: &mut Connection) -> Result<Vec<SectionView>, Failure> {
        connection.write("read order".to_owned())?;
        Ok(self.sections.clone())
    }

    async fn swap_positions(
        &self,
        connection: &mut Connection,
        first: SectionId,
        second: SectionId,
    ) -> Result<(), Failure> {
        connection.write(format!("swap {} and {}", first.0, second.0))
    }
}
