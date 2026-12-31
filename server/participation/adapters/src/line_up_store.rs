use std::collections::{BTreeMap, BTreeSet};

use participation_application::{
    Decline, GatheringId, LineUp, LineUpQueries, LineUpRepository, MemberId, OldLink, ProjectId,
    ProjectLink, SecretHash,
};
use sqlx::PgConnection;
use time::OffsetDateTime;
use use_case::Failure;

use crate::deletion::delete_rows;
use crate::{Tables, identifiers};

type Members = BTreeMap<ProjectId, BTreeSet<MemberId>>;
type Links = BTreeMap<ProjectId, BTreeMap<MemberId, ProjectLink>>;

#[derive(sqlx::FromRow)]
struct LinkRow {
    project_id: i64,
    member_id: i64,
    secret_hash: Option<Vec<u8>>,
    asked: bool,
}

#[derive(sqlx::FromRow)]
struct DeclineRow {
    project_id: i64,
    member_id: i64,
    gathering_id: i64,
    comment: Option<String>,
    changed_at: OffsetDateTime,
}

#[derive(sqlx::FromRow)]
struct OldLinkRow {
    project_id: i64,
    member_id: i64,
    gathering_id: i64,
    secret_hash: Vec<u8>,
    link_hash: Vec<u8>,
}

const LINE_UPS: &str =
    "SELECT project_id, member_id FROM participation.line_ups WHERE project_id = ANY($1)";
const SHORTLISTS: &str =
    "SELECT project_id, member_id FROM participation.shortlists WHERE project_id = ANY($1)";

async fn members_of(
    connection: &mut PgConnection,
    query: &'static str,
    projects: &[i64],
) -> Result<Members, Failure> {
    let rows: Vec<(i64, i64)> = sqlx::query_as(query)
        .bind(projects)
        .fetch_all(connection)
        .await?;
    let mut members = Members::new();
    for (project, member) in rows {
        members
            .entry(ProjectId(project))
            .or_default()
            .insert(MemberId(member));
    }
    Ok(members)
}

fn link_of(links: &mut Links, project: i64, member: i64) -> Option<&mut ProjectLink> {
    links
        .get_mut(&ProjectId(project))?
        .get_mut(&MemberId(member))
}

async fn links_of(connection: &mut PgConnection, projects: &[i64]) -> Result<Links, Failure> {
    let rows: Vec<LinkRow> = sqlx::query_as("SELECT project_id, member_id, secret_hash, asked FROM participation.project_links WHERE project_id = ANY($1)")
        .bind(projects)
        .fetch_all(&mut *connection)
        .await?;
    let mut links = Links::new();
    for row in rows {
        let link = ProjectLink {
            secret: row.secret_hash.map(SecretHash),
            asked: row.asked,
            ..ProjectLink::default()
        };
        links
            .entry(ProjectId(row.project_id))
            .or_default()
            .insert(MemberId(row.member_id), link);
    }
    let declines: Vec<DeclineRow> = sqlx::query_as("SELECT project_id, member_id, gathering_id, comment, changed_at FROM participation.asked_declines WHERE project_id = ANY($1) ORDER BY project_id, member_id, gathering_id")
        .bind(projects)
        .fetch_all(&mut *connection)
        .await?;
    for row in declines {
        if let Some(link) = link_of(&mut links, row.project_id, row.member_id) {
            link.declines.push(Decline {
                gathering: GatheringId(row.gathering_id),
                comment: row.comment,
                changed_at: row.changed_at,
            });
        }
    }
    let named: Vec<(i64, i64, i64, bool)> = sqlx::query_as("SELECT project_id, member_id, gathering_id, in_newest_mail FROM participation.project_mail_gatherings WHERE project_id = ANY($1)")
        .bind(projects)
        .fetch_all(&mut *connection)
        .await?;
    for (project, member, gathering, in_newest_mail) in named {
        if let Some(link) = link_of(&mut links, project, member) {
            link.named.insert(GatheringId(gathering));
            if in_newest_mail {
                link.named_in_newest_mail.insert(GatheringId(gathering));
            }
        }
    }
    let old_links: Vec<OldLinkRow> = sqlx::query_as("SELECT project_id, member_id, gathering_id, secret_hash, link_hash FROM participation.project_link_old_links WHERE project_id = ANY($1) ORDER BY project_id, member_id, gathering_id")
        .bind(projects)
        .fetch_all(connection)
        .await?;
    for row in old_links {
        if let Some(link) = link_of(&mut links, row.project_id, row.member_id) {
            link.old_links.push(OldLink {
                gathering: GatheringId(row.gathering_id),
                secret: SecretHash(row.secret_hash),
                follows: SecretHash(row.link_hash),
            });
        }
    }
    Ok(links)
}

async fn store_members(connection: &mut PgConnection, line_up: &LineUp) -> Result<(), Failure> {
    let (staying, gone): (Vec<MemberId>, Vec<MemberId>) = line_up
        .changed_members()
        .iter()
        .copied()
        .partition(|member| line_up.holds(*member));
    sqlx::query("DELETE FROM participation.line_ups WHERE project_id = $1 AND member_id = ANY($2)")
        .bind(line_up.project().0)
        .bind(identifiers::members(&gone))
        .execute(&mut *connection)
        .await?;
    sqlx::query("INSERT INTO participation.line_ups (project_id, member_id) SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING")
        .bind(line_up.project().0)
        .bind(identifiers::members(&staying))
        .execute(connection)
        .await?;
    Ok(())
}

async fn store_shortlisted(connection: &mut PgConnection, line_up: &LineUp) -> Result<(), Failure> {
    let (staying, gone): (Vec<MemberId>, Vec<MemberId>) = line_up
        .changed_members()
        .iter()
        .copied()
        .partition(|member| line_up.shortlisted().contains(member));
    sqlx::query(
        "DELETE FROM participation.shortlists WHERE project_id = $1 AND member_id = ANY($2)",
    )
    .bind(line_up.project().0)
    .bind(identifiers::members(&gone))
    .execute(&mut *connection)
    .await?;
    sqlx::query("INSERT INTO participation.shortlists (project_id, member_id) SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING")
        .bind(line_up.project().0)
        .bind(identifiers::members(&staying))
        .execute(connection)
        .await?;
    Ok(())
}

async fn store_links(
    connection: &mut PgConnection,
    project: ProjectId,
    changes: &[LinkChange],
) -> Result<(), Failure> {
    let members: Vec<i64> = changes.iter().map(|change| change.member.0).collect();
    let secrets: Vec<Option<Vec<u8>>> = changes
        .iter()
        .map(|change| change.link.secret.as_ref().map(|secret| secret.0.clone()))
        .collect();
    let asked: Vec<bool> = changes.iter().map(|change| change.link.asked).collect();
    sqlx::query("INSERT INTO participation.project_links (project_id, member_id, secret_hash, asked) SELECT $1, * FROM unnest($2::bigint[], $3::bytea[], $4::boolean[]) ON CONFLICT (project_id, member_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, asked = EXCLUDED.asked")
        .bind(project.0)
        .bind(members)
        .bind(secrets)
        .bind(asked)
        .execute(connection)
        .await?;
    Ok(())
}

struct LinkChange {
    member: MemberId,
    link: ProjectLink,
    before: ProjectLink,
}

impl LinkChange {
    fn ended_declines(&self) -> impl Iterator<Item = GatheringId> {
        let still = |gathering: GatheringId| {
            let mut declines = self.link.declines.iter();
            declines.any(|decline| decline.gathering == gathering)
        };
        self.before
            .declines
            .iter()
            .map(|decline| decline.gathering)
            .filter(move |gathering| !still(*gathering))
    }

    fn new_declines(&self) -> impl Iterator<Item = &Decline> {
        let known = |decline: &&Decline| !self.before.declines.contains(decline);
        self.link.declines.iter().filter(known)
    }

    fn dropped_old_links(&self) -> impl Iterator<Item = GatheringId> {
        let still = |gathering: GatheringId| {
            let mut old_links = self.link.old_links.iter();
            old_links.any(|old| old.gathering == gathering)
        };
        self.before
            .old_links
            .iter()
            .map(|old| old.gathering)
            .filter(move |gathering| !still(*gathering))
    }

    fn new_old_links(&self) -> impl Iterator<Item = &OldLink> {
        let known = |old: &&OldLink| !self.before.old_links.contains(old);
        self.link.old_links.iter().filter(known)
    }
}

fn changes_of(line_up: &LineUp) -> Vec<LinkChange> {
    line_up
        .changed_members()
        .iter()
        .filter_map(|member| {
            Some(LinkChange {
                member: *member,
                link: line_up.links().get(member)?.clone(),
                before: line_up.restored_link(*member).cloned().unwrap_or_default(),
            })
        })
        .collect()
}

async fn store_declines(
    connection: &mut PgConnection,
    project: ProjectId,
    changes: &[LinkChange],
) -> Result<(), Failure> {
    let (members, gatherings): (Vec<i64>, Vec<i64>) = changes
        .iter()
        .flat_map(|change| {
            let member = change.member.0;
            change.ended_declines().map(move |id| (member, id.0))
        })
        .unzip();
    sqlx::query("DELETE FROM participation.asked_declines WHERE project_id = $1 AND (member_id, gathering_id) IN (SELECT * FROM unnest($2::bigint[], $3::bigint[]))")
        .bind(project.0)
        .bind(members)
        .bind(gatherings)
        .execute(&mut *connection)
        .await?;
    for change in changes {
        for decline in change.new_declines() {
            sqlx::query("INSERT INTO participation.asked_declines (project_id, member_id, gathering_id, comment, changed_at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (project_id, member_id, gathering_id) DO UPDATE SET comment = $4, changed_at = $5")
                .bind(project.0)
                .bind(change.member.0)
                .bind(decline.gathering.0)
                .bind(&decline.comment)
                .bind(decline.changed_at)
                .execute(&mut *connection)
                .await?;
        }
    }
    Ok(())
}

async fn store_named(
    connection: &mut PgConnection,
    project: ProjectId,
    changes: &[LinkChange],
) -> Result<(), Failure> {
    let (members, gatherings): (Vec<i64>, Vec<i64>) = changes
        .iter()
        .flat_map(|change| {
            let named = change.link.named.difference(&change.before.named);
            named.map(|gathering| (change.member.0, gathering.0))
        })
        .unzip();
    sqlx::query("INSERT INTO participation.project_mail_gatherings (project_id, member_id, gathering_id) SELECT $1, * FROM unnest($2::bigint[], $3::bigint[]) ON CONFLICT DO NOTHING")
        .bind(project.0)
        .bind(members)
        .bind(gatherings)
        .execute(connection)
        .await?;
    Ok(())
}

async fn store_newest_mails(
    connection: &mut PgConnection,
    project: ProjectId,
    changes: &[LinkChange],
) -> Result<(), Failure> {
    let recipients: Vec<i64> = changes.iter().map(|change| change.member.0).collect();
    let (members, gatherings): (Vec<i64>, Vec<i64>) = changes
        .iter()
        .flat_map(|change| {
            let named = change.link.named_in_newest_mail.iter();
            named.map(|gathering| (change.member.0, gathering.0))
        })
        .unzip();
    sqlx::query("UPDATE participation.project_mail_gatherings SET in_newest_mail = NOT in_newest_mail WHERE project_id = $1 AND member_id = ANY($2) AND in_newest_mail <> ((member_id, gathering_id) IN (SELECT * FROM unnest($3::bigint[], $4::bigint[])))")
        .bind(project.0)
        .bind(recipients)
        .bind(members)
        .bind(gatherings)
        .execute(connection)
        .await?;
    Ok(())
}

async fn store_old_links(
    connection: &mut PgConnection,
    project: ProjectId,
    changes: &[LinkChange],
) -> Result<(), Failure> {
    let (members, gatherings): (Vec<i64>, Vec<i64>) = changes
        .iter()
        .flat_map(|change| {
            let member = change.member.0;
            change.dropped_old_links().map(move |id| (member, id.0))
        })
        .unzip();
    sqlx::query("DELETE FROM participation.project_link_old_links WHERE project_id = $1 AND (member_id, gathering_id) IN (SELECT * FROM unnest($2::bigint[], $3::bigint[]))")
        .bind(project.0)
        .bind(members)
        .bind(gatherings)
        .execute(&mut *connection)
        .await?;
    for change in changes {
        for old in change.new_old_links() {
            sqlx::query("INSERT INTO participation.project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (project_id, member_id, gathering_id) DO UPDATE SET secret_hash = $4, link_hash = $5")
                .bind(project.0)
                .bind(change.member.0)
                .bind(old.gathering.0)
                .bind(&old.secret.0)
                .bind(&old.follows.0)
                .execute(&mut *connection)
                .await?;
        }
    }
    Ok(())
}

impl LineUpRepository<PgConnection> for Tables {
    async fn line_ups(
        &self,
        connection: &mut PgConnection,
        projects: &[ProjectId],
    ) -> Result<Vec<LineUp>, Failure> {
        let ids = identifiers::projects(projects);
        let members = members_of(connection, LINE_UPS, &ids).await?;
        let shortlisted = members_of(connection, SHORTLISTS, &ids).await?;
        let links = links_of(connection, &ids).await?;
        Ok(projects
            .iter()
            .map(|project| {
                LineUp::restored(
                    *project,
                    members.get(project).cloned().unwrap_or_default(),
                    shortlisted.get(project).cloned().unwrap_or_default(),
                    links.get(project).cloned().unwrap_or_default(),
                )
            })
            .collect())
    }

    async fn store_line_up(
        &self,
        connection: &mut PgConnection,
        line_up: &LineUp,
    ) -> Result<(), Failure> {
        let project = line_up.project();
        let changes = changes_of(line_up);
        store_members(connection, line_up).await?;
        store_shortlisted(connection, line_up).await?;
        store_links(connection, project, &changes).await?;
        store_declines(connection, project, &changes).await?;
        store_named(connection, project, &changes).await?;
        store_newest_mails(connection, project, &changes).await?;
        store_old_links(connection, project, &changes).await
    }

    async fn lock_line_ups(
        &self,
        connection: &mut PgConnection,
        projects: &[ProjectId],
    ) -> Result<(), Failure> {
        for statement in [
            "SELECT 1 FROM participation.project_links WHERE project_id = ANY($1) ORDER BY project_id, member_id FOR UPDATE",
            "SELECT 1 FROM participation.line_ups WHERE project_id = ANY($1) ORDER BY project_id, member_id FOR UPDATE",
            "SELECT 1 FROM participation.shortlists WHERE project_id = ANY($1) ORDER BY project_id, member_id FOR UPDATE",
        ] {
            sqlx::query(statement)
                .bind(identifiers::projects(projects))
                .execute(&mut *connection)
                .await?;
        }
        Ok(())
    }

    async fn delete_line_ups(
        &self,
        connection: &mut PgConnection,
        projects: &[ProjectId],
    ) -> Result<u64, Failure> {
        let statements = [
            "DELETE FROM participation.asked_declines WHERE project_id = ANY($1)",
            "DELETE FROM participation.project_mail_gatherings WHERE project_id = ANY($1)",
            "DELETE FROM participation.project_link_old_links WHERE project_id = ANY($1)",
            "DELETE FROM participation.project_links WHERE project_id = ANY($1)",
            "DELETE FROM participation.line_ups WHERE project_id = ANY($1)",
            "DELETE FROM participation.shortlists WHERE project_id = ANY($1)",
        ];
        delete_rows(connection, &statements, &identifiers::projects(projects)).await
    }

    async fn delete_from_line_ups(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        for statement in [
            "SELECT 1 FROM participation.project_links WHERE member_id = $1 ORDER BY project_id FOR UPDATE",
            "DELETE FROM participation.project_links WHERE member_id = $1",
            "SELECT 1 FROM participation.line_ups WHERE member_id = $1 ORDER BY project_id FOR UPDATE",
            "DELETE FROM participation.line_ups WHERE member_id = $1",
            "SELECT 1 FROM participation.shortlists WHERE member_id = $1 ORDER BY project_id FOR UPDATE",
            "DELETE FROM participation.shortlists WHERE member_id = $1",
        ] {
            sqlx::query(statement)
                .bind(member.0)
                .execute(&mut *connection)
                .await?;
        }
        Ok(())
    }

    async fn delete_traces_of_gatherings(
        &self,
        connection: &mut PgConnection,
        gatherings: &[GatheringId],
    ) -> Result<u64, Failure> {
        let statements = [
            "DELETE FROM participation.asked_declines WHERE gathering_id = ANY($1)",
            "DELETE FROM participation.project_mail_gatherings WHERE gathering_id = ANY($1)",
            "DELETE FROM participation.project_link_old_links WHERE gathering_id = ANY($1)",
        ];
        delete_rows(
            connection,
            &statements,
            &identifiers::gatherings(gatherings),
        )
        .await
    }

    async fn clear_comments_of_declines_at(
        &self,
        connection: &mut PgConnection,
        gatherings: &[GatheringId],
    ) -> Result<u64, Failure> {
        let cleared = sqlx::query("UPDATE participation.asked_declines SET comment = NULL WHERE comment IS NOT NULL AND gathering_id = ANY($1)")
            .bind(identifiers::gatherings(gatherings))
            .execute(connection)
            .await?;
        Ok(cleared.rows_affected())
    }
}

impl LineUpQueries<PgConnection> for Tables {
    async fn project_of_link(
        &self,
        connection: &mut PgConnection,
        link: &SecretHash,
    ) -> Result<Option<ProjectId>, Failure> {
        let found: Option<i64> = sqlx::query_scalar("SELECT project_id FROM participation.project_links WHERE secret_hash = $1 UNION ALL SELECT project_id FROM participation.project_link_old_links WHERE secret_hash = $1 LIMIT 1")
            .bind(&link.0)
            .fetch_optional(connection)
            .await?;
        Ok(found.map(ProjectId))
    }

    async fn projects_with(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<ProjectId>, Failure> {
        let found: Vec<i64> = sqlx::query_scalar(
            "SELECT project_id FROM participation.line_ups WHERE member_id = $1 ORDER BY project_id",
        )
        .bind(member.0)
        .fetch_all(connection)
        .await?;
        Ok(found.into_iter().map(ProjectId).collect())
    }

    async fn projects_shortlisting(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<ProjectId>, Failure> {
        let found: Vec<i64> = sqlx::query_scalar(
            "SELECT project_id FROM participation.shortlists WHERE member_id = $1 ORDER BY project_id",
        )
        .bind(member.0)
        .fetch_all(connection)
        .await?;
        Ok(found.into_iter().map(ProjectId).collect())
    }

    async fn projects_with_link_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<Vec<ProjectId>, Failure> {
        let found: Vec<i64> = sqlx::query_scalar("SELECT project_id FROM participation.project_links WHERE member_id = $1 AND secret_hash IS NOT NULL ORDER BY project_id")
            .bind(member.0)
            .fetch_all(connection)
            .await?;
        Ok(found.into_iter().map(ProjectId).collect())
    }

    async fn projects_with_rows(
        &self,
        connection: &mut PgConnection,
        among: &[ProjectId],
    ) -> Result<Vec<ProjectId>, Failure> {
        let found: Vec<i64> = sqlx::query_scalar("SELECT project_id FROM participation.line_ups WHERE project_id = ANY($1) UNION SELECT project_id FROM participation.project_links WHERE project_id = ANY($1) UNION SELECT project_id FROM participation.shortlists WHERE project_id = ANY($1) ORDER BY project_id")
            .bind(identifiers::projects(among))
            .fetch_all(connection)
            .await?;
        Ok(found.into_iter().map(ProjectId).collect())
    }

    async fn members_named(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<Vec<MemberId>, Failure> {
        let found: Vec<i64> = sqlx::query_scalar("SELECT DISTINCT member_id FROM participation.project_mail_gatherings WHERE gathering_id = $1 ORDER BY member_id")
            .bind(gathering.0)
            .fetch_all(connection)
            .await?;
        Ok(found.into_iter().map(MemberId).collect())
    }

    async fn members_with_old_link(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<Vec<MemberId>, Failure> {
        let found: Vec<i64> = sqlx::query_scalar("SELECT DISTINCT old_links.member_id FROM participation.project_link_old_links AS old_links JOIN participation.project_links ON project_links.project_id = old_links.project_id AND project_links.member_id = old_links.member_id AND project_links.secret_hash = old_links.link_hash WHERE old_links.gathering_id = $1 AND (project_links.asked OR EXISTS (SELECT 1 FROM participation.line_ups WHERE line_ups.project_id = old_links.project_id AND line_ups.member_id = old_links.member_id)) ORDER BY old_links.member_id")
            .bind(gathering.0)
            .fetch_all(connection)
            .await?;
        Ok(found.into_iter().map(MemberId).collect())
    }

    async fn members_who_declined_when_asked(
        &self,
        connection: &mut PgConnection,
        gathering: GatheringId,
    ) -> Result<Vec<MemberId>, Failure> {
        let found: Vec<i64> = sqlx::query_scalar("SELECT DISTINCT member_id FROM participation.asked_declines WHERE gathering_id = $1 ORDER BY member_id")
            .bind(gathering.0)
            .fetch_all(connection)
            .await?;
        Ok(found.into_iter().map(MemberId).collect())
    }

    async fn members_of_line_ups(
        &self,
        connection: &mut PgConnection,
    ) -> Result<Vec<(ProjectId, MemberId)>, Failure> {
        let found: Vec<(i64, i64)> =
            sqlx::query_as("SELECT project_id, member_id FROM participation.line_ups")
                .fetch_all(connection)
                .await?;
        Ok(found
            .into_iter()
            .map(|(project, member)| (ProjectId(project), MemberId(member)))
            .collect())
    }
}
