use std::fmt::Write;

use participation_domain::{
    GatheringId, Join, JoinOutcome, JoiningProject, LineUp, MemberId, ProjectId, Standing,
};
use time::Date;
use use_case::{Failure, Transactions};

use crate::placing::distinct;
use crate::{
    Instance, JoinRefusal, Member, MemberOrder, OrganizerProof, PlannedProject, Secrets, Store,
    Suppliers,
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct JoinProposal {
    pub projects: Vec<ProjectId>,
    pub first_day: Date,
    pub last_day: Date,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct JoinedProject {
    pub id: ProjectId,
    pub name: String,
    pub entering: usize,
    pub asked_after_decline: usize,
    pub asked_without_answer: usize,
    pub from_line_up: usize,
    pub old_link: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct JoinCheck {
    pub invited_count: usize,
    pub projects: Vec<JoinedProject>,
    pub leaving: Vec<Member>,
    pub confirmation: String,
}

pub fn confirmation_of(outcome: &JoinOutcome, secrets: &impl Secrets) -> String {
    let hash = secrets.hash(&outcome.canonical_text());
    hash.0.iter().fold(String::new(), |mut text, byte| {
        write!(text, "{byte:02x}").expect("writing to a string cannot fail");
        text
    })
}

pub fn joining_projects(by_name: &[PlannedProject]) -> Vec<JoiningProject> {
    by_name
        .iter()
        .map(|project| JoiningProject {
            id: project.id,
            first_day: project.first_day,
        })
        .collect()
}

pub fn concerned_members(line_ups: &[LineUp], standings: &[Standing]) -> Vec<MemberId> {
    let in_line_ups = line_ups
        .iter()
        .flat_map(|line_up| line_up.members().iter().copied());
    distinct(in_line_ups.chain(standings.iter().map(|standing| standing.member)))
}

pub async fn check_join<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    gathering: GatheringId,
    proposal: &JoinProposal,
) -> Result<Result<JoinCheck, JoinRefusal>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let today = instance.today();
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let joining = match suppliers
        .joining_projects(connection, gathering, &proposal.projects, today)
        .await?
    {
        Ok(joining) => joining,
        Err(refusal) => return Ok(Err(refusal)),
    };
    let by_name = suppliers
        .projects_by_name(connection, &joining, today)
        .await?;
    let line_ups = store.line_ups(connection, &proposal.projects).await?;
    let standings = store.standings_at(connection, &[gathering]).await?;
    let members = suppliers
        .members(
            connection,
            &concerned_members(&line_ups, &standings),
            MemberOrder::LastNameFirst,
        )
        .await?;
    transactions.commit(transaction).await?;
    let join = Join {
        gathering,
        first_day: proposal.first_day,
        last_day: proposal.last_day,
        projects: proposal.projects.clone(),
        joining_by_name: joining_projects(&by_name),
    };
    let active: Vec<MemberId> = members
        .iter()
        .filter(|member| member.active)
        .map(|member| member.id)
        .collect();
    let outcome = JoinOutcome::of(&join, &standings, &line_ups, &active, today);
    Ok(Ok(check_of(&outcome, &by_name, members, instance)))
}

fn check_of(
    outcome: &JoinOutcome,
    by_name: &[PlannedProject],
    mut members: Vec<Member>,
    secrets: &impl Secrets,
) -> JoinCheck {
    let name_of = |id: ProjectId| {
        let project = by_name.iter().find(|project| project.id == id);
        project
            .map(|project| project.name.clone())
            .unwrap_or_default()
    };
    let asked = outcome.asked();
    members.retain(|member| asked.contains(&member.id));
    JoinCheck {
        invited_count: outcome.invited().len(),
        projects: outcome
            .projects()
            .iter()
            .map(|(id, coming)| JoinedProject {
                id: *id,
                name: name_of(*id),
                entering: outcome.entering().len(),
                asked_after_decline: outcome.asked_after_decline().len(),
                asked_without_answer: outcome.asked_without_answer().len(),
                from_line_up: coming.len(),
                old_link: outcome.project_of_old_link() == Some(*id),
            })
            .collect(),
        leaving: members,
        confirmation: confirmation_of(outcome, secrets),
    }
}

#[cfg(test)]
mod tests {
    use participation_domain::SecretHash;
    use use_case::testing::run;

    use super::*;
    use crate::testing::{Ports, TODAY, accepted, declined, gathering, proof};
    use crate::{JoinObstacle, Secret};

    struct Sha256OfOneText;

    const TEXT: &str = "invited 1,2,3\nentering 1\ndeclined 2\nnever answered 3\nproject 7 from line-up 4\nold link 7\n";
    const SHA_256: &str = "56f076c4720da07703220f4203806b0e51a9acf9be3d89c750cec6154c71dfe2";

    impl Secrets for Sha256OfOneText {
        fn create(&self) -> Result<Secret, Failure> {
            unreachable!("a confirmation needs no new secret")
        }

        fn hash(&self, text: &str) -> SecretHash {
            assert_eq!(text, TEXT);
            let byte = |start| u8::from_str_radix(&SHA_256[start..start + 2], 16).unwrap();
            SecretHash((0..SHA_256.len()).step_by(2).map(byte).collect())
        }
    }

    fn three_invited() -> Ports {
        Ports::with_members(&[1, 2, 3, 4])
            .with_gathering(gathering(1, &[]))
            .with_project(7, &[4])
            .with_answer(1, 1, accepted())
            .with_answer(1, 2, declined("ill"))
            .with_notified(1, 3)
    }

    fn checked(ports: &Ports, id: i64, projects: &[i64]) -> Result<JoinCheck, JoinRefusal> {
        let proposal = JoinProposal {
            projects: projects.iter().copied().map(ProjectId).collect(),
            first_day: TODAY,
            last_day: TODAY,
        };
        run(check_join(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            GatheringId(id),
            &proposal,
        ))
        .unwrap()
    }

    #[test]
    fn the_confirmation_of_a_known_outcome_keeps_its_value() {
        let join = Join {
            gathering: GatheringId(1),
            first_day: TODAY,
            last_day: TODAY,
            projects: vec![ProjectId(7)],
            joining_by_name: vec![JoiningProject {
                id: ProjectId(7),
                first_day: None,
            }],
        };
        let ports = three_invited();
        let standings: Vec<Standing> = (1..=3)
            .filter_map(|member| ports.invitation(1, member))
            .map(|invitation| invitation.standing())
            .collect();
        let active = [MemberId(4)];
        let outcome = JoinOutcome::of(&join, &standings, &[ports.line_up(7)], &active, TODAY);
        assert_eq!(confirmation_of(&outcome, &Sha256OfOneText), SHA_256);
    }

    #[test]
    fn a_check_counts_every_fate_names_who_leaves_in_order_and_asks_for_members_once() {
        let ports = three_invited();
        let check = checked(&ports, 1, &[7]).unwrap();
        assert_eq!(
            ports.calls(),
            ["joining projects", "projects", "members by last name"]
        );
        assert_eq!(check.invited_count, 3);
        assert_eq!(
            check.projects,
            [JoinedProject {
                id: ProjectId(7),
                name: "Project 7".to_owned(),
                entering: 1,
                asked_after_decline: 1,
                asked_without_answer: 1,
                from_line_up: 1,
                old_link: true,
            }]
        );
        let leaving: Vec<i64> = check.leaving.iter().map(|member| member.id.0).collect();
        assert_eq!(leaving, [3, 2]);
    }

    #[test]
    fn a_refusal_of_planning_comes_back_in_own_words() {
        let ports = three_invited();
        let gone = JoinObstacle::ProjectGone(ProjectId(8));
        assert_eq!(
            checked(&ports, 1, &[7, 8]),
            Err(JoinRefusal::Refused(vec![gone]))
        );
        assert_eq!(checked(&ports, 9, &[7]), Err(JoinRefusal::NotFound));
    }
}
