use std::time::{Duration, SystemTime};

use kernel::MemberId;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Session {
    secret_hash: Vec<u8>,
    member: MemberId,
    ends_at: SystemTime,
}

impl Session {
    pub const LIFE: Duration = Duration::from_hours(14 * 24);

    #[must_use]
    pub fn started(member: MemberId, secret_hash: Vec<u8>, now: SystemTime) -> Self {
        Self::restored(member, secret_hash, now + Self::LIFE)
    }

    #[must_use]
    pub fn restored(member: MemberId, secret_hash: Vec<u8>, ends_at: SystemTime) -> Self {
        Self {
            secret_hash,
            member,
            ends_at,
        }
    }

    #[must_use]
    pub fn counts(&self, now: SystemTime) -> bool {
        now < self.ends_at
    }

    #[must_use]
    pub fn member(&self) -> MemberId {
        self.member
    }

    #[must_use]
    pub fn secret_hash(&self) -> &[u8] {
        &self.secret_hash
    }

    #[must_use]
    pub fn ends_at(&self) -> SystemTime {
        self.ends_at
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_session_counts_right_before_its_end_and_no_longer_at_its_end() {
        let start = SystemTime::UNIX_EPOCH + Duration::from_hours(500_000);
        let session = Session::started(MemberId(4), vec![1], start);
        let end = start + Duration::from_hours(14 * 24);
        assert!(session.counts(end - Duration::from_millis(1)));
        assert!(!session.counts(end));
    }
}
