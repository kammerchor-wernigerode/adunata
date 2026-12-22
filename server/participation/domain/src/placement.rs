use std::collections::{BTreeMap, BTreeSet};

use kernel::{GatheringId, MemberId, ProjectId};
use time::OffsetDateTime;

use crate::{
    ChangedBy, Decline, Gathering, Invitation, InvitationId, JoinOutcome, LineUp, Response,
    SecretHash, Standing, TakenOut,
};

type Place = (GatheringId, MemberId);

#[must_use]
pub fn held_by_another(
    line_ups: &[LineUp],
    gathering: &Gathering,
    member: MemberId,
    project: ProjectId,
) -> bool {
    line_ups.iter().any(|line_up| {
        line_up.project() != project
            && gathering.lies_in(line_up.project())
            && line_up.holds(member)
    })
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Removal {
    pub members: Vec<MemberId>,
    pub outdated: Vec<InvitationId>,
}

#[derive(Clone, Debug)]
pub struct Placement {
    gatherings: Vec<Gathering>,
    line_ups: Vec<LineUp>,
    invitations: BTreeMap<Place, Invitation>,
    changed_places: BTreeSet<Place>,
    changed_projects: BTreeSet<ProjectId>,
}

impl Placement {
    #[must_use]
    pub fn new(
        gatherings: Vec<Gathering>,
        line_ups: Vec<LineUp>,
        invitations: Vec<Invitation>,
    ) -> Self {
        Self {
            gatherings,
            line_ups,
            invitations: invitations
                .into_iter()
                .map(|invitation| ((invitation.gathering(), invitation.member()), invitation))
                .collect(),
            changed_places: BTreeSet::new(),
            changed_projects: BTreeSet::new(),
        }
    }

    #[must_use]
    pub fn changed_invitations(&self) -> Vec<Invitation> {
        self.changed_places
            .iter()
            .filter_map(|place| self.invitations.get(place))
            .cloned()
            .collect()
    }

    #[must_use]
    pub fn changed_line_ups(&self) -> Vec<LineUp> {
        self.line_ups
            .iter()
            .filter(|line_up| self.changed_projects.contains(&line_up.project()))
            .cloned()
            .collect()
    }

    #[must_use]
    pub fn standings(&self) -> Vec<Standing> {
        self.invitations
            .values()
            .map(Invitation::standing)
            .collect()
    }

    #[must_use]
    pub fn line_ups(&self) -> &[LineUp] {
        &self.line_ups
    }

    fn gathering(&self, id: GatheringId) -> Option<&Gathering> {
        self.gatherings.iter().find(|gathering| gathering.id == id)
    }

    fn line_up_for_change(&mut self, project: ProjectId) -> &mut LineUp {
        self.changed_projects.insert(project);
        let known = self
            .line_ups
            .iter()
            .position(|line_up| line_up.project() == project);
        let position = known.unwrap_or_else(|| {
            self.line_ups.push(LineUp::empty(project));
            self.line_ups.len() - 1
        });
        &mut self.line_ups[position]
    }

    fn line_ups_at<'a>(&'a self, gathering: &'a Gathering) -> impl Iterator<Item = &'a LineUp> {
        self.line_ups
            .iter()
            .filter(|line_up| gathering.lies_in(line_up.project()))
    }

    fn draws(&self, id: GatheringId, member: MemberId) -> bool {
        self.gathering(id).is_some_and(|gathering| {
            gathering.takes_members()
                && self
                    .line_ups_at(gathering)
                    .any(|line_up| line_up.holds(member))
        })
    }

    fn has_named(&self, (id, member): Place) -> bool {
        self.gathering(id).is_some_and(|gathering| {
            self.line_ups_at(gathering)
                .any(|line_up| line_up.has_named(id, member))
        })
    }

    pub fn place<E>(
        &mut self,
        gatherings: &[GatheringId],
        members: &[MemberId],
        own_link: &mut impl FnMut() -> Result<SecretHash, E>,
    ) -> Result<Vec<(GatheringId, MemberId)>, E> {
        let drawn: BTreeSet<Place> = gatherings
            .iter()
            .flat_map(|gathering| members.iter().map(|member| (*gathering, *member)))
            .filter(|(gathering, member)| self.draws(*gathering, *member))
            .collect();
        let mut placed = Vec::new();
        for place in drawn {
            match self.invitations.get_mut(&place) {
                None => {
                    let invitation = Invitation::placed(place.0, place.1);
                    self.invitations.insert(place, invitation);
                }
                Some(invitation) if invitation.taken_out() == Some(TakenOut::WithLineUp) => {
                    invitation.take_back();
                }
                Some(_) => continue,
            }
            if self.has_named(place)
                && let Some(invitation) = self.invitations.get_mut(&place)
            {
                invitation.notified_by_project(own_link()?);
            }
            self.changed_places.insert(place);
            placed.push(place);
        }
        Ok(placed)
    }

    pub fn join<E>(
        &mut self,
        project: ProjectId,
        members: &[MemberId],
        active: &[MemberId],
        own_link: &mut impl FnMut() -> Result<SecretHash, E>,
    ) -> Result<Vec<MemberId>, E> {
        let joined = self.line_up_for_change(project).join(members);
        let gatherings: Vec<GatheringId> = self
            .gatherings
            .iter()
            .filter(|gathering| gathering.lies_in(project))
            .map(|gathering| gathering.id)
            .collect();
        let placeable: Vec<MemberId> = joined
            .iter()
            .map(|(member, _)| *member)
            .filter(|member| active.contains(member))
            .collect();
        let placed = self.place(&gatherings, &placeable, own_link)?;
        for (member, declines) in joined {
            for decline in declines {
                self.hand_over(project, member, decline, own_link)?;
            }
        }
        let mut waiting: Vec<MemberId> = placed
            .iter()
            .filter_map(|place| self.invitations.get(place))
            .filter(|invitation| invitation.awaits_notification())
            .map(Invitation::member)
            .collect();
        waiting.sort_unstable();
        waiting.dedup();
        Ok(waiting)
    }

    fn hand_over<E>(
        &mut self,
        project: ProjectId,
        member: MemberId,
        decline: Decline,
        own_link: &mut impl FnMut() -> Result<SecretHash, E>,
    ) -> Result<(), E> {
        let open = self
            .gathering(decline.gathering)
            .is_some_and(|gathering| gathering.lies_in(project) && gathering.takes_members());
        if open && let Some(invitation) = self.reached((decline.gathering, member), own_link)? {
            invitation.hand_over_decline(decline.comment, decline.changed_at);
        }
        Ok(())
    }

    fn reached<E>(
        &mut self,
        place: Place,
        own_link: &mut impl FnMut() -> Result<SecretHash, E>,
    ) -> Result<Option<&mut Invitation>, E> {
        let invitation = self
            .invitations
            .entry(place)
            .or_insert_with(|| Invitation::placed(place.0, place.1));
        if !invitation.stands() {
            return Ok(None);
        }
        invitation.notified_by_project(own_link()?);
        self.changed_places.insert(place);
        Ok(Some(invitation))
    }

    pub fn answer<E>(
        &mut self,
        gathering: GatheringId,
        member: MemberId,
        response: Response,
        at: OffsetDateTime,
        own_link: &mut impl FnMut() -> Result<SecretHash, E>,
    ) -> Result<bool, E> {
        let Some(invitation) = self.reached((gathering, member), own_link)? else {
            return Ok(false);
        };
        invitation.respond(response, ChangedBy::Member, at);
        Ok(true)
    }

    pub fn remove(&mut self, project: ProjectId, members: &[MemberId]) -> Removal {
        let removed = self.line_up_for_change(project).remove(members);
        let mut outdated = Vec::new();
        for gathering in &self.gatherings {
            if !gathering.lies_in(project) || gathering.has_ended() {
                continue;
            }
            for member in &removed {
                let place = (gathering.id, *member);
                if held_by_another(&self.line_ups, gathering, *member, project) {
                    continue;
                }
                let Some(invitation) = self.invitations.get_mut(&place) else {
                    continue;
                };
                if invitation.stands() {
                    invitation.take_out(TakenOut::WithLineUp);
                    self.changed_places.insert(place);
                    outdated.extend(invitation.id().filter(|_| !gathering.cancelled));
                }
            }
        }
        Removal {
            members: removed,
            outdated,
        }
    }

    pub fn settle<E>(
        &mut self,
        outcome: &JoinOutcome,
        active: &[MemberId],
        at: OffsetDateTime,
        own_link: &mut impl FnMut() -> Result<SecretHash, E>,
    ) -> Result<Vec<InvitationId>, E> {
        let gathering = outcome.gathering();
        let mut leaving = Vec::new();
        for member in outcome.asked() {
            let Some(invitation) = self.invitations.remove(&(gathering, member)) else {
                continue;
            };
            for (project, _) in outcome.projects() {
                let old_link = invitation
                    .link()
                    .filter(|_| outcome.project_of_old_link() == Some(*project))
                    .map(|secret| (gathering, secret.clone()));
                let line_up = self.line_up_for_change(*project);
                line_up.ask_through_join(member, own_link()?, old_link);
                if let Some(answer) = invitation.answer() {
                    let comment = answer.response.comment().map(str::to_owned);
                    line_up.decline(member, gathering, comment, at);
                }
            }
            leaving.extend(invitation.id());
        }
        for (project, _) in outcome.projects() {
            self.join(*project, &outcome.entering(), active, own_link)?;
        }
        Ok(leaving)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::{
        MOMENT, TODAY, accepted, answered, declined, fresh, gathering, hash, line_up, members,
        notified, placed, taken_out,
    };
    use crate::{InvitationStatus, Join, JoiningProject, Phase};

    const ANNA: MemberId = MemberId(4);
    const PASSION: ProjectId = ProjectId(7);
    const REQUIEM: ProjectId = ProjectId(8);

    fn placement(
        gatherings: &[Gathering],
        line_ups: &[LineUp],
        invitations: &[Invitation],
    ) -> Placement {
        Placement::new(gatherings.to_vec(), line_ups.to_vec(), invitations.to_vec())
    }

    fn place(placement: &mut Placement, member: MemberId) -> Vec<i64> {
        let ids: Vec<GatheringId> = placement.gatherings.iter().map(|known| known.id).collect();
        let placed = placement.place(&ids, &[member], &mut fresh()).unwrap();
        placed
            .into_iter()
            .map(|(gathering, _)| gathering.0)
            .collect()
    }

    fn standing(placement: &Placement, gathering: i64, member: MemberId) -> Standing {
        placement.invitations[&(GatheringId(gathering), member)].standing()
    }

    fn asked_with_decline(gathering: i64) -> LineUp {
        let mut line_up = line_up(7, &[]);
        line_up.ask(ANNA, hash("project"), &[]);
        line_up.decline(ANNA, GatheringId(gathering), Some("ill".to_owned()), MOMENT);
        line_up
    }

    #[test]
    fn a_member_of_a_line_up_comes_to_every_open_gathering_without_a_notification() {
        let gatherings = [
            gathering(1, &[7]),
            Gathering {
                cancelled: true,
                ..gathering(2, &[7])
            },
            Gathering {
                phase: Phase::Ended,
                ..gathering(3, &[7])
            },
            Gathering {
                phase: Phase::Begun,
                ..gathering(4, &[7])
            },
            gathering(5, &[8]),
        ];
        let mut placement = placement(&gatherings, &[line_up(7, &[4]), line_up(8, &[])], &[]);
        assert_eq!(place(&mut placement, ANNA), [1, 4]);
        let invitation = &placement.changed_invitations()[0];
        assert!(invitation.awaits_notification());
        assert_eq!(invitation.link(), None);
    }

    #[test]
    fn whoever_was_taken_off_by_hand_stays_off_and_whoever_left_a_line_up_returns() {
        let mut placement = placement(
            &[gathering(1, &[7]), gathering(2, &[7]), gathering(3, &[7])],
            &[line_up(7, &[4])],
            &[
                taken_out(1, 4, TakenOut::ByHand),
                taken_out(2, 4, TakenOut::WithLineUp),
                answered(3, 4, accepted()),
            ],
        );
        assert_eq!(place(&mut placement, ANNA), [2]);
        let returned = standing(&placement, 2, ANNA);
        assert!(returned.stands() && !returned.notified && !returned.link_active);
        assert_eq!(placement.changed_invitations().len(), 1);
    }

    #[test]
    fn a_place_that_a_mail_of_any_project_of_the_gathering_named_is_notified_at_once() {
        let mut naming = line_up(8, &[]);
        naming.ask(ANNA, hash("project"), &[GatheringId(1), GatheringId(2)]);
        let gatherings = [gathering(1, &[7, 8]), gathering(2, &[7])];
        let mut placement = placement(&gatherings, &[line_up(7, &[4]), naming], &[]);
        assert_eq!(place(&mut placement, ANNA), [1, 2]);
        let named = standing(&placement, 1, ANNA);
        assert!(named.notified && named.link_active);
        assert!(!standing(&placement, 2, ANNA).notified);
    }

    #[test]
    fn a_member_in_two_projects_of_one_gathering_gets_one_invitation() {
        let mut placement = placement(
            &[gathering(1, &[7, 8])],
            &[line_up(7, &[4]), line_up(8, &[4])],
            &[],
        );
        assert_eq!(place(&mut placement, ANNA), [1]);
    }

    #[test]
    fn a_joining_member_brings_the_declines_and_counts_only_with_a_silent_invitation() {
        let gatherings = [gathering(1, &[7]), gathering(2, &[7])];
        let mut one = placement(&gatherings[..1], &[asked_with_decline(1)], &[]);
        assert_eq!(
            one.join(PASSION, &[ANNA], &[ANNA], &mut fresh()),
            Ok(vec![])
        );
        let handed_over = standing(&one, 1, ANNA);
        assert_eq!(handed_over.response(), Some(&declined(Some("ill"))));
        assert!(handed_over.notified);
        let mut two = placement(&gatherings, &[asked_with_decline(1)], &[]);
        assert_eq!(
            two.join(PASSION, &[ANNA], &[ANNA], &mut fresh()),
            Ok(vec![ANNA])
        );
    }

    #[test]
    fn a_decline_is_lost_at_a_closed_gathering_and_where_the_member_was_taken_off() {
        let cancelled = Gathering {
            cancelled: true,
            ..gathering(1, &[7])
        };
        let mut closed = placement(&[cancelled], &[asked_with_decline(1)], &[]);
        closed
            .join(PASSION, &[ANNA], &[ANNA], &mut fresh())
            .unwrap();
        assert_eq!(closed.changed_invitations(), []);
        let mut taken_off = placement(
            &[gathering(1, &[7])],
            &[asked_with_decline(1)],
            &[taken_out(1, 4, TakenOut::ByHand)],
        );
        taken_off
            .join(PASSION, &[ANNA], &[ANNA], &mut fresh())
            .unwrap();
        assert_eq!(taken_off.changed_invitations(), []);
        assert_eq!(taken_off.changed_line_ups()[0].declines(ANNA), []);
    }

    #[test]
    fn an_inactive_member_joins_and_stands_only_where_the_member_answered() {
        let gatherings = [gathering(1, &[7]), gathering(2, &[7])];
        let mut placement = placement(&gatherings, &[asked_with_decline(9)], &[]);
        placement.join(PASSION, &[ANNA], &[], &mut fresh()).unwrap();
        let answered = placement.answer(GatheringId(1), ANNA, accepted(), MOMENT, &mut fresh());
        assert_eq!(answered, Ok(true));
        assert!(placement.changed_line_ups()[0].holds(ANNA));
        assert_eq!(placement.changed_invitations().len(), 1);
        assert!(standing(&placement, 1, ANNA).link_active);
    }

    #[test]
    fn an_inactive_member_who_joins_keeps_the_decline_at_an_open_gathering() {
        let gatherings = [gathering(1, &[7]), gathering(2, &[7])];
        let mut placement = placement(&gatherings, &[asked_with_decline(2)], &[]);
        placement.join(PASSION, &[ANNA], &[], &mut fresh()).unwrap();
        assert_eq!(placement.changed_invitations().len(), 1);
        let handed_over = standing(&placement, 2, ANNA);
        assert!(handed_over.link_active && handed_over.answer.is_some());
        assert_eq!(placement.changed_line_ups()[0].declines(ANNA), []);
    }

    #[test]
    fn a_member_joins_a_project_that_has_no_line_up_yet() {
        let mut placement = placement(&[gathering(1, &[7])], &[], &[]);
        let joined = placement.join(PASSION, &[ANNA], &[ANNA], &mut fresh());
        assert_eq!(joined, Ok(vec![ANNA]));
        assert!(placement.changed_line_ups()[0].holds(ANNA));
    }

    #[test]
    fn an_answer_where_the_member_is_taken_out_stores_nothing() {
        let mut placement = placement(
            &[gathering(1, &[7])],
            &[line_up(7, &[4])],
            &[taken_out(1, 4, TakenOut::ByHand)],
        );
        let answered = placement.answer(GatheringId(1), ANNA, accepted(), MOMENT, &mut fresh());
        assert_eq!(answered, Ok(false));
        assert_eq!(placement.changed_invitations(), []);
    }

    #[test]
    fn a_removed_member_leaves_every_unended_gathering_that_no_other_line_up_holds() {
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
        ];
        let mut placement = placement(
            &gatherings,
            &[line_up(7, &[4]), line_up(8, &[4])],
            &[
                answered(1, 4, accepted()),
                answered(2, 4, accepted()),
                notified(3, 4),
                answered(4, 4, accepted()),
                taken_out(5, 4, TakenOut::ByHand),
            ],
        );
        let removal = placement.remove(PASSION, &members(&[4, 5]));
        assert_eq!(removal.members, [ANNA]);
        assert_eq!(removal.outdated, [InvitationId(104)]);
        let gone: Vec<i64> = placement
            .changed_invitations()
            .iter()
            .map(|invitation| invitation.gathering().0)
            .collect();
        assert_eq!(gone, [1, 3]);
        let left = standing(&placement, 1, ANNA);
        assert_eq!(left.taken_out, Some(TakenOut::WithLineUp));
        assert_eq!(left.status(), InvitationStatus::Pending);
        assert_eq!(
            standing(&placement, 5, ANNA).taken_out,
            Some(TakenOut::ByHand)
        );
    }

    #[test]
    fn a_join_lets_the_accepted_enter_and_asks_the_others_in_every_joining_project() {
        let gatherings = [gathering(1, &[7, 8]), gathering(2, &[7])];
        let line_ups = [line_up(7, &[]), line_up(8, &[])];
        let invitations = [
            answered(1, 4, accepted()),
            answered(1, 5, declined(Some("ill"))),
            placed(1, 6),
        ];
        let mut placement = placement(&gatherings, &line_ups, &invitations);
        let join = Join {
            gathering: GatheringId(1),
            first_day: TODAY,
            last_day: TODAY,
            projects: vec![PASSION, REQUIEM],
            joining_by_name: [REQUIEM, PASSION]
                .map(|id| JoiningProject {
                    id,
                    first_day: None,
                })
                .to_vec(),
        };
        let active = members(&[4, 5, 6]);
        let standings = invitations.map(|invitation| invitation.standing());
        let outcome = JoinOutcome::of(&join, &standings, &line_ups, &active, TODAY);

        let leaving = placement
            .settle(&outcome, &active, MOMENT, &mut fresh())
            .unwrap();
        assert_eq!(leaving, [InvitationId(105), InvitationId(106)]);
        let changed = placement.changed_line_ups();
        for line_up in &changed {
            assert!(line_up.holds(ANNA));
            assert_eq!(line_up.asked(), members(&[5, 6]));
            let decline = &line_up.declines(MemberId(5))[0];
            assert_eq!(decline.comment.as_deref(), Some("ill"));
            assert_eq!(line_up.declines(MemberId(6)), []);
        }
        let old_link = |line_up: &LineUp| line_up.opened_by(&hash("link-1-5"), false);
        assert_eq!(old_link(&changed[0]), None);
        assert!(old_link(&changed[1]).is_some());
        assert_eq!(place(&mut placement, ANNA), Vec::<i64>::new());
        let kept = standing(&placement, 1, ANNA);
        assert_eq!(kept.status(), InvitationStatus::Accepted);
        assert!(standing(&placement, 2, ANNA).stands());
    }
}
