use kernel::{GatheringId, MemberId};
use time::OffsetDateTime;

use crate::{Response, Standing};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct InvitationId(pub i64);

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SecretHash(pub Vec<u8>);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum TakenOut {
    ByHand,
    WithLineUp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ChangedBy {
    Member,
    Organizer,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Answer {
    pub response: Response,
    pub changed_by: ChangedBy,
    pub changed_at: OffsetDateTime,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Invitation {
    id: Option<InvitationId>,
    gathering: GatheringId,
    member: MemberId,
    link: Option<SecretHash>,
    notified: bool,
    taken_out: Option<TakenOut>,
    answer: Option<Answer>,
}

impl Invitation {
    #[must_use]
    pub fn placed(gathering: GatheringId, member: MemberId) -> Self {
        Self {
            id: None,
            gathering,
            member,
            link: None,
            notified: false,
            taken_out: None,
            answer: None,
        }
    }

    #[must_use]
    pub fn restored(standing: Standing, link: Option<SecretHash>) -> Self {
        Self {
            id: standing.id,
            gathering: standing.gathering,
            member: standing.member,
            link,
            notified: standing.notified,
            taken_out: standing.taken_out,
            answer: standing.answer,
        }
    }

    #[must_use]
    pub fn standing(&self) -> Standing {
        Standing {
            id: self.id,
            gathering: self.gathering,
            member: self.member,
            link_active: self.link.is_some(),
            notified: self.notified,
            taken_out: self.taken_out,
            answer: self.answer.clone(),
        }
    }

    #[must_use]
    pub fn id(&self) -> Option<InvitationId> {
        self.id
    }

    #[must_use]
    pub fn gathering(&self) -> GatheringId {
        self.gathering
    }

    #[must_use]
    pub fn member(&self) -> MemberId {
        self.member
    }

    #[must_use]
    pub fn link(&self) -> Option<&SecretHash> {
        self.link.as_ref()
    }

    #[must_use]
    pub fn is_notified(&self) -> bool {
        self.notified
    }

    #[must_use]
    pub fn taken_out(&self) -> Option<TakenOut> {
        self.taken_out
    }

    #[must_use]
    pub fn answer(&self) -> Option<&Answer> {
        self.answer.as_ref()
    }

    #[must_use]
    pub fn stands(&self) -> bool {
        self.taken_out.is_none()
    }

    #[must_use]
    pub fn awaits_notification(&self) -> bool {
        self.stands() && !self.notified
    }

    #[must_use]
    pub fn awaits_reminder(&self) -> bool {
        self.stands() && self.notified && self.link.is_some() && self.answer.is_none()
    }

    pub fn mailed(&mut self, link: SecretHash) {
        self.link = Some(link);
        self.notified = true;
    }

    pub fn notified_by_project(&mut self, own_link: SecretHash) {
        if self.awaits_notification() {
            self.notified = true;
            self.link.get_or_insert(own_link);
        }
    }

    pub fn revoke(&mut self) {
        self.link = None;
    }

    pub fn take_out(&mut self, reason: TakenOut) {
        self.taken_out = Some(reason);
        self.answer = None;
    }

    pub fn take_back(&mut self) {
        self.taken_out = None;
        self.notified = false;
        self.link = None;
    }

    pub fn respond(&mut self, response: Response, changed_by: ChangedBy, at: OffsetDateTime) {
        self.answer = Some(Answer {
            response,
            changed_by,
            changed_at: at,
        });
    }

    pub fn hand_over_decline(&mut self, comment: Option<String>, at: OffsetDateTime) {
        self.answer.get_or_insert(Answer {
            response: Response::declined(comment),
            changed_by: ChangedBy::Member,
            changed_at: at,
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::{MOMENT, accepted, declined, hash};

    fn placed() -> Invitation {
        Invitation::placed(GatheringId(1), MemberId(4))
    }

    fn notified() -> Invitation {
        let mut invitation = placed();
        invitation.mailed(hash("first"));
        invitation
    }

    #[test]
    fn the_first_mail_gives_a_link_and_every_later_one_replaces_it() {
        assert_eq!(placed().link(), None);
        let mut invitation = notified();
        assert!(invitation.is_notified());
        assert_eq!(invitation.link(), Some(&hash("first")));
        invitation.mailed(hash("second"));
        assert_eq!(invitation.link(), Some(&hash("second")));
    }

    #[test]
    fn a_resend_renews_a_revoked_link_and_a_reminder_passes_it_by() {
        let mut invitation = notified();
        assert!(invitation.awaits_reminder());
        invitation.revoke();
        assert!(!invitation.awaits_reminder());
        assert!(!invitation.awaits_notification());
        invitation.mailed(hash("second"));
        assert!(invitation.awaits_reminder());
    }

    #[test]
    fn whoever_answered_is_not_notified_or_is_taken_out_gets_no_reminder() {
        assert!(!placed().awaits_reminder());
        let mut answered = notified();
        answered.respond(accepted(), ChangedBy::Member, MOMENT);
        assert!(!answered.awaits_reminder());
        let mut taken_out = notified();
        taken_out.take_out(TakenOut::ByHand);
        assert!(!taken_out.awaits_reminder());
    }

    #[test]
    fn a_mail_of_a_project_gives_an_own_link_once_and_keeps_a_revoked_one_revoked() {
        let mut invitation = placed();
        invitation.notified_by_project(hash("own"));
        assert!(invitation.is_notified());
        invitation.notified_by_project(hash("other"));
        assert_eq!(invitation.link(), Some(&hash("own")));
        invitation.revoke();
        invitation.notified_by_project(hash("other"));
        assert_eq!(invitation.link(), None);
        let mut taken_out = placed();
        taken_out.take_out(TakenOut::WithLineUp);
        taken_out.notified_by_project(hash("own"));
        assert!(!taken_out.is_notified());
    }

    #[test]
    fn taking_out_drops_the_answer_and_keeps_the_link_until_the_member_is_taken_back() {
        let mut invitation = notified();
        invitation.respond(accepted(), ChangedBy::Member, MOMENT);
        invitation.take_out(TakenOut::ByHand);
        assert_eq!(invitation.answer(), None);
        assert_eq!(invitation.link(), Some(&hash("first")));
        invitation.take_back();
        assert_eq!(invitation, placed());
    }

    #[test]
    fn a_handed_over_decline_never_replaces_an_answer() {
        let mut open = placed();
        open.hand_over_decline(Some("ill".to_owned()), MOMENT);
        let answer = open.answer().unwrap();
        assert_eq!(answer.response, declined(Some("ill")));
        assert_eq!(answer.changed_by, ChangedBy::Member);
        let mut answered = placed();
        answered.respond(accepted(), ChangedBy::Organizer, MOMENT);
        let before = answered.clone();
        answered.hand_over_decline(None, MOMENT);
        assert_eq!(answered, before);
    }
}
