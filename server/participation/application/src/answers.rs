use participation_domain::{
    ChangedBy, GatheringId, Invitation, InvitationId, LinkState, MemberId, OpenedProject,
    ProjectId, Response, ResponseProposal, ResponseRefusal, ResponseStatus, SecretHash, Standing,
};
use time::Date;
use use_case::{Failure, Transactions, finish};

use crate::placing::{line_up_of, own_links, placement, store_placement};
use crate::{Clock, Instance, OrganizerProof, PlannedGathering, Store, Suppliers};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum AnswerRefusal {
    NotFound,
    Closed(LinkState),
    Invalid(Vec<ResponseRefusal>),
}

impl From<LinkState> for AnswerRefusal {
    fn from(state: LinkState) -> Self {
        Self::Closed(state)
    }
}

impl From<Vec<ResponseRefusal>> for AnswerRefusal {
    fn from(refusals: Vec<ResponseRefusal>) -> Self {
        Self::Invalid(refusals)
    }
}

type Outcome = Result<Result<Response, AnswerRefusal>, Failure>;

fn checked(
    planned: &PlannedGathering,
    proposal: &ResponseProposal,
) -> Result<Response, AnswerRefusal> {
    let gathering = &planned.gathering;
    Response::new(proposal, gathering.first_day, gathering.last_day).map_err(AnswerRefusal::from)
}

pub async fn answer_invitation<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    secret: &str,
    proposal: &ResponseProposal,
) -> Outcome
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let link = instance.hash(secret);
    let found = store.load_for_change_by_link(connection, &link).await?;
    let answered = respond(
        store,
        suppliers,
        instance,
        connection,
        (found, ChangedBy::Member),
        proposal,
    )
    .await?;
    finish(transactions, transaction, answered).await
}

pub async fn answer_for_member<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    id: InvitationId,
    proposal: &ResponseProposal,
) -> Outcome
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let found = store.load_for_change(connection, id).await?;
    let answered = respond(
        store,
        suppliers,
        clock,
        connection,
        (found.filter(Invitation::stands), ChangedBy::Organizer),
        proposal,
    )
    .await?;
    finish(transactions, transaction, answered).await
}

async fn respond<C: Send, S: Store<C>, P: Suppliers<C>, I: Clock>(
    store: &S,
    suppliers: &P,
    clock: &I,
    connection: &mut C,
    (found, changed_by): (Option<Invitation>, ChangedBy),
    proposal: &ResponseProposal,
) -> Outcome {
    let Some(mut invitation) = found else {
        return Ok(Err(AnswerRefusal::NotFound));
    };
    let Some(planned) = suppliers
        .gathering(connection, invitation.gathering(), clock.today())
        .await?
    else {
        return Ok(Err(AnswerRefusal::NotFound));
    };
    let state = LinkState::of(&planned.gathering, !invitation.stands());
    if changed_by == ChangedBy::Member
        && let Err(closed) = state.check_answer(proposal.status, true)
    {
        return Ok(Err(closed.into()));
    }
    let response = match checked(&planned, proposal) {
        Ok(response) => response,
        Err(refusal) => return Ok(Err(refusal)),
    };
    invitation.respond(response.clone(), changed_by, clock.now());
    store.store_invitations(connection, &[invitation]).await?;
    Ok(Ok(response))
}

pub async fn answer_in_project<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    secret: &str,
    gathering: GatheringId,
    proposal: &ResponseProposal,
) -> Outcome
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let link = instance.hash(secret);
    let answered = respond_in_project(
        store,
        suppliers,
        instance,
        &mut *transaction,
        &link,
        gathering,
        proposal,
    )
    .await?;
    finish(transactions, transaction, answered).await
}

struct AnswerInProject {
    project: ProjectId,
    opened: OpenedProject,
    gathering: GatheringId,
    today: Date,
}

async fn respond_in_project<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    link: &SecretHash,
    gathering: GatheringId,
    proposal: &ResponseProposal,
) -> Outcome {
    let today = instance.today();
    let Some(project) = store.project_of_link(connection, link).await? else {
        return Ok(Err(AnswerRefusal::NotFound));
    };
    if !suppliers.hold_project(connection, project).await? {
        return Ok(Err(AnswerRefusal::NotFound));
    }
    let Some(planned) = suppliers.project(connection, project, today).await? else {
        return Ok(Err(AnswerRefusal::NotFound));
    };
    let line_up = line_up_of(store, connection, project).await?;
    let Some(opened) = line_up.opened_by(link, planned.past) else {
        return Ok(Err(AnswerRefusal::NotFound));
    };
    let answer = AnswerInProject {
        project,
        opened,
        gathering,
        today,
    };
    if let Err(refusal) = check(store, suppliers, connection, &answer, proposal).await? {
        return Ok(Err(refusal));
    }
    let held = suppliers
        .hold_unended_gatherings(connection, &[project], today)
        .await?;
    let (response, stands) = match check(store, suppliers, connection, &answer, proposal).await? {
        Ok(checked) => checked,
        Err(refusal) => return Ok(Err(refusal)),
    };
    let member = opened.member;
    let declines = response.status() == ResponseStatus::Declined;
    if declines && !opened.in_line_up && !stands {
        if suppliers
            .hold_members_against_deletion(connection, &[member])
            .await?
            .is_empty()
        {
            return Ok(Err(AnswerRefusal::NotFound));
        }
        let mut line_up = line_up_of(store, connection, project).await?;
        let comment = response.comment().map(str::to_owned);
        line_up.decline(member, gathering, comment, instance.now());
        store.store_line_up(connection, &line_up).await?;
        return Ok(Ok(response));
    }
    let mut place = placement(
        store,
        suppliers,
        connection,
        (&[project], &held),
        &[member],
        today,
    )
    .await?;
    if place.members.is_empty() {
        return Ok(Err(AnswerRefusal::NotFound));
    }
    if !declines && !opened.in_line_up {
        let active = active_among(suppliers, connection, &[member]).await?;
        place
            .placement
            .join(project, &[member], &active, &mut own_links(instance))?;
    }
    let stored = place.placement.answer(
        gathering,
        member,
        response.clone(),
        instance.now(),
        &mut own_links(instance),
    )?;
    if !stored {
        return Ok(Err(AnswerRefusal::NotFound));
    }
    store_placement(store, connection, &place.placement).await?;
    Ok(Ok(response))
}

pub async fn active_among<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    ids: &[MemberId],
) -> Result<Vec<MemberId>, Failure> {
    let members = suppliers
        .members(connection, ids, crate::MemberOrder::LastNameFirst)
        .await?;
    let active = members.into_iter().filter(|member| member.active);
    Ok(active.map(|member| member.id).collect())
}

async fn check<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    answer: &AnswerInProject,
    proposal: &ResponseProposal,
) -> Result<Result<(Response, bool), AnswerRefusal>, Failure> {
    let Some(planned) = suppliers
        .gathering(connection, answer.gathering, answer.today)
        .await?
        .filter(|planned| planned.gathering.lies_in(answer.project))
    else {
        return Ok(Err(AnswerRefusal::NotFound));
    };
    let standings = store.standings_at(connection, &[answer.gathering]).await?;
    let own = own_standing(&standings, answer.gathering, answer.opened.member);
    if !opens(answer.opened, own) {
        return Ok(Err(AnswerRefusal::NotFound));
    }
    let state = LinkState::of(&planned.gathering, false);
    let late_decline = answer.opened.in_line_up;
    if let Err(closed) = state.check_answer(proposal.status, late_decline) {
        return Ok(Err(closed.into()));
    }
    let stands = own.is_some_and(Standing::stands);
    Ok(checked(&planned, proposal).map(|response| (response, stands)))
}

pub fn own_standing(
    standings: &[Standing],
    gathering: GatheringId,
    member: MemberId,
) -> Option<&Standing> {
    standings
        .iter()
        .find(|standing| standing.gathering == gathering && standing.member == member)
}

pub fn opens(opened: OpenedProject, own: Option<&Standing>) -> bool {
    if opened.in_line_up {
        own.is_some_and(Standing::stands)
    } else {
        !own.is_some_and(Standing::is_taken_off)
    }
}

#[cfg(test)]
mod tests {
    use participation_domain::{Phase, TakenOut};
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{
        NOW, Ports, accepted, cancelled, declined, gathering, in_phase, members, proof,
    };

    const WEEKEND: GatheringId = GatheringId(1);

    fn proposal(status: ResponseStatus) -> ResponseProposal {
        ResponseProposal {
            status,
            arrival: None,
            departure: None,
            beds: Some(participation_domain::BedsAnswer::None),
            bed_count: None,
            car: Some(participation_domain::CarAnswer::None),
            free_seats: None,
            comment: Some("ill".to_owned()),
        }
    }

    fn by_link(ports: &Ports, secret: &str, status: ResponseStatus) -> Outcome {
        let proposal = proposal(status);
        run(answer_invitation(
            ports, ports, ports, ports, secret, &proposal,
        ))
    }

    fn in_project(ports: &Ports, secret: &str, status: ResponseStatus) -> Outcome {
        let proposal = proposal(status);
        run(answer_in_project(
            ports, ports, ports, ports, secret, WEEKEND, &proposal,
        ))
    }

    fn by_organizer(ports: &Ports, id: i64) -> Outcome {
        let proposal = proposal(ResponseStatus::Accepted);
        let id = InvitationId(id);
        run(answer_for_member(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            id,
            &proposal,
        ))
    }

    fn asked() -> Ports {
        Ports::with_members(&[4])
            .with_gathering(gathering(1, &[7]))
            .with_gathering(gathering(2, &[7]))
            .with_project(7, &[])
            .with_asked(7, 4, &[1])
    }

    #[test]
    fn a_member_answers_under_the_lock_of_the_invitation() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[]))
            .with_notified(1, 4);
        assert!(
            by_link(&ports, "link-1-4", ResponseStatus::Declined)
                .unwrap()
                .is_ok()
        );
        assert_eq!(
            ports.journal(),
            Journal::of(&["lock invitation by link", "store invitations 4@1", "commit"])
        );
        let answer = ports.invitation(1, 4).unwrap().answer().cloned().unwrap();
        assert_eq!(answer.response, declined("ill"));
        assert_eq!(answer.changed_by, ChangedBy::Member);
        assert_eq!(answer.changed_at, NOW);
    }

    #[test]
    fn an_unknown_or_revoked_secret_and_a_secret_of_the_other_kind_open_nothing() {
        let ports = asked().with_notified(1, 4);
        for secret in ["unknown", "project-7-4"] {
            let answered = by_link(&ports, secret, ResponseStatus::Accepted);
            assert_eq!(answered.unwrap(), Err(AnswerRefusal::NotFound), "{secret}");
        }
        for secret in ["unknown", "link-1-4"] {
            let answered = in_project(&ports, secret, ResponseStatus::Accepted);
            assert_eq!(answered.unwrap(), Err(AnswerRefusal::NotFound), "{secret}");
        }
        let revoked = run(crate::revoke_project_link(
            &ports,
            &ports,
            &ports,
            &proof(),
            ProjectId(7),
            MemberId(4),
        ));
        assert_eq!(revoked.unwrap(), Ok(()));
        let answered = in_project(&ports, "project-7-4", ResponseStatus::Accepted);
        assert_eq!(answered.unwrap(), Err(AnswerRefusal::NotFound));
    }

    #[test]
    fn a_closed_link_refuses_the_member_before_the_values_and_lets_the_organizer_answer() {
        for (planned, state) in [
            (cancelled(gathering(1, &[])), LinkState::Cancelled),
            (in_phase(Phase::Begun, gathering(1, &[])), LinkState::Begun),
            (
                in_phase(Phase::DeadlinePassed, gathering(1, &[])),
                LinkState::DeadlinePassed,
            ),
        ] {
            let ports = Ports::with_members(&[4])
                .with_gathering(planned)
                .with_notified(1, 4);
            assert_eq!(
                by_link(&ports, "link-1-4", ResponseStatus::Accepted).unwrap(),
                Err(AnswerRefusal::Closed(state))
            );
            assert!(!ports.journal().holds("commit"));
            assert!(by_organizer(&ports, 104).unwrap().is_ok());
        }
    }

    #[test]
    fn a_taken_out_member_learns_it_through_the_link_and_the_organizer_finds_nothing() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[7]))
            .with_taken_out(1, 4, TakenOut::ByHand);
        assert_eq!(
            by_link(&ports, "link-1-4", ResponseStatus::Declined).unwrap(),
            Err(AnswerRefusal::Closed(LinkState::TakenOut))
        );
        assert_eq!(
            by_organizer(&ports, 104).unwrap(),
            Err(AnswerRefusal::NotFound)
        );
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_decline_of_an_asked_member_is_kept_without_an_invitation() {
        let ports = asked();
        let answered = in_project(&ports, "project-7-4", ResponseStatus::Declined);
        assert_eq!(answered.unwrap(), Ok(declined("ill")));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold project 7",
                "hold gatherings of 7",
                "hold members 4",
                "store line-up 7 with 4",
                "commit",
            ])
        );
        assert!(ports.invitation(1, 4).is_none());
        assert_eq!(ports.declines(7, 4)[0].comment.as_deref(), Some("ill"));
        assert_eq!(ports.line_up(7).asked(), members(&[4]));
    }

    #[test]
    fn a_decline_of_an_asked_member_who_stands_there_is_the_response_of_that_invitation() {
        let ports = asked().with_placed(1, 4);
        let answered = in_project(&ports, "project-7-4", ResponseStatus::Declined);
        assert!(answered.unwrap().is_ok());
        assert_eq!(ports.declines(7, 4), []);
        assert!(ports.line_up(7).asks(MemberId(4)));
        let invitation = ports.invitation(1, 4).unwrap();
        assert!(invitation.answer().is_some() && invitation.is_notified());
    }

    #[test]
    fn an_acceptance_of_an_asked_member_joins_the_line_up_and_places_the_member() {
        let ports = asked().with_decline(7, 4, 2);
        let answered = in_project(&ports, "project-7-4", ResponseStatus::Tentative);
        assert!(answered.unwrap().is_ok());
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold project 7",
                "hold gatherings of 7",
                "hold members 4",
                "lock invitations of 4 at 1,2",
                "store line-up 7 with 4",
                "store invitations 4@1,4@2",
                "commit",
            ])
        );
        assert!(ports.line_up(7).holds(MemberId(4)));
        assert_eq!(ports.line_up(7).asked(), []);
        let other = ports.invitation(2, 4).unwrap();
        assert_eq!(other.answer().unwrap().response, declined("ill"));
    }

    #[test]
    fn a_refused_answer_in_a_project_holds_no_gathering() {
        let ports = Ports::with_members(&[4])
            .with_gathering(in_phase(Phase::DeadlinePassed, gathering(1, &[7])))
            .with_project(7, &[])
            .with_asked(7, 4, &[]);
        assert_eq!(
            in_project(&ports, "project-7-4", ResponseStatus::Declined).unwrap(),
            Err(AnswerRefusal::Closed(LinkState::DeadlinePassed))
        );
        assert_eq!(ports.journal(), Journal::of(&["hold project 7"]));
    }

    #[test]
    fn a_member_of_the_line_up_answers_only_where_the_member_stands() {
        let standing = || {
            Ports::with_members(&[4])
                .with_project(7, &[4])
                .with_link(7, 4)
        };
        let late = standing()
            .with_gathering(in_phase(Phase::DeadlinePassed, gathering(1, &[7])))
            .with_notified(1, 4);
        let declines = in_project(&late, "project-7-4", ResponseStatus::Declined);
        assert!(declines.unwrap().is_ok());
        let taken_out = standing()
            .with_gathering(gathering(1, &[7]))
            .with_taken_out(1, 4, TakenOut::WithLineUp);
        let elsewhere = standing().with_gathering(gathering(1, &[8]));
        for ports in [taken_out, elsewhere] {
            let answered = in_project(&ports, "project-7-4", ResponseStatus::Declined);
            assert_eq!(answered.unwrap(), Err(AnswerRefusal::NotFound));
        }
    }

    #[test]
    fn a_gathering_an_asked_member_was_taken_off_by_hand_is_closed_to_the_link() {
        let ports = asked().with_taken_out(1, 4, TakenOut::ByHand);
        let answered = in_project(&ports, "project-7-4", ResponseStatus::Accepted);
        assert_eq!(answered.unwrap(), Err(AnswerRefusal::NotFound));
        assert!(!ports.line_up(7).holds(MemberId(4)));
    }

    #[test]
    fn an_answer_that_cannot_be_stored_commits_no_join() {
        let ports = asked().failing_at("store invitations 4@1,4@2");
        assert!(in_project(&ports, "project-7-4", ResponseStatus::Accepted).is_err());
        assert!(!ports.journal().holds("commit"));
        let ports = asked()
            .with_answer(2, 4, accepted())
            .failing_at("hold gatherings of 7");
        assert!(in_project(&ports, "project-7-4", ResponseStatus::Accepted).is_err());
        assert!(!ports.journal().holds("commit"));
    }
}
