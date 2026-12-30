use std::collections::BTreeSet;

use kernel::MemberId;
use time::{Date, Time};

use crate::{InvitationId, InvitationStatus, Standing, cancellation_recipients};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HeardTime {
    pub time: Time,
    pub zone: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HeardTimes {
    pub start: HeardTime,
    pub end: HeardTime,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HeardSchedule {
    pub first_day: Date,
    pub last_day: Date,
    pub times: Option<HeardTimes>,
    pub days_probable: bool,
    pub places: Vec<String>,
    pub places_probable: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ChangedParts {
    Date,
    Places,
    DateAndPlaces,
}

impl ChangedParts {
    #[must_use]
    pub fn hold_the_date(self) -> bool {
        self != Self::Places
    }

    #[must_use]
    pub fn hold_the_places(self) -> bool {
        self != Self::Date
    }
}

impl HeardSchedule {
    #[must_use]
    pub fn changed_parts(&self, current: &Self) -> Option<ChangedParts> {
        let date = |schedule: &Self| {
            (
                schedule.first_day,
                schedule.last_day,
                schedule.times.clone(),
                schedule.days_probable,
            )
        };
        let places = |schedule: &Self| (schedule.places.clone(), schedule.places_probable);
        match (date(self) != date(current), places(self) != places(current)) {
            (true, true) => Some(ChangedParts::DateAndPlaces),
            (true, false) => Some(ChangedParts::Date),
            (false, true) => Some(ChangedParts::Places),
            (false, false) => None,
        }
    }
}

#[must_use]
pub fn members_who_heard(standings: &[Standing], named: &[MemberId]) -> BTreeSet<MemberId> {
    let notified = standings.iter().filter(|standing| standing.notified);
    let notified = notified.map(|standing| standing.member);
    notified.chain(named.iter().copied()).collect()
}

#[must_use]
pub fn change_recipients(
    standings: &[Standing],
    named: &[MemberId],
    declined_when_asked: &[MemberId],
) -> Vec<(MemberId, Option<InvitationId>)> {
    let declined = |member: MemberId| {
        let own = standings.iter().find(|standing| standing.member == member);
        match own.map(Standing::status) {
            None | Some(InvitationStatus::Pending) => declined_when_asked.contains(&member),
            Some(status) => status == InvitationStatus::Declined,
        }
    };
    let mut recipients = cancellation_recipients(standings, named);
    recipients.retain(|(member, _)| !declined(*member));
    recipients
}

#[cfg(test)]
mod tests {
    use time::macros::{date, time};

    use super::*;
    use crate::TakenOut;
    use crate::testing::{accepted, answered, declined, members, notified, placed, taken_out};

    fn schedule() -> HeardSchedule {
        let at = |time: Time| HeardTime {
            time,
            zone: "Europe/Berlin".to_owned(),
        };
        HeardSchedule {
            first_day: date!(2027 - 03 - 12),
            last_day: date!(2027 - 03 - 14),
            times: Some(HeardTimes {
                start: at(time!(18:00)),
                end: at(time!(13:00)),
            }),
            days_probable: false,
            places: vec!["Gemeindehaus".to_owned()],
            places_probable: false,
        }
    }

    #[test]
    fn the_changed_parts_are_the_date_the_places_or_both() {
        let current = schedule();
        let mut other_zone = schedule();
        other_zone.times.as_mut().unwrap().end.zone = "Europe/Lisbon".to_owned();
        let other_place = HeardSchedule {
            places: vec![],
            ..schedule()
        };
        let other_day_and_place = HeardSchedule {
            first_day: date!(2027 - 03 - 11),
            ..other_place.clone()
        };
        let marked_days = HeardSchedule {
            days_probable: true,
            ..schedule()
        };
        let marked_places = HeardSchedule {
            places_probable: true,
            ..schedule()
        };
        for (heard, changed) in [
            (schedule(), None),
            (other_zone, Some(ChangedParts::Date)),
            (other_place, Some(ChangedParts::Places)),
            (other_day_and_place, Some(ChangedParts::DateAndPlaces)),
            (marked_days, Some(ChangedParts::Date)),
            (marked_places, Some(ChangedParts::Places)),
        ] {
            assert_eq!(heard.changed_parts(&current), changed);
        }
    }

    #[test]
    fn a_change_reaches_the_notified_and_the_named_but_no_member_who_declined() {
        let standings = [
            answered(1, 1, accepted()),
            answered(1, 2, declined(None)),
            placed(1, 3),
            notified(1, 5),
        ]
        .map(|invitation| invitation.standing());
        let named = members(&[2, 4]);
        assert_eq!(
            change_recipients(&standings, &named, &[]),
            [
                (MemberId(1), Some(InvitationId(101))),
                (MemberId(4), None),
                (MemberId(5), Some(InvitationId(105))),
            ]
        );
    }

    #[test]
    fn a_named_member_who_is_not_notified_is_reached_without_the_invitation() {
        let standings = [placed(1, 3).standing()];
        assert_eq!(
            change_recipients(&standings, &members(&[3]), &[]),
            [(MemberId(3), None)]
        );
    }

    #[test]
    fn a_member_who_declined_or_is_taken_out_heard_of_the_gathering_too() {
        let standings = [
            answered(1, 1, declined(None)),
            taken_out(1, 2, TakenOut::WithLineUp),
            placed(1, 3),
        ]
        .map(|invitation| invitation.standing());
        let heard = members_who_heard(&standings, &members(&[4]));
        assert_eq!(heard, BTreeSet::from([1, 2, 4].map(MemberId)));
    }

    #[test]
    fn a_member_taken_out_by_hand_or_with_a_line_up_is_not_reached() {
        let standings = [
            taken_out(1, 3, TakenOut::ByHand),
            taken_out(1, 4, TakenOut::WithLineUp),
        ]
        .map(|invitation| invitation.standing());
        assert_eq!(change_recipients(&standings, &members(&[3, 4]), &[]), []);
    }

    #[test]
    fn a_decline_of_an_asked_member_counts_until_an_invitation_holds_an_answer() {
        let standings = [answered(1, 3, accepted()).standing()];
        let named = members(&[3, 4]);
        assert_eq!(
            change_recipients(&standings, &named, &named),
            [(MemberId(3), Some(InvitationId(103)))]
        );
    }
}
