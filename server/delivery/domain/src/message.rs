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
    pub expires_at: Option<OffsetDateTime>,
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
    pub expires_at: Option<OffsetDateTime>,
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

    pub fn expire(&mut self, now: OffsetDateTime) -> bool {
        let expires = self.is_waiting() && self.expires_at.is_some_and(|expiry| now >= expiry);
        if expires {
            self.state = State::Failed(now);
        }
        expires
    }

    pub fn accepted(&mut self, now: OffsetDateTime) {
        self.attempts += 1;
        self.state = State::Sent(now);
    }

    pub fn attempt_failed(
        &mut self,
        now: OffsetDateTime,
        longest_wait: Duration,
        unsendable: bool,
    ) {
        self.attempts += 1;
        let last_attempt = self.queued_at + longest_wait;
        if unsendable || now >= last_attempt {
            self.state = State::Failed(now);
        } else if let State::Waiting { next_attempt, .. } = &mut self.state {
            let end_of_wait = self
                .expires_at
                .map_or(last_attempt, |expiry| expiry.min(last_attempt));
            *next_attempt = (now + delay_after(self.attempts)).min(end_of_wait);
        }
    }

    pub fn release(&mut self, queued_since: OffsetDateTime) -> bool {
        let releases = self.is_waiting() && self.queued_at >= queued_since;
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
    const A_DAY: Duration = Duration::hours(24);

    fn waiting_after(attempts: u32) -> Message {
        Message {
            id: MessageId(1),
            reference: Some(Reference("invitation/42".to_owned())),
            queued_at: NOW,
            expires_at: None,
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

    fn expiring_after(attempts: u32, life: Duration) -> Message {
        Message {
            expires_at: Some(NOW + life),
            ..waiting_after(attempts)
        }
    }

    #[test]
    fn a_message_expires_exactly_at_its_expiry_without_a_further_attempt() {
        let mut message = expiring_after(2, Duration::HOUR);
        assert!(!message.expire(NOW + Duration::HOUR - Duration::MICROSECOND));
        assert!(message.is_waiting());
        assert!(message.expire(NOW + Duration::HOUR));
        assert_eq!(message.state, State::Failed(NOW + Duration::HOUR));
        assert_eq!(message.attempts, 2);
    }

    #[test]
    fn a_message_without_an_expiry_never_expires() {
        let mut message = waiting_after(0);
        assert!(!message.expire(NOW + Duration::weeks(52)));
        assert!(message.is_waiting());
    }

    #[test]
    fn a_sent_message_stays_sent_after_its_expiry() {
        let mut message = expiring_after(0, Duration::HOUR);
        message.accepted(NOW);
        assert!(!message.expire(NOW + Duration::HOUR));
        assert_eq!(message.state, State::Sent(NOW));
    }

    #[test]
    fn the_next_attempt_is_planned_no_later_than_the_earlier_end_of_the_wait() {
        for (life, longest_wait, planned) in [
            (Duration::MINUTE, A_DAY, Duration::MINUTE),
            (A_DAY, Duration::MINUTE, Duration::MINUTE),
            (A_DAY, A_DAY, Duration::HOUR),
        ] {
            let mut message = expiring_after(20, life);
            message.attempt_failed(NOW, longest_wait, false);
            let State::Waiting { next_attempt, .. } = message.state else {
                panic!("a life of {life} and a wait of {longest_wait} must leave it waiting");
            };
            assert_eq!(next_attempt - NOW, planned, "{life} {longest_wait}");
        }
    }

    #[test]
    fn the_longest_wait_ends_a_message_before_its_expiry() {
        let mut message = expiring_after(0, Duration::weeks(1));
        message.attempt_failed(NOW + A_DAY, A_DAY, false);
        assert_eq!(message.state, State::Failed(NOW + A_DAY));
    }

    #[test]
    fn the_delay_doubles_from_10_seconds_up_to_an_hour() {
        for (attempt, seconds) in [(1, 10), (2, 20), (9, 2560), (10, 3600), (99, 3600)] {
            let mut message = waiting_after(attempt - 1);
            message.attempt_failed(NOW, Duration::weeks(1), false);
            let State::Waiting { next_attempt, .. } = message.state else {
                panic!("attempt {attempt} must leave the message waiting");
            };
            assert_eq!(next_attempt - NOW, Duration::seconds(seconds), "{attempt}");
        }
    }

    #[test]
    fn the_attempt_after_the_longest_wait_fails_for_good_and_drops_the_content() {
        let mut message = waiting_after(1);
        let shortly_before = NOW + A_DAY - Duration::seconds(1);
        message.attempt_failed(shortly_before, A_DAY, false);
        assert!(message.is_waiting());
        message.attempt_failed(NOW + A_DAY, A_DAY, false);
        assert_eq!(message.state, State::Failed(NOW + A_DAY));
        assert_eq!(message.attempts, 3);
    }

    #[test]
    fn the_last_attempt_is_planned_for_the_end_of_the_longest_wait() {
        let mut message = waiting_after(20);
        let half_an_hour_before = NOW + A_DAY - Duration::minutes(30);
        message.attempt_failed(half_an_hour_before, A_DAY, false);
        let State::Waiting { next_attempt, .. } = message.state else {
            panic!("the message must wait for its last attempt");
        };
        assert_eq!(next_attempt, NOW + A_DAY);
    }

    #[test]
    fn an_unsendable_message_fails_at_its_first_attempt() {
        let mut message = waiting_after(0);
        message.attempt_failed(NOW, A_DAY, true);
        assert_eq!(message.state, State::Failed(NOW));
        assert_eq!(message.attempts, 1);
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
        retried.attempt_failed(NOW, A_DAY, false);
        assert_eq!(retried.identifier(), message.identifier());

        let mut same_instant = message.clone();
        same_instant.id = MessageId(2);
        assert_ne!(same_instant.identifier(), message.identifier());

        let mut same_id = message.clone();
        same_id.queued_at += Duration::microseconds(1);
        assert_ne!(same_id.identifier(), message.identifier());
    }

    #[test]
    fn a_release_needs_a_waiting_message_queued_at_the_time_or_later() {
        let mut earlier = waiting_after(0);
        assert!(!earlier.release(NOW + Duration::microseconds(1)));
        assert!(earlier.reference.is_some());
        for queued_since in [NOW, NOW - Duration::microseconds(1)] {
            let mut message = waiting_after(0);
            assert!(message.release(queued_since));
            assert_eq!(message.reference, None);
        }

        let mut sent = waiting_after(0);
        sent.accepted(NOW);
        assert!(!sent.release(NOW));
        assert!(sent.reference.is_some());
    }
}
