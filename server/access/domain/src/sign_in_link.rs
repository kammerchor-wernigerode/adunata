use std::time::{Duration, SystemTime};

use kernel::MemberId;

const LIFE: Duration = Duration::from_hours(1);
pub const LINK_WINDOW: Duration = Duration::from_hours(1);
const LINKS_WITHIN_WINDOW: usize = 3;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SignInLink {
    secret_hash: Vec<u8>,
    member: MemberId,
    created_at: SystemTime,
    ends_at: SystemTime,
    used_at: Option<SystemTime>,
}

impl SignInLink {
    #[must_use]
    pub fn issued(member: MemberId, secret_hash: Vec<u8>, now: SystemTime) -> Self {
        Self {
            secret_hash,
            member,
            created_at: now,
            ends_at: now + LIFE,
            used_at: None,
        }
    }

    #[must_use]
    pub fn restored(
        member: MemberId,
        secret_hash: Vec<u8>,
        created_at: SystemTime,
        ends_at: SystemTime,
        used_at: Option<SystemTime>,
    ) -> Self {
        Self {
            secret_hash,
            member,
            created_at,
            ends_at,
            used_at,
        }
    }

    #[must_use]
    pub fn redeem(&mut self, now: SystemTime) -> bool {
        let works = self.used_at.is_none() && now < self.ends_at;
        if works {
            self.used_at = Some(now);
        }
        works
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
    pub fn created_at(&self) -> SystemTime {
        self.created_at
    }

    #[must_use]
    pub fn ends_at(&self) -> SystemTime {
        self.ends_at
    }

    #[must_use]
    pub fn used_at(&self) -> Option<SystemTime> {
        self.used_at
    }
}

#[must_use]
pub fn may_get_link(earlier: &[SystemTime], now: SystemTime) -> bool {
    earlier
        .iter()
        .filter(|created_at| **created_at + LINK_WINDOW > now)
        .count()
        < LINKS_WITHIN_WINDOW
}

#[cfg(test)]
mod tests {
    use super::*;

    const MOMENT: Duration = Duration::from_millis(1);

    fn start() -> SystemTime {
        SystemTime::UNIX_EPOCH + Duration::from_hours(500_000)
    }

    fn link() -> SignInLink {
        SignInLink::issued(MemberId(4), vec![1], start())
    }

    #[test]
    fn a_link_works_once() {
        let mut link = link();
        assert!(link.redeem(start() + MOMENT));
        assert_eq!(link.used_at(), Some(start() + MOMENT));
        assert!(!link.redeem(start() + MOMENT * 2));
        assert_eq!(link.used_at(), Some(start() + MOMENT));
    }

    #[test]
    fn a_link_works_right_before_its_end_and_no_longer_at_its_end() {
        let end = start() + Duration::from_hours(1);
        assert!(link().redeem(end - MOMENT));
        let mut ended = link();
        assert!(!ended.redeem(end));
        assert_eq!(ended.used_at(), None);
    }

    #[test]
    fn the_fourth_link_within_one_hour_is_refused() {
        let now = start() + Duration::from_hours(1);
        let two = [now - MOMENT, now - MOMENT * 2];
        assert!(may_get_link(&two, now));
        let three = [now - MOMENT, now - MOMENT * 2, start() + MOMENT];
        assert!(!may_get_link(&three, now));
    }

    #[test]
    fn a_link_that_is_one_hour_old_does_not_count() {
        let now = start() + Duration::from_hours(1);
        assert!(may_get_link(&[now - MOMENT, now - MOMENT, start()], now));
    }
}
