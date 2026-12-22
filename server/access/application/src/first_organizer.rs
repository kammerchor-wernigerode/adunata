use access_domain::{MemberId, OrganizerRole};
use use_case::{Failure, Transactions, finish};

use crate::{Applicant, Members, NotAdmitted, Person, RoleRepository};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FirstOrganizer {
    Created,
    AlreadyPresent,
    NobodyCanSignIn,
}

pub async fn ensure_first_organizer<T, S, M>(
    transactions: &T,
    store: &S,
    members: &M,
    first: Option<&Applicant>,
) -> Result<Result<FirstOrganizer, NotAdmitted>, Failure>
where
    T: Transactions,
    S: RoleRepository<T::Connection>,
    M: Members<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    if oldest_active_organizer(store, members, &mut *transaction)
        .await?
        .is_some()
    {
        return Ok(Ok(FirstOrganizer::AlreadyPresent));
    }
    let Some(first) = first else {
        return Ok(Ok(FirstOrganizer::NobodyCanSignIn));
    };
    let outcome = admit_as_organizer(store, members, &mut *transaction, first)
        .await?
        .map(|_| FirstOrganizer::Created);
    finish(transactions, transaction, outcome).await
}

pub async fn make_organizer<T, S, M>(
    transactions: &T,
    store: &S,
    members: &M,
    applicant: &Applicant,
) -> Result<Result<Person, NotAdmitted>, Failure>
where
    T: Transactions,
    S: RoleRepository<T::Connection>,
    M: Members<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let outcome = admit_as_organizer(store, members, &mut *transaction, applicant).await?;
    finish(transactions, transaction, outcome).await
}

pub(crate) async fn oldest_active_organizer<C, S, M>(
    store: &S,
    members: &M,
    connection: &mut C,
) -> Result<Option<MemberId>, Failure>
where
    C: Send,
    S: RoleRepository<C>,
    M: Members<C>,
{
    let holders = store.holders(connection).await?;
    Ok(members
        .active_among(connection, &holders)
        .await?
        .into_iter()
        .min())
}

async fn admit_as_organizer<C, S, M>(
    store: &S,
    members: &M,
    connection: &mut C,
    applicant: &Applicant,
) -> Result<Result<Person, NotAdmitted>, Failure>
where
    C: Send,
    S: RoleRepository<C>,
    M: Members<C>,
{
    let person = match members.admit(connection, applicant).await? {
        Ok(person) => person,
        Err(refused) => return Ok(Err(refused)),
    };
    let Ok(role) = OrganizerRole::granted_to(person.id, person.active) else {
        return Ok(Err(NotAdmitted("the member is not active".to_owned())));
    };
    store.store_role(connection, &role).await?;
    Ok(Ok(person))
}

#[cfg(test)]
mod tests {
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, address_of, applicant};

    fn ensure(ports: &Ports, first: Option<&Applicant>) -> Result<FirstOrganizer, NotAdmitted> {
        run(ensure_first_organizer(ports, ports, ports, first)).unwrap()
    }

    #[test]
    fn an_instance_without_an_active_organizer_gets_the_first_one() {
        let ports = Ports::default().with_member(4, false).with_role(4);
        assert_eq!(
            ensure(&ports, Some(&applicant("new@example.org"))),
            Ok(FirstOrganizer::Created)
        );
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "insert new@example.org as 100",
                "store role of 100",
                "commit"
            ])
        );
    }

    #[test]
    fn an_active_organizer_keeps_the_first_one_away() {
        let ports = Ports::with_organizer(4);
        assert_eq!(
            ensure(&ports, Some(&applicant("new@example.org"))),
            Ok(FirstOrganizer::AlreadyPresent)
        );
        assert_eq!(ports.journal(), Journal::default());
    }

    #[test]
    fn without_a_first_organizer_nobody_can_sign_in() {
        let ports = Ports::default();
        assert_eq!(ensure(&ports, None), Ok(FirstOrganizer::NobodyCanSignIn));
        assert_eq!(ports.journal(), Journal::default());
    }

    #[test]
    fn an_existing_member_becomes_an_organizer_without_a_second_member() {
        let ports = Ports::default().with_member(4, false);
        let person = run(make_organizer(
            &ports,
            &ports,
            &ports,
            &applicant(&address_of(4)),
        ))
        .unwrap()
        .unwrap();
        assert_eq!(person.id, MemberId(4));
        assert_eq!(
            ports.journal(),
            Journal::of(&["reactivate 4", "store role of 4", "commit"])
        );
    }

    #[test]
    fn a_person_whom_roster_refuses_gets_no_role() {
        let ports = Ports::default();
        let refused = run(make_organizer(
            &ports,
            &ports,
            &ports,
            &applicant("no address"),
        ));
        assert_eq!(
            refused.unwrap(),
            Err(NotAdmitted("invalid mail".to_owned()))
        );
        assert_eq!(ports.journal(), Journal::default());
    }
}
