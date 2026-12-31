use participation_domain::{
    Answer, Decline, GatheringId, HeardSchedule, InvitationId, MemberId, ProjectId, TakenOut,
};
use time::OffsetDateTime;
use use_case::Failure;

use crate::{
    Clock, LineUpQueries, OrganizerProof, PlannedGathering, PlannedProject, RecordQueries, Schedule,
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StoredInvitation {
    pub id: InvitationId,
    pub gathering: GatheringId,
    pub created_at: OffsetDateTime,
    pub notified: bool,
    pub taken_out: Option<TakenOut>,
    pub link_stored: bool,
    pub answer: Option<Answer>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StoredProjectLink {
    pub project: ProjectId,
    pub asked: bool,
    pub link_stored: bool,
    pub created_at: OffsetDateTime,
    pub declines: Vec<Decline>,
    pub named: Vec<GatheringId>,
    pub with_old_link: Vec<GatheringId>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct StoredChange {
    pub gathering: GatheringId,
    pub heard: HeardSchedule,
    pub mail_waits: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct InvitationRecord {
    pub gathering: PlannedGathering,
    pub invitation: StoredInvitation,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectLinkRecord {
    pub asked: bool,
    pub link_stored: bool,
    pub created_at: OffsetDateTime,
    pub declines: Vec<(PlannedGathering, Decline)>,
    pub named: Vec<PlannedGathering>,
    pub with_old_link: Vec<PlannedGathering>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectRecord {
    pub project: PlannedProject,
    pub in_line_up: bool,
    pub shortlisted: bool,
    pub link: Option<ProjectLinkRecord>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ParticipationRecord {
    pub invitations: Vec<InvitationRecord>,
    pub projects: Vec<ProjectRecord>,
    pub changes_to_hear: Vec<(PlannedGathering, StoredChange)>,
}

pub async fn record_of_member_in<C, Q, S>(
    queries: &Q,
    schedule: &S,
    clock: &impl Clock,
    connection: &mut C,
    _: &OrganizerProof,
    member: MemberId,
) -> Result<ParticipationRecord, Failure>
where
    C: Send,
    Q: RecordQueries<C> + LineUpQueries<C>,
    S: Schedule<C>,
{
    let invitations = queries.stored_invitations_of(connection, member).await?;
    let line_ups = queries.projects_with(connection, member).await?;
    let shortlists = queries.projects_shortlisting(connection, member).await?;
    let links = queries.stored_project_links_of(connection, member).await?;
    let mut heard = queries.heard_schedules_of(connection, member).await?;
    let gatherings = schedule
        .gatherings_by_first_day(
            connection,
            &gatherings_in(&invitations, &links, &heard),
            clock.today(),
        )
        .await?;
    let projects = schedule
        .projects_by_name(
            connection,
            &projects_in(&[&line_ups, &shortlists], &links),
            clock.today(),
        )
        .await?;
    Ok(ParticipationRecord {
        invitations: invitation_records(&invitations, &gatherings),
        changes_to_hear: gatherings
            .iter()
            .filter_map(|gathering| {
                let place = heard
                    .iter()
                    .position(|change| change.gathering == gathering.id())?;
                Some((gathering.clone(), heard.swap_remove(place)))
            })
            .filter(|(gathering, change)| change.heard != gathering.schedule())
            .collect(),
        projects: projects
            .into_iter()
            .map(|project| ProjectRecord {
                in_line_up: line_ups.contains(&project.id),
                shortlisted: shortlists.contains(&project.id),
                link: links
                    .iter()
                    .find(|link| link.project == project.id)
                    .map(|link| link_record(link, &gatherings)),
                project,
            })
            .collect(),
    })
}

fn gatherings_in(
    invitations: &[StoredInvitation],
    links: &[StoredProjectLink],
    heard: &[StoredChange],
) -> Vec<GatheringId> {
    let invited = invitations.iter().map(|invitation| invitation.gathering);
    let behind_links = links.iter().flat_map(|link| {
        let declined = link.declines.iter().map(|decline| decline.gathering);
        let named = link.named.iter().chain(&link.with_old_link).copied();
        declined.chain(named)
    });
    let changed = heard.iter().map(|change| change.gathering);
    without_repetition(invited.chain(behind_links).chain(changed).collect())
}

fn projects_in(lists: &[&[ProjectId]], links: &[StoredProjectLink]) -> Vec<ProjectId> {
    let linked = links.iter().map(|link| link.project);
    without_repetition(lists.concat().into_iter().chain(linked).collect())
}

fn without_repetition<T: Ord>(mut ids: Vec<T>) -> Vec<T> {
    ids.sort_unstable();
    ids.dedup();
    ids
}

fn invitation_records(
    invitations: &[StoredInvitation],
    gatherings: &[PlannedGathering],
) -> Vec<InvitationRecord> {
    let mut records: Vec<InvitationRecord> = gatherings
        .iter()
        .flat_map(|gathering| {
            let invited = invitations
                .iter()
                .filter(|invitation| invitation.gathering == gathering.id());
            invited.map(|invitation| InvitationRecord {
                gathering: gathering.clone(),
                invitation: invitation.clone(),
            })
        })
        .collect();
    records.sort_by_key(|record| {
        let planned = &record.gathering;
        let start = planned.times.as_ref().map(|times| times.start.time);
        (planned.gathering.first_day, start, record.invitation.id)
    });
    records
}

fn link_record(link: &StoredProjectLink, gatherings: &[PlannedGathering]) -> ProjectLinkRecord {
    let among = |ids: &[GatheringId]| {
        let known = gatherings.iter();
        known
            .filter(|gathering| ids.contains(&gathering.id()))
            .cloned()
            .collect()
    };
    ProjectLinkRecord {
        asked: link.asked,
        link_stored: link.link_stored,
        created_at: link.created_at,
        declines: gatherings
            .iter()
            .filter_map(|gathering| {
                let mut declines = link.declines.iter();
                let decline = declines.find(|decline| decline.gathering == gathering.id())?;
                Some((gathering.clone(), decline.clone()))
            })
            .collect(),
        named: among(&link.named),
        with_old_link: among(&link.with_old_link),
    }
}

#[cfg(test)]
mod tests {
    use use_case::testing::run;

    use super::*;
    use crate::testing::{Ports, gathering, proof};

    #[test]
    fn a_project_with_line_up_and_link_appears_once_and_one_with_either_too() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[8]))
            .with_project(9, &[4])
            .with_link(9, 4)
            .with_project(8, &[])
            .with_asked(8, 4, &[1])
            .with_project(7, &[4])
            .with_project(6, &[5]);
        let record = run(record_of_member_in(
            &ports,
            &ports,
            &ports,
            &mut *ports.connection(),
            &proof(),
            MemberId(4),
        ))
        .unwrap();
        let mut projects: Vec<(i64, bool, Option<bool>)> = record
            .projects
            .iter()
            .map(|entry| {
                let asked = entry.link.as_ref().map(|link| link.asked);
                (entry.project.id.0, entry.in_line_up, asked)
            })
            .collect();
        projects.sort_unstable();
        assert_eq!(
            projects,
            [
                (7, true, None),
                (8, false, Some(true)),
                (9, true, Some(false))
            ]
        );
    }
}
