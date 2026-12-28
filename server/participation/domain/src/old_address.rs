use kernel::MemberId;
use time::OffsetDateTime;

use crate::{LineUp, Standing};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MailState {
    Waiting,
    Sent,
    Failed,
}

impl MailState {
    fn left_the_outbox(self) -> bool {
        matches!(self, Self::Sent | Self::Failed)
    }
}

impl Standing {
    #[must_use]
    pub fn link_went_out(
        &self,
        cancelled_at: Option<OffsetDateTime>,
        newest_mail: Option<MailState>,
        first_left_queued_at: Option<OffsetDateTime>,
    ) -> bool {
        let invitation_mail_left = match cancelled_at {
            Some(cancelled_at) => first_left_queued_at.is_some_and(|at| at < cancelled_at),
            None => newest_mail.is_some_and(MailState::left_the_outbox),
        };
        self.link_active && invitation_mail_left
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct ProjectLinksSent {
    pub own: bool,
    pub old: usize,
}

impl ProjectLinksSent {
    #[must_use]
    pub fn count(self, past: bool) -> usize {
        if past {
            0
        } else {
            usize::from(self.own) + self.old
        }
    }

    #[must_use]
    pub fn is_empty(self) -> bool {
        self == Self::default()
    }
}

impl LineUp {
    #[must_use]
    pub fn links_that_went_out(
        &self,
        member: MemberId,
        newest_mail: Option<MailState>,
    ) -> ProjectLinksSent {
        let Some(link) = self.links().get(&member) else {
            return ProjectLinksSent::default();
        };
        let Some(secret) = &link.secret else {
            return ProjectLinksSent::default();
        };
        let opening = link.old_links.iter().filter(|old| old.follows == *secret);
        ProjectLinksSent {
            own: newest_mail.is_some_and(MailState::left_the_outbox),
            old: opening.count(),
        }
    }

    pub fn stop_links_that_went_out(&mut self, member: MemberId, sent: ProjectLinksSent) {
        if sent.own {
            self.revoke_link(member);
        } else if sent.old > 0 {
            self.drop_old_links(member);
        }
    }
}

#[cfg(test)]
mod tests {
    use time::macros::datetime;

    use super::*;
    use crate::testing::{hash, line_up, notified, placed};
    use crate::{GatheringId, OpenedProject};

    const ANNA: MemberId = MemberId(4);
    const EARLIER: Option<OffsetDateTime> = Some(datetime!(2027-03-12 12:00 UTC));
    const CANCELLED: Option<OffsetDateTime> = Some(datetime!(2027-03-13 12:00 UTC));

    fn sent(own: bool, old: usize) -> ProjectLinksSent {
        ProjectLinksSent { own, old }
    }

    fn joined() -> LineUp {
        let mut line_up = line_up(7, &[]);
        let old_link = (GatheringId(1), hash("old"));
        line_up.ask_through_join(ANNA, hash("own"), Some(old_link));
        line_up
    }

    fn opened(line_up: &LineUp, secret: &str) -> Option<OpenedProject> {
        line_up.opened_by(&hash(secret), false)
    }

    #[test]
    fn the_newest_mail_tells_whether_the_link_to_a_gathering_went_out() {
        let standing = notified(1, 4).standing();
        assert!(standing.link_went_out(None, Some(MailState::Sent), EARLIER));
        assert!(standing.link_went_out(None, Some(MailState::Failed), EARLIER));
        assert!(!standing.link_went_out(None, Some(MailState::Waiting), EARLIER));
        assert!(!standing.link_went_out(None, None, None));
    }

    #[test]
    fn a_cancellation_neither_keeps_a_mailed_link_nor_counts_as_its_mail() {
        let standing = notified(1, 4).standing();
        for newest in [MailState::Waiting, MailState::Sent] {
            assert!(standing.link_went_out(CANCELLED, Some(newest), EARLIER));
        }
        assert!(!standing.link_went_out(CANCELLED, Some(MailState::Waiting), None));
        assert!(!standing.link_went_out(CANCELLED, Some(MailState::Sent), CANCELLED));
    }

    #[test]
    fn a_revoked_link_to_a_gathering_stops_no_second_time() {
        let standing = placed(1, 4).standing();
        assert!(!standing.link_went_out(None, Some(MailState::Sent), EARLIER));
        assert!(!standing.link_went_out(CANCELLED, Some(MailState::Sent), EARLIER));
    }

    #[test]
    fn a_waiting_mail_of_the_project_saves_its_own_link_but_no_old_one() {
        let mut line_up = joined();
        for newest in [Some(MailState::Waiting), None] {
            assert_eq!(line_up.links_that_went_out(ANNA, newest), sent(false, 1));
        }
        line_up.stop_links_that_went_out(ANNA, sent(false, 1));
        assert_eq!(opened(&line_up, "old"), None);
        assert!(opened(&line_up, "own").is_some());
    }

    #[test]
    fn a_mail_that_left_stops_the_link_to_the_project_with_the_old_ones() {
        let mut line_up = joined();
        for newest in [MailState::Sent, MailState::Failed] {
            let found = line_up.links_that_went_out(ANNA, Some(newest));
            assert_eq!(found, sent(true, 1));
        }
        line_up.stop_links_that_went_out(ANNA, sent(true, 1));
        assert_eq!(opened(&line_up, "own"), None);
        assert_eq!(opened(&line_up, "old"), None);
        assert!(line_up.asks(ANNA));
    }

    #[test]
    fn neither_a_revoked_link_nor_an_old_link_behind_it_counts() {
        let mut line_up = joined();
        line_up.revoke_link(ANNA);
        let found = line_up.links_that_went_out(ANNA, Some(MailState::Sent));
        assert!(found.is_empty());
    }

    #[test]
    fn an_old_link_that_a_newer_mail_replaced_does_not_count() {
        let mut line_up = joined();
        line_up.ask(ANNA, hash("newer"), &[]);
        let found = line_up.links_that_went_out(ANNA, Some(MailState::Sent));
        assert_eq!(found, sent(true, 0));
    }

    #[test]
    fn links_to_an_ended_project_stop_without_a_count() {
        assert_eq!(sent(true, 2).count(false), 3);
        assert_eq!(sent(true, 2).count(true), 0);
    }
}
