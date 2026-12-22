use std::ops::{Deref, DerefMut};
use std::pin::pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll, Waker};

use crate::Failure;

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
    #[must_use]
    pub fn of(steps: &[&str]) -> Self {
        Self(steps.iter().map(|step| (*step).to_owned()).collect())
    }

    #[must_use]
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

#[derive(Clone, Default)]
pub struct Recorder {
    journal: Arc<Mutex<Journal>>,
    failing: Option<String>,
}

impl Recorder {
    #[must_use]
    pub fn failing_at(self, step: &str) -> Self {
        Self {
            failing: Some(step.to_owned()),
            ..self
        }
    }

    #[must_use]
    pub fn journal(&self) -> Journal {
        self.journal.lock().unwrap().clone()
    }

    #[must_use]
    pub fn begin(&self) -> Transaction {
        Transaction(Connection(self.clone()))
    }
}

pub struct Connection(Recorder);

impl Connection {
    pub fn write(&mut self, step: String) -> Result<(), Failure> {
        if self.0.failing.as_ref() == Some(&step) {
            return Err(Failure::new(StepFailed(step)));
        }
        self.0.journal.lock().unwrap().0.push(step);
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
