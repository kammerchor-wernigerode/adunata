use access_domain::{InactiveMember, LastOrganizer, MemberId, OrganizerRole};
use use_case::{Failure, Transactions, finish};

use crate::{
    Members, Organizer, RoleRepository, SessionRepository, SignInLinkRepository, WaitingSignInMail,
    take_role_in, withdraw_sign_in_mail_in,
};

pub async fn organizers<T, S>(
    transactions: &T,
    store: &S,
    _: &Organizer,
) -> Result<Vec<MemberId>, Failure>
where
    T: Transactions,
    S: RoleRepository<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let holders = store.holders(&mut *transaction).await?;
    transactions.commit(transaction).await?;
    Ok(holders)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GrantRefusal {
    FormerOrganizer,
    UnknownMember,
    InactiveMember,
}

impl From<InactiveMember> for GrantRefusal {
    fn from(_: InactiveMember) -> Self {
        Self::InactiveMember
    }
}

pub async fn grant_role<T, S, M>(
    transactions: &T,
    store: &S,
    members: &M,
    organizer: &Organizer,
    member: MemberId,
) -> Result<Result<(), GrantRefusal>, Failure>
where
    T: Transactions,
    S: RoleRepository<T::Connection>,
    M: Members<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let person = members.hold_person(&mut *transaction, member).await?;
    let acting = organizer.person().id;
    if !store.hold_role(&mut *transaction, acting).await? {
        return Ok(Err(GrantRefusal::FormerOrganizer));
    }
    let granted = person
        .ok_or(GrantRefusal::UnknownMember)
        .and_then(|person| Ok(OrganizerRole::granted_to(person.id, person.active)?));
    let role = match granted {
        Ok(role) => role,
        Err(refusal) => return Ok(Err(refusal)),
    };
    store.store_role(&mut *transaction, &role).await?;
    transactions.commit(transaction).await?;
    Ok(Ok(()))
}

pub async fn revoke_role<T, S, M, D>(
    transactions: &T,
    store: &S,
    members: &M,
    mails: &D,
    _: &Organizer,
    member: MemberId,
) -> Result<Result<(), LastOrganizer>, Failure>
where
    T: Transactions,
    S: RoleRepository<T::Connection>
        + SignInLinkRepository<T::Connection>
        + SessionRepository<T::Connection>,
    M: Members<T::Connection>,
    D: WaitingSignInMail<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let outcome = take_role_in(store, members, &mut *transaction, member).await?;
    if outcome.is_ok() {
        withdraw_sign_in_mail_in(mails, &mut *transaction, member).await?;
    }
    finish(transactions, transaction, outcome).await
}

#[cfg(test)]
mod tests {
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::check_session;
    use crate::testing::Ports;

    fn signed_in() -> Organizer {
        let ports = Ports::with_organizer(1).with_session(1, "session");
        run(check_session(
            &ports, &ports, &ports, &ports, &ports, "session",
        ))
        .unwrap()
        .unwrap()
    }

    fn grant(ports: &Ports, member: i64) -> Result<Result<(), GrantRefusal>, Failure> {
        run(grant_role(
            ports,
            ports,
            ports,
            &signed_in(),
            MemberId(member),
        ))
    }

    fn revoke(ports: &Ports, member: i64) -> Result<Result<(), LastOrganizer>, Failure> {
        run(revoke_role(
            ports,
            ports,
            ports,
            ports,
            &signed_in(),
            MemberId(member),
        ))
    }

    #[test]
    fn a_grant_is_safe_to_repeat() {
        let ports = Ports::with_organizer(1).with_member(4, true);
        for _ in 0..2 {
            assert_eq!(grant(&ports, 4).unwrap(), Ok(()));
        }
        let holders = run(organizers(&ports, &ports, &signed_in())).unwrap();
        assert_eq!(holders, [MemberId(1), MemberId(4)]);
    }

    #[test]
    fn an_unknown_and_an_inactive_member_get_no_role() {
        let ports = Ports::with_organizer(1).with_member(4, false);
        assert_eq!(grant(&ports, 99).unwrap(), Err(GrantRefusal::UnknownMember));
        assert_eq!(grant(&ports, 4).unwrap(), Err(GrantRefusal::InactiveMember));
        let steps = ["hold 99", "hold role of 1", "hold 4", "hold role of 1"];
        assert_eq!(ports.journal(), Journal::of(&steps));
    }

    #[test]
    fn a_former_organizer_grants_no_role_whatever_the_state_of_the_member() {
        let ports = Ports::default()
            .with_member(1, true)
            .with_member(4, true)
            .with_member(5, false);
        for member in [1, 4, 5, 99] {
            let refused = grant(&ports, member).unwrap();
            assert_eq!(refused, Err(GrantRefusal::FormerOrganizer), "{member}");
        }
        assert_eq!(ports.holders(), [0; 0]);
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_revocation_takes_sessions_and_unused_links_and_is_safe_to_repeat() {
        let ports = Ports::with_organizer(1)
            .with_member(4, true)
            .with_role(4)
            .with_session(4, "session")
            .with_link(4, "link");
        for _ in 0..2 {
            assert_eq!(revoke(&ports, 4).unwrap(), Ok(()));
        }
        assert_eq!(ports.holders(), [1]);
        assert_eq!((ports.sessions_of(4), ports.links_of(4)), (0, 0));
    }

    #[test]
    fn the_last_active_organizer_keeps_the_role() {
        let ports = Ports::with_organizer(1);
        assert_eq!(revoke(&ports, 1).unwrap(), Err(LastOrganizer));
        assert_eq!(ports.holders(), [1]);
        assert!(!ports.journal().holds("withdraw sign-in mail of 1"));
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_revocation_locks_mail_after_every_other_row() {
        let ports = Ports::with_organizer(1).with_member(4, true).with_role(4);
        assert_eq!(revoke(&ports, 4).unwrap(), Ok(()));
        let steps = [
            "lock holders",
            "delete role of 4",
            "delete unused links of 4",
            "delete sessions of 4",
            "withdraw sign-in mail of 4",
            "commit",
        ];
        assert_eq!(ports.journal(), Journal::of(&steps));
    }

    #[test]
    fn a_revocation_that_fails_at_any_step_commits_nothing() {
        let steps = [
            "lock holders",
            "delete role of 4",
            "delete unused links of 4",
            "delete sessions of 4",
            "withdraw sign-in mail of 4",
        ];
        for step in steps {
            let ports = Ports::with_organizer(1)
                .with_member(4, true)
                .with_role(4)
                .failing_at(step);
            assert!(revoke(&ports, 4).is_err(), "{step}");
            assert!(!ports.journal().holds("commit"), "{step}");
        }
    }
}
