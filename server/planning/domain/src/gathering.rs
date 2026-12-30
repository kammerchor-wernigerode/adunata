use kernel::{GatheringId, ProjectId};
use time::Date;

use crate::gathering_details::{
    Days, GatheringDescription, GatheringDetails, GatheringRefusal, Places, ResponseDeadline, Title,
};
use crate::gathering_times::{KnownZones, ProposedTime, Times};
use crate::{PlanningEvent, Refusal};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct GatheringProposal {
    pub title: String,
    pub places: Vec<String>,
    pub places_probable: bool,
    pub description: Option<String>,
    pub first_day: Date,
    pub last_day: Date,
    pub days_probable: bool,
    pub start: Option<ProposedTime>,
    pub end: Option<ProposedTime>,
    pub response_deadline_days: Option<i32>,
    pub projects: Vec<ProjectId>,
    pub join_confirmation: Option<String>,
    pub notify_members: Option<bool>,
    pub replaces_waiting_mail: bool,
}

impl GatheringProposal {
    fn checked(
        &self,
        zones: &KnownZones,
        today: Date,
        stored: Option<&GatheringDetails>,
    ) -> Result<GatheringDetails, Vec<GatheringRefusal>> {
        let mut refusals = Vec::new();
        let title = accepted(
            &mut refusals,
            Title::new(&self.title).map_err(GatheringRefusal::Title),
        );
        let places = accepted(
            &mut refusals,
            Places::new(&self.places).map_err(GatheringRefusal::Places),
        );
        let description = accepted(
            &mut refusals,
            self.description().map_err(GatheringRefusal::Description),
        );
        if self.first_day < today
            && stored.map(|stored| stored.days.first()) != Some(self.first_day)
        {
            refusals.push(GatheringRefusal::FirstDayInPast);
        }
        let (times, refused_times) = match self.times(zones) {
            Ok(times) => (times, Vec::new()),
            Err(refused) => (None, refused),
        };
        let days = accepted(
            &mut refusals,
            Days::new(self.first_day, self.last_day, times),
        );
        refusals.extend(refused_times);
        let deadline = accepted(&mut refusals, self.deadline(today, stored));
        match (title, places, description, days, deadline) {
            (Some(title), Some(places), Some(description), Some(days), Some(deadline))
                if refusals.is_empty() =>
            {
                Ok(GatheringDetails {
                    title,
                    places_probable: self.places_probable && !places.as_slice().is_empty(),
                    places,
                    description,
                    days,
                    days_probable: self.days_probable,
                    deadline,
                })
            }
            _ => Err(refusals),
        }
    }

    fn times(&self, zones: &KnownZones) -> Result<Option<Times>, Vec<GatheringRefusal>> {
        Times::new(
            (self.first_day, self.start.as_ref()),
            (self.last_day, self.end.as_ref()),
            zones,
        )
    }

    fn description(&self) -> Result<Option<GatheringDescription>, Refusal> {
        self.description
            .as_deref()
            .map_or(Ok(None), GatheringDescription::new)
    }

    fn deadline(
        &self,
        today: Date,
        stored: Option<&GatheringDetails>,
    ) -> Result<Option<ResponseDeadline>, GatheringRefusal> {
        let Some(days) = self.response_deadline_days else {
            return Ok(None);
        };
        let deadline = ResponseDeadline::new(days)?;
        let last_day = deadline.last_day_to_answer(self.first_day);
        let unchanged = last_day.is_some()
            && stored.is_some_and(|stored| stored.last_day_to_answer() == last_day);
        if deadline.has_passed(self.first_day, today) && !unchanged {
            return Err(GatheringRefusal::DeadlineInPast);
        }
        Ok(Some(deadline))
    }
}

fn accepted<T>(
    refusals: &mut Vec<GatheringRefusal>,
    checked: Result<T, GatheringRefusal>,
) -> Option<T> {
    checked.map_err(|refusal| refusals.push(refusal)).ok()
}

fn distinct(mut projects: Vec<ProjectId>) -> Vec<ProjectId> {
    projects.sort_unstable();
    projects.dedup();
    projects
}

fn without(projects: &[ProjectId], others: &[ProjectId]) -> Vec<ProjectId> {
    distinct(
        projects
            .iter()
            .copied()
            .filter(|project| !others.contains(project))
            .collect(),
    )
}

#[must_use]
pub fn joining(named: &[ProjectId], current: &[ProjectId]) -> Vec<ProjectId> {
    without(named, current)
}

#[must_use]
pub fn join_refusals(
    named: &[ProjectId],
    current: &[ProjectId],
    cancelled: bool,
    known: &[ProjectId],
) -> Vec<GatheringRefusal> {
    let joins_although_cancelled = cancelled && !joining(named, current).is_empty();
    joins_although_cancelled
        .then_some(GatheringRefusal::JoinOfCancelled)
        .into_iter()
        .chain(
            without(named, known)
                .into_iter()
                .map(GatheringRefusal::ProjectGone),
        )
        .collect()
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NewGathering {
    details: GatheringDetails,
    projects: Vec<ProjectId>,
}

impl NewGathering {
    pub fn planned(
        proposal: GatheringProposal,
        zones: &KnownZones,
        known: &[ProjectId],
        today: Date,
    ) -> Result<Self, Vec<GatheringRefusal>> {
        let gone = join_refusals(&proposal.projects, &[], false, known);
        Ok(Self {
            details: with_further(proposal.checked(zones, today, None), gone)?,
            projects: distinct(proposal.projects),
        })
    }

    #[must_use]
    pub fn details(&self) -> &GatheringDetails {
        &self.details
    }

    #[must_use]
    pub fn projects(&self) -> &[ProjectId] {
        &self.projects
    }

    #[must_use]
    pub fn created_as(self, id: GatheringId) -> PlanningEvent {
        PlanningEvent::ProjectsOfGatheringChanged {
            gathering: id,
            joined: self.projects,
            left: Vec::new(),
            confirmation: None,
        }
    }
}

fn with_further(
    checked: Result<GatheringDetails, Vec<GatheringRefusal>>,
    further: Vec<GatheringRefusal>,
) -> Result<GatheringDetails, Vec<GatheringRefusal>> {
    match checked {
        Ok(details) if further.is_empty() => Ok(details),
        Ok(_) => Err(further),
        Err(refusals) => Err([refusals, further].concat()),
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Gathering {
    id: GatheringId,
    details: GatheringDetails,
    cancelled: bool,
    projects: Vec<ProjectId>,
}

impl Gathering {
    #[must_use]
    pub fn restored(
        id: GatheringId,
        details: GatheringDetails,
        cancelled: bool,
        projects: Vec<ProjectId>,
    ) -> Self {
        Self {
            id,
            details,
            cancelled,
            projects,
        }
    }

    #[must_use]
    pub fn id(&self) -> GatheringId {
        self.id
    }

    #[must_use]
    pub fn details(&self) -> &GatheringDetails {
        &self.details
    }

    #[must_use]
    pub fn is_cancelled(&self) -> bool {
        self.cancelled
    }

    #[must_use]
    pub fn projects(&self) -> &[ProjectId] {
        &self.projects
    }

    pub fn revise(
        &mut self,
        proposal: GatheringProposal,
        zones: &KnownZones,
        known: &[ProjectId],
        today: Date,
    ) -> Result<Vec<PlanningEvent>, Vec<GatheringRefusal>> {
        if self.details.days.have_ended(today) {
            return Err(vec![GatheringRefusal::Ended]);
        }
        let refused = join_refusals(&proposal.projects, &self.projects, self.cancelled, known);
        let before = self.details.schedule();
        self.details = with_further(proposal.checked(zones, today, Some(&self.details)), refused)?;
        let joined = joining(&proposal.projects, &self.projects);
        let left = without(&self.projects, &proposal.projects);
        self.projects = distinct(proposal.projects);
        let mut events = vec![PlanningEvent::ProjectsOfGatheringChanged {
            gathering: self.id,
            joined,
            left,
            confirmation: proposal.join_confirmation,
        }];
        let decided_for_a_mail = proposal.notify_members == Some(true);
        if !self.cancelled && (decided_for_a_mail || self.details.schedule() != before) {
            events.push(PlanningEvent::ScheduleOfGatheringChanged {
                gathering: self.id,
                before,
                notify_members: proposal.notify_members.unwrap_or(false),
            });
        }
        Ok(events)
    }

    pub fn cancel(&mut self, today: Date) -> Result<PlanningEvent, GatheringRefusal> {
        if self.cancelled {
            return Err(GatheringRefusal::Cancelled);
        }
        if self.details.days.have_ended(today) {
            return Err(GatheringRefusal::Ended);
        }
        self.cancelled = true;
        Ok(PlanningEvent::GatheringCancelled(self.id))
    }

    #[must_use]
    pub fn delete(&mut self, today: Date) -> PlanningEvent {
        PlanningEvent::GatheringAboutToBeDeleted {
            gathering: self.id,
            cancelled_by_deletion: self.cancel(today).is_ok(),
        }
    }
}

#[cfg(test)]
mod tests {
    use time::macros::{date, offset};
    use time::{Duration, Time};

    use super::*;
    use crate::{Edge, GatheringSchedule, KnownZone, PlacesRefusal, ZonedTime};

    fn fixed_day() -> Date {
        date!(2027 - 03 - 14)
    }

    fn no_zones() -> KnownZones {
        KnownZones::default()
    }

    fn input(first_day: Date, last_day: Date) -> GatheringProposal {
        GatheringProposal {
            title: "Rehearsal weekend".to_owned(),
            places: vec!["Drübeck Abbey".to_owned()],
            places_probable: false,
            description: None,
            first_day,
            last_day,
            days_probable: false,
            start: None,
            end: None,
            response_deadline_days: None,
            projects: vec![],
            join_confirmation: None,
            notify_members: None,
            replaces_waiting_mail: false,
        }
    }

    fn with_deadline(first_day: Date, days: i32) -> GatheringProposal {
        GatheringProposal {
            response_deadline_days: Some(days),
            ..input(first_day, first_day)
        }
    }

    fn stored(first_day: Date, last_day: Date, days: Option<i32>) -> GatheringDetails {
        GatheringDetails {
            title: Title::restored("Rehearsal weekend"),
            places: Places::restored(vec!["Drübeck Abbey".to_owned()]),
            places_probable: false,
            description: None,
            days: Days::restored(first_day, last_day, None),
            days_probable: false,
            deadline: days.map(ResponseDeadline::restored),
        }
    }

    fn validate(
        input: &GatheringProposal,
        today: Date,
        stored: Option<&GatheringDetails>,
    ) -> Vec<GatheringRefusal> {
        input
            .checked(&no_zones(), today, stored)
            .err()
            .unwrap_or_default()
    }

    fn open_gathering(projects: &[i64]) -> Gathering {
        Gathering::restored(
            GatheringId(4),
            stored(fixed_day(), fixed_day(), None),
            false,
            ids(projects),
        )
    }

    fn cancelled_gathering(projects: &[i64]) -> Gathering {
        Gathering {
            cancelled: true,
            ..open_gathering(projects)
        }
    }

    fn ids(ids: &[i64]) -> Vec<ProjectId> {
        ids.iter().copied().map(ProjectId).collect()
    }

    fn in_projects(projects: &[i64]) -> GatheringProposal {
        GatheringProposal {
            projects: ids(projects),
            ..input(fixed_day(), fixed_day())
        }
    }

    #[test]
    fn begins_on_its_first_day() {
        let days = Days::restored(fixed_day(), fixed_day(), None);
        assert!(days.have_begun(fixed_day()));
        assert!(!days.have_ended(fixed_day()));
        assert!(!days.have_begun(fixed_day() - Duration::days(1)));
        assert!(days.have_ended(fixed_day() + Duration::days(1)));
    }

    #[test]
    fn refuses_new_first_day_in_past() {
        let yesterday = fixed_day() - Duration::days(1);
        assert_eq!(
            validate(&input(yesterday, fixed_day()), fixed_day(), None),
            [GatheringRefusal::FirstDayInPast]
        );
    }

    #[test]
    fn accepts_today_as_first_and_last_day() {
        assert_eq!(
            validate(&input(fixed_day(), fixed_day()), fixed_day(), None),
            []
        );
    }

    #[test]
    fn accepts_unchanged_first_day_in_past() {
        let first_day = fixed_day() - Duration::days(2);
        assert_eq!(
            validate(
                &input(first_day, fixed_day()),
                fixed_day(),
                Some(&stored(first_day, fixed_day(), None))
            ),
            []
        );
    }

    #[test]
    fn refuses_last_day_without_a_following_day() {
        assert_eq!(
            validate(&input(Date::MAX, Date::MAX), fixed_day(), None),
            [GatheringRefusal::LastDayWithoutFollowingDay]
        );
    }

    #[test]
    fn refuses_changed_first_day_in_past() {
        let first_day = fixed_day() - Duration::days(2);
        let changed = fixed_day() - Duration::days(1);
        assert_eq!(
            validate(
                &input(changed, fixed_day()),
                fixed_day(),
                Some(&stored(first_day, fixed_day(), None))
            ),
            [GatheringRefusal::FirstDayInPast]
        );
    }

    #[test]
    fn names_every_refused_value_at_once_in_the_order_of_the_form() {
        let yesterday = fixed_day() - Duration::days(1);
        let proposal = GatheringProposal {
            title: " ".to_owned(),
            places: vec![" ".to_owned()],
            description: Some("a\0b".to_owned()),
            response_deadline_days: Some(0),
            projects: ids(&[9, 8, 9]),
            ..input(yesterday, yesterday - Duration::days(1))
        };
        assert_eq!(
            NewGathering::planned(proposal, &no_zones(), &ids(&[8]), fixed_day()),
            Err(vec![
                GatheringRefusal::Title(Refusal::Required),
                GatheringRefusal::Places(PlacesRefusal::Required),
                GatheringRefusal::Description(Refusal::Invalid),
                GatheringRefusal::FirstDayInPast,
                GatheringRefusal::LastDayBeforeFirstDay,
                GatheringRefusal::DeadlineShorterThanOneDay,
                GatheringRefusal::ProjectGone(ProjectId(9)),
            ])
        );
    }

    #[test]
    fn title_and_description_hold_their_longest_text() {
        assert!(Title::new(&"x".repeat(200)).is_ok());
        assert_eq!(Title::new(&"x".repeat(201)), Err(Refusal::TooLong));
        assert!(GatheringDescription::new(&"x".repeat(5000)).is_ok());
        assert_eq!(
            GatheringDescription::new(&"x".repeat(5001)),
            Err(Refusal::TooLong)
        );
    }

    fn places_error_of(places: &[&str]) -> Option<PlacesRefusal> {
        let places: Vec<String> = places.iter().map(|&place| place.to_owned()).collect();
        Places::new(&places).err()
    }

    #[test]
    fn accepts_no_place_but_refuses_an_empty_entry() {
        assert_eq!(places_error_of(&[]), None);
        assert_eq!(
            places_error_of(&["Köln", "  "]),
            Some(PlacesRefusal::Required)
        );
    }

    #[test]
    fn refuses_place_with_a_comma() {
        assert_eq!(places_error_of(&["Köln, Dom"]), Some(PlacesRefusal::Comma));
    }

    #[test]
    fn refuses_place_too_long() {
        assert_eq!(places_error_of(&[&"x".repeat(200)]), None);
        assert_eq!(
            places_error_of(&[&"x".repeat(201)]),
            Some(PlacesRefusal::TooLong)
        );
    }

    #[test]
    fn refuses_same_place_twice_without_regard_to_case() {
        assert_eq!(
            places_error_of(&["Köln", "köln"]),
            Some(PlacesRefusal::Duplicate)
        );
    }

    #[test]
    fn refuses_place_with_a_control_character_before_comma_and_duplicate() {
        assert_eq!(
            places_error_of(&["Köln", "Düssel\u{7f}dorf"]),
            Some(PlacesRefusal::Invalid)
        );
        assert_eq!(
            places_error_of(&["Köln, Dom\u{0}"]),
            Some(PlacesRefusal::Invalid)
        );
        assert_eq!(
            places_error_of(&["Köln\u{0}", "köln\u{0}"]),
            Some(PlacesRefusal::Invalid)
        );
        assert_eq!(places_error_of(&["Köln\n"]), None);
    }

    #[test]
    fn refuses_more_than_twenty_places() {
        let names: Vec<String> = (1..=21).map(|number| format!("Ort {number}")).collect();
        let names: Vec<&str> = names.iter().map(String::as_str).collect();
        assert_eq!(places_error_of(&names[..20]), None);
        assert_eq!(places_error_of(&names), Some(PlacesRefusal::TooMany));
    }

    #[test]
    fn last_day_to_answer() {
        let deadline = ResponseDeadline::restored(7);
        assert_eq!(
            deadline.last_day_to_answer(fixed_day()),
            Some(date!(2027 - 03 - 07))
        );
        assert!(!deadline.has_passed(fixed_day(), date!(2027 - 03 - 01)));
    }

    #[test]
    fn smallest_deadline() {
        let deadline = ResponseDeadline::new(1).unwrap();
        assert_eq!(
            deadline.last_day_to_answer(fixed_day()),
            Some(date!(2027 - 03 - 13))
        );
    }

    #[test]
    fn no_deadline() {
        let details = stored(fixed_day(), fixed_day(), None);
        assert_eq!(details.last_day_to_answer(), None);
    }

    #[test]
    fn deadline_passes_after_the_last_day_to_answer() {
        let deadline = ResponseDeadline::restored(7);
        assert!(!deadline.has_passed(fixed_day(), date!(2027 - 03 - 07)));
        assert!(deadline.has_passed(fixed_day(), date!(2027 - 03 - 08)));
    }

    #[test]
    fn zero_days() {
        assert_eq!(
            validate(&with_deadline(fixed_day(), 0), date!(2027 - 03 - 01), None),
            [GatheringRefusal::DeadlineShorterThanOneDay]
        );
    }

    #[test]
    fn last_day_to_answer_is_today() {
        assert_eq!(
            validate(&with_deadline(fixed_day(), 7), date!(2027 - 03 - 07), None),
            []
        );
    }

    #[test]
    fn last_day_to_answer_in_the_past() {
        assert_eq!(
            validate(&with_deadline(fixed_day(), 7), date!(2027 - 03 - 08), None),
            [GatheringRefusal::DeadlineInPast]
        );
    }

    #[test]
    fn huge_number_of_days() {
        assert_eq!(
            validate(
                &with_deadline(fixed_day(), 2_000_000_000),
                date!(2027 - 03 - 01),
                None
            ),
            [GatheringRefusal::DeadlineInPast]
        );
    }

    #[test]
    fn other_change_after_the_deadline() {
        let today = date!(2027 - 03 - 08);
        let before = stored(fixed_day(), fixed_day(), Some(7));
        assert_eq!(
            validate(&with_deadline(fixed_day(), 7), today, Some(&before)),
            []
        );
    }

    #[test]
    fn moved_first_day_after_the_deadline() {
        let today = date!(2027 - 03 - 08);
        let before = stored(fixed_day(), fixed_day(), Some(7));
        let changed = with_deadline(date!(2027 - 03 - 21), 7)
            .checked(&no_zones(), today, Some(&before))
            .unwrap();
        assert_eq!(changed.last_day_to_answer(), Some(date!(2027 - 03 - 14)));
    }

    #[test]
    fn moving_the_deadline_into_the_past() {
        let today = date!(2027 - 03 - 08);
        let first_day = date!(2027 - 03 - 21);
        let before = stored(first_day, first_day, Some(7));
        assert_eq!(
            validate(&with_deadline(first_day, 14), today, Some(&before)),
            [GatheringRefusal::DeadlineInPast]
        );
    }

    #[test]
    fn removing_a_passed_deadline() {
        let today = date!(2027 - 03 - 08);
        let before = stored(fixed_day(), fixed_day(), Some(7));
        assert_eq!(
            validate(&input(fixed_day(), fixed_day()), today, Some(&before)),
            []
        );
    }

    #[test]
    fn a_new_gathering_announces_its_projects() {
        let known = ids(&[2, 5]);
        let planned =
            NewGathering::planned(in_projects(&[5, 2, 5]), &no_zones(), &known, fixed_day())
                .unwrap();
        assert_eq!(planned.projects(), known);
        assert_eq!(
            planned.created_as(GatheringId(4)),
            PlanningEvent::ProjectsOfGatheringChanged {
                gathering: GatheringId(4),
                joined: known,
                left: vec![],
                confirmation: None,
            }
        );
    }

    #[test]
    fn a_change_announces_joined_and_left_projects_with_the_confirmation() {
        let mut gathering = open_gathering(&[1, 2]);
        let proposal = GatheringProposal {
            join_confirmation: Some("abc".to_owned()),
            ..in_projects(&[3, 2])
        };
        assert_eq!(
            gathering.revise(proposal, &no_zones(), &ids(&[2, 3]), fixed_day()),
            Ok(vec![PlanningEvent::ProjectsOfGatheringChanged {
                gathering: GatheringId(4),
                joined: ids(&[3]),
                left: ids(&[1]),
                confirmation: Some("abc".to_owned()),
            }])
        );
        assert_eq!(gathering.projects(), ids(&[2, 3]));
    }

    #[test]
    fn a_change_is_announced_even_when_no_project_changed() {
        let mut gathering = open_gathering(&[2]);
        assert_eq!(
            gathering.revise(in_projects(&[2]), &no_zones(), &ids(&[2]), fixed_day()),
            Ok(vec![PlanningEvent::ProjectsOfGatheringChanged {
                gathering: GatheringId(4),
                joined: vec![],
                left: vec![],
                confirmation: None,
            }])
        );
    }

    fn known_berlin() -> KnownZones {
        let berlin = KnownZone {
            name: "Europe/Berlin".to_owned(),
            offset: offset!(+1),
        };
        KnownZones {
            start: Some(berlin.clone()),
            end: Some(berlin),
        }
    }

    fn at(hour: u8, zone: &str) -> ZonedTime {
        ZonedTime {
            time: Time::from_hms(hour, 0, 0).unwrap(),
            zone: zone.to_owned(),
        }
    }

    fn with_times(start: ZonedTime, end: ZonedTime) -> Gathering {
        let times = Times { start, end };
        let details = GatheringDetails {
            days: Days::restored(fixed_day(), fixed_day(), Some(times)),
            ..stored(fixed_day(), fixed_day(), None)
        };
        Gathering::restored(GatheringId(4), details, false, vec![])
    }

    fn from_ten_to_noon() -> GatheringProposal {
        let proposed = |time: ZonedTime| ProposedTime {
            time: time.time,
            zone: time.zone,
            offset: None,
        };
        GatheringProposal {
            start: Some(proposed(at(10, "Europe/Berlin"))),
            end: Some(proposed(at(12, "Europe/Berlin"))),
            ..in_projects(&[])
        }
    }

    fn announced_schedule(
        gathering: &mut Gathering,
        proposal: GatheringProposal,
    ) -> Option<(GatheringSchedule, bool)> {
        let events = gathering
            .revise(proposal, &known_berlin(), &[], fixed_day())
            .unwrap();
        events.into_iter().find_map(|event| match event {
            PlanningEvent::ScheduleOfGatheringChanged {
                before,
                notify_members,
                ..
            } => Some((before, notify_members)),
            _ => None,
        })
    }

    #[test]
    fn each_change_of_days_times_zones_or_places_announces_the_schedule_before() {
        let berlin = "Europe/Berlin";
        let tomorrow = fixed_day() + Duration::days(1);
        let mut later = from_ten_to_noon();
        later.first_day = tomorrow;
        later.last_day = tomorrow;
        let mut longer = from_ten_to_noon();
        longer.last_day = tomorrow;
        let mut elsewhere = from_ten_to_noon();
        elsewhere.places = vec!["Köln".to_owned()];
        for (start, end, proposal) in [
            (at(10, berlin), at(12, berlin), later),
            (at(10, berlin), at(12, berlin), longer),
            (at(10, berlin), at(12, berlin), elsewhere),
            (at(9, berlin), at(12, berlin), from_ten_to_noon()),
            (at(10, berlin), at(13, berlin), from_ten_to_noon()),
            (at(10, "Europe/Paris"), at(12, berlin), from_ten_to_noon()),
            (at(10, berlin), at(12, "Europe/Paris"), from_ten_to_noon()),
        ] {
            let mut gathering = with_times(start, end);
            let before = gathering.details().schedule();
            let announced = announced_schedule(&mut gathering, proposal);
            assert_eq!(announced, Some((before, false)));
        }
    }

    fn marked(days_probable: bool, places_probable: bool) -> GatheringProposal {
        GatheringProposal {
            places_probable,
            days_probable,
            ..in_projects(&[])
        }
    }

    #[test]
    fn each_mark_set_or_cleared_announces_the_schedule_before() {
        for (stored, saved) in [
            ((false, false), (true, false)),
            ((true, false), (false, false)),
            ((false, false), (false, true)),
            ((false, true), (false, false)),
        ] {
            let mut gathering = open_gathering(&[]);
            announced_schedule(&mut gathering, marked(stored.0, stored.1));
            let before = gathering.details().schedule();
            let announced = announced_schedule(&mut gathering, marked(saved.0, saved.1));
            assert_eq!(announced, Some((before, false)), "{stored:?} to {saved:?}");
        }
    }

    #[test]
    fn a_save_without_a_place_keeps_no_mark_of_the_places() {
        let mut gathering = open_gathering(&[]);
        let proposal = GatheringProposal {
            places: vec![],
            ..marked(true, true)
        };
        announced_schedule(&mut gathering, proposal);
        assert!(gathering.details().days_probable);
        assert!(!gathering.details().places_probable);
    }

    #[test]
    fn a_new_title_description_or_deadline_announces_no_changed_schedule() {
        let today = date!(2027 - 03 - 01);
        let proposal = GatheringProposal {
            title: "Concert".to_owned(),
            description: Some("Bring a stand".to_owned()),
            notify_members: Some(false),
            ..with_deadline(fixed_day(), 7)
        };
        let events = open_gathering(&[]).revise(proposal, &no_zones(), &[], today);
        assert_eq!(events.unwrap().len(), 1);
    }

    #[test]
    fn a_decision_for_a_mail_is_announced_when_an_earlier_try_stored_the_change() {
        let mut gathering = open_gathering(&[]);
        let before = gathering.details().schedule();
        let proposal = GatheringProposal {
            notify_members: Some(true),
            ..in_projects(&[])
        };
        assert_eq!(
            announced_schedule(&mut gathering, proposal),
            Some((before, true))
        );
    }

    #[test]
    fn a_cancelled_gathering_announces_no_changed_schedule() {
        let elsewhere = GatheringProposal {
            places: vec!["Köln".to_owned()],
            ..in_projects(&[])
        };
        for proposal in [elsewhere, marked(true, false), marked(false, true)] {
            assert_eq!(
                announced_schedule(&mut cancelled_gathering(&[]), proposal),
                None
            );
        }
    }

    #[test]
    fn the_projects_are_announced_before_the_schedule_with_its_decision() {
        let mut gathering = open_gathering(&[]);
        let before = gathering.details().schedule();
        let proposal = GatheringProposal {
            places: vec![],
            notify_members: Some(true),
            ..in_projects(&[2])
        };
        let events = gathering.revise(proposal, &no_zones(), &ids(&[2]), fixed_day());
        assert_eq!(
            events,
            Ok(vec![
                PlanningEvent::ProjectsOfGatheringChanged {
                    gathering: GatheringId(4),
                    joined: ids(&[2]),
                    left: vec![],
                    confirmation: None,
                },
                PlanningEvent::ScheduleOfGatheringChanged {
                    gathering: GatheringId(4),
                    before,
                    notify_members: true,
                },
            ])
        );
    }

    #[test]
    fn an_ended_gathering_refuses_every_change() {
        let mut gathering = open_gathering(&[]);
        let before = gathering.clone();
        let tomorrow = fixed_day() + Duration::days(1);
        let invalid = GatheringProposal {
            title: String::new(),
            ..in_projects(&[9])
        };
        assert_eq!(
            gathering.revise(invalid, &no_zones(), &[], tomorrow),
            Err(vec![GatheringRefusal::Ended])
        );
        assert_eq!(gathering, before);
    }

    #[test]
    fn a_cancelled_gathering_joins_no_project_and_may_leave_one() {
        let mut gathering = cancelled_gathering(&[1]);
        assert_eq!(
            gathering.revise(
                in_projects(&[1, 2]),
                &no_zones(),
                &ids(&[1, 2]),
                fixed_day()
            ),
            Err(vec![GatheringRefusal::JoinOfCancelled])
        );
        assert_eq!(gathering, cancelled_gathering(&[1]));
        assert!(
            gathering
                .revise(in_projects(&[]), &no_zones(), &[], fixed_day())
                .is_ok()
        );
        assert_eq!(gathering.projects(), []);
    }

    #[test]
    fn cancelling_an_open_gathering_announces_it() {
        let mut gathering = open_gathering(&[]);
        assert_eq!(
            gathering.cancel(fixed_day()),
            Ok(PlanningEvent::GatheringCancelled(GatheringId(4)))
        );
        assert!(gathering.is_cancelled());
        assert_eq!(
            gathering.cancel(fixed_day()),
            Err(GatheringRefusal::Cancelled)
        );
    }

    #[test]
    fn an_ended_gathering_cannot_be_cancelled() {
        let mut gathering = open_gathering(&[]);
        assert_eq!(
            gathering.cancel(fixed_day() + Duration::days(1)),
            Err(GatheringRefusal::Ended)
        );
        assert!(!gathering.is_cancelled());
    }

    #[test]
    fn a_deletion_says_whether_it_cancelled_the_gathering() {
        let deleted = |mut gathering: Gathering, today| {
            let event = gathering.delete(today);
            (event, gathering.is_cancelled())
        };
        let announced = |cancelled_by_deletion| PlanningEvent::GatheringAboutToBeDeleted {
            gathering: GatheringId(4),
            cancelled_by_deletion,
        };
        assert_eq!(
            deleted(open_gathering(&[]), fixed_day()),
            (announced(true), true)
        );
        assert_eq!(
            deleted(cancelled_gathering(&[]), fixed_day()),
            (announced(false), true)
        );
        assert_eq!(
            deleted(open_gathering(&[]), fixed_day() + Duration::days(1)),
            (announced(false), false)
        );
    }

    #[test]
    fn times_change_no_rule_that_counts_in_days() {
        let time = |hour| ZonedTime {
            time: Time::from_hms(hour, 0, 0).unwrap(),
            zone: "Asia/Tokyo".to_owned(),
        };
        let times = Times {
            start: time(20),
            end: time(21),
        };
        let without = stored(fixed_day(), fixed_day(), Some(7));
        let with = GatheringDetails {
            days: Days::restored(fixed_day(), fixed_day(), Some(times)),
            ..without.clone()
        };
        assert_eq!(with.last_day_to_answer(), without.last_day_to_answer());
        for days in -1..=1 {
            let today = fixed_day() + Duration::days(days);
            assert_eq!(with.days.have_begun(today), without.days.have_begun(today));
            assert_eq!(with.days.have_ended(today), without.days.have_ended(today));
        }
    }

    #[test]
    fn a_refused_time_stands_between_the_days_and_the_deadline() {
        let proposal = GatheringProposal {
            start: Some(ProposedTime {
                time: Time::MIDNIGHT,
                zone: "Europe/Berlin".to_owned(),
                offset: None,
            }),
            response_deadline_days: Some(0),
            ..input(fixed_day(), fixed_day() - Duration::days(1))
        };
        assert_eq!(
            validate(&proposal, fixed_day(), None),
            [
                GatheringRefusal::LastDayBeforeFirstDay,
                GatheringRefusal::TimeRequired(Edge::End),
                GatheringRefusal::DeadlineShorterThanOneDay,
            ]
        );
    }
}
