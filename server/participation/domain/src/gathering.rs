use kernel::{GatheringId, ProjectId};
use time::Date;

use crate::{Response, ResponseStatus};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase {
    Open,
    DeadlinePassed,
    Begun,
    Ended,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Closed {
    Cancelled,
    NotCancelled,
    Ended,
    Begun,
    DeadlinePassed,
    InProject,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Gathering {
    pub id: GatheringId,
    pub first_day: Date,
    pub last_day: Date,
    pub cancelled: bool,
    pub phase: Phase,
    pub projects: Vec<ProjectId>,
}

impl Gathering {
    #[must_use]
    pub fn has_ended(&self) -> bool {
        self.phase == Phase::Ended
    }

    #[must_use]
    pub fn takes_members(&self) -> bool {
        !self.cancelled && !self.has_ended()
    }

    #[must_use]
    pub fn takes_responses(&self) -> bool {
        !self.cancelled && self.phase == Phase::Open
    }

    #[must_use]
    pub fn lies_in(&self, project: ProjectId) -> bool {
        self.projects.contains(&project)
    }

    pub fn check_open(&self) -> Result<(), Closed> {
        if self.cancelled {
            Err(Closed::Cancelled)
        } else if self.has_ended() {
            Err(Closed::Ended)
        } else {
            Ok(())
        }
    }

    pub fn check_cancellation_mail(&self) -> Result<(), Closed> {
        if self.has_ended() {
            Err(Closed::Ended)
        } else if self.cancelled {
            Ok(())
        } else {
            Err(Closed::NotCancelled)
        }
    }

    pub fn check_plain_invitation(&self) -> Result<(), Closed> {
        self.check_open()?;
        if self.projects.is_empty() {
            Ok(())
        } else {
            Err(Closed::InProject)
        }
    }

    pub fn check_reminder(&self) -> Result<(), Closed> {
        self.check_open()?;
        match self.phase {
            Phase::Begun | Phase::Ended => Err(Closed::Begun),
            Phase::DeadlinePassed => Err(Closed::DeadlinePassed),
            Phase::Open => Ok(()),
        }
    }

    #[must_use]
    pub fn reminds_inactive_members(&self) -> bool {
        self.projects.is_empty()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LinkState {
    Open,
    DeadlinePassed,
    Begun,
    Ended,
    TakenOut,
    Cancelled,
}

impl LinkState {
    #[must_use]
    pub fn of(gathering: &Gathering, taken_out: bool) -> Self {
        if gathering.cancelled {
            return Self::Cancelled;
        }
        if taken_out {
            return Self::TakenOut;
        }
        match gathering.phase {
            Phase::Open => Self::Open,
            Phase::DeadlinePassed => Self::DeadlinePassed,
            Phase::Begun => Self::Begun,
            Phase::Ended => Self::Ended,
        }
    }

    pub fn check_answer(self, status: ResponseStatus, late_decline: bool) -> Result<(), Self> {
        match self {
            Self::Open => Ok(()),
            Self::DeadlinePassed if late_decline && status == ResponseStatus::Declined => Ok(()),
            closed => Err(closed),
        }
    }

    #[must_use]
    pub fn shows_attendees(self) -> bool {
        matches!(self, Self::Open | Self::DeadlinePassed | Self::Begun)
    }
}

#[must_use]
pub fn offers_calendar(
    gathering: &Gathering,
    taken_out: bool,
    response: Option<&Response>,
) -> bool {
    !gathering.has_ended()
        && !taken_out
        && response.is_some_and(|response| response.status() != ResponseStatus::Declined)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testing::{accepted, declined, gathering};

    fn in_phase(phase: Phase) -> Gathering {
        Gathering {
            phase,
            ..gathering(1, &[])
        }
    }

    fn cancelled(phase: Phase) -> Gathering {
        Gathering {
            cancelled: true,
            ..in_phase(phase)
        }
    }

    #[test]
    fn states_of_a_link_take_precedence_in_the_order_of_the_spec() {
        for (gathering, taken_out, state) in [
            (cancelled(Phase::Ended), true, LinkState::Cancelled),
            (in_phase(Phase::Ended), true, LinkState::TakenOut),
            (in_phase(Phase::Ended), false, LinkState::Ended),
            (in_phase(Phase::Begun), false, LinkState::Begun),
            (
                in_phase(Phase::DeadlinePassed),
                false,
                LinkState::DeadlinePassed,
            ),
            (in_phase(Phase::Open), false, LinkState::Open),
        ] {
            assert_eq!(LinkState::of(&gathering, taken_out), state);
        }
    }

    #[test]
    fn after_the_deadline_only_a_decline_passes_and_only_where_it_is_allowed() {
        let late = LinkState::DeadlinePassed;
        assert_eq!(late.check_answer(ResponseStatus::Declined, true), Ok(()));
        for (status, late_decline) in [
            (ResponseStatus::Declined, false),
            (ResponseStatus::Accepted, true),
            (ResponseStatus::Tentative, true),
        ] {
            assert_eq!(late.check_answer(status, late_decline), Err(late));
        }
        for closed in [
            LinkState::Begun,
            LinkState::Ended,
            LinkState::Cancelled,
            LinkState::TakenOut,
        ] {
            let answer = closed.check_answer(ResponseStatus::Declined, true);
            assert_eq!(answer, Err(closed));
        }
    }

    #[test]
    fn a_reminder_names_the_first_reason_that_closes_the_gathering() {
        for (gathering, checked) in [
            (cancelled(Phase::Ended), Err(Closed::Cancelled)),
            (in_phase(Phase::Ended), Err(Closed::Ended)),
            (in_phase(Phase::Begun), Err(Closed::Begun)),
            (in_phase(Phase::DeadlinePassed), Err(Closed::DeadlinePassed)),
            (in_phase(Phase::Open), Ok(())),
        ] {
            assert_eq!(gathering.check_reminder(), checked);
        }
    }

    #[test]
    fn a_cancellation_mail_goes_out_only_for_a_cancelled_gathering_until_its_end() {
        for (gathering, checked) in [
            (in_phase(Phase::Open), Err(Closed::NotCancelled)),
            (in_phase(Phase::Begun), Err(Closed::NotCancelled)),
            (in_phase(Phase::Ended), Err(Closed::Ended)),
            (cancelled(Phase::Open), Ok(())),
            (cancelled(Phase::Begun), Ok(())),
            (cancelled(Phase::Ended), Err(Closed::Ended)),
        ] {
            assert_eq!(gathering.check_cancellation_mail(), checked);
        }
    }

    #[test]
    fn an_invitation_goes_out_until_the_end_but_never_plainly_in_a_project() {
        assert_eq!(in_phase(Phase::Begun).check_plain_invitation(), Ok(()));
        let in_project = gathering(1, &[7]);
        assert_eq!(in_project.check_open(), Ok(()));
        assert_eq!(in_project.check_plain_invitation(), Err(Closed::InProject));
    }

    #[test]
    fn the_calendar_file_is_for_those_who_come_also_when_cancelled() {
        let comes = accepted();
        assert!(offers_calendar(
            &cancelled(Phase::Open),
            false,
            Some(&comes)
        ));
        assert!(!offers_calendar(&in_phase(Phase::Open), true, Some(&comes)));
        assert!(!offers_calendar(
            &in_phase(Phase::Ended),
            false,
            Some(&comes)
        ));
        let declines = declined(None);
        assert!(!offers_calendar(
            &in_phase(Phase::Open),
            false,
            Some(&declines)
        ));
        assert!(!offers_calendar(&in_phase(Phase::Open), false, None));
    }
}
