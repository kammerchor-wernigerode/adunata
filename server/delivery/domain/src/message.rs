use kernel::MemberId;
use time::{Duration, OffsetDateTime};

const FIRST_DELAY_SECONDS: i64 = 10;
const LONGEST_DELAY_SECONDS: i64 = 3600;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct MessageId(pub i64);

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Reference(pub String);

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Recipient {
    pub member: MemberId,
    pub address: String,
    pub name: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NewMessage {
    pub recipient: Recipient,
    pub reference: Option<Reference>,
    pub subject: String,
    pub preheader: String,
    pub text: String,
    pub html: String,
    pub language: String,
    pub calendar: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Letter {
    pub address: String,
    pub name: Option<String>,
    pub subject: String,
    pub text: String,
    pub html: String,
    pub calendar: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum State {
    Waiting {
        letter: Letter,
        next_attempt: OffsetDateTime,
    },
    Sent(OffsetDateTime),
    Failed(OffsetDateTime),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Message {
    pub id: MessageId,
    pub reference: Option<Reference>,
    pub queued_at: OffsetDateTime,
    pub attempts: u32,
    pub state: State,
}

impl Message {
    #[must_use]
    pub fn identifier(&self) -> String {
        let queued_at = self.queued_at.unix_timestamp_nanos() / 1_000;
        format!("{}.{queued_at}", self.id.0)
    }

    #[must_use]
    pub fn is_waiting(&self) -> bool {
        matches!(self.state, State::Waiting { .. })
    }

    pub fn accepted(&mut self, now: OffsetDateTime) {
        self.attempts += 1;
        self.state = State::Sent(now);
    }

    pub fn attempt_failed(&mut self, now: OffsetDateTime, max_attempts: u32) {
        self.attempts += 1;
        if self.attempts >= max_attempts {
            self.state = State::Failed(now);
        } else if let State::Waiting { next_attempt, .. } = &mut self.state {
            *next_attempt = now + delay_after(self.attempts);
        }
    }

    pub fn release(&mut self, queued_at: OffsetDateTime) -> bool {
        let releases = self.is_waiting() && self.queued_at == queued_at;
        if releases {
            self.reference = None;
        }
        releases
    }

    pub fn correct_recipient(&mut self, address: &str, name: &str) -> bool {
        let State::Waiting { letter, .. } = &mut self.state else {
            return false;
        };
        address.clone_into(&mut letter.address);
        letter.name = Some(name.to_owned());
        true
    }
}

fn delay_after(attempts: u32) -> Duration {
    let factor = 2_i64.saturating_pow(attempts.saturating_sub(1));
    let seconds = FIRST_DELAY_SECONDS.saturating_mul(factor);
    Duration::seconds(seconds.min(LONGEST_DELAY_SECONDS))
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOW: OffsetDateTime = OffsetDateTime::UNIX_EPOCH;

    fn waiting_after(attempts: u32) -> Message {
        Message {
            id: MessageId(1),
            reference: Some(Reference("invitation/42".to_owned())),
            queued_at: NOW,
            attempts,
            state: State::Waiting {
                letter: Letter {
                    address: "anna@example.org".to_owned(),
                    name: Some("Anna Adler".to_owned()),
                    subject: "Subject".to_owned(),
                    text: "Text".to_owned(),
                    html: "HTML".to_owned(),
                    calendar: Some("BEGIN:VCALENDAR".to_owned()),
                },
                next_attempt: NOW,
            },
        }
    }

    #[test]
    fn the_delay_doubles_from_10_seconds_up_to_an_hour() {
        for (attempt, seconds) in [(1, 10), (2, 20), (9, 2560), (10, 3600), (99, 3600)] {
            let mut message = waiting_after(attempt - 1);
            message.attempt_failed(NOW, 100);
            let State::Waiting { next_attempt, .. } = message.state else {
                panic!("attempt {attempt} must leave the message waiting");
            };
            assert_eq!(next_attempt - NOW, Duration::seconds(seconds), "{attempt}");
        }
    }

    #[test]
    fn the_attempt_that_reaches_the_maximum_fails_for_good_and_drops_the_content() {
        let mut message = waiting_after(1);
        message.attempt_failed(NOW, 3);
        assert!(message.is_waiting());
        message.attempt_failed(NOW, 3);
        assert_eq!(message.state, State::Failed(NOW));
        assert_eq!(message.attempts, 3);
    }

    #[test]
    fn an_accepted_message_drops_its_content_and_the_name_of_its_recipient() {
        let mut message = waiting_after(0);
        message.accepted(NOW);
        assert_eq!(message.state, State::Sent(NOW));
        assert_eq!(message.attempts, 1);
        assert!(!message.correct_recipient("new@example.org", "Anna Berg"));
        assert_eq!(message.state, State::Sent(NOW));
    }

    #[test]
    fn the_identifier_tells_messages_apart_and_outlives_a_failed_attempt() {
        let message = waiting_after(0);
        let mut retried = message.clone();
        retried.attempt_failed(NOW, 3);
        assert_eq!(retried.identifier(), message.identifier());

        let mut same_instant = message.clone();
        same_instant.id = MessageId(2);
        assert_ne!(same_instant.identifier(), message.identifier());

        let mut same_id = message.clone();
        same_id.queued_at += Duration::microseconds(1);
        assert_ne!(same_id.identifier(), message.identifier());
    }

    #[test]
    fn a_release_needs_a_waiting_message_of_the_same_instant() {
        let mut later = waiting_after(0);
        assert!(!later.release(NOW + Duration::microseconds(1)));
        assert!(later.reference.is_some());
        assert!(later.release(NOW));
        assert_eq!(later.reference, None);

        let mut sent = waiting_after(0);
        sent.accepted(NOW);
        assert!(!sent.release(NOW));
        assert!(sent.reference.is_some());
    }
}
