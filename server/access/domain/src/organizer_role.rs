use kernel::MemberId;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct InactiveMember;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct LastOrganizer;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct OrganizerRole {
    member: MemberId,
}

impl OrganizerRole {
    pub fn granted_to(member: MemberId, active: bool) -> Result<Self, InactiveMember> {
        if active {
            Ok(Self { member })
        } else {
            Err(InactiveMember)
        }
    }

    #[must_use]
    pub fn member(&self) -> MemberId {
        self.member
    }
}

pub fn may_lose_role(
    holder_active: bool,
    another_holder_active: bool,
) -> Result<(), LastOrganizer> {
    if holder_active && !another_holder_active {
        Err(LastOrganizer)
    } else {
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_inactive_member_gets_no_role() {
        assert_eq!(
            OrganizerRole::granted_to(MemberId(4), false),
            Err(InactiveMember)
        );
        assert_eq!(
            OrganizerRole::granted_to(MemberId(4), true).map(|role| role.member()),
            Ok(MemberId(4))
        );
    }

    #[test]
    fn the_last_active_organizer_keeps_the_role_also_beside_inactive_holders() {
        assert_eq!(may_lose_role(true, false), Err(LastOrganizer));
        assert_eq!(may_lose_role(true, true), Ok(()));
    }

    #[test]
    fn an_inactive_holder_may_always_lose_the_role() {
        assert_eq!(may_lose_role(false, false), Ok(()));
    }
}
