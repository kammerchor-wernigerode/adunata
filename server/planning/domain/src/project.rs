use std::cmp::Ordering;

use kernel::ProjectId;
use time::{Date, OffsetDateTime};

use crate::PlanningEvent;
use crate::text::{Refusal, line_of_text, optional_lines_of_text};

const MAX_NAME_LENGTH: usize = 100;
const MAX_DESCRIPTION_LENGTH: usize = 2000;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectName(String);

impl ProjectName {
    #[must_use]
    pub fn restored(stored: &str) -> Self {
        Self(stored.to_owned())
    }

    pub fn new(value: &str) -> Result<Self, Refusal> {
        line_of_text(value, MAX_NAME_LENGTH).map(Self)
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectDescription(String);

impl ProjectDescription {
    #[must_use]
    pub fn restored(stored: &str) -> Self {
        Self(stored.to_owned())
    }

    pub fn new(value: &str) -> Result<Option<Self>, Refusal> {
        optional_lines_of_text(value, MAX_DESCRIPTION_LENGTH).map(|text| text.map(Self))
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectDetails {
    pub name: ProjectName,
    pub description: Option<ProjectDescription>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Project {
    id: ProjectId,
    details: ProjectDetails,
}

impl Project {
    #[must_use]
    pub fn new(id: ProjectId, details: ProjectDetails) -> Self {
        Self { id, details }
    }

    #[must_use]
    pub fn id(&self) -> ProjectId {
        self.id
    }

    #[must_use]
    pub fn details(&self) -> &ProjectDetails {
        &self.details
    }

    pub fn revise(&mut self, details: ProjectDetails) {
        self.details = details;
    }

    #[must_use]
    pub fn delete(self) -> PlanningEvent {
        PlanningEvent::ProjectAboutToBeDeleted(self.id)
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectStanding {
    pub id: ProjectId,
    pub created_at: OffsetDateTime,
    pub first_day: Option<Date>,
    pub last_day: Option<Date>,
    pub gathering_count: i64,
    pub next_day: Option<Date>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
enum Group {
    WithoutGathering,
    WithNextGathering,
    OnlyCancelledAhead,
    Past,
}

impl ProjectStanding {
    #[must_use]
    pub fn is_past(&self, today: Date) -> bool {
        self.last_day.is_some_and(|day| day < today)
    }

    fn group(&self, today: Date) -> Group {
        if self.is_past(today) {
            Group::Past
        } else if self.gathering_count == 0 {
            Group::WithoutGathering
        } else if self.next_day.is_some() {
            Group::WithNextGathering
        } else {
            Group::OnlyCancelledAhead
        }
    }
}

#[must_use]
pub fn compare_projects(a: &ProjectStanding, b: &ProjectStanding, today: Date) -> Ordering {
    let group = a.group(today);
    group
        .cmp(&b.group(today))
        .then_with(|| match group {
            Group::WithoutGathering => b.created_at.cmp(&a.created_at),
            Group::WithNextGathering => a.next_day.cmp(&b.next_day),
            Group::OnlyCancelledAhead => a.last_day.cmp(&b.last_day),
            Group::Past => b.last_day.cmp(&a.last_day),
        })
        .then(a.id.cmp(&b.id))
}

#[cfg(test)]
mod tests {
    use time::Duration;
    use time::macros::{date, datetime};

    use super::*;

    fn today() -> Date {
        date!(2027 - 03 - 14)
    }

    fn standing(id: i64, gatherings: &[(i64, i64, bool)]) -> ProjectStanding {
        let day = |offset: i64| today() + Duration::days(offset);
        ProjectStanding {
            id: ProjectId(id),
            created_at: datetime!(2027-01-01 0:00 UTC) + Duration::days(id),
            first_day: gatherings.iter().map(|&(first, _, _)| day(first)).min(),
            last_day: gatherings.iter().map(|&(_, last, _)| day(last)).max(),
            gathering_count: i64::try_from(gatherings.len()).unwrap(),
            next_day: gatherings
                .iter()
                .filter(|&&(_, last, cancelled)| !cancelled && last >= 0)
                .map(|&(first, _, _)| day(first))
                .min(),
        }
    }

    fn ordered(mut standings: Vec<ProjectStanding>) -> Vec<i64> {
        standings.sort_by(|a, b| compare_projects(a, b, today()));
        standings.iter().map(|standing| standing.id.0).collect()
    }

    #[test]
    fn a_name_holds_at_most_100_characters() {
        assert!(ProjectName::new(&"ü".repeat(100)).is_ok());
        assert_eq!(ProjectName::new(&"ü".repeat(101)), Err(Refusal::TooLong));
        assert_eq!(ProjectName::new("  "), Err(Refusal::Required));
        assert_eq!(ProjectName::new("Pas\nsion"), Err(Refusal::Invalid));
    }

    #[test]
    fn a_description_holds_at_most_2000_characters() {
        assert!(ProjectDescription::new(&"x".repeat(2000)).is_ok());
        assert_eq!(
            ProjectDescription::new(&"x".repeat(2001)),
            Err(Refusal::TooLong)
        );
        assert_eq!(ProjectDescription::new("  "), Ok(None));
    }

    #[test]
    fn span_counts_cancelled_gatherings_at_either_end() {
        let project = standing(1, &[(-13, -12, true), (-4, 2, false), (6, 7, true)]);
        assert_eq!(project.first_day, Some(date!(2027 - 03 - 01)));
        assert_eq!(project.last_day, Some(date!(2027 - 03 - 21)));
        assert_eq!(project.gathering_count, 3);
        assert!(!project.is_past(today()));
    }

    #[test]
    fn past_after_the_last_day_of_the_last_gathering() {
        assert!(standing(1, &[(-3, -1, false)]).is_past(today()));
        assert!(!standing(1, &[(-3, 0, false)]).is_past(today()));
        assert!(!standing(1, &[]).is_past(today()));
    }

    #[test]
    fn order_of_projects() {
        let without_older = standing(1, &[]);
        let without_newer = standing(2, &[]);
        let in_two_weeks = standing(3, &[(14, 15, false)]);
        let in_one_week = standing(4, &[(-20, -19, false), (7, 8, false)]);
        let only_cancelled_ahead = standing(5, &[(-10, -9, false), (3, 4, true)]);
        let cancelled_later = standing(6, &[(9, 10, true)]);
        let past_earlier = standing(7, &[(-30, -29, false)]);
        let past_later = standing(8, &[(-5, -1, false)]);
        assert_eq!(
            ordered(vec![
                past_earlier,
                cancelled_later,
                in_two_weeks,
                without_older,
                only_cancelled_ahead,
                past_later,
                in_one_week,
                without_newer,
            ]),
            vec![2, 1, 4, 3, 5, 6, 8, 7]
        );
    }

    #[test]
    fn next_gathering_skips_a_cancelled_one() {
        assert_eq!(
            ordered(vec![
                standing(1, &[(2, 3, true), (10, 11, false)]),
                standing(2, &[(5, 6, false)]),
            ]),
            vec![2, 1]
        );
    }

    #[test]
    fn deleting_a_project_announces_it() {
        let details = ProjectDetails {
            name: ProjectName::new("Passion").unwrap(),
            description: None,
        };
        assert_eq!(
            Project::new(ProjectId(4), details).delete(),
            PlanningEvent::ProjectAboutToBeDeleted(ProjectId(4))
        );
    }
}
