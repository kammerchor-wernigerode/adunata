use access_domain::{LastOrganizer, MemberId, may_lose_role};
use use_case::Failure;

use crate::{Members, RoleRepository, SessionRepository, SignInLinkRepository, WaitingSignInMail};

pub async fn take_role_in<C, S, M>(
    store: &S,
    members: &M,
    connection: &mut C,
    member: MemberId,
) -> Result<Result<(), LastOrganizer>, Failure>
where
    C: Send,
    S: RoleRepository<C> + SignInLinkRepository<C> + SessionRepository<C>,
    M: Members<C>,
{
    if !store.holds_role(connection, member).await? {
        return Ok(Ok(()));
    }
    let active = members
        .person(connection, member)
        .await?
        .is_some_and(|person| person.active);
    if active {
        let others: Vec<MemberId> = store
            .lock_holders(connection)
            .await?
            .into_iter()
            .filter(|holder| *holder != member)
            .collect();
        let another_active = !members.active_among(connection, &others).await?.is_empty();
        if let Err(last) = may_lose_role(active, another_active) {
            return Ok(Err(last));
        }
    }
    store.delete_role(connection, member).await?;
    store.delete_unused_links_of(connection, member).await?;
    store.delete_sessions_of(connection, member).await?;
    Ok(Ok(()))
}

pub async fn forget_member_in<C, S, M>(
    store: &S,
    members: &M,
    connection: &mut C,
    member: MemberId,
) -> Result<Result<(), LastOrganizer>, Failure>
where
    C: Send,
    S: RoleRepository<C> + SignInLinkRepository<C> + SessionRepository<C>,
    M: Members<C>,
{
    if let Err(last) = take_role_in(store, members, connection, member).await? {
        return Ok(Err(last));
    }
    store.delete_links_of(connection, member).await?;
    store.delete_sessions_of(connection, member).await?;
    Ok(Ok(()))
}

pub async fn withdraw_sign_in_mail_in<C: Send>(
    mails: &impl WaitingSignInMail<C>,
    connection: &mut C,
    member: MemberId,
) -> Result<(), Failure> {
    mails.withdraw(connection, member).await
}

#[cfg(test)]
mod tests {
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::Ports;

    fn two_organizers() -> Ports {
        Ports::with_organizer(4)
            .with_member(5, true)
            .with_role(5)
            .with_link(4, "unused")
            .with_used_link(4, "used")
            .with_session(4, "session")
            .with_session(5, "other session")
    }

    #[test]
    fn a_deactivation_takes_role_sessions_and_unused_links() {
        let ports = two_organizers();
        let taken = run(take_role_in(
            &ports,
            &ports,
            &mut *ports.transaction(),
            MemberId(4),
        ));
        assert_eq!(taken.unwrap(), Ok(()));
        assert_eq!(ports.holders(), [5]);
        assert_eq!((ports.sessions_of(4), ports.sessions_of(5)), (0, 1));
        assert_eq!(ports.links_of(4), 1);
    }

    #[test]
    fn a_deletion_takes_role_sessions_and_every_link() {
        let ports = two_organizers();
        let forgotten = run(forget_member_in(
            &ports,
            &ports,
            &mut *ports.transaction(),
            MemberId(4),
        ));
        assert_eq!(forgotten.unwrap(), Ok(()));
        assert_eq!(ports.holders(), [5]);
        assert_eq!((ports.sessions_of(4), ports.links_of(4)), (0, 0));
    }

    #[test]
    fn a_deletion_takes_what_is_left_of_a_member_without_the_role() {
        let ports = Ports::with_organizer(5)
            .with_member(4, false)
            .with_used_link(4, "used");
        let forgotten = run(forget_member_in(
            &ports,
            &ports,
            &mut *ports.transaction(),
            MemberId(4),
        ));
        assert_eq!(forgotten.unwrap(), Ok(()));
        assert_eq!(ports.links_of(4), 0);
    }

    #[test]
    fn the_last_active_organizer_leaves_neither_by_deactivation_nor_by_deletion() {
        let ports = Ports::with_organizer(4)
            .with_member(5, false)
            .with_role(5)
            .with_session(4, "session");
        let taken = run(take_role_in(
            &ports,
            &ports,
            &mut *ports.transaction(),
            MemberId(4),
        ));
        assert_eq!(taken.unwrap(), Err(LastOrganizer));
        let forgotten = run(forget_member_in(
            &ports,
            &ports,
            &mut *ports.transaction(),
            MemberId(4),
        ));
        assert_eq!(forgotten.unwrap(), Err(LastOrganizer));
        assert_eq!(
            ports.journal(),
            Journal::of(&["lock holders", "lock holders"])
        );
    }
}
