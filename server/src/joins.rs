use std::fmt::Write;

use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sqlx::PgConnection;
use time::Date;
use utoipa::ToSchema;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::access::Organizer;
use crate::api::AppState;
use crate::gatherings;
use crate::invitations;
use crate::line_ups;
use crate::project_links;
use crate::secret;
use crate::validation::invalid;

time::serde::format_description!(iso_date, Date, "[year]-[month]-[day]");

/// The projects a gathering would lie in after a save and its first and last day, as the form holds them.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinCheckInput {
    #[serde(default)]
    pub project_ids: Vec<i64>,
    /// The first day as the form holds it, which decides the project of the old link.
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub first_day: Date,
    /// The last day as the form holds it. Before today no member of a line-up comes.
    #[serde(with = "iso_date")]
    #[schema(value_type = String, format = Date)]
    pub last_day: Date,
}

/// What a join does for one project the gathering does not lie in yet.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinedProject {
    pub id: i64,
    pub name: String,
    /// Invited members who enter the line-up because they accepted or accepted tentatively.
    pub entering: i64,
    /// Invited members who leave the gathering and become asked in the project.
    pub asked: i64,
    /// Those of the asked members who declined.
    pub declined: i64,
    /// Those of the asked members who never answered.
    pub never_answered: i64,
    /// Active members of the line-up who come to the gathering. 0 while the last day of the check lies before today.
    pub from_line_up: i64,
    /// Whether the old links of the members who become asked lead to this project. True for exactly one joining project.
    pub old_link: bool,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LeavingMember {
    pub first_name: String,
    pub last_name: String,
}

/// The outcome of a join as it stands now. Invited members whom a line-up of a project of the gathering after the save holds are left as they are and counted nowhere but in `invitedCount`.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct JoinCheck {
    /// The members who stand at the gathering.
    pub invited_count: i64,
    /// The projects the gathering does not lie in yet, in ascending order of their ids.
    pub projects: Vec<JoinedProject>,
    /// The members who leave the gathering, by last name and then first name.
    pub leaving: Vec<LeavingMember>,
    /// Stands for exactly this outcome. A save carries it as `joinConfirmation`.
    pub confirmation: String,
}

pub struct OutcomeChanged;

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new().routes(routes!(check_join))
}

#[deprecated(
    note = "transitional receiver of an event of Planning in the old code of Participation, removed by the change that moves Participation"
)]
pub async fn projects_changed(
    connection: &mut PgConnection,
    gathering_id: i64,
    joined: &[i64],
    confirmation: Option<&str>,
    today: Date,
) -> Result<Result<(), OutcomeChanged>, sqlx::Error> {
    let mut expected = None;
    if !joined.is_empty() {
        if let Some(confirmation) = confirmation {
            lock_members_and_invitations(connection, gathering_id).await?;
            let outcome = stored_outcome(connection, gathering_id, joined, today).await?;
            if outcome.confirmation() != confirmation {
                return Ok(Err(OutcomeChanged));
            }
            outcome.store(connection, gathering_id, today).await?;
            expected = Some(outcome.coming_from_line_ups());
        } else if members_are_invited(connection, gathering_id).await? {
            return Ok(Err(OutcomeChanged));
        }
    }
    let (placed, _) = invitations::place_line_ups(connection, &[gathering_id], None, today).await?;
    if expected.is_some_and(|expected| expected != placed) {
        return Ok(Err(OutcomeChanged));
    }
    Ok(Ok(()))
}

async fn lock_members_and_invitations(
    connection: &mut PgConnection,
    gathering_id: i64,
) -> Result<(), sqlx::Error> {
    sqlx::query("SELECT 1 FROM members WHERE id IN (SELECT member_id FROM invitations WHERE gathering_id = $1) ORDER BY id FOR KEY SHARE")
        .bind(gathering_id)
        .execute(&mut *connection)
        .await?;
    sqlx::query("SELECT 1 FROM invitations WHERE gathering_id = $1 ORDER BY id FOR UPDATE")
        .bind(gathering_id)
        .execute(connection)
        .await
        .map(|_| ())
}

async fn members_are_invited(
    connection: &mut PgConnection,
    gathering_id: i64,
) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM invitations WHERE gathering_id = $1 AND taken_out IS NULL)",
    )
    .bind(gathering_id)
    .fetch_one(connection)
    .await
}

async fn stored_outcome(
    connection: &mut PgConnection,
    gathering_id: i64,
    joined: &[i64],
    today: Date,
) -> Result<Outcome, sqlx::Error> {
    let gathering = gatherings::find(connection, gathering_id, today)
        .await?
        .ok_or(sqlx::Error::RowNotFound)?;
    let days = (gathering.first_day, gathering.last_day);
    Outcome::read(
        connection,
        gathering_id,
        &gathering.project_ids,
        joined,
        days,
        today,
    )
    .await
}

#[derive(sqlx::FromRow)]
struct InvitedMember {
    invitation_id: i64,
    member_id: i64,
    secret_hash: Option<Vec<u8>>,
    status: Option<String>,
    comment: Option<String>,
    first_name: String,
    last_name: String,
    /// Whether a line-up of a project the gathering lies in after the save holds the member, so the join leaves the member as is.
    held: bool,
}

impl InvitedMember {
    fn enters(&self) -> bool {
        !self.held
            && self
                .status
                .as_deref()
                .is_some_and(|status| status != "declined")
    }

    fn becomes_asked(&self) -> bool {
        !self.held
            && self
                .status
                .as_deref()
                .is_none_or(|status| status == "declined")
    }

    fn declined(&self) -> bool {
        self.status.as_deref() == Some("declined")
    }
}

/// The outcome of a join under the state it was read from, with the members behind each count.
struct Outcome {
    invited: Vec<InvitedMember>,
    /// The projects the gathering joins with their names and the members of their line-ups who come, in ascending order of their ids.
    projects: Vec<(i64, String, Vec<i64>)>,
    old_link: Option<i64>,
}

impl Outcome {
    async fn read(
        connection: &mut PgConnection,
        id: i64,
        project_ids: &[i64],
        joining: &[i64],
        (first_day, last_day): (Date, Date),
        today: Date,
    ) -> Result<Self, sqlx::Error> {
        let invited: Vec<InvitedMember> = sqlx::query_as("SELECT invitations.id AS invitation_id, invitations.member_id, invitations.secret_hash, responses.status, responses.comment, members.first_name, members.last_name, EXISTS (SELECT 1 FROM line_ups WHERE line_ups.member_id = invitations.member_id AND line_ups.project_id = ANY($2)) AS held FROM invitations JOIN members ON members.id = invitations.member_id LEFT JOIN responses ON responses.invitation_id = invitations.id WHERE invitations.gathering_id = $1 AND invitations.taken_out IS NULL ORDER BY lower(members.last_name), lower(members.first_name), invitations.member_id")
            .bind(id)
            .bind(project_ids)
            .fetch_all(&mut *connection)
            .await?;
        let names: Vec<(i64, String)> =
            sqlx::query_as("SELECT id, name FROM projects WHERE id = ANY($1) ORDER BY id")
                .bind(joining)
                .fetch_all(&mut *connection)
                .await?;
        let coming: Vec<(i64, i64)> = sqlx::query_as("SELECT line_ups.project_id, line_ups.member_id FROM line_ups JOIN members ON members.id = line_ups.member_id LEFT JOIN invitations ON invitations.gathering_id = $1 AND invitations.member_id = line_ups.member_id WHERE line_ups.project_id = ANY($2) AND $3 >= $4 AND members.active AND (invitations.id IS NULL OR invitations.taken_out = 'line_up') ORDER BY 1, 2")
            .bind(id)
            .bind(joining)
            .bind(last_day)
            .bind(today)
            .fetch_all(&mut *connection)
            .await?;
        let old_link: Option<i64> = sqlx::query_scalar("SELECT projects.id FROM projects LEFT JOIN gathering_projects ON gathering_projects.project_id = projects.id LEFT JOIN gatherings ON gatherings.id = gathering_projects.gathering_id WHERE projects.id = ANY($1) GROUP BY projects.id, projects.name ORDER BY LEAST(min(gatherings.first_day), $2), lower(projects.name), projects.id LIMIT 1")
            .bind(joining)
            .bind(first_day)
            .fetch_optional(connection)
            .await?;
        let projects = names
            .into_iter()
            .map(|(project_id, name)| {
                let members = coming
                    .iter()
                    .filter(|(coming_to, _)| *coming_to == project_id)
                    .map(|(_, member_id)| *member_id)
                    .collect();
                (project_id, name, members)
            })
            .collect();
        Ok(Self {
            invited,
            projects,
            old_link,
        })
    }

    /// Whether the join makes the member asked. Without a joining project nobody becomes asked.
    fn asks(&self, member: &InvitedMember) -> bool {
        !self.projects.is_empty() && member.becomes_asked()
    }

    fn ids(&self, select: impl Fn(&InvitedMember) -> bool) -> Vec<i64> {
        let mut ids: Vec<i64> = self
            .invited
            .iter()
            .filter(|member| select(member))
            .map(|member| member.member_id)
            .collect();
        ids.sort_unstable();
        ids
    }

    fn coming_from_line_ups(&self) -> Vec<i64> {
        let mut members: Vec<i64> = self
            .projects
            .iter()
            .flat_map(|(_, _, coming)| coming.iter().copied())
            .collect();
        members.sort_unstable();
        members.dedup();
        members
    }

    fn confirmation(&self) -> String {
        confirmation(
            &self.ids(|_| true),
            &self.ids(InvitedMember::enters),
            &self.ids(|member| self.asks(member) && member.declined()),
            &self.ids(|member| self.asks(member) && !member.declined()),
            &self
                .projects
                .iter()
                .map(|(id, _, coming)| (*id, coming.clone()))
                .collect::<Vec<_>>(),
            self.old_link
                .filter(|_| self.invited.iter().any(|member| self.asks(member))),
        )
    }

    fn check(&self) -> JoinCheck {
        let count = |select: &dyn Fn(&InvitedMember) -> bool| {
            i64::try_from(self.invited.iter().filter(|member| select(member)).count())
                .unwrap_or(i64::MAX)
        };
        let entering = count(&InvitedMember::enters);
        let declined = count(&|member| self.asks(member) && member.declined());
        let never_answered = count(&|member| self.asks(member) && !member.declined());
        JoinCheck {
            invited_count: count(&|_| true),
            projects: self
                .projects
                .iter()
                .map(|(id, name, coming)| JoinedProject {
                    id: *id,
                    name: name.clone(),
                    entering,
                    asked: declined + never_answered,
                    declined,
                    never_answered,
                    from_line_up: i64::try_from(coming.len()).unwrap_or(i64::MAX),
                    old_link: self.old_link == Some(*id),
                })
                .collect(),
            leaving: self
                .invited
                .iter()
                .filter(|member| self.asks(member))
                .map(|member| LeavingMember {
                    first_name: member.first_name.clone(),
                    last_name: member.last_name.clone(),
                })
                .collect(),
            confirmation: self.confirmation(),
        }
    }

    /// Lets the members who declined or never answered become asked in each joined project and leave the gathering, with the old link for the project of the old link and each decline stored for each project, then puts the members who accepted in each line-up. The caller holds the locks of the projects, of their gatherings and of the invitations.
    async fn store(
        &self,
        connection: &mut PgConnection,
        id: i64,
        today: Date,
    ) -> Result<(), sqlx::Error> {
        let joining: Vec<i64> = self.projects.iter().map(|(id, _, _)| *id).collect();
        let asked: Vec<&InvitedMember> = self
            .invited
            .iter()
            .filter(|member| self.asks(member))
            .collect();
        for &project_id in &joining {
            for member in &asked {
                let old_link = member
                    .secret_hash
                    .as_deref()
                    .filter(|_| self.old_link == Some(project_id))
                    .map(|secret_hash| (id, secret_hash));
                project_links::ask_through_join(connection, project_id, member.member_id, old_link)
                    .await?;
                if member.declined() {
                    project_links::store_decline(
                        connection,
                        project_id,
                        member.member_id,
                        id,
                        member.comment.as_deref(),
                    )
                    .await?;
                }
            }
        }
        let leaving: Vec<i64> = asked.iter().map(|member| member.invitation_id).collect();
        invitations::delete(connection, &leaving).await?;
        let entering = self.ids(InvitedMember::enters);
        for &project_id in &joining {
            line_ups::join_line_up(connection, project_id, &entering, today).await?;
        }
        Ok(())
    }
}

/// The hex SHA-256 of a canonical form of the outcome of a join, which stands for exactly the members behind each count and, when a member becomes asked, the project of the old link. Each list of members is in ascending order, and the projects are in ascending order of their ids.
fn confirmation(
    invited: &[i64],
    entering: &[i64],
    declined: &[i64],
    never_answered: &[i64],
    from_line_up: &[(i64, Vec<i64>)],
    old_link: Option<i64>,
) -> String {
    let list = |ids: &[i64]| ids.iter().map(i64::to_string).collect::<Vec<_>>().join(",");
    let mut canonical = format!(
        "invited {}\nentering {}\ndeclined {}\nnever answered {}\n",
        list(invited),
        list(entering),
        list(declined),
        list(never_answered)
    );
    for (project_id, coming) in from_line_up {
        writeln!(
            canonical,
            "project {project_id} from line-up {}",
            list(coming)
        )
        .expect("writing to a string cannot fail");
    }
    if let Some(project_id) = old_link {
        writeln!(canonical, "old link {project_id}").expect("writing to a string cannot fail");
    }
    secret::hex_sha256(&canonical)
}

#[utoipa::path(
    post,
    path = "/api/gatherings/{id}/join-check",
    params(("id" = i64, Path, description = "Id of the gathering")),
    request_body = JoinCheckInput,
    responses(
        (status = 200, description = "The outcome of the join as it stands now. Nothing is stored.", body = JoinCheck),
        (status = 401, description = "No valid organizer session"),
        (status = 404, description = "No such gathering"),
        (status = 422, description = "The gathering is cancelled or has ended, or a project is gone", body = crate::validation::ValidationErrors),
    )
)]
async fn check_join(
    _: Organizer,
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<JoinCheckInput>,
) -> Response {
    join_check(
        &state,
        id,
        &input.project_ids,
        (input.first_day, input.last_day),
    )
    .await
    .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
}

async fn join_check(
    state: &AppState,
    id: i64,
    project_ids: &[i64],
    days: (Date, Date),
) -> Result<Response, sqlx::Error> {
    let today = state.time_zone.today();
    let mut transaction = state.pool.begin().await?;
    sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        .execute(&mut *transaction)
        .await?;
    let joining =
        match gatherings::projects_to_join(&mut transaction, id, project_ids, today).await? {
            None => return Ok(StatusCode::NOT_FOUND.into_response()),
            Some(Err(errors)) => return Ok(invalid(errors)),
            Some(Ok(joining)) => joining,
        };
    let outcome = Outcome::read(&mut transaction, id, project_ids, &joining, days, today).await?;
    transaction.rollback().await?;
    Ok(Json(outcome.check()).into_response())
}

#[cfg(test)]
mod tests {
    use super::confirmation;

    #[test]
    fn equal_outcomes_have_equal_confirmations() {
        let one = confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![4])], Some(7));
        let other = confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![4])], Some(7));
        assert_eq!(one, other);
        assert_eq!(one.len(), 64);
    }

    #[test]
    fn outcomes_with_equal_counts_and_other_members_differ() {
        let one = confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![4])], Some(7));
        for other in [
            confirmation(&[1, 2, 3], &[2], &[1], &[3], &[(7, vec![4])], Some(7)),
            confirmation(&[1, 2, 3], &[1], &[3], &[2], &[(7, vec![4])], Some(7)),
            confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![5])], Some(7)),
            confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(8, vec![4])], Some(7)),
            confirmation(&[1, 2, 6], &[1], &[2], &[3], &[(7, vec![4])], Some(7)),
            confirmation(&[1, 2, 3], &[1], &[2], &[3], &[(7, vec![4])], Some(8)),
        ] {
            assert_ne!(one, other);
        }
    }
}

#[cfg(test)]
mod integration {
    use axum::body::Body;
    use axum::http::{Request, header};
    use serde_json::{Value, json};

    use super::*;
    use crate::api;
    use crate::database::testing::until_requests_wait;
    use crate::invitations::testing::gathering;
    use crate::line_ups::testing::{
        gathering_with, invite_and_accept, join, not_notified, refused,
    };
    use crate::project_links::testing::{Instance, create, instance, maybe, no, revoke, yes};

    #[tokio::test]
    async fn join_with_invitations_without_confirmation() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        invite_and_accept(&instance.pool, gathering).await;
        let path = format!("/api/gatherings/{gathering}");
        let (status, body) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[project]))
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("changed"));
        let (_, stored) = instance.send("GET", &path, &Value::Null).await;
        assert_eq!(stored["projectIds"], json!([]));
        assert_eq!(
            instance.standing(gathering).await,
            vec![("Clara".to_owned(), true)]
        );
    }

    #[tokio::test]
    async fn join_waits_for_an_invitation_in_progress() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        let member = invitations::testing::member(&instance.pool, "Clara", "de").await;
        let mut inviting = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
            .bind(gathering)
            .execute(&mut *inviting)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true)",
        )
        .bind(gathering)
        .bind(member)
        .execute(&mut *inviting)
        .await
        .unwrap();
        let joining = tokio::spawn({
            let pool = instance.pool.clone();
            let cookie = instance.cookie.clone();
            async move {
                invitations::testing::send(
                    api::testing::state(pool),
                    &cookie,
                    "PUT",
                    &format!("/api/gatherings/{gathering}"),
                    &gathering_with(3, 4, &[project]),
                )
                .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        inviting.commit().await.unwrap();
        let (status, body) = joining.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("changed"));
    }

    #[tokio::test]
    async fn join_refused_for_cancelled_and_ended() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let cancelled = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        sqlx::query("UPDATE gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&instance.pool)
            .await
            .unwrap();
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{cancelled}"),
                &gathering_with(3, 4, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, refused("cancelled"));
        let ended = invitations::testing::gathering(&instance.pool, "Probe", -3, -1).await;
        let (status, body) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{ended}"),
                &gathering_with(-3, -1, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "gathering", "code": "ended" }] })
        );
    }

    #[tokio::test]
    async fn leave_with_invitations() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        join(&instance.pool, gathering, project).await;
        invite_and_accept(&instance.pool, gathering).await;
        let path = format!("/api/gatherings/{gathering}");
        let (status, kept) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[project]))
            .await;
        assert_eq!(status, StatusCode::OK, "{kept}");
        let (status, left) = instance
            .send("PUT", &path, &gathering_with(3, 4, &[]))
            .await;
        assert_eq!(status, StatusCode::OK, "{left}");
        assert_eq!(left["projectIds"], json!([]));
        assert_eq!(
            instance.standing(gathering).await,
            vec![("Clara".to_owned(), true)]
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn new_gathering_draws_from_the_line_up() {
        let instance = line_ups::testing::instance().await;
        let oratorio = instance.create("Weihnachtsoratorium").await;
        let passion = instance.create("Passion").await;
        let clara = instance.member("Clara").await;
        let ben = instance.member("Ben").await;
        let erik = instance.member("Erik").await;
        instance.add(oratorio, &[clara, ben, erik]).await;
        instance.add(passion, &[clara]).await;
        instance.set_active(erik, false).await;
        let (status, created) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(3, 4, &[oratorio]),
            )
            .await;
        assert_eq!(status, StatusCode::CREATED, "{created}");
        let id = created["id"].as_i64().unwrap();
        assert_eq!(instance.standing(id).await, not_notified(&["Ben", "Clara"]));
        let (_, both) = instance
            .send(
                "POST",
                "/api/gatherings",
                &gathering_with(5, 6, &[oratorio, passion]),
            )
            .await;
        let both = both["id"].as_i64().unwrap();
        assert_eq!(
            instance.standing(both).await,
            not_notified(&["Ben", "Clara"])
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn existing_gathering_joins_a_project() {
        let instance = line_ups::testing::instance().await;
        let project = instance.create("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        let (status, joined) = instance
            .send(
                "PUT",
                &format!("/api/gatherings/{gathering}"),
                &gathering_with(3, 4, &[project]),
            )
            .await;
        assert_eq!(status, StatusCode::OK, "{joined}");
        assert_eq!(instance.standing(gathering).await, not_notified(&["Clara"]));
        assert_eq!(instance.mails().await, 0);
    }

    fn old_links(check: &Value) -> Vec<(i64, bool)> {
        check["projects"]
            .as_array()
            .unwrap()
            .iter()
            .map(|project| {
                (
                    project["id"].as_i64().unwrap(),
                    project["oldLink"].as_bool().unwrap(),
                )
            })
            .collect()
    }

    #[tokio::test]
    async fn join_with_responses() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let ben = instance.member("Ben").await;
        let tina = instance.member("Tina").await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        for (member, body) in [(ben, yes()), (tina, maybe()), (clara, no("Bin im Urlaub"))] {
            let secret = instance.invitation_link(advent, member).await;
            instance.respond(&secret, &body).await;
        }
        instance.invitation_link(advent, hanna).await;
        let mails = instance.mails().await;
        let check = instance.check(advent, &[project]).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(check.json["invitedCount"], 4);
        assert_eq!(
            check.json["projects"],
            json!([{ "id": project, "name": "Weihnachtsoratorium", "entering": 2, "asked": 2, "declined": 1, "neverAnswered": 1, "fromLineUp": 1, "oldLink": true }])
        );
        assert_eq!(
            check.json["leaving"],
            json!([{ "firstName": "Clara", "lastName": "Tester" }, { "firstName": "Hanna", "lastName": "Tester" }])
        );
        assert_eq!(check.json["confirmation"].as_str().unwrap().len(), 64);
        assert_eq!(instance.standing(advent, lena).await, None);
        assert!(!instance.has_link_row(project, clara).await);

        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(joined.json["projectIds"], json!([project]));
        assert_eq!(instance.line_up(project).await, vec![lena, ben, tina]);
        assert_eq!(
            instance.standing(advent, ben).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(
            instance.standing(advent, tina).await,
            Some((true, true, Some("tentative".to_owned())))
        );
        assert_eq!(instance.standing(advent, clara).await, None);
        assert_eq!(instance.standing(advent, hanna).await, None);
        assert!(instance.asked(project, clara).await);
        assert!(instance.asked(project, hanna).await);
        assert_eq!(
            instance.decline_comment(project, clara, advent).await,
            Some("Bin im Urlaub".to_owned())
        );
        assert_eq!(instance.declines().await, 1);
        assert_eq!(
            instance.standing(advent, lena).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(probe, tina).await,
            Some((false, false, None))
        );
        assert_eq!(instance.mails().await, mails);
    }

    #[tokio::test]
    async fn accepted_member_at_the_other_gatherings() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let voice_test = instance.titled_in(project, "Stimmprobe", 12, 13).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                voice_test,
            )
            .await;
        let start = instance.titled_in(project, "Auftakt", -9, -8).await;
        let advent = gathering(&instance.pool, "Adventssingen", 1, 1).await;
        let ben = instance.member("Ben").await;
        let secret = instance.invitation_link(advent, ben).await;
        instance.respond(&secret, &yes()).await;
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 1 WHERE id = $1",
                advent,
            )
            .await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((false, false, None))
        );
        assert_eq!(instance.standing(voice_test, ben).await, None);
        assert_eq!(instance.standing(start, ben).await, None);
        assert_eq!(
            instance.standing(advent, ben).await,
            Some((true, true, Some("accepted".to_owned())))
        );
    }

    #[tokio::test]
    async fn accepted_member_after_a_mail_of_a_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let ben = instance.member("Ben").await;
        assert_eq!(
            instance.invite(project, &[ben]).await.status,
            StatusCode::CREATED
        );
        let secret = instance.invitation_link(advent, ben).await;
        instance.respond(&secret, &yes()).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(project).await, vec![ben]);
        assert_eq!(
            instance.standing(probe, ben).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn members_who_stay_at_a_joining_gathering() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        instance.join(advent, passion).await;
        let emil = instance.member("Emil").await;
        instance.add(oratorio, &[emil]).await;
        let secret = instance.invitation_link(advent, emil).await;
        instance.respond(&secret, &no("Keine Zeit")).await;
        let fritz = instance.member("Fritz").await;
        let greta = instance.member("Greta").await;
        instance.add(passion, &[fritz, greta]).await;
        let secret = instance.invitation_link(advent, greta).await;
        instance.respond(&secret, &yes()).await;
        let dora = instance.member("Dora").await;
        sqlx::query("INSERT INTO invitations (gathering_id, member_id, notified, taken_out) VALUES ($1, $2, true, 'gathering')")
            .bind(advent)
            .bind(dora)
            .execute(&instance.pool)
            .await
            .unwrap();
        let check = instance.check(advent, &[passion, oratorio]).await;
        assert_eq!(check.json["invitedCount"], 3);
        assert_eq!(
            check.json["projects"],
            json!([{ "id": oratorio, "name": "Weihnachtsoratorium", "entering": 0, "asked": 0, "declined": 0, "neverAnswered": 0, "fromLineUp": 0, "oldLink": true }])
        );
        assert_eq!(check.json["leaving"], json!([]));
        let joined = instance.join_from_step(advent, &[passion, oratorio]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(advent, emil).await,
            Some((true, true, Some("declined".to_owned())))
        );
        assert_eq!(
            instance.standing(advent, fritz).await,
            Some((false, false, None))
        );
        assert_eq!(
            instance.standing(advent, greta).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(instance.line_up(oratorio).await, vec![emil]);
        for member in [emil, fritz, greta, dora] {
            assert!(!instance.has_link_row(oratorio, member).await);
        }
        let taken_out: Option<String> = sqlx::query_scalar(
            "SELECT taken_out FROM invitations WHERE gathering_id = $1 AND member_id = $2",
        )
        .bind(advent)
        .bind(dora)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(taken_out.as_deref(), Some("gathering"));
    }

    #[tokio::test]
    async fn join_of_a_cancelled_or_ended_gathering_with_invitations_is_refused() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        let cancelled = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let secret = instance.invitation_link(cancelled, clara).await;
        instance.respond(&secret, &no("")).await;
        instance
            .execute(
                "UPDATE gatherings SET cancelled_at = now() WHERE id = $1",
                cancelled,
            )
            .await;
        let ended = gathering(&instance.pool, "Auftakt", -5, -4).await;
        instance.invitation_link(ended, clara).await;
        for (id, field, code) in [
            (cancelled, "projectIds", "cancelled"),
            (ended, "gathering", "ended"),
        ] {
            let refusal = json!({ "errors": [{ "field": field, "code": code }] });
            let check = instance.check(id, &[project]).await;
            assert_eq!(check.status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(check.json, refusal);
            let mut form = instance.form(id, &[project]).await;
            form["joinConfirmation"] = json!("0");
            let saved = instance
                .as_organizer("PUT", &format!("/api/gatherings/{id}"), &form)
                .await;
            assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
            assert_eq!(saved.json, refusal);
            assert!(instance.standing(id, clara).await.is_some());
        }
        assert!(!instance.has_link_row(project, clara).await);
    }

    #[tokio::test]
    async fn checking_a_join_is_refused() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let without_session = instance
            .request(
                Request::builder()
                    .method("POST")
                    .uri(format!("/api/gatherings/{advent}/join-check"))
                    .header(header::CONTENT_TYPE, "application/json")
                    .body(Body::from(
                        json!({ "projectIds": [project], "firstDay": api::testing::day(5).to_string(), "lastDay": api::testing::day(6).to_string() })
                            .to_string(),
                    ))
                    .unwrap(),
            )
            .await;
        assert_eq!(without_session.status, StatusCode::UNAUTHORIZED);
        let unknown = instance.check(advent + 1000, &[project]).await;
        assert_eq!(unknown.status, StatusCode::NOT_FOUND);
        let deleted = instance.check(advent, &[project, project + 1000]).await;
        assert_eq!(deleted.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            deleted.json,
            json!({ "errors": [{ "field": "projectIds", "code": "deleted", "conflict": (project + 1000).to_string() }] })
        );
    }

    #[tokio::test]
    async fn check_without_a_joining_project_names_nobody_who_leaves() {
        let instance = instance().await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[]).await;
        assert_eq!(check.status, StatusCode::OK);
        assert_eq!(check.json["projects"], json!([]));
        assert_eq!(check.json["leaving"], json!([]));
    }

    #[tokio::test]
    async fn response_changed_after_the_check() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let check = instance.check(advent, &[project]).await;
        instance.respond(&secret, &yes()).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        let stored = instance.stored_projects(advent).await;
        assert_eq!(stored, json!([]));
        assert_eq!(
            instance.standing(advent, clara).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert_eq!(instance.line_up(project).await, Vec::<i64>::new());
    }

    #[tokio::test]
    async fn member_invited_after_the_form_opened() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let form = instance.form(advent, &[project]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(
            instance.standing(advent, clara).await,
            Some((true, true, None))
        );
    }

    #[tokio::test]
    async fn unchanged_outcome_saves_form_and_join_together() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["title"] = json!("Adventskonzert");
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(saved.json["title"], "Adventskonzert");
        assert_eq!(saved.json["projectIds"], json!([project]));
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn old_link_opens_the_project() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("Bin im Urlaub")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK, "{}", page.text);
        assert_eq!(page.json["name"], "Weihnachtsoratorium");
        assert_eq!(page.json["movedGathering"], "Adventssingen");
        assert_eq!(page.json["gatherings"][0]["id"], advent);
        assert_eq!(page.json["gatherings"][0]["response"]["status"], "declined");
        for (method, path) in [
            ("GET", "/api/invitation"),
            ("PUT", "/api/invitation/response"),
            ("GET", "/api/invitation/calendar"),
        ] {
            let answer = instance.with_secret(method, path, &secret, &yes()).await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND, "{method} {path}");
        }
    }

    #[tokio::test]
    async fn earlier_link_to_the_project_stays_beside_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        assert_eq!(
            instance.invite(project, &[clara]).await.status,
            StatusCode::CREATED
        );
        let mailed = instance.outbox().await[0].secret();
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let by_mail = instance.page(&mailed).await;
        assert_eq!(by_mail.status, StatusCode::OK);
        assert_eq!(by_mail.json["movedGathering"], Value::Null);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn revoked_links_give_no_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        let revoked_to_gathering = instance.invitation_link(advent, hanna).await;
        instance
            .execute(
                &format!("UPDATE invitations SET secret_hash = NULL WHERE member_id = {hanna} AND gathering_id = $1"),
                advent,
            )
            .await;
        create(&instance.pool, project, clara).await;
        revoke(&instance.pool, project, clara).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert!(instance.asked(project, hanna).await);
        for old in [&revoked_to_gathering, &secret] {
            assert_eq!(instance.page(old).await.status, StatusCode::NOT_FOUND);
            let answer = instance
                .with_secret("GET", "/api/invitation", old, &Value::Null)
                .await;
            assert_eq!(answer.status, StatusCode::NOT_FOUND);
        }
        let hash: Option<Vec<u8>> = sqlx::query_scalar(
            "SELECT secret_hash FROM project_links WHERE project_id = $1 AND member_id = $2",
        )
        .bind(project)
        .bind(clara)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(hash, None);
    }

    #[tokio::test]
    async fn dead_link_of_a_former_member_of_the_line_up_stays_dead() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.add(project, &[clara]).await;
        let earlier = create(&instance.pool, project, clara).await;
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert!(removed.status.is_success());
        assert_eq!(instance.page(&earlier).await.status, StatusCode::NOT_FOUND);
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.page(&secret).await.status, StatusCode::OK);
        assert_eq!(instance.page(&earlier).await.status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn newer_mail_of_the_project_ends_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.answer(&secret, probe, &yes()).await.status,
            StatusCode::OK
        );
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(
            instance
                .standing(advent, clara)
                .await
                .map(|standing| standing.2),
            Some(Some("declined".to_owned()))
        );
        assert_eq!(
            instance
                .standing(probe, clara)
                .await
                .map(|standing| standing.2),
            Some(Some("accepted".to_owned()))
        );
        let removed = instance
            .as_organizer(
                "POST",
                &format!("/api/projects/{project}/line-up"),
                &json!({ "removedMemberIds": [clara] }),
            )
            .await;
        assert!(removed.status.is_success());
        assert_eq!(
            instance.invite(project, &[clara]).await.status,
            StatusCode::CREATED
        );
        let mailed = instance.outbox().await.last().unwrap().secret();
        assert_eq!(instance.page(&secret).await.status, StatusCode::NOT_FOUND);
        assert_eq!(instance.page(&mailed).await.status, StatusCode::OK);
    }

    #[tokio::test]
    async fn revocation_and_end_of_the_project_end_the_old_link() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let probe = instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let hanna = instance.member("Hanna").await;
        let clara_secret = instance.invitation_link(advent, clara).await;
        let hanna_secret = instance.invitation_link(advent, hanna).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        revoke(&instance.pool, project, clara).await;
        assert_eq!(
            instance.page(&clara_secret).await.status,
            StatusCode::NOT_FOUND
        );
        assert_eq!(instance.page(&hanna_secret).await.status, StatusCode::OK);
        for id in [probe, advent] {
            instance
                .execute(
                    "UPDATE gatherings SET first_day = CURRENT_DATE - 3, last_day = CURRENT_DATE - 2 WHERE id = $1",
                    id,
                )
                .await;
        }
        assert_eq!(
            instance.page(&hanna_secret).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn leaving_after_the_join_takes_nothing_back() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.titled_in(project, "Probe", 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let ben_secret = instance.invitation_link(advent, ben).await;
        instance.respond(&ben_secret, &yes()).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        let form = instance.form(advent, &[]).await;
        let left = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(left.status, StatusCode::OK, "{}", left.text);
        assert_eq!(left.json["projectIds"], json!([]));
        assert!(instance.standing(advent, ben).await.is_some());
        assert!(instance.standing(advent, lena).await.is_some());
        assert_eq!(instance.standing(advent, clara).await, None);
        assert_eq!(instance.line_up(project).await, vec![lena, ben]);
        assert!(instance.asked(project, clara).await);
        let page = instance.page(&secret).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(page.json["movedGathering"], Value::Null);
    }

    #[tokio::test]
    async fn joining_two_projects_in_one_step() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 5, 6).await;
        instance.titled_in(passion, "Passionsprobe", 30, 31).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let lena = instance.member("Lena").await;
        instance.add(passion, &[lena]).await;
        let ben = instance.member("Ben").await;
        let clara = instance.member("Clara").await;
        let ben_secret = instance.invitation_link(advent, ben).await;
        instance.respond(&ben_secret, &yes()).await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("Bin im Urlaub")).await;
        let joined = instance.join_from_step(advent, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(oratorio).await, vec![ben]);
        assert_eq!(instance.line_up(passion).await, vec![lena, ben]);
        for project in [oratorio, passion] {
            assert!(instance.asked(project, clara).await);
            assert_eq!(
                instance.decline_comment(project, clara, advent).await,
                Some("Bin im Urlaub".to_owned())
            );
        }
        assert!(instance.standing(advent, lena).await.is_some());
        assert_eq!(
            instance.page(&secret).await.json["name"],
            "Weihnachtsoratorium"
        );
        let staying = instance
            .with_secret("GET", "/api/invitation", &ben_secret, &Value::Null)
            .await;
        assert_eq!(staying.status, StatusCode::OK, "{}", staying.text);
        assert_eq!(
            instance.page(&ben_secret).await.status,
            StatusCode::NOT_FOUND
        );
    }

    #[tokio::test]
    async fn old_link_of_two_projects_on_the_same_day_opens_the_first_by_name() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("passion").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let joined = instance.join_from_step(advent, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.page(&secret).await.json["name"], "passion");
    }

    #[tokio::test]
    async fn check_names_the_project_of_the_old_link() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 5, 6).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let check = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, true), (passion, false)]
        );
    }

    #[tokio::test]
    async fn project_of_the_old_link_counts_only_with_an_asked_member() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &yes()).await;
        let confirmations = |first: i32| {
            let instance = &instance;
            async move {
                let check = instance
                    .check_on(
                        advent,
                        &[oratorio, passion],
                        api::testing::day(first),
                        api::testing::day(first + 1),
                    )
                    .await;
                assert_eq!(check.status, StatusCode::OK, "{}", check.text);
                check.json["confirmation"].clone()
            }
        };
        assert_eq!(confirmations(20).await, confirmations(3).await);
        instance.respond(&secret, &no("")).await;
        assert_ne!(confirmations(20).await, confirmations(3).await);
    }

    #[tokio::test]
    async fn save_after_the_project_of_the_old_link_changed_without_an_asked_member() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let probe = instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &yes()).await;
        let check = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, true), (passion, false)]
        );
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE + 30, last_day = CURRENT_DATE + 31 WHERE id = $1",
                probe,
            )
            .await;
        let moved = instance.check(advent, &[oratorio, passion]).await;
        assert_eq!(
            old_links(&moved.json),
            vec![(oratorio, false), (passion, true)]
        );

        let mut form = instance.form(advent, &[oratorio, passion]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(
            instance.stored_projects(advent).await,
            json!([oratorio, passion])
        );
    }

    #[tokio::test]
    async fn check_follows_the_first_day_of_the_form() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let check = instance
            .check_on(
                advent,
                &[oratorio, passion],
                api::testing::day(3),
                api::testing::day(4),
            )
            .await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        assert_eq!(
            old_links(&check.json),
            vec![(oratorio, false), (passion, true)]
        );
        assert_eq!(
            instance.form(advent, &[]).await["firstDay"],
            api::testing::day(20).to_string()
        );
    }

    #[tokio::test]
    async fn old_link_follows_a_changed_first_day() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        instance.titled_in(oratorio, "Probe", 10, 11).await;
        let advent = gathering(&instance.pool, "Adventssingen", 20, 21).await;
        let clara = instance.member("Clara").await;
        let secret = instance.invitation_link(advent, clara).await;
        instance.respond(&secret, &no("")).await;
        let (moved, last) = (api::testing::day(3), api::testing::day(4));
        let check = instance
            .check_on(advent, &[oratorio, passion], moved, last)
            .await;
        let mut form = instance.form(advent, &[oratorio, passion]).await;
        form["firstDay"] = json!(moved.to_string());
        form["lastDay"] = json!(last.to_string());
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(instance.page(&secret).await.json["name"], "Passion");
    }

    #[tokio::test]
    async fn member_deactivated_after_the_check() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        assert_eq!(check.json["projects"][0]["fromLineUp"], 2);
        instance
            .execute("UPDATE members SET active = false WHERE id = $1", emil)
            .await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            saved.json,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(instance.standing(advent, lena).await, None);
    }

    async fn join_of_a_gathering_that_ends(instance: &Instance, last: i32) -> (bool, Value) {
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 1, 1).await;
        let lena = instance.member("Lena").await;
        instance.add(project, &[lena]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        instance
            .execute(
                "UPDATE gatherings SET first_day = CURRENT_DATE - 3 WHERE id = $1",
                advent,
            )
            .await;
        let (first, last) = (api::testing::day(-3), api::testing::day(last));
        let check = instance.check_on(advent, &[project], first, last).await;
        assert_eq!(check.status, StatusCode::OK, "{}", check.text);
        let mut form = instance.form(advent, &[project]).await;
        form["lastDay"] = json!(last.to_string());
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let saved = instance
            .as_organizer("PUT", &format!("/api/gatherings/{advent}"), &form)
            .await;
        assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        assert_eq!(instance.stored_projects(advent).await, json!([project]));
        let placed = instance.standing(advent, lena).await.is_some();
        (placed, check.json["projects"][0]["fromLineUp"].clone())
    }

    #[tokio::test]
    async fn join_with_a_last_day_before_today() {
        let instance = instance().await;
        let (placed, from_line_up) = join_of_a_gathering_that_ends(&instance, -1).await;
        assert_eq!(from_line_up, 0, "the check counts nobody of the line-up");
        assert!(!placed, "the save places nobody of the line-up");
    }

    #[tokio::test]
    async fn join_with_a_last_day_of_today() {
        let instance = instance().await;
        let (placed, from_line_up) = join_of_a_gathering_that_ends(&instance, 0).await;
        assert_eq!(
            from_line_up, 1,
            "the check counts the member of the line-up"
        );
        assert!(placed, "the save places the member of the line-up");
    }

    #[tokio::test]
    async fn member_deactivated_during_the_save() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        create(&instance.pool, project, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut deactivating = instance.pool.begin().await.unwrap();
        sqlx::query(
            "SELECT 1 FROM project_links WHERE project_id = $1 AND member_id = $2 FOR UPDATE",
        )
        .bind(project)
        .bind(clara)
        .execute(&mut *deactivating)
        .await
        .unwrap();
        let saving = tokio::spawn({
            let pool = instance.pool.clone();
            let cookie = instance.cookie.clone();
            async move {
                crate::invitations::testing::send(
                    api::testing::state(pool),
                    &cookie,
                    "PUT",
                    &format!("/api/gatherings/{advent}"),
                    &form,
                )
                .await
            }
        });
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("UPDATE members SET active = false WHERE id = $1")
            .bind(emil)
            .execute(&mut *deactivating)
            .await
            .unwrap();
        deactivating.commit().await.unwrap();
        let (status, body) = saving.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "projectIds", "code": "changed" }] })
        );
        assert_eq!(instance.stored_projects(advent).await, json!([]));
        assert_eq!(instance.standing(advent, lena).await, None);
    }

    #[tokio::test]
    async fn confirmation_on_a_gathering_without_invited_members() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let lena = instance.member("Lena").await;
        let emil = instance.member("Emil").await;
        instance.add(project, &[lena, emil]).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(joined.json["projectIds"], json!([project]));
        for member in [lena, emil] {
            assert_eq!(
                instance.standing(advent, member).await,
                Some((false, false, None))
            );
        }
    }

    #[tokio::test]
    async fn inactive_members_in_a_join() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let ida = instance.member("Ida").await;
        let jakob = instance.member("Jakob").await;
        let secret = instance.invitation_link(advent, ida).await;
        instance.respond(&secret, &yes()).await;
        instance.invitation_link(advent, jakob).await;
        for member in [ida, jakob] {
            instance
                .execute("UPDATE members SET active = false WHERE id = $1", member)
                .await;
        }
        let check = instance.check(advent, &[project]).await;
        assert_eq!(
            check.json["projects"],
            json!([{ "id": project, "name": "Weihnachtsoratorium", "entering": 1, "asked": 1, "declined": 0, "neverAnswered": 1, "fromLineUp": 0, "oldLink": true }])
        );
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(instance.line_up(project).await, vec![ida]);
        assert_eq!(
            instance.standing(advent, ida).await,
            Some((true, true, Some("accepted".to_owned())))
        );
        assert!(instance.asked(project, jakob).await);
        assert_eq!(instance.standing(advent, jakob).await, None);
    }

    #[tokio::test]
    async fn member_notified_by_an_earlier_mail_of_the_project() {
        let instance = instance().await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let passion = instance.project("Passion").await;
        let concert = instance.titled_in(oratorio, "Konzert", 5, 6).await;
        let emil = instance.member("Emil").await;
        instance.add(oratorio, &[emil]).await;
        let mia = instance.member("Mia").await;
        instance.invite(oratorio, &[mia]).await;
        instance.add(passion, &[mia]).await;
        let check = instance.check(concert, &[oratorio, passion]).await;
        assert_eq!(check.json["projects"][0]["fromLineUp"], 1);
        let joined = instance.join_from_step(concert, &[oratorio, passion]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(
            instance.standing(concert, mia).await,
            Some((true, true, None))
        );
    }

    fn saving(
        instance: &Instance,
        gathering: i64,
        form: Value,
    ) -> tokio::task::JoinHandle<StatusCode> {
        let state = api::testing::state(instance.pool.clone());
        let cookie = instance.cookie.clone();
        tokio::spawn(async move {
            let path = format!("/api/gatherings/{gathering}");
            invitations::testing::send(state, &cookie, "PUT", &path, &form)
                .await
                .0
        })
    }

    #[tokio::test]
    async fn second_save_into_the_same_project_waits_for_the_first() {
        let instance = instance().await;
        let passion = instance.project("Passion").await;
        let oratorio = instance.project("Weihnachtsoratorium").await;
        let clara = instance.member("Clara").await;
        instance.add(oratorio, &[clara]).await;
        let first = gathering(&instance.pool, "Probe", 5, 6).await;
        let second = gathering(&instance.pool, "Stimmprobe", 7, 8).await;
        let first_form = instance.form(first, &[passion, oratorio]).await;
        let second_form = instance.form(second, &[passion]).await;
        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM members WHERE id = $1 FOR UPDATE")
            .bind(clara)
            .execute(&mut *holder)
            .await
            .unwrap();
        let first_save = saving(&instance, first, first_form);
        until_requests_wait(&instance.pool, 1).await;
        let second_save = saving(&instance, second, second_form);
        until_requests_wait(&instance.pool, 2).await;
        holder.commit().await.unwrap();
        assert_eq!(first_save.await.unwrap(), StatusCode::OK);
        assert_eq!(second_save.await.unwrap(), StatusCode::OK);
        assert_eq!(
            instance.stored_projects(first).await,
            json!([passion, oratorio])
        );
        assert_eq!(instance.stored_projects(second).await, json!([passion]));
    }

    #[tokio::test]
    async fn cancellation_during_a_join_waits_and_mails_who_still_stands_there() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let ben = instance.member("Ben").await;
        let secret = instance.invitation_link(advent, ben).await;
        instance.respond(&secret, &yes()).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM invitations WHERE gathering_id = $1 FOR UPDATE")
            .bind(advent)
            .execute(&mut *holder)
            .await
            .unwrap();
        let join = saving(&instance, advent, form);
        until_requests_wait(&instance.pool, 1).await;
        let cancellation = format!("/api/gatherings/{advent}/cancellation");
        let (cancelled, ()) = tokio::join!(
            instance.as_organizer("POST", &cancellation, &Value::Null),
            async {
                until_requests_wait(&instance.pool, 2).await;
                holder.commit().await.unwrap();
            }
        );
        assert_eq!(join.await.unwrap(), StatusCode::OK);
        assert_eq!(cancelled.status, StatusCode::NO_CONTENT);
        assert_eq!(instance.line_up(project).await, vec![ben]);
        assert!(instance.asked(project, clara).await);
        let recipients: Vec<String> = sqlx::query_scalar("SELECT recipient FROM mail_outbox")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(recipients, vec!["Ben@example.org"]);
    }

    #[tokio::test]
    async fn join_holds_no_invitation_while_it_waits_for_a_member_about_to_be_deleted() {
        let instance = instance().await;
        let project = instance.project("Weihnachtsoratorium").await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let clara = instance.member("Clara").await;
        instance.invitation_link(advent, clara).await;
        let check = instance.check(advent, &[project]).await;
        let mut form = instance.form(advent, &[project]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut deletion = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM members WHERE id = $1 FOR UPDATE")
            .bind(clara)
            .execute(&mut *deletion)
            .await
            .unwrap();
        let join = saving(&instance, advent, form);
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("SELECT 1 FROM invitations WHERE member_id = $1 FOR UPDATE NOWAIT")
            .bind(clara)
            .execute(&mut *deletion)
            .await
            .unwrap();
        deletion.rollback().await.unwrap();
        assert_eq!(join.await.unwrap(), StatusCode::OK);
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn move_between_projects_never_holds_its_gathering_while_it_waits_for_an_earlier_one() {
        let instance = instance().await;
        let left = instance.project("Passion").await;
        let joined = instance.project("Weihnachtsoratorium").await;
        let earlier = instance.gathering_in(left, 5, 6).await;
        instance.join(earlier, joined).await;
        let moved = instance.gathering_in(left, 7, 8).await;
        let ben = instance.member("Ben").await;
        let secret = instance.invitation_link(moved, ben).await;
        instance.respond(&secret, &yes()).await;
        let check = instance.check(moved, &[joined]).await;
        let mut form = instance.form(moved, &[joined]).await;
        form["joinConfirmation"] = check.json["confirmation"].clone();
        let mut line_up_of_left = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE")
            .bind(earlier)
            .execute(&mut *line_up_of_left)
            .await
            .unwrap();
        let save = saving(&instance, moved, form);
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("SELECT 1 FROM gatherings WHERE id = $1 FOR UPDATE NOWAIT")
            .bind(moved)
            .execute(&mut *line_up_of_left)
            .await
            .unwrap();
        line_up_of_left.commit().await.unwrap();
        assert_eq!(save.await.unwrap(), StatusCode::OK);
        assert_eq!(instance.stored_projects(moved).await, json!([joined]));
        assert_eq!(instance.line_up(joined).await, vec![ben]);
    }
}
