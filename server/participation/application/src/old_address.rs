use std::error::Error;
use std::fmt;

use participation_domain::{GatheringId, Invitation, LineUp, MemberId, ProjectLinksSent};
use time::{Date, OffsetDateTime};
use use_case::Failure;

use crate::invitations::resend;
use crate::placing::{hold_gatherings_around, members_as_held, without};
use crate::projects::{ask, send_to_line_up, write_to_line_up};
use crate::{Clock, Instance, MailSubject, PlannedGathering, ProjectMailKind, Store, Suppliers};

#[derive(Debug)]
struct ProjectOpenedMeanwhile;

impl fmt::Display for ProjectOpenedMeanwhile {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("a member got a link to a project while the mail address changed")
    }
}

impl Error for ProjectOpenedMeanwhile {}

struct ProjectLinks {
    line_up: LineUp,
    sent: ProjectLinksSent,
    past: bool,
}

struct LinksSent {
    invitations: Vec<Invitation>,
    projects: Vec<ProjectLinks>,
}

pub async fn links_to_old_address_in<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    clock: &impl Clock,
    connection: &mut C,
    member: MemberId,
) -> Result<usize, Failure> {
    let sent = hold_links_sent(store, suppliers, connection, member, clock.today()).await?;
    let to_projects = sent.projects.iter();
    let to_projects: usize = to_projects.map(|links| links.sent.count(links.past)).sum();
    Ok(sent.invitations.len() + to_projects)
}

pub async fn stop_links_to_old_address_in<C, S, P, I>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    member: MemberId,
    new_links: bool,
) -> Result<(), Failure>
where
    C: Send,
    S: Store<C>,
    P: Suppliers<C>,
    I: Instance,
{
    let mut sent = hold_links_sent(store, suppliers, connection, member, instance.today()).await?;
    if !sent.invitations.is_empty() {
        for invitation in &mut sent.invitations {
            invitation.revoke();
        }
        store
            .store_invitations(connection, &sent.invitations)
            .await?;
    }
    for links in &mut sent.projects {
        links.line_up.stop_links_that_went_out(member, links.sent);
        store.store_line_up(connection, &links.line_up).await?;
    }
    if new_links {
        send_new_links(store, suppliers, instance, connection, member, &sent).await?;
    }
    Ok(())
}

async fn send_new_links<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    member: MemberId,
    sent: &LinksSent,
) -> Result<(), Failure> {
    let found = members_as_held(suppliers, connection, &[member]).await?;
    if !found.iter().any(|known| known.active) {
        return Ok(());
    }
    let kinds = [ProjectMailKind::Notification, ProjectMailKind::Reminder];
    let mut asking = Vec::new();
    let mut to_line_ups = Vec::new();
    for links in &sent.projects {
        let project = links.line_up.project();
        if links.line_up.asks(member) {
            asking.push(project);
            continue;
        }
        let chosen = [member];
        let written = write_to_line_up(
            store,
            suppliers,
            instance,
            connection,
            project,
            &kinds,
            Some(&chosen),
        )
        .await?;
        to_line_ups.extend(written.ok());
    }
    for id in sent.invitations.iter().filter_map(Invitation::id) {
        let _skipped_without_open_gathering =
            resend(store, suppliers, instance, connection, id).await?;
    }
    for project in asking {
        let _skipped_without_open_gathering =
            ask(store, suppliers, instance, connection, project, &[member]).await?;
    }
    for mail in to_line_ups {
        send_to_line_up(store, suppliers, instance, connection, mail).await?;
    }
    Ok(())
}

async fn hold_links_sent<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    member: MemberId,
    today: Date,
) -> Result<LinksSent, Failure> {
    let linked = store.projects_with_link_of(connection, member).await?;
    let projects = suppliers.hold_projects(connection, &linked).await?;
    let gatherings =
        hold_gatherings_around(store, suppliers, connection, member, &projects, today).await?;
    let linked_since = store.projects_with_link_of(connection, member).await?;
    if !without(&linked_since, &linked).is_empty() {
        return Err(Failure::new(ProjectOpenedMeanwhile));
    }
    let invitations = store
        .load_for_change_at(connection, &gatherings, &[member])
        .await?;
    let line_ups = store.line_ups(connection, &projects).await?;
    suppliers.hold_waiting(connection, member).await?;

    let about_invitations = invitations.iter().filter_map(Invitation::id);
    let about: Vec<MailSubject> = about_invitations
        .map(MailSubject::Invitation)
        .chain(projects.iter().copied().map(MailSubject::Project))
        .collect();
    let newest = suppliers.newest(connection, &about).await?;
    let newest_about = |about: MailSubject| {
        let mut mails = newest.iter();
        mails.find(|mail| mail.about == about && mail.member == member)
    };
    let gatherings = suppliers
        .gatherings_by_first_day(connection, &gatherings, today)
        .await?;
    let projects = suppliers
        .projects_by_name(connection, &projects, today)
        .await?;
    Ok(LinksSent {
        invitations: invitations
            .into_iter()
            .filter(|invitation| {
                let about = invitation.id().map(MailSubject::Invitation);
                let newest = about.and_then(newest_about);
                invitation.standing().link_went_out(
                    cancelled_at(&gatherings, invitation.gathering()),
                    newest.map(|mail| mail.state),
                    newest.and_then(|mail| mail.first_left_queued_at),
                )
            })
            .collect(),
        projects: line_ups
            .into_iter()
            .map(|line_up| {
                let newest_mail =
                    newest_about(MailSubject::Project(line_up.project())).map(|mail| mail.state);
                ProjectLinks {
                    sent: line_up.links_that_went_out(member, newest_mail),
                    past: projects
                        .iter()
                        .any(|known| known.id == line_up.project() && known.past),
                    line_up,
                }
            })
            .filter(|links| !links.sent.is_empty())
            .collect(),
    })
}

fn cancelled_at(gatherings: &[PlannedGathering], id: GatheringId) -> Option<OffsetDateTime> {
    let mut gatherings = gatherings.iter();
    gatherings.find(|planned| planned.id() == id)?.cancelled_at
}

#[cfg(test)]
mod tests {
    use participation_domain::{
        InvitationId, LinkStatus, MailState, Phase, ProjectId, SecretHash, TakenOut,
    };
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, accepted, cancelled, gathering, in_phase};

    const ANNA: MemberId = MemberId(4);

    fn about(gathering: i64) -> MailSubject {
        MailSubject::Invitation(InvitationId(gathering * 100 + 4))
    }

    fn project(id: i64) -> MailSubject {
        MailSubject::Project(ProjectId(id))
    }

    fn count(ports: &Ports) -> usize {
        run(links_to_old_address_in(
            ports,
            ports,
            ports,
            &mut *ports.connection(),
            ANNA,
        ))
        .unwrap()
    }

    fn stop(ports: &Ports, new_links: bool) {
        run(stop_links_to_old_address_in(
            ports,
            ports,
            ports,
            &mut *ports.connection(),
            ANNA,
            new_links,
        ))
        .unwrap();
    }

    fn sends_mail(ports: &Ports) -> bool {
        format!("{:?}", ports.journal()).contains("queue ")
    }

    fn works(ports: &Ports, gathering: i64, member: i64) -> bool {
        let invitation = ports.invitation(gathering, member).unwrap();
        invitation.link().is_some()
    }

    fn project_works(ports: &Ports, project: i64) -> bool {
        let line_up = ports.line_up(project);
        line_up.link_status(ANNA, false) == Some(LinkStatus::Active)
    }

    fn invited() -> Ports {
        Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[]))
            .with_notified(1, 4)
            .with_notified(1, 5)
            .with_mail(about(1), 4, MailState::Sent)
    }

    #[test]
    fn every_lock_comes_before_the_first_new_mail() {
        let ports = invited()
            .with_gathering(gathering(2, &[7]))
            .with_gathering(gathering(3, &[8]))
            .with_project(7, &[])
            .with_project(8, &[4])
            .with_asked(7, 4, &[2])
            .with_notified(3, 4)
            .with_link(8, 4)
            .with_mail(project(7), 4, MailState::Sent)
            .with_mail(project(8), 4, MailState::Failed);
        stop(&ports, true);
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold projects 7,8",
                "hold gathering 1",
                "hold gathering 2",
                "hold gathering 3",
                "lock invitations of 4 at 1,2,3",
                "hold waiting mails of 4",
                "store invitations 4@1",
                "store line-up 7 with 4",
                "store line-up 8 with 4",
                "address members 4",
                "hold project 8",
                "hold gatherings of 8",
                "address members 4",
                "hold gathering 1",
                "lock invitations of 4 at 1",
                "store invitations 4@1",
                "withdraw mails about invitation 104 for 4",
                "queue invitation 104 with secret-2 for 4",
                "address members 4",
                "hold project 7",
                "hold gatherings of 7",
                "store line-up 7 with 4",
                "lock invitations of 4 at 2",
                "withdraw mails about project 7 for 4",
                "queue second mail of project 7 naming 2 with secret-3 for 4",
                "store line-up 8 with 4",
                "lock invitations of 4 at 3",
                "withdraw mails about project 8 for 4",
                "queue reminder of project 8 naming 3 with secret-1 for 4"
            ])
        );
        assert!(works(&ports, 1, 5));
    }

    #[test]
    fn the_number_waits_for_the_same_locks_and_changes_nothing() {
        let ports = invited();
        assert_eq!(count(&ports), 1);
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold projects ",
                "hold gathering 1",
                "lock invitations of 4 at 1",
                "hold waiting mails of 4",
            ])
        );
        assert!(works(&ports, 1, 4));
    }

    #[test]
    fn without_new_links_the_links_stop_and_no_mail_goes_out() {
        let ports = invited();
        stop(&ports, false);
        assert!(!works(&ports, 1, 4));
        assert!(works(&ports, 1, 5));
        assert!(ports.invitation(1, 4).unwrap().is_notified());
        assert!(!sends_mail(&ports));
    }

    #[test]
    fn a_link_stops_without_a_new_mail_where_an_invitation_cannot_be_sent_again() {
        let on_the_way = |planned: PlannedGathering| {
            Ports::with_members(&[4]).with_gathering(planned).with_mail(
                about(1),
                4,
                MailState::Sent,
            )
        };
        let open = gathering(1, &[]);
        let inactive = Ports::with_members(&[5])
            .with_member(4, false)
            .with_gathering(open.clone())
            .with_mail(about(1), 4, MailState::Sent);
        for ports in [
            on_the_way(in_phase(Phase::Ended, open.clone())).with_notified(1, 4),
            on_the_way(cancelled(open.clone())).with_notified(1, 4),
            on_the_way(open).with_taken_out(1, 4, TakenOut::ByHand),
            inactive.with_notified(1, 4),
        ] {
            assert_eq!(count(&ports), 1);
            stop(&ports, true);
            assert!(!works(&ports, 1, 4));
            assert!(!sends_mail(&ports));
        }
    }

    #[test]
    fn a_cancellation_mail_does_not_count_as_the_mail_of_a_link_that_never_went_out() {
        let ports = Ports::with_members(&[4])
            .with_gathering(cancelled(gathering(1, &[])))
            .with_notified(1, 4)
            .with_cancellation_mail(about(1), 4, MailState::Sent);
        assert_eq!(count(&ports), 0);
    }

    #[test]
    fn a_link_whose_mail_waits_or_never_was_stays_without_a_second_mail() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[]))
            .with_gathering(gathering(2, &[7]))
            .with_notified(1, 4)
            .with_notified(2, 4)
            .with_project(7, &[])
            .with_asked(7, 4, &[2])
            .with_mail(about(1), 4, MailState::Waiting)
            .with_mail(project(7), 4, MailState::Waiting);
        assert_eq!(count(&ports), 0);
        stop(&ports, true);
        assert!(works(&ports, 1, 4) && works(&ports, 2, 4) && project_works(&ports, 7));
        assert!(!sends_mail(&ports));
    }

    #[test]
    fn a_mail_to_another_member_about_the_project_does_not_count() {
        let ports = Ports::with_members(&[4, 5])
            .with_project(7, &[])
            .with_asked(7, 4, &[])
            .with_asked(7, 5, &[])
            .with_mail(project(7), 5, MailState::Sent);
        assert_eq!(count(&ports), 0);
    }

    #[test]
    fn a_member_of_the_line_up_who_answered_everything_gets_no_new_link() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4])
            .with_answer(1, 4, accepted())
            .with_link(7, 4)
            .with_mail(project(7), 4, MailState::Sent);
        assert_eq!(count(&ports), 1);
        stop(&ports, true);
        assert!(!project_works(&ports, 7));
        assert!(!sends_mail(&ports));
    }

    #[test]
    fn a_member_of_the_line_up_who_is_not_notified_gets_the_notification_alone() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4])
            .with_placed(1, 4)
            .with_link(7, 4)
            .with_mail(project(7), 4, MailState::Sent);
        stop(&ports, true);
        let journal = format!("{:?}", ports.journal());
        assert_eq!(journal.matches("queue ").count(), 1);
        assert!(
            ports
                .journal()
                .holds("queue notification of project 7 naming 1 with secret-1 for 4")
        );
    }

    #[test]
    fn a_gathering_of_two_projects_leaves_each_project_its_own_notification() {
        let ports = Ports::with_members(&[4])
            .with_gathering(in_phase(Phase::DeadlinePassed, gathering(1, &[7, 8])))
            .with_project(7, &[4])
            .with_project(8, &[4])
            .with_placed(1, 4)
            .with_link(7, 4)
            .with_link(8, 4)
            .with_mail(project(7), 4, MailState::Sent)
            .with_mail(project(8), 4, MailState::Sent);
        stop(&ports, true);
        let journal = format!("{:?}", ports.journal());
        assert_eq!(journal.matches("queue notification of ").count(), 2);
        assert!(project_works(&ports, 7) && project_works(&ports, 8));
    }

    #[test]
    fn a_link_to_an_ended_project_stops_without_a_count() {
        let ports = Ports::with_members(&[4])
            .with_past_project(7, &[4])
            .with_link(7, 4)
            .with_mail(project(7), 4, MailState::Sent);
        assert_eq!(count(&ports), 0);
        stop(&ports, false);
        assert!(!project_works(&ports, 7));
    }

    #[test]
    fn an_old_link_brings_a_new_mail_even_when_an_outdated_one_waits() {
        let joined = || {
            Ports::with_members(&[4])
                .with_gathering(gathering(1, &[7]))
                .with_project(7, &[])
                .with_asked_through_join(7, 4, 1)
        };
        let waiting = joined().with_mail(project(7), 4, MailState::Waiting);
        for ports in [joined(), waiting] {
            assert_eq!(count(&ports), 1);
            stop(&ports, true);
            let old = SecretHash(b"old".to_vec());
            assert_eq!(ports.line_up(7).opened_by(&old, false), None);
            assert!(project_works(&ports, 7));
            assert!(sends_mail(&ports));
        }
    }
}
