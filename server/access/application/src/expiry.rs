use use_case::{Failure, Transactions};

use crate::{Clock, SessionRepository, SignInLinkRepository};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct DeletedRows {
    pub sessions: u64,
    pub sign_in_links: u64,
}

pub async fn delete_expired<T, S>(
    transactions: &T,
    store: &S,
    clock: &impl Clock,
) -> Result<DeletedRows, Failure>
where
    T: Transactions,
    S: SignInLinkRepository<T::Connection> + SessionRepository<T::Connection>,
{
    let now = clock.now();
    let mut transaction = transactions.begin().await?;
    let sessions = store.delete_ended_sessions(&mut *transaction, now).await?;
    let sign_in_links = store
        .delete_used_and_ended_links(&mut *transaction, now)
        .await?;
    transactions.commit(transaction).await?;
    Ok(DeletedRows {
        sessions,
        sign_in_links,
    })
}

#[cfg(test)]
mod tests {
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{DAY, HOUR, MOMENT, Ports, right_before};

    #[test]
    fn only_ended_sessions_and_used_or_ended_links_go() {
        let ports = Ports::with_organizer(4)
            .with_session(4, "ended")
            .with_link(4, "ended")
            .later(MOMENT)
            .with_session(4, "running")
            .later(right_before(DAY * 14))
            .with_link(4, "used")
            .with_used_link(4, "also used")
            .with_link(4, "working");
        run(crate::sign_in(
            &ports, &ports, &ports, &ports, &ports, "used",
        ))
        .unwrap()
        .ok()
        .unwrap();
        let deleted = run(delete_expired(&ports, &ports, &ports)).unwrap();
        assert_eq!(
            deleted,
            DeletedRows {
                sessions: 1,
                sign_in_links: 3
            }
        );
        assert_eq!(ports.link_secrets(), ["working"]);
        assert_eq!(ports.sessions_of(4), 2);
    }

    #[test]
    fn a_link_goes_at_its_end_and_not_before() {
        let ports = Ports::with_organizer(4)
            .with_link(4, "link")
            .later(right_before(HOUR));
        run(delete_expired(&ports, &ports, &ports)).unwrap();
        assert_eq!(ports.links_of(4), 1);
        let ports = ports.later(MOMENT);
        run(delete_expired(&ports, &ports, &ports)).unwrap();
        assert_eq!(ports.links_of(4), 0);
    }

    #[test]
    fn a_failed_step_commits_nothing() {
        let ports = Ports::default().failing_at("delete used and ended links");
        assert!(run(delete_expired(&ports, &ports, &ports)).is_err());
        assert_eq!(ports.journal(), Journal::of(&["delete ended sessions"]));
    }
}
