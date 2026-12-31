use std::collections::{BTreeMap, BTreeSet};

use kernel::{GatheringId, MemberId, ProjectId};
use time::OffsetDateTime;

use crate::{Gathering, SecretHash, Standing};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Decline {
    pub gathering: GatheringId,
    pub comment: Option<String>,
    pub changed_at: OffsetDateTime,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct OldLink {
    pub gathering: GatheringId,
    pub secret: SecretHash,
    pub follows: SecretHash,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct ProjectLink {
    pub secret: Option<SecretHash>,
    pub asked: bool,
    pub declines: Vec<Decline>,
    pub named: BTreeSet<GatheringId>,
    pub named_in_newest_mail: BTreeSet<GatheringId>,
    pub old_links: Vec<OldLink>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LinkStatus {
    Active,
    Revoked,
    Expired,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Asked {
    First,
    Again,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct OpenedProject {
    pub member: MemberId,
    pub in_line_up: bool,
    pub old_gathering: Option<GatheringId>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LineUp {
    project: ProjectId,
    members: BTreeSet<MemberId>,
    shortlisted: BTreeSet<MemberId>,
    links: BTreeMap<MemberId, ProjectLink>,
    restored_links: BTreeMap<MemberId, ProjectLink>,
    changed: BTreeSet<MemberId>,
}

impl LineUp {
    #[must_use]
    pub fn empty(project: ProjectId) -> Self {
        Self::restored(project, BTreeSet::new(), BTreeSet::new(), BTreeMap::new())
    }

    #[must_use]
    pub fn restored(
        project: ProjectId,
        members: BTreeSet<MemberId>,
        shortlisted: BTreeSet<MemberId>,
        links: BTreeMap<MemberId, ProjectLink>,
    ) -> Self {
        Self {
            project,
            members,
            shortlisted,
            restored_links: links.clone(),
            links,
            changed: BTreeSet::new(),
        }
    }

    #[must_use]
    pub fn project(&self) -> ProjectId {
        self.project
    }

    #[must_use]
    pub fn members(&self) -> &BTreeSet<MemberId> {
        &self.members
    }

    #[must_use]
    pub fn shortlisted(&self) -> &BTreeSet<MemberId> {
        &self.shortlisted
    }

    #[must_use]
    pub fn links(&self) -> &BTreeMap<MemberId, ProjectLink> {
        &self.links
    }

    #[must_use]
    pub fn restored_link(&self, member: MemberId) -> Option<&ProjectLink> {
        self.restored_links.get(&member)
    }

    #[must_use]
    pub fn changed_members(&self) -> &BTreeSet<MemberId> {
        &self.changed
    }

    fn link_for_change(&mut self, member: MemberId) -> Option<&mut ProjectLink> {
        self.changed.insert(member);
        self.links.get_mut(&member)
    }

    fn link_or_new(&mut self, member: MemberId) -> &mut ProjectLink {
        self.changed.insert(member);
        self.links.entry(member).or_default()
    }

    #[must_use]
    pub fn holds(&self, member: MemberId) -> bool {
        self.members.contains(&member)
    }

    #[must_use]
    pub fn asks(&self, member: MemberId) -> bool {
        !self.holds(member) && self.links.get(&member).is_some_and(|link| link.asked)
    }

    #[must_use]
    pub fn asked(&self) -> Vec<MemberId> {
        let asked = |member: &MemberId| self.asks(*member);
        self.links.keys().copied().filter(asked).collect()
    }

    #[must_use]
    pub fn declines(&self, member: MemberId) -> &[Decline] {
        self.links
            .get(&member)
            .map_or(&[], |link| link.declines.as_slice())
    }

    #[must_use]
    pub fn has_named(&self, gathering: GatheringId, member: MemberId) -> bool {
        self.links
            .get(&member)
            .is_some_and(|link| link.named.contains(&gathering))
    }

    #[must_use]
    pub fn newest_mail_named(&self, gathering: GatheringId, member: MemberId) -> bool {
        self.links
            .get(&member)
            .is_some_and(|link| link.named_in_newest_mail.contains(&gathering))
    }

    #[must_use]
    pub fn link_status(&self, member: MemberId, past: bool) -> Option<LinkStatus> {
        self.links.get(&member).map(|link| match link.secret {
            None => LinkStatus::Revoked,
            Some(_) if past => LinkStatus::Expired,
            Some(_) => LinkStatus::Active,
        })
    }

    #[must_use]
    pub fn opened_by(&self, secret: &SecretHash, past: bool) -> Option<OpenedProject> {
        let (member, old_gathering) = self.links.iter().find_map(|(member, link)| {
            let current = link.secret.as_ref()?;
            if current == secret {
                return Some((*member, None));
            }
            link.old_links
                .iter()
                .find(|old| old.secret == *secret && old.follows == *current)
                .map(|old| (*member, Some(old.gathering)))
        })?;
        let in_line_up = self.holds(member);
        (!past && (in_line_up || self.asks(member))).then_some(OpenedProject {
            member,
            in_line_up,
            old_gathering,
        })
    }

    pub fn shortlist(&mut self, adding: &[MemberId], removing: &[MemberId], active: &[MemberId]) {
        for member in adding {
            let free = !self.holds(*member) && !self.asks(*member);
            let may_join = free && active.contains(member) && !removing.contains(member);
            if may_join && self.shortlisted.insert(*member) {
                self.changed.insert(*member);
            }
        }
        for member in removing {
            if !adding.contains(member) {
                self.end_shortlisting(*member);
            }
        }
    }

    fn end_shortlisting(&mut self, member: MemberId) {
        if self.shortlisted.remove(&member) {
            self.changed.insert(member);
        }
    }

    pub fn ask(
        &mut self,
        member: MemberId,
        secret: SecretHash,
        named: &[GatheringId],
    ) -> Option<Asked> {
        if self.holds(member) {
            return None;
        }
        let asked = if self.asks(member) {
            Asked::Again
        } else {
            Asked::First
        };
        self.end_shortlisting(member);
        self.renew_link(member, secret, named).asked = true;
        Some(asked)
    }

    pub fn remind(&mut self, member: MemberId, secret: SecretHash, named: &[GatheringId]) {
        self.renew_link(member, secret, named);
    }

    pub fn repeat_in_newest_mail(&mut self, member: MemberId, repeated: &[GatheringId]) {
        if let Some(link) = self.link_for_change(member) {
            link.named.extend(repeated);
            link.named_in_newest_mail.extend(repeated);
        }
    }

    fn renew_link(
        &mut self,
        member: MemberId,
        secret: SecretHash,
        named: &[GatheringId],
    ) -> &mut ProjectLink {
        let link = self.link_or_new(member);
        link.secret = Some(secret);
        link.named.extend(named);
        link.named_in_newest_mail = named.iter().copied().collect();
        link
    }

    pub fn ask_through_join(
        &mut self,
        member: MemberId,
        own_link: SecretHash,
        old_link: Option<(GatheringId, SecretHash)>,
    ) {
        self.end_shortlisting(member);
        let link = self.link_or_new(member);
        if !link.asked {
            link.asked = true;
            link.secret = Some(own_link);
        }
        if let (Some((gathering, secret)), Some(follows)) = (old_link, link.secret.clone()) {
            link.old_links.retain(|old| old.gathering != gathering);
            link.old_links.push(OldLink {
                gathering,
                secret,
                follows,
            });
        }
    }

    pub fn decline(
        &mut self,
        member: MemberId,
        gathering: GatheringId,
        comment: Option<String>,
        at: OffsetDateTime,
    ) {
        if let Some(link) = self.link_for_change(member) {
            link.declines
                .retain(|decline| decline.gathering != gathering);
            link.declines.push(Decline {
                gathering,
                comment,
                changed_at: at,
            });
        }
    }

    pub fn revoke_link(&mut self, member: MemberId) -> bool {
        if !self.holds(member) && !self.asks(member) {
            return false;
        }
        let link = self.link_for_change(member);
        link.map(|link| link.secret = None).is_some()
    }

    pub fn drop_old_links(&mut self, member: MemberId) {
        if let Some(link) = self.link_for_change(member) {
            link.old_links.clear();
        }
    }

    pub fn stop_asking(&mut self, member: MemberId) -> bool {
        let asked = self.asks(member);
        if asked && let Some(link) = self.link_for_change(member) {
            link.asked = false;
            link.secret = None;
            link.declines.clear();
        }
        asked
    }

    pub fn join(&mut self, members: &[MemberId]) -> Vec<(MemberId, Vec<Decline>)> {
        let mut joined = Vec::new();
        for member in members {
            if self.members.insert(*member) {
                self.end_shortlisting(*member);
                joined.push((*member, self.end_asking(*member)));
            }
        }
        joined
    }

    fn end_asking(&mut self, member: MemberId) -> Vec<Decline> {
        let Some(link) = self.link_for_change(member) else {
            return Vec::new();
        };
        link.asked = false;
        std::mem::take(&mut link.declines)
    }

    pub fn remove(&mut self, members: &[MemberId]) -> Vec<MemberId> {
        let mut removed = Vec::new();
        for member in members {
            if self.members.remove(member) {
                removed.push(*member);
                if let Some(link) = self.link_for_change(*member) {
                    link.asked = false;
                    link.secret = None;
                }
            }
        }
        removed
    }

    #[must_use]
    pub fn to_notify(
        &self,
        gatherings: &[Gathering],
        standings: &[Standing],
        active: &[MemberId],
    ) -> Vec<(MemberId, Vec<GatheringId>)> {
        let own = self.own_standings(gatherings, standings, active);
        naming(
            own.filter(|(_, own)| !is_notified(own)),
            |gathering, standing| gathering.takes_members() && standing.stands(),
        )
    }

    #[must_use]
    pub fn to_remind(
        &self,
        gatherings: &[Gathering],
        standings: &[Standing],
        active: &[MemberId],
    ) -> Vec<(MemberId, Vec<GatheringId>)> {
        let own = self.own_standings(gatherings, standings, active);
        naming(
            own.filter(|(_, own)| is_notified(own)),
            |gathering, standing| {
                gathering.takes_responses() && standing.stands() && standing.answer.is_none()
            },
        )
    }

    fn own_standings<'a>(
        &'a self,
        gatherings: &'a [Gathering],
        standings: &'a [Standing],
        active: &'a [MemberId],
    ) -> impl Iterator<Item = (MemberId, OwnStandings<'a>)> {
        let members = self.members.iter().copied();
        members
            .filter(|member| active.contains(member))
            .map(move |member| {
                let own = gatherings
                    .iter()
                    .filter(|gathering| gathering.lies_in(self.project))
                    .filter_map(|gathering| {
                        let mut standings = standings.iter();
                        let standing = standings.find(|standing| {
                            standing.gathering == gathering.id && standing.member == member
                        })?;
                        Some((gathering, standing))
                    });
                (member, own.collect())
            })
    }
}

type OwnStandings<'a> = Vec<(&'a Gathering, &'a Standing)>;

fn is_notified(own: &OwnStandings) -> bool {
    own.iter().any(|(_, standing)| standing.notified)
}

fn naming<'a>(
    members: impl Iterator<Item = (MemberId, OwnStandings<'a>)>,
    is_named: impl Fn(&Gathering, &Standing) -> bool,
) -> Vec<(MemberId, Vec<GatheringId>)> {
    let recipients = members.map(|(member, own)| {
        let gatherings = own
            .iter()
            .filter(|(gathering, own)| is_named(gathering, own));
        let ids: Vec<GatheringId> = gatherings.map(|(gathering, _)| gathering.id).collect();
        (member, ids)
    });
    recipients.filter(|(_, ids)| !ids.is_empty()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::{
        MOMENT, accepted, answered, gathering, hash, line_up, members, notified, placed, taken_out,
    };
    use crate::{ChangedBy, Phase, TakenOut};

    const ANNA: MemberId = MemberId(4);
    const WEEKEND: GatheringId = GatheringId(1);

    fn asked() -> LineUp {
        let mut line_up = line_up(7, &[]);
        assert_eq!(
            line_up.ask(ANNA, hash("first"), &[WEEKEND]),
            Some(Asked::First)
        );
        line_up
    }

    fn opened(line_up: &LineUp, secret: &str) -> Option<OpenedProject> {
        line_up.opened_by(&hash(secret), false)
    }

    #[test]
    fn the_first_mail_makes_a_member_asked_and_a_later_one_replaces_the_link() {
        let mut line_up = asked();
        assert_eq!(line_up.asked(), [ANNA]);
        assert_eq!(
            line_up.ask(ANNA, hash("second"), &[GatheringId(2)]),
            Some(Asked::Again)
        );
        assert_eq!(opened(&line_up, "first"), None);
        let by_second = opened(&line_up, "second").unwrap();
        assert_eq!((by_second.member, by_second.in_line_up), (ANNA, false));
        assert!(line_up.has_named(WEEKEND, ANNA));
        assert!(line_up.has_named(GatheringId(2), ANNA));
    }

    fn shortlisted() -> LineUp {
        let mut line_up = line_up(7, &[]);
        line_up.shortlist(&[ANNA], &[], &[ANNA]);
        assert!(line_up.shortlisted().contains(&ANNA));
        line_up
    }

    #[test]
    fn asking_and_joining_end_the_shortlisting_for_good() {
        let mut asked = shortlisted();
        asked.ask(ANNA, hash("first"), &[WEEKEND]);
        assert!(asked.shortlisted().is_empty());
        asked.stop_asking(ANNA);
        assert!(asked.shortlisted().is_empty());

        let mut asked_through_join = shortlisted();
        asked_through_join.ask_through_join(ANNA, hash("own"), None);
        assert!(asked_through_join.shortlisted().is_empty());

        let mut joined = shortlisted();
        joined.join(&[ANNA]);
        assert!(joined.shortlisted().is_empty());
        joined.remove(&[ANNA]);
        assert!(joined.shortlisted().is_empty());
    }

    #[test]
    fn a_joining_member_without_a_link_loses_the_stored_shortlisting() {
        let shortlisted = members(&[4]).into_iter().collect();
        let mut line_up =
            LineUp::restored(ProjectId(7), BTreeSet::new(), shortlisted, BTreeMap::new());
        line_up.join(&[ANNA]);
        assert!(line_up.changed_members().contains(&ANNA));
    }

    #[test]
    fn asked_members_and_the_line_up_are_never_shortlisted() {
        let mut line_up = line_up(7, &[5]);
        line_up.ask(ANNA, hash("first"), &[WEEKEND]);
        line_up.shortlist(&members(&[4, 5, 6]), &[], &members(&[4, 5, 6]));
        assert!(line_up.shortlisted().iter().eq(&[MemberId(6)]));
    }

    #[test]
    fn a_member_both_added_and_removed_stays_as_before() {
        let mut line_up = shortlisted();
        let both = members(&[4, 5]);
        line_up.shortlist(&both, &both, &[MemberId(5)]);
        assert!(line_up.shortlisted().iter().eq(&[ANNA]));
    }

    #[test]
    fn an_inactive_member_is_not_added_but_stays_and_can_be_removed() {
        let mut line_up = shortlisted();
        line_up.shortlist(&members(&[4, 5]), &[], &[]);
        assert!(line_up.shortlisted().iter().eq(&[ANNA]));
        line_up.shortlist(&[], &[ANNA], &[]);
        assert!(line_up.shortlisted().is_empty());
    }

    #[test]
    fn a_member_of_the_line_up_is_never_asked() {
        let mut line_up = line_up(7, &[4]);
        let before = line_up.clone();
        assert_eq!(line_up.ask(ANNA, hash("first"), &[]), None);
        assert_eq!(line_up, before);
    }

    #[test]
    fn stopping_to_ask_ends_the_link_and_the_declines_but_keeps_what_was_named() {
        let mut line_up = asked();
        line_up.decline(ANNA, WEEKEND, None, MOMENT);
        assert!(line_up.stop_asking(ANNA));
        assert!(!line_up.asks(ANNA));
        assert_eq!(line_up.link_status(ANNA, false), Some(LinkStatus::Revoked));
        assert_eq!(line_up.declines(ANNA), []);
        assert!(line_up.has_named(WEEKEND, ANNA));
        assert!(!line_up.stop_asking(ANNA));
        assert_eq!(line_up.ask(ANNA, hash("second"), &[]), Some(Asked::First));
    }

    #[test]
    fn a_revocation_keeps_the_member_asked_with_the_declines() {
        let mut line_up = asked();
        line_up.decline(ANNA, WEEKEND, None, MOMENT);
        assert!(line_up.revoke_link(ANNA));
        assert!(line_up.asks(ANNA));
        assert_eq!(line_up.declines(ANNA).len(), 1);
        assert_eq!(opened(&line_up, "first"), None);
    }

    #[test]
    fn only_a_link_of_an_asked_member_or_of_the_line_up_can_be_revoked() {
        assert!(!line_up(7, &[4]).revoke_link(ANNA));
        let mut stopped = asked();
        stopped.stop_asking(ANNA);
        assert!(!stopped.revoke_link(ANNA));
    }

    #[test]
    fn a_second_decline_of_a_gathering_replaces_the_first() {
        let mut line_up = asked();
        line_up.decline(ANNA, WEEKEND, Some("ill".to_owned()), MOMENT);
        line_up.decline(ANNA, WEEKEND, None, MOMENT);
        assert_eq!(
            line_up.declines(ANNA),
            [Decline {
                gathering: WEEKEND,
                comment: None,
                changed_at: MOMENT
            }]
        );
    }

    #[test]
    fn a_reminder_gives_a_link_and_asks_nobody() {
        let mut line_up = line_up(7, &[4]);
        assert_eq!(line_up.link_status(ANNA, false), None);
        line_up.remind(ANNA, hash("reminder"), &[WEEKEND]);
        assert_eq!(line_up.asked(), []);
        assert!(!line_up.links()[&ANNA].asked);
        assert!(opened(&line_up, "reminder").unwrap().in_line_up);
        assert!(line_up.has_named(WEEKEND, ANNA));
    }

    #[test]
    fn joining_ends_the_asked_state_hands_over_the_declines_and_keeps_the_link() {
        let mut line_up = asked();
        line_up.decline(ANNA, WEEKEND, None, MOMENT);
        let joined = line_up.join(&[ANNA, ANNA]);
        assert_eq!(joined.len(), 1);
        assert_eq!(joined[0].1.len(), 1);
        assert_eq!(line_up.declines(ANNA), []);
        assert!(!line_up.links()[&ANNA].asked);
        assert!(opened(&line_up, "first").unwrap().in_line_up);
        assert_eq!(line_up.join(&[ANNA]), []);
    }

    #[test]
    fn a_removed_member_is_no_longer_asked_and_the_link_stays_dead_after_joining_again() {
        let mut line_up = asked();
        line_up.join(&[ANNA]);
        assert_eq!(line_up.remove(&members(&[4, 5])), [ANNA]);
        assert_eq!(opened(&line_up, "first"), None);
        assert!(line_up.has_named(WEEKEND, ANNA));
        line_up.join(&[ANNA]);
        assert_eq!(opened(&line_up, "first"), None);
    }

    #[test]
    fn a_link_works_only_while_it_is_neither_revoked_nor_past() {
        let line_up = asked();
        assert_eq!(line_up.link_status(ANNA, false), Some(LinkStatus::Active));
        assert_eq!(line_up.link_status(ANNA, true), Some(LinkStatus::Expired));
        assert_eq!(line_up.opened_by(&hash("first"), true), None);
        let mut revoked = line_up;
        revoked.revoke_link(ANNA);
        assert_eq!(revoked.link_status(ANNA, true), Some(LinkStatus::Revoked));
    }

    #[test]
    fn an_old_link_opens_the_project_until_the_link_it_follows_changes() {
        let mut line_up = line_up(7, &[]);
        let old_link = Some((WEEKEND, hash("old")));
        line_up.ask_through_join(ANNA, hash("own"), old_link);
        let by_old = opened(&line_up, "old").unwrap();
        assert_eq!(by_old.old_gathering, Some(WEEKEND));
        assert_eq!(opened(&line_up, "own").unwrap().old_gathering, None);
        let mut revoked = line_up.clone();
        revoked.revoke_link(ANNA);
        assert_eq!(opened(&revoked, "old"), None);
        line_up.ask(ANNA, hash("second"), &[]);
        assert_eq!(opened(&line_up, "old"), None);
    }

    #[test]
    fn a_join_keeps_the_link_of_an_asked_member_and_leaves_a_revoked_one_revoked() {
        let mut working = asked();
        working.ask_through_join(ANNA, hash("own"), Some((WEEKEND, hash("old"))));
        assert!(opened(&working, "first").is_some());
        assert!(opened(&working, "old").is_some());
        let mut revoked = asked();
        revoked.revoke_link(ANNA);
        revoked.ask_through_join(ANNA, hash("own"), Some((WEEKEND, hash("old"))));
        assert_eq!(opened(&revoked, "own"), None);
        assert_eq!(opened(&revoked, "old"), None);
    }

    #[test]
    fn every_change_names_the_member_whose_rows_it_touches() {
        let stored = || {
            let links = asked().links;
            LineUp::restored(
                ProjectId(7),
                members(&[5]).into_iter().collect(),
                BTreeSet::new(),
                links,
            )
        };
        let changed = |change: &dyn Fn(&mut LineUp)| {
            let mut line_up = stored();
            change(&mut line_up);
            line_up
                .changed_members()
                .iter()
                .copied()
                .collect::<Vec<_>>()
        };
        assert_eq!(changed(&|_| {}), []);
        assert_eq!(changed(&|line_up| drop(line_up.join(&[ANNA]))), [ANNA]);
        assert_eq!(
            changed(&|line_up| drop(line_up.remove(&[MemberId(5), ANNA]))),
            [MemberId(5)]
        );
        let mutations: [&dyn Fn(&mut LineUp); 6] = [
            &|line_up| line_up.remind(ANNA, hash("new"), &[]),
            &|line_up| line_up.decline(ANNA, WEEKEND, None, MOMENT),
            &|line_up| line_up.ask_through_join(ANNA, hash("own"), None),
            &|line_up| assert!(line_up.ask(ANNA, hash("new"), &[]).is_some()),
            &|line_up| assert!(line_up.revoke_link(ANNA)),
            &|line_up| assert!(line_up.stop_asking(ANNA)),
        ];
        for mutation in mutations {
            assert_eq!(changed(mutation), [ANNA]);
        }
    }

    #[test]
    fn a_reminder_names_only_open_gatherings_the_active_member_has_not_answered() {
        let line_up = line_up(7, &[4, 5, 6]);
        let gatherings = [
            gathering(1, &[7]),
            gathering(2, &[7]),
            Gathering {
                phase: Phase::DeadlinePassed,
                ..gathering(3, &[7])
            },
            gathering(4, &[8]),
            gathering(5, &[7]),
        ];
        let standings = [
            notified(1, 4),
            answered(2, 4, accepted()),
            placed(3, 4),
            placed(4, 4),
            taken_out(5, 4, TakenOut::ByHand),
            placed(1, 5),
            answered(1, 6, accepted()),
            placed(1, 9),
        ]
        .map(|invitation| invitation.standing());
        assert_eq!(
            line_up.to_remind(&gatherings, &standings, &members(&[4, 6, 9])),
            [(ANNA, vec![WEEKEND])]
        );
    }

    #[test]
    fn a_member_notified_anywhere_in_the_project_gets_the_reminder_and_any_other_the_notification()
    {
        let line_up = line_up(7, &[4]);
        let gatherings = [
            gathering(1, &[7]),
            gathering(2, &[7, 8]),
            Gathering {
                phase: Phase::Ended,
                ..gathering(3, &[7])
            },
            Gathering {
                cancelled: true,
                ..gathering(4, &[7])
            },
            gathering(5, &[8]),
        ];
        let to_notify = vec![(ANNA, vec![WEEKEND, GatheringId(2)])];
        let to_remind = to_notify.clone();
        for (at_other_gathering, expected) in [
            (placed(3, 4), (to_notify.clone(), vec![])),
            (notified(5, 4), (to_notify, vec![])),
            (notified(3, 4), (vec![], to_remind.clone())),
            (notified(4, 4), (vec![], to_remind)),
        ] {
            let standings = [placed(1, 4), placed(2, 4), at_other_gathering]
                .map(|invitation| invitation.standing());
            let lists = (
                line_up.to_notify(&gatherings, &standings, &[ANNA]),
                line_up.to_remind(&gatherings, &standings, &[ANNA]),
            );
            assert_eq!(lists, expected);
        }
        for notified_there in [notified(2, 4), taken_out(2, 4, TakenOut::ByHand)] {
            let standings = [placed(1, 4), notified_there].map(|invitation| invitation.standing());
            assert_eq!(line_up.to_notify(&gatherings, &standings, &[ANNA]), []);
            let reminded = line_up.to_remind(&gatherings, &standings, &[ANNA]);
            assert_eq!(reminded[0].1[0], WEEKEND);
        }
    }

    #[test]
    fn a_notification_names_every_gathering_ahead_where_the_active_member_stands() {
        let line_up = line_up(7, &[4, 5, 6]);
        let gatherings = [
            Gathering {
                phase: Phase::Begun,
                ..gathering(1, &[7])
            },
            Gathering {
                phase: Phase::DeadlinePassed,
                ..gathering(2, &[7])
            },
            Gathering {
                phase: Phase::Ended,
                ..gathering(3, &[7])
            },
            Gathering {
                cancelled: true,
                ..gathering(4, &[7])
            },
            gathering(5, &[7]),
            gathering(6, &[7]),
        ];
        let mut out = placed(5, 4);
        out.take_out(TakenOut::ByHand);
        let mut entered_by_organizer = placed(6, 4);
        entered_by_organizer.respond(accepted(), ChangedBy::Organizer, MOMENT);
        let standings = [
            placed(1, 4),
            placed(2, 4),
            placed(3, 4),
            placed(4, 4),
            out,
            entered_by_organizer,
            placed(1, 5),
            placed(3, 6),
            placed(1, 9),
        ]
        .map(|invitation| invitation.standing());
        assert_eq!(
            line_up.to_notify(&gatherings, &standings, &members(&[4, 6, 9])),
            [(ANNA, vec![WEEKEND, GatheringId(2), GatheringId(6)])]
        );
    }
}
