use participation_domain::{
    GatheringId, InvitationStatus, LinkState, MemberId, OpenedProject, Response, ResponseCounts,
    ResponseStatus, SecretHash, Standing, offers_calendar,
};
use time::Date;
use use_case::{Failure, Transactions};

use crate::answers::{opens, own_standing};
use crate::placing::{distinct, line_up_of};
use crate::{Instance, Member, MemberOrder, PlannedGathering, PlannedProject, Store, Suppliers};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Attendee {
    pub name: String,
    pub status: ResponseStatus,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Attendees {
    pub coming: Vec<Attendee>,
    pub declined: i64,
    pub pending: i64,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct InvitationPage {
    pub first_name: String,
    pub gathering: PlannedGathering,
    pub state: LinkState,
    pub response: Option<Response>,
    pub attendees: Option<Attendees>,
    pub calendar: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectPageGathering {
    pub gathering: PlannedGathering,
    pub state: LinkState,
    pub other_projects: Vec<String>,
    pub response: Option<Response>,
    pub attendees: Option<Attendees>,
    pub calendar: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ProjectPage {
    pub project: PlannedProject,
    pub first_name: String,
    pub in_line_up: bool,
    pub gatherings: Vec<ProjectPageGathering>,
    pub moved_gathering: Option<String>,
}

fn attendees_at(
    gathering: GatheringId,
    standings: &[Standing],
    members_by_first_name: &[Member],
) -> Attendees {
    let here = || {
        standings
            .iter()
            .filter(|standing| standing.gathering == gathering && standing.stands())
    };
    let counts = ResponseCounts::of(here().cloned());
    let with = |wanted: InvitationStatus, status: ResponseStatus| {
        let answered = move |member: &&Member| {
            here().any(|standing| standing.member == member.id && standing.status() == wanted)
        };
        members_by_first_name
            .iter()
            .filter(answered)
            .map(move |member| Attendee {
                name: format!("{} {}", member.first_name, member.last_name),
                status,
            })
    };
    Attendees {
        coming: with(InvitationStatus::Accepted, ResponseStatus::Accepted)
            .chain(with(InvitationStatus::Tentative, ResponseStatus::Tentative))
            .collect(),
        declined: counts.declined,
        pending: counts.pending,
    }
}

async fn members_by_first_name<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    standings: &[Standing],
    reader: MemberId,
) -> Result<Vec<Member>, Failure> {
    let standing = standings.iter().map(|standing| standing.member);
    let ids = distinct(standing.chain([reader]));
    suppliers
        .members(connection, &ids, MemberOrder::FirstNameFirst)
        .await
}

fn first_name_of(members: &[Member], reader: MemberId) -> Option<String> {
    members
        .iter()
        .find(|member| member.id == reader)
        .map(|member| member.first_name.clone())
}

pub async fn invitation_page<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    secret: &str,
) -> Result<Option<InvitationPage>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let Some((own, planned)) =
        opened_invitation(store, suppliers, instance, connection, secret).await?
    else {
        return Ok(None);
    };
    let state = LinkState::of(&planned.gathering, !own.stands());
    let standings = if state.shows_attendees() {
        store.standings_at(connection, &[own.gathering]).await?
    } else {
        Vec::new()
    };
    let members = members_by_first_name(suppliers, connection, &standings, own.member).await?;
    transactions.commit(transaction).await?;
    let response = own.response().filter(|_| own.stands()).cloned();
    Ok(
        first_name_of(&members, own.member).map(|first_name| InvitationPage {
            first_name,
            state,
            attendees: state
                .shows_attendees()
                .then(|| attendees_at(own.gathering, &standings, &members)),
            calendar: offers_calendar(&planned.gathering, !own.stands(), response.as_ref()),
            response,
            gathering: planned,
        }),
    )
}

async fn opened_invitation<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    secret: &str,
) -> Result<Option<(Standing, PlannedGathering)>, Failure> {
    let link = instance.hash(secret);
    let Some(own) = store.standing_by_link(connection, &link).await? else {
        return Ok(None);
    };
    let planned = suppliers
        .gathering(connection, own.gathering, instance.today())
        .await?;
    Ok(planned.map(|planned| (own, planned)))
}

pub struct CalendarFile {
    pub gathering: PlannedGathering,
    pub language: String,
}

async fn file_for<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    reader: MemberId,
    gathering: PlannedGathering,
) -> Result<Option<CalendarFile>, Failure> {
    let members = suppliers
        .members(connection, &[reader], MemberOrder::FirstNameFirst)
        .await?;
    Ok(members.into_iter().next().map(|member| CalendarFile {
        gathering,
        language: member.language,
    }))
}

pub async fn calendar_of_invitation<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    secret: &str,
) -> Result<Option<CalendarFile>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let opened = opened_invitation(store, suppliers, instance, connection, secret)
        .await?
        .filter(|(own, planned)| {
            offers_calendar(&planned.gathering, !own.stands(), own.response())
        });
    let Some((own, planned)) = opened else {
        return Ok(None);
    };
    let file = file_for(suppliers, connection, own.member, planned).await?;
    transactions.commit(transaction).await?;
    Ok(file)
}

async fn opened_project<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    link: &SecretHash,
    today: Date,
) -> Result<Option<(PlannedProject, OpenedProject)>, Failure> {
    let Some(project) = store.project_of_link(connection, link).await? else {
        return Ok(None);
    };
    let planned = suppliers.project(connection, project, today).await?;
    let Some(planned) = planned else {
        return Ok(None);
    };
    let line_up = line_up_of(store, connection, project).await?;
    let opened = line_up.opened_by(link, planned.past);
    Ok(opened.map(|opened| (planned, opened)))
}

pub async fn project_page<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    secret: &str,
) -> Result<Option<ProjectPage>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let link = instance.hash(secret);
    let today = instance.today();
    let Some((project, opened)) =
        opened_project(store, suppliers, connection, &link, today).await?
    else {
        return Ok(None);
    };
    let line_up = line_up_of(store, connection, project.id).await?;
    let gatherings = suppliers
        .gatherings_of_project_by_first_day(connection, project.id, today)
        .await?;
    let ids: Vec<GatheringId> = gatherings.iter().map(PlannedGathering::id).collect();
    let standings = store.standings_at(connection, &ids).await?;
    let members = members_by_first_name(suppliers, connection, &standings, opened.member).await?;
    transactions.commit(transaction).await?;
    let moved_gathering = gatherings
        .iter()
        .find(|planned| opened.old_gathering == Some(planned.id()))
        .map(|planned| planned.title.clone());
    let shown = gatherings
        .into_iter()
        .filter_map(|planned| {
            let own = own_standing(&standings, planned.id(), opened.member);
            if !opens(opened, own) {
                return None;
            }
            let decline = line_up
                .declines(opened.member)
                .iter()
                .find(|decline| decline.gathering == planned.id())
                .map(|decline| Response::declined(decline.comment.clone()));
            let response = own
                .filter(|own| own.stands())
                .and_then(Standing::response)
                .cloned()
                .or(decline);
            let state = LinkState::of(&planned.gathering, false);
            Some(ProjectPageGathering {
                state,
                other_projects: planned.names_of_other_projects(project.id),
                attendees: (opened.in_line_up && state.shows_attendees())
                    .then(|| attendees_at(planned.id(), &standings, &members)),
                calendar: offers_calendar(&planned.gathering, false, response.as_ref()),
                response,
                gathering: planned,
            })
        })
        .collect();
    let first_name = first_name_of(&members, opened.member);
    Ok(first_name.map(|first_name| ProjectPage {
        project,
        first_name,
        in_line_up: opened.in_line_up,
        gatherings: shown,
        moved_gathering,
    }))
}

pub async fn calendar_in_project<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    secret: &str,
    id: GatheringId,
) -> Result<Option<CalendarFile>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let link = instance.hash(secret);
    let today = instance.today();
    let Some((project, opened)) =
        opened_project(store, suppliers, connection, &link, today).await?
    else {
        return Ok(None);
    };
    let planned = suppliers.gathering(connection, id, today).await?;
    let standings = store.standings_at(connection, &[id]).await?;
    let own = own_standing(&standings, id, opened.member).filter(|own| own.stands());
    let offered = planned.filter(|planned| {
        planned.gathering.lies_in(project.id)
            && offers_calendar(&planned.gathering, false, own.and_then(Standing::response))
    });
    let Some(planned) = offered else {
        return Ok(None);
    };
    let file = file_for(suppliers, connection, opened.member, planned).await?;
    transactions.commit(transaction).await?;
    Ok(file)
}

#[cfg(test)]
mod tests {
    use participation_domain::{Phase, TakenOut};
    use use_case::testing::run;

    use super::*;
    use crate::testing::{Ports, accepted, cancelled, declined, gathering, in_phase};

    fn invitation(ports: &Ports, secret: &str) -> Option<InvitationPage> {
        run(invitation_page(ports, ports, ports, ports, secret)).unwrap()
    }

    fn project(ports: &Ports, secret: &str) -> Option<ProjectPage> {
        run(project_page(ports, ports, ports, ports, secret)).unwrap()
    }

    fn shown(page: &ProjectPage) -> Vec<i64> {
        let ids = page.gatherings.iter().map(|shown| shown.gathering.id().0);
        ids.collect()
    }

    fn tentative() -> Response {
        Response::restored(
            ResponseStatus::Tentative,
            participation_domain::Period::default(),
            None,
            None,
            None,
        )
    }

    #[test]
    fn attendees_come_by_first_name_inside_each_status_and_others_only_as_counts() {
        let ports = Ports::with_members(&[2, 3, 4, 5, 6, 7])
            .with_gathering(gathering(1, &[]))
            .with_answer(1, 2, tentative())
            .with_answer(1, 3, accepted())
            .with_answer(1, 4, accepted())
            .with_answer(1, 5, declined("ill"))
            .with_notified(1, 6)
            .with_taken_out(1, 7, TakenOut::ByHand);
        let attendees = invitation(&ports, "link-1-3").unwrap().attendees.unwrap();
        let coming: Vec<(&str, ResponseStatus)> = attendees
            .coming
            .iter()
            .map(|attendee| (attendee.name.as_str(), attendee.status))
            .collect();
        assert_eq!(
            coming,
            [
                ("First96 Last96", ResponseStatus::Accepted),
                ("First97 Last97", ResponseStatus::Accepted),
                ("First98 Last98", ResponseStatus::Tentative),
            ]
        );
        assert_eq!((attendees.declined, attendees.pending), (1, 1));
        assert_eq!(ports.calls(), ["gathering", "members by first name"]);
    }

    #[test]
    fn a_closed_link_shows_no_attendees_and_a_taken_out_member_no_response() {
        for planned in [
            cancelled(gathering(1, &[])),
            in_phase(Phase::Ended, gathering(1, &[])),
        ] {
            let ports = Ports::with_members(&[4])
                .with_gathering(planned)
                .with_answer(1, 4, accepted());
            let page = invitation(&ports, "link-1-4").unwrap();
            assert_eq!(page.attendees, None);
            assert!(page.response.is_some());
        }
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[]))
            .with_taken_out(1, 4, TakenOut::ByHand);
        let page = invitation(&ports, "link-1-4").unwrap();
        assert_eq!(page.state, LinkState::TakenOut);
        assert_eq!((page.attendees, page.response), (None, None));
        assert!(!page.calendar);
        assert_eq!(invitation(&ports, "unknown"), None);
    }

    #[test]
    fn the_calendar_file_is_behind_the_link_only_for_those_who_come() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4, 5])
            .with_link(7, 4)
            .with_link(7, 5)
            .with_answer(1, 4, accepted())
            .with_answer(1, 5, declined("ill"));
        let alone = |secret: &str| {
            run(calendar_of_invitation(
                &ports, &ports, &ports, &ports, secret,
            ))
            .unwrap()
        };
        let in_project = |secret: &str, id: i64| {
            let id = GatheringId(id);
            run(calendar_in_project(
                &ports, &ports, &ports, &ports, secret, id,
            ))
            .unwrap()
        };
        assert!(alone("link-1-4").is_some());
        assert!(alone("link-1-5").is_none());
        assert!(in_project("project-7-4", 1).is_some());
        assert!(in_project("project-7-5", 1).is_none());
        assert!(in_project("project-7-4", 9).is_none());
        assert!(in_project("link-1-4", 1).is_none());
    }

    #[test]
    fn an_asked_member_sees_every_gathering_with_the_own_decline_and_nobody_else() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7, 8]))
            .with_gathering(gathering(2, &[7]))
            .with_gathering(gathering(3, &[7]))
            .with_project(7, &[5])
            .with_asked(7, 4, &[])
            .with_decline(7, 4, 1)
            .with_answer(1, 5, accepted())
            .with_taken_out(2, 4, TakenOut::ByHand)
            .with_taken_out(3, 4, TakenOut::WithLineUp);
        let page = project(&ports, "project-7-4").unwrap();
        assert!(!page.in_line_up);
        assert_eq!(shown(&page), [1, 3]);
        assert_eq!(page.gatherings[0].response, Some(declined("ill")));
        assert_eq!(page.gatherings[0].other_projects, ["Project 8"]);
        assert!(
            page.gatherings
                .iter()
                .all(|shown| shown.attendees.is_none())
        );
    }

    #[test]
    fn a_member_of_the_line_up_sees_the_own_gatherings_and_who_comes() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7]))
            .with_gathering(gathering(2, &[7]))
            .with_gathering(gathering(3, &[7]))
            .with_project(7, &[4])
            .with_link(7, 4)
            .with_placed(1, 4)
            .with_answer(1, 5, accepted())
            .with_taken_out(2, 4, TakenOut::WithLineUp);
        let page = project(&ports, "project-7-4").unwrap();
        assert_eq!(shown(&page), [1]);
        let attendees = page.gatherings[0].attendees.as_ref().unwrap();
        assert_eq!((attendees.coming.len(), attendees.pending), (1, 1));
        assert_eq!(
            ports.calls(),
            ["project", "gatherings of project", "members by first name"]
        );
    }

    #[test]
    fn a_link_of_a_past_project_opens_nothing() {
        let ports = Ports::with_members(&[4])
            .with_past_project(7, &[4])
            .with_link(7, 4);
        assert_eq!(project(&ports, "project-7-4"), None);
    }
}
