use std::collections::BTreeMap;

use kernel::{GatheringId, MemberId, ProjectId};

use crate::{
    Answer, Gathering, InvitationId, LineUp, Response, ResponseStatus, TakenOut, held_by_another,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum InvitationStatus {
    Pending,
    Accepted,
    Tentative,
    Declined,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Standing {
    pub id: Option<InvitationId>,
    pub gathering: GatheringId,
    pub member: MemberId,
    pub link_active: bool,
    pub notified: bool,
    pub taken_out: Option<TakenOut>,
    pub answer: Option<Answer>,
}

impl Standing {
    #[must_use]
    pub fn stands(&self) -> bool {
        self.taken_out.is_none()
    }

    #[must_use]
    pub fn is_taken_off(&self) -> bool {
        self.taken_out == Some(TakenOut::ByHand)
    }

    #[must_use]
    pub fn awaits_notification(&self) -> bool {
        self.stands() && !self.notified
    }

    #[must_use]
    pub fn awaits_reminder(&self) -> bool {
        self.stands() && self.notified && self.link_active && self.answer.is_none()
    }

    #[must_use]
    pub fn response(&self) -> Option<&Response> {
        self.answer.as_ref().map(|answer| &answer.response)
    }

    #[must_use]
    pub fn status(&self) -> InvitationStatus {
        match self.response().map(Response::status) {
            None => InvitationStatus::Pending,
            Some(ResponseStatus::Accepted) => InvitationStatus::Accepted,
            Some(ResponseStatus::Tentative) => InvitationStatus::Tentative,
            Some(ResponseStatus::Declined) => InvitationStatus::Declined,
        }
    }

    fn comes_or_may_come(&self) -> bool {
        self.stands()
            && matches!(
                self.status(),
                InvitationStatus::Accepted | InvitationStatus::Tentative
            )
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct ResponseCounts {
    pub accepted: i64,
    pub tentative: i64,
    pub declined: i64,
    pub pending: i64,
    pub notified: i64,
}

impl ResponseCounts {
    #[must_use]
    pub fn of(standings: impl IntoIterator<Item = Standing>) -> Self {
        let mut counts = Self::default();
        for standing in standings.into_iter().filter(Standing::stands) {
            match standing.status() {
                InvitationStatus::Pending => counts.pending += 1,
                InvitationStatus::Accepted => counts.accepted += 1,
                InvitationStatus::Tentative => counts.tentative += 1,
                InvitationStatus::Declined => counts.declined += 1,
            }
            counts.notified += i64::from(standing.notified);
        }
        counts
    }
}

#[must_use]
pub fn cancellation_recipients(
    standings: &[Standing],
    named: &[MemberId],
) -> Vec<(MemberId, Option<InvitationId>)> {
    let mut recipients: BTreeMap<MemberId, Option<InvitationId>> =
        named.iter().map(|member| (*member, None)).collect();
    for standing in standings {
        if !standing.stands() {
            recipients.remove(&standing.member);
        } else if standing.notified {
            recipients.insert(standing.member, standing.id);
        }
    }
    recipients.into_iter().collect()
}

#[must_use]
pub fn lapsing_acceptances(
    project: ProjectId,
    member: MemberId,
    line_ups: &[LineUp],
    gatherings: &[Gathering],
    standings: &[Standing],
) -> i64 {
    let lapses = |gathering: &&Gathering| {
        gathering.takes_members()
            && gathering.lies_in(project)
            && !held_by_another(line_ups, gathering, member, project)
            && standings.iter().any(|standing| {
                standing.gathering == gathering.id
                    && standing.member == member
                    && standing.comes_or_may_come()
            })
    };
    i64::try_from(gatherings.iter().filter(lapses).count()).unwrap_or(i64::MAX)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Phase;
    use crate::testing::{
        accepted, answered, declined, gathering, line_up, notified, placed, taken_out,
    };

    #[test]
    fn a_pending_or_unnotified_invitation_counts_and_a_taken_out_one_does_not() {
        let standings = [
            placed(1, 4),
            notified(1, 5),
            answered(1, 6, accepted()),
            answered(1, 7, declined(None)),
            taken_out(1, 8, TakenOut::ByHand),
        ];
        let counts = ResponseCounts::of(standings.map(|invitation| invitation.standing()));
        assert_eq!(
            counts,
            ResponseCounts {
                accepted: 1,
                tentative: 0,
                declined: 1,
                pending: 2,
                notified: 3,
            }
        );
    }

    #[test]
    fn a_cancellation_reaches_the_notified_and_the_named_once_and_no_member_taken_out() {
        let standings = [
            notified(1, 4),
            placed(1, 5),
            placed(1, 6),
            taken_out(1, 7, TakenOut::WithLineUp),
        ]
        .map(|invitation| invitation.standing());
        let named = [9, 7, 6, 4].map(MemberId);
        assert_eq!(
            cancellation_recipients(&standings, &named),
            [
                (MemberId(4), Some(InvitationId(104))),
                (MemberId(6), None),
                (MemberId(9), None),
            ]
        );
    }

    #[test]
    fn an_acceptance_lapses_unless_the_gathering_is_closed_or_another_line_up_holds_the_member() {
        let member = MemberId(4);
        let gatherings = [
            gathering(1, &[7]),
            gathering(2, &[7, 8]),
            Gathering {
                cancelled: true,
                ..gathering(3, &[7])
            },
            Gathering {
                phase: Phase::Ended,
                ..gathering(4, &[7])
            },
            gathering(5, &[7]),
            gathering(6, &[7, 9]),
        ];
        let standings = [
            answered(1, 4, accepted()),
            answered(2, 4, accepted()),
            answered(3, 4, accepted()),
            answered(4, 4, accepted()),
            answered(5, 4, declined(None)),
            answered(6, 4, accepted()),
        ]
        .map(|invitation| invitation.standing());
        let line_ups = [line_up(7, &[4]), line_up(8, &[4]), line_up(9, &[5])];
        let lapsing = lapsing_acceptances(ProjectId(7), member, &line_ups, &gatherings, &standings);
        assert_eq!(lapsing, 2);
    }
}
