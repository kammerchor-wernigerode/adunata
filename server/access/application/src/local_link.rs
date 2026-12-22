use access_domain::SignInLink;
use use_case::{Failure, Transactions};

use crate::first_organizer::oldest_active_organizer;
use crate::{Clock, Members, RoleRepository, Secrets, SignInLinkRepository};

pub async fn create_local_link<T, S, M>(
    transactions: &T,
    store: &S,
    members: &M,
    secrets: &impl Secrets,
    clock: &impl Clock,
) -> Result<Option<String>, Failure>
where
    T: Transactions,
    S: RoleRepository<T::Connection> + SignInLinkRepository<T::Connection>,
    M: Members<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let Some(organizer) = oldest_active_organizer(store, members, &mut *transaction).await? else {
        return Ok(None);
    };
    let secret = secrets.create()?;
    store
        .insert_link(
            &mut *transaction,
            &SignInLink::issued(organizer, secret.hash, clock.now()),
        )
        .await?;
    transactions.commit(transaction).await?;
    Ok(Some(secret.text))
}

#[cfg(test)]
mod tests {
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::Ports;

    fn create(ports: &Ports) -> Option<String> {
        run(create_local_link(ports, ports, ports, ports, ports)).unwrap()
    }

    #[test]
    fn the_oldest_active_organizer_gets_the_link_without_a_mail() {
        let ports = Ports::with_organizer(6)
            .with_member(5, true)
            .with_role(5)
            .with_member(4, false)
            .with_role(4);
        assert_eq!(create(&ports).as_deref(), Some("secret-1"));
        assert_eq!(
            ports.journal(),
            Journal::of(&["insert link of 5", "commit"])
        );
    }

    #[test]
    fn frequent_restarts_reach_no_limit() {
        let ports = Ports::with_organizer(4);
        for _ in 0..4 {
            assert!(create(&ports).is_some());
        }
    }

    #[test]
    fn without_an_active_organizer_there_is_no_link() {
        assert_eq!(create(&Ports::default().with_member(4, true)), None);
    }
}
