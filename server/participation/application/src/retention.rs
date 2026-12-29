use participation_domain::ProjectId;
use time::{Date, Duration};
use use_case::{Failure, Transactions};

use crate::placing::{about_invitations, distinct};
use crate::{Clock, MailSubject, Store, Suppliers};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RetentionPeriods {
    pub days_of_comments: Option<u32>,
    pub days_of_responses: Option<u32>,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct DeletedRows {
    pub comments: u64,
    pub invitations_and_responses: u64,
    pub pending_changes: u64,
    pub line_ups_and_links: u64,
    pub mails: u64,
}

fn kept_since(days: Option<u32>, today: Date) -> Option<Date> {
    today
        .checked_sub(Duration::days(i64::from(days?)))
        .filter(|day| day.year() > 0)
}

pub async fn delete_expired<T, S, P>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &impl Clock,
    periods: RetentionPeriods,
) -> Result<DeletedRows, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
{
    let today = clock.today();
    let responses_kept_since = kept_since(periods.days_of_responses, today);
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let projects = match responses_kept_since {
        Some(day) => hold_expired_projects(store, suppliers, connection, day).await?,
        None => Vec::new(),
    };
    let mut deleted = DeletedRows::default();
    let mut about = Vec::new();
    if let Some(day) = responses_kept_since {
        let ended = suppliers.gatherings_ended_before(connection, day).await?;
        let invitations = store.lock_invitations_at(connection, &ended).await?;
        about = about_invitations(&invitations)
            .into_iter()
            .chain(projects.iter().copied().map(MailSubject::Project))
            .collect();
        store.lock_links_to(connection, &projects).await?;
        deleted.invitations_and_responses =
            store.delete_invitations(connection, &invitations).await?
                + store
                    .delete_traces_of_gatherings(connection, &ended)
                    .await?;
        deleted.line_ups_and_links = store.delete_line_ups(connection, &projects).await?;
        deleted.pending_changes = store.delete_changes_at(connection, &ended).await?;
    }
    if let Some(day) = kept_since(periods.days_of_comments, today) {
        let ended = suppliers.gatherings_ended_before(connection, day).await?;
        deleted.comments = store
            .clear_comments_of_responses_at(connection, &ended)
            .await?
            + store
                .clear_comments_of_declines_at(connection, &ended)
                .await?;
    }
    if !about.is_empty() {
        deleted.mails = suppliers.remove(connection, &about).await?;
    }
    transactions.commit(transaction).await?;
    Ok(deleted)
}

async fn hold_expired_projects<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    day: Date,
) -> Result<Vec<ProjectId>, Failure> {
    let ended = suppliers.projects_ended_before(connection, day).await?;
    let with_rows = store
        .projects_with_line_up_or_links(connection, &ended)
        .await?;
    let about: Vec<MailSubject> = ended.iter().copied().map(MailSubject::Project).collect();
    let mails = suppliers.newest(connection, &about).await?;
    let with_mails = mails.iter().filter_map(|mail| match mail.about {
        MailSubject::Project(project) => Some(project),
        MailSubject::Invitation(_) => None,
    });
    let left = distinct(with_rows.into_iter().chain(with_mails));
    let held = suppliers.hold_projects(connection, &left).await?;
    let still_ended = suppliers.projects_ended_before(connection, day).await?;
    Ok(held
        .into_iter()
        .filter(|project| still_ended.contains(project))
        .collect())
}

#[cfg(test)]
mod tests {
    use participation_domain::Phase;
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::MailState;
    use crate::testing::{Ports, gathering, in_phase};

    const BOTH: RetentionPeriods = RetentionPeriods {
        days_of_comments: Some(1),
        days_of_responses: Some(10),
    };

    fn expire(ports: &Ports, periods: RetentionPeriods) -> Result<DeletedRows, Failure> {
        run(delete_expired(ports, ports, ports, ports, periods))
    }

    #[test]
    fn a_period_that_starts_before_the_first_year_expires_nothing() {
        let today = time::macros::date!(2027 - 03 - 14);
        assert_eq!(kept_since(Some(3_000_000), today), None);
        assert_eq!(kept_since(Some(u32::MAX), today), None);
        assert_eq!(kept_since(Some(1), today), today.previous_day());
    }

    #[test]
    fn expired_data_goes_under_the_lock_of_its_project_and_with_its_mails() {
        let ports = Ports::with_members(&[4])
            .with_gathering(in_phase(Phase::Ended, gathering(1, &[7])))
            .with_gathering(gathering(2, &[8]))
            .with_past_project(7, &[4])
            .with_past_project(6, &[])
            .with_mail(MailSubject::Project(ProjectId(6)), 4, MailState::Sent)
            .with_past_project(5, &[])
            .with_project(8, &[4])
            .with_notified(1, 4)
            .with_notified(2, 4);
        expire(&ports, BOTH).unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold projects 6,7",
                "lock invitations at 1",
                "lock links to 6,7",
                "delete invitations 104",
                "delete traces of 1",
                "delete line-ups 6,7",
                "delete changes of 1",
                "clear comments of responses at 1",
                "clear comments of declines at 1",
                "remove mails about invitation 104,project 6,project 7",
                "commit",
            ])
        );
    }

    #[test]
    fn a_project_that_gained_a_gathering_before_the_lock_keeps_its_line_up() {
        let ports = Ports::with_members(&[4])
            .with_past_project(7, &[4])
            .with_project_revived_under_the_lock(7);
        expire(&ports, BOTH).unwrap();
        assert!(ports.journal().holds("hold projects 7"));
        assert!(ports.journal().holds("delete line-ups "));
    }

    #[test]
    fn a_project_without_a_gathering_keeps_everything() {
        let ports = Ports::with_members(&[4]).with_project(7, &[4]);
        expire(&ports, BOTH).unwrap();
        assert!(ports.journal().holds("hold projects "));
        assert!(ports.journal().holds("delete line-ups "));
    }

    #[test]
    fn a_period_that_never_ends_deletes_nothing() {
        let ports = Ports::with_members(&[4])
            .with_gathering(in_phase(Phase::Ended, gathering(1, &[7])))
            .with_past_project(7, &[4]);
        let never = RetentionPeriods {
            days_of_comments: None,
            days_of_responses: None,
        };
        expire(&ports, never).unwrap();
        assert_eq!(ports.journal(), Journal::of(&["commit"]));
    }

    #[test]
    fn a_failed_step_commits_nothing() {
        let ports = Ports::with_members(&[]).failing_at("delete line-ups ");
        assert!(expire(&ports, BOTH).is_err());
        assert!(!ports.journal().holds("commit"));
    }
}
