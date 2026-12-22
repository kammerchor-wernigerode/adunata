use std::fmt::Write;

use kernel::{GatheringId, MemberId, ProjectId};
use time::Date;

use crate::{InvitationStatus, LineUp, Standing, TakenOut};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct JoiningProject {
    pub id: ProjectId,
    pub first_day: Option<Date>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Join {
    pub gathering: GatheringId,
    pub first_day: Date,
    pub last_day: Date,
    pub projects: Vec<ProjectId>,
    pub joining_by_name: Vec<JoiningProject>,
}

impl Join {
    fn project_of_old_link(&self) -> Option<ProjectId> {
        let begins = |project: &&JoiningProject| {
            project
                .first_day
                .map_or(self.first_day, |day| day.min(self.first_day))
        };
        let earliest = self.joining_by_name.iter().min_by_key(begins);
        earliest.map(|project| project.id)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Fate {
    Stays,
    Enters,
    AskedAfterDecline,
    AskedWithoutAnswer,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct JoinOutcome {
    gathering: GatheringId,
    invited: Vec<(MemberId, Fate)>,
    projects: Vec<(ProjectId, Vec<MemberId>)>,
    old_link: Option<ProjectId>,
}

impl JoinOutcome {
    #[must_use]
    pub fn of(
        join: &Join,
        standings: &[Standing],
        line_ups: &[LineUp],
        active: &[MemberId],
        today: Date,
    ) -> Self {
        let held = |member: MemberId| {
            line_ups
                .iter()
                .any(|line_up| join.projects.contains(&line_up.project()) && line_up.holds(member))
        };
        let fate = |standing: &Standing| match standing.status() {
            _ if held(standing.member) => Fate::Stays,
            InvitationStatus::Accepted | InvitationStatus::Tentative => Fate::Enters,
            _ if join.joining_by_name.is_empty() => Fate::Stays,
            InvitationStatus::Declined => Fate::AskedAfterDecline,
            InvitationStatus::Pending => Fate::AskedWithoutAnswer,
        };
        let here: Vec<&Standing> = standings
            .iter()
            .filter(|standing| standing.gathering == join.gathering)
            .collect();
        let comes = |member: &MemberId| {
            join.last_day >= today
                && active.contains(member)
                && here
                    .iter()
                    .find(|standing| standing.member == *member)
                    .is_none_or(|standing| standing.taken_out == Some(TakenOut::WithLineUp))
        };
        let mut invited: Vec<(MemberId, Fate)> = here
            .iter()
            .filter(|standing| standing.stands())
            .map(|standing| (standing.member, fate(standing)))
            .collect();
        invited.sort_unstable_by_key(|(member, _)| *member);
        let mut projects: Vec<(ProjectId, Vec<MemberId>)> = join
            .joining_by_name
            .iter()
            .map(|project| {
                let coming = line_ups
                    .iter()
                    .filter(|line_up| line_up.project() == project.id)
                    .flat_map(|line_up| line_up.members().iter().copied().filter(comes))
                    .collect();
                (project.id, coming)
            })
            .collect();
        projects.sort_unstable_by_key(|(project, _)| *project);
        Self {
            gathering: join.gathering,
            invited,
            projects,
            old_link: join.project_of_old_link(),
        }
    }

    fn with(&self, selected: &[Fate]) -> Vec<MemberId> {
        self.invited
            .iter()
            .filter(|(_, fate)| selected.contains(fate))
            .map(|(member, _)| *member)
            .collect()
    }

    #[must_use]
    pub fn gathering(&self) -> GatheringId {
        self.gathering
    }

    #[must_use]
    pub fn invited(&self) -> Vec<MemberId> {
        self.invited.iter().map(|(member, _)| *member).collect()
    }

    #[must_use]
    pub fn entering(&self) -> Vec<MemberId> {
        self.with(&[Fate::Enters])
    }

    #[must_use]
    pub fn asked(&self) -> Vec<MemberId> {
        self.with(&[Fate::AskedAfterDecline, Fate::AskedWithoutAnswer])
    }

    #[must_use]
    pub fn asked_after_decline(&self) -> Vec<MemberId> {
        self.with(&[Fate::AskedAfterDecline])
    }

    #[must_use]
    pub fn asked_without_answer(&self) -> Vec<MemberId> {
        self.with(&[Fate::AskedWithoutAnswer])
    }

    #[must_use]
    pub fn projects(&self) -> &[(ProjectId, Vec<MemberId>)] {
        &self.projects
    }

    #[must_use]
    pub fn project_of_old_link(&self) -> Option<ProjectId> {
        self.old_link
    }

    #[must_use]
    pub fn coming_from_line_ups(&self) -> Vec<MemberId> {
        let coming = self.projects.iter().flat_map(|(_, coming)| coming);
        let mut members: Vec<MemberId> = coming.copied().collect();
        members.sort_unstable();
        members.dedup();
        members
    }

    #[must_use]
    pub fn canonical_text(&self) -> String {
        let mut text = format!(
            "invited {}\nentering {}\ndeclined {}\nnever answered {}\n",
            listed(&self.invited()),
            listed(&self.entering()),
            listed(&self.asked_after_decline()),
            listed(&self.asked_without_answer())
        );
        for (project, coming) in &self.projects {
            writeln!(
                text,
                "project {} from line-up {}",
                project.0,
                listed(coming)
            )
            .expect("writing to a string cannot fail");
        }
        if let Some(project) = self.old_link.filter(|_| !self.asked().is_empty()) {
            writeln!(text, "old link {}", project.0).expect("writing to a string cannot fail");
        }
        text
    }
}

fn listed(members: &[MemberId]) -> String {
    let ids: Vec<String> = members.iter().map(|member| member.0.to_string()).collect();
    ids.join(",")
}

#[cfg(test)]
mod tests {
    use time::Duration;

    use super::*;
    use crate::testing::{
        TODAY, accepted, answered, declined, line_up, members, notified, taken_out,
    };

    const PASSION: ProjectId = ProjectId(7);
    const REQUIEM: ProjectId = ProjectId(8);

    fn join(joining: &[(ProjectId, Option<Date>)]) -> Join {
        Join {
            gathering: GatheringId(1),
            first_day: TODAY,
            last_day: TODAY,
            projects: joining.iter().map(|(id, _)| *id).collect(),
            joining_by_name: joining
                .iter()
                .map(|&(id, first_day)| JoiningProject { id, first_day })
                .collect(),
        }
    }

    fn standings() -> Vec<Standing> {
        [
            notified(1, 3),
            answered(1, 1, accepted()),
            answered(1, 2, declined(None)),
            taken_out(1, 5, TakenOut::WithLineUp),
            taken_out(1, 6, TakenOut::ByHand),
        ]
        .map(|invitation| invitation.standing())
        .to_vec()
    }

    fn outcome(join: &Join, standings: &[Standing], line_ups: &[LineUp]) -> JoinOutcome {
        JoinOutcome::of(
            join,
            standings,
            line_ups,
            &members(&[1, 2, 3, 4, 5, 6]),
            TODAY,
        )
    }

    fn into_passion() -> Join {
        join(&[(PASSION, None)])
    }

    #[test]
    fn the_canonical_text_names_every_member_behind_each_count() {
        let line_ups = [line_up(7, &[4, 5, 6, 9])];
        let outcome = outcome(&into_passion(), &standings(), &line_ups);
        assert_eq!(
            outcome.canonical_text(),
            "invited 1,2,3\nentering 1\ndeclined 2\nnever answered 3\nproject 7 from line-up 4,5\nold link 7\n"
        );
    }

    #[test]
    fn equal_outcomes_have_equal_texts_and_outcomes_with_other_members_differ() {
        let one = outcome(&into_passion(), &standings(), &[line_up(7, &[4])]);
        let mut reversed = standings();
        reversed.reverse();
        let same = outcome(&into_passion(), &reversed, &[line_up(7, &[4])]);
        assert_eq!(one.canonical_text(), same.canonical_text());

        let swapped: Vec<Standing> = [
            answered(1, 2, accepted()),
            answered(1, 1, declined(None)),
            notified(1, 3),
        ]
        .map(|invitation| invitation.standing())
        .to_vec();
        let into_requiem = join(&[(REQUIEM, None)]);
        for other in [
            outcome(&into_passion(), &swapped, &[line_up(7, &[4])]),
            outcome(&into_passion(), &standings(), &[line_up(7, &[5])]),
            outcome(&into_requiem, &standings(), &[line_up(8, &[4])]),
        ] {
            assert_ne!(one.canonical_text(), other.canonical_text());
        }
    }

    #[test]
    fn a_member_whom_a_line_up_of_the_gathering_holds_stays_whatever_the_answer() {
        let mut join = into_passion();
        join.projects.push(REQUIEM);
        let line_ups = [line_up(7, &[2]), line_up(8, &[3]), line_up(9, &[1])];
        let outcome = outcome(&join, &standings(), &line_ups);
        assert_eq!(outcome.entering(), members(&[1]));
        assert_eq!(outcome.asked(), []);
        assert_eq!(outcome.invited(), members(&[1, 2, 3]));
        assert!(!outcome.canonical_text().contains("old link"));
    }

    #[test]
    fn the_old_link_leads_to_the_earliest_project_and_then_to_the_first_by_name() {
        let day = |offset| Some(TODAY + Duration::days(offset));
        for (joining, expected) in [
            ([(REQUIEM, day(-1)), (PASSION, day(-2))], PASSION),
            ([(REQUIEM, day(3)), (PASSION, None)], REQUIEM),
            ([(REQUIEM, None), (PASSION, day(-1))], PASSION),
        ] {
            let outcome = outcome(&join(&joining), &standings(), &[]);
            assert_eq!(outcome.project_of_old_link(), Some(expected));
            let ascending = [(PASSION, vec![]), (REQUIEM, vec![])];
            assert_eq!(outcome.projects(), ascending);
        }
    }

    #[test]
    fn nobody_comes_from_a_line_up_to_a_gathering_that_the_form_moves_into_the_past() {
        let past = Join {
            last_day: TODAY - Duration::days(1),
            ..into_passion()
        };
        let outcome = outcome(&past, &standings(), &[line_up(7, &[4])]);
        assert_eq!(outcome.coming_from_line_ups(), []);
    }

    #[test]
    fn without_a_joining_project_nobody_becomes_asked() {
        let outcome = outcome(&join(&[]), &standings(), &[]);
        assert_eq!(outcome.asked(), []);
        assert_eq!(outcome.project_of_old_link(), None);
    }
}
