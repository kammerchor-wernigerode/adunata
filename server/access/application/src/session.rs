use access_domain::MemberId;
use use_case::{Failure, Transactions};

use crate::{Clock, Members, Person, RoleRepository, Secrets, SessionRepository};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Organizer {
    person: Person,
}

impl Organizer {
    #[must_use]
    pub fn person(&self) -> &Person {
        &self.person
    }

    fn if_active(person: Option<Person>) -> Option<Self> {
        person
            .filter(|person| person.active)
            .map(|person| Self { person })
    }
}

pub(crate) async fn active_organizer<C, S, M>(
    store: &S,
    members: &M,
    connection: &mut C,
    member: MemberId,
) -> Result<Option<Organizer>, Failure>
where
    C: Send,
    S: RoleRepository<C>,
    M: Members<C>,
{
    if !store.holds_role(connection, member).await? {
        return Ok(None);
    }
    Ok(Organizer::if_active(
        members.person(connection, member).await?,
    ))
}

pub async fn check_session<T, S, M>(
    transactions: &T,
    store: &S,
    members: &M,
    secrets: &impl Secrets,
    clock: &impl Clock,
    secret: &str,
) -> Result<Option<Organizer>, Failure>
where
    T: Transactions,
    S: SessionRepository<T::Connection>,
    M: Members<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let found = store
        .session_and_role(&mut *transaction, &secrets.hash(secret))
        .await?;
    let organizer = match found {
        Some((session, true)) if session.counts(clock.now()) => {
            Organizer::if_active(members.person(&mut *transaction, session.member()).await?)
        }
        _ => None,
    };
    transactions.commit(transaction).await?;
    Ok(organizer)
}

pub async fn sign_out<T, S>(
    transactions: &T,
    store: &S,
    secrets: &impl Secrets,
    secret: &str,
) -> Result<(), Failure>
where
    T: Transactions,
    S: SessionRepository<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    store
        .delete_session(&mut *transaction, &secrets.hash(secret))
        .await?;
    transactions.commit(transaction).await
}

#[cfg(test)]
mod tests {
    use use_case::testing::run;

    use super::*;
    use crate::testing::{DAY, Ports, right_before};

    fn check(ports: &Ports) -> Option<Organizer> {
        run(check_session(ports, ports, ports, ports, ports, "session")).unwrap()
    }

    #[test]
    fn a_session_counts_until_its_end() {
        let ports = Ports::with_organizer(4).with_session(4, "session");
        let organizer = check(&ports).expect("the session must count");
        assert_eq!(organizer.person().id, MemberId(4));
        assert!(check(&ports.later(right_before(DAY * 14))).is_some());
    }

    #[test]
    fn an_ended_session_is_refused() {
        let ports = Ports::with_organizer(4).with_session(4, "session");
        assert_eq!(check(&ports.later(DAY * 14)), None);
    }

    #[test]
    fn a_session_of_an_inactive_member_is_refused() {
        let ports = Ports::default()
            .with_member(4, false)
            .with_role(4)
            .with_session(4, "session");
        assert_eq!(check(&ports), None);
    }

    #[test]
    fn a_session_of_a_member_without_the_role_is_refused() {
        let ports = Ports::default()
            .with_member(4, true)
            .with_session(4, "session");
        assert_eq!(check(&ports), None);
    }

    #[test]
    fn a_session_that_was_signed_out_is_refused() {
        let ports = Ports::with_organizer(4).with_session(4, "session");
        run(sign_out(&ports, &ports, &ports, "session")).unwrap();
        assert_eq!(check(&ports), None);
    }
}
