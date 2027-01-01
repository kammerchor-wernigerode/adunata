use roster_application::{
    Language, MailAddress, MemberConflict, MemberDetails, MemberId, MemberOrder, MemberQueries,
    MemberRecord, MemberRepository, MemberView, PersonName, SectionId, SectionView, SheetMusicForm,
};
use roster_domain::Member;
use sqlx::{Acquire, PgConnection};
use time::OffsetDateTime;
use use_case::Failure;

use crate::Tables;
use crate::postgres::{is_foreign_key_violation, is_unique_violation};

type Row = (
    i64,
    String,
    String,
    String,
    String,
    bool,
    Option<i64>,
    Option<StoredSheetMusicForm>,
);

#[derive(Clone, Copy, sqlx::Type)]
#[sqlx(type_name = "text", rename_all = "lowercase")]
enum StoredSheetMusicForm {
    Paper,
    Digital,
}

impl From<SheetMusicForm> for StoredSheetMusicForm {
    fn from(form: SheetMusicForm) -> Self {
        match form {
            SheetMusicForm::Paper => Self::Paper,
            SheetMusicForm::Digital => Self::Digital,
        }
    }
}

impl From<StoredSheetMusicForm> for SheetMusicForm {
    fn from(form: StoredSheetMusicForm) -> Self {
        match form {
            StoredSheetMusicForm::Paper => Self::Paper,
            StoredSheetMusicForm::Digital => Self::Digital,
        }
    }
}

fn view((id, first_name, last_name, mail, language, active, section, form): Row) -> MemberView {
    MemberView {
        id: MemberId(id),
        first_name,
        last_name,
        mail,
        language,
        active,
        section: section.map(SectionId),
        sheet_music_form: form.map(SheetMusicForm::from),
    }
}

#[derive(sqlx::FromRow)]
struct RecordRow {
    id: i64,
    first_name: String,
    last_name: String,
    mail: String,
    language: String,
    active: bool,
    created_at: OffsetDateTime,
    section_id: Option<i64>,
    section_name: Option<String>,
    sheet_music_form: Option<StoredSheetMusicForm>,
}

impl From<RecordRow> for MemberRecord {
    fn from(row: RecordRow) -> Self {
        let section = row.section_id.zip(row.section_name);
        Self {
            id: MemberId(row.id),
            first_name: row.first_name,
            last_name: row.last_name,
            mail: row.mail,
            language: row.language,
            active: row.active,
            section: section.map(|(id, name)| SectionView {
                id: SectionId(id),
                name,
            }),
            sheet_music_form: row.sheet_music_form.map(SheetMusicForm::from),
            created_at: row.created_at,
        }
    }
}

fn member(row: Row) -> Member {
    let (id, first_name, last_name, mail, language, active, section, form) = row;
    let details = MemberDetails {
        first_name: PersonName::restored(&first_name),
        last_name: PersonName::restored(&last_name),
        mail: MailAddress::restored(&mail),
        language: Language::restored(&language),
        section: section.map(SectionId),
        sheet_music_form: form.map(SheetMusicForm::from),
    };
    Member::new(MemberId(id), details, active)
}

async fn member_conflict(
    connection: &mut PgConnection,
    mail: &MailAddress,
    error: &sqlx::Error,
) -> Result<Option<MemberConflict>, Failure> {
    if is_foreign_key_violation(error) {
        return Ok(Some(MemberConflict::UnknownSection));
    }
    if !is_unique_violation(error) {
        return Ok(None);
    }
    let stored: Option<String> =
        sqlx::query_scalar("SELECT mail FROM roster.members WHERE lower(mail) = lower($1)")
            .bind(mail.as_str())
            .fetch_optional(connection)
            .await?;
    Ok(Some(MemberConflict::MailTaken(
        stored.unwrap_or_else(|| mail.as_str().to_owned()),
    )))
}

impl MemberRepository<PgConnection> for Tables {
    async fn insert(
        &self,
        connection: &mut PgConnection,
        details: &MemberDetails,
        active: bool,
    ) -> Result<Result<Member, MemberConflict>, Failure> {
        let mut savepoint = connection.begin().await?;
        let inserted: Result<Row, sqlx::Error> = sqlx::query_as(
            "INSERT INTO roster.members (first_name, last_name, mail, language, active, section_id, sheet_music_form) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, first_name, last_name, mail, language, active, section_id, sheet_music_form",
        )
        .bind(details.first_name.as_str())
        .bind(details.last_name.as_str())
        .bind(details.mail.as_str())
        .bind(details.language.as_str())
        .bind(active)
        .bind(details.section.map(|section| section.0))
        .bind(details.sheet_music_form.map(StoredSheetMusicForm::from))
        .fetch_one(&mut *savepoint)
        .await;
        match inserted {
            Ok(row) => {
                savepoint.commit().await?;
                Ok(Ok(member(row)))
            }
            Err(error) => {
                savepoint.rollback().await?;
                match member_conflict(connection, &details.mail, &error).await? {
                    Some(conflict) => Ok(Err(conflict)),
                    None => Err(Failure::new(error)),
                }
            }
        }
    }

    async fn load_for_change(
        &self,
        connection: &mut PgConnection,
        id: MemberId,
    ) -> Result<Option<Member>, Failure> {
        let row: Option<Row> = sqlx::query_as(
            "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE id = $1 FOR NO KEY UPDATE",
        )
        .bind(id.0)
        .fetch_optional(connection)
        .await?;
        Ok(row.map(member))
    }

    async fn load_for_change_by_mail(
        &self,
        connection: &mut PgConnection,
        mail: &MailAddress,
    ) -> Result<Option<Member>, Failure> {
        let row: Option<Row> = sqlx::query_as(
            "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE lower(mail) = lower($1) FOR NO KEY UPDATE",
        )
        .bind(mail.as_str())
        .fetch_optional(connection)
        .await?;
        Ok(row.map(member))
    }

    async fn load_for_deletion(
        &self,
        connection: &mut PgConnection,
        id: MemberId,
    ) -> Result<Option<Member>, Failure> {
        let row: Option<Row> = sqlx::query_as(
            "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE id = $1 FOR UPDATE",
        )
        .bind(id.0)
        .fetch_optional(connection)
        .await?;
        Ok(row.map(member))
    }

    async fn store(
        &self,
        connection: &mut PgConnection,
        member: &Member,
    ) -> Result<Result<(), MemberConflict>, Failure> {
        let details = member.details();
        let mut savepoint = connection.begin().await?;
        let updated = sqlx::query(
            "UPDATE roster.members SET first_name = $2, last_name = $3, mail = $4, language = $5, active = $6, section_id = $7, sheet_music_form = $8 WHERE id = $1",
        )
        .bind(member.id().0)
        .bind(details.first_name.as_str())
        .bind(details.last_name.as_str())
        .bind(details.mail.as_str())
        .bind(details.language.as_str())
        .bind(member.is_active())
        .bind(details.section.map(|section| section.0))
        .bind(details.sheet_music_form.map(StoredSheetMusicForm::from))
        .execute(&mut *savepoint)
        .await;
        match updated {
            Ok(_) => {
                savepoint.commit().await?;
                Ok(Ok(()))
            }
            Err(error) => {
                savepoint.rollback().await?;
                match member_conflict(connection, &details.mail, &error).await? {
                    Some(conflict) => Ok(Err(conflict)),
                    None => Err(Failure::new(error)),
                }
            }
        }
    }

    async fn delete(&self, connection: &mut PgConnection, id: MemberId) -> Result<(), Failure> {
        sqlx::query("DELETE FROM roster.members WHERE id = $1")
            .bind(id.0)
            .execute(connection)
            .await
            .map(|_| ())
            .map_err(Failure::new)
    }

    async fn assign_section(
        &self,
        connection: &mut PgConnection,
        section: SectionId,
        joining: &[MemberId],
        leaving: &[MemberId],
    ) -> Result<(), Failure> {
        let ids = |members: &[MemberId]| members.iter().map(|id| id.0).collect::<Vec<i64>>();
        let (joining, leaving) = (ids(joining), ids(leaving));
        sqlx::query(
            "SELECT id FROM roster.members WHERE id = ANY($1) OR id = ANY($2) ORDER BY id FOR NO KEY UPDATE",
        )
        .bind(&joining)
        .bind(&leaving)
        .execute(&mut *connection)
        .await?;
        sqlx::query(
            "UPDATE roster.members SET section_id = $1 WHERE id = ANY($2) AND section_id IS DISTINCT FROM $1",
        )
        .bind(section.0)
        .bind(&joining)
        .execute(&mut *connection)
        .await?;
        sqlx::query(
            "UPDATE roster.members SET section_id = NULL WHERE section_id = $1 AND id = ANY($2)",
        )
        .bind(section.0)
        .bind(&leaving)
        .execute(connection)
        .await
        .map(|_| ())
        .map_err(Failure::new)
    }

    async fn lock_in_section(
        &self,
        connection: &mut PgConnection,
        section: SectionId,
    ) -> Result<(), Failure> {
        sqlx::query(
            "SELECT id FROM roster.members WHERE section_id = $1 ORDER BY id FOR NO KEY UPDATE",
        )
        .bind(section.0)
        .execute(connection)
        .await
        .map(|_| ())
        .map_err(Failure::new)
    }
}

impl MemberQueries<PgConnection> for Tables {
    async fn all_members(&self, connection: &mut PgConnection) -> Result<Vec<MemberView>, Failure> {
        let rows: Vec<Row> = sqlx::query_as(
            "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members ORDER BY lower(last_name), lower(first_name), id",
        )
        .fetch_all(connection)
        .await?;
        Ok(rows.into_iter().map(view).collect())
    }

    async fn active_members(
        &self,
        connection: &mut PgConnection,
    ) -> Result<Vec<MemberView>, Failure> {
        let rows: Vec<Row> = sqlx::query_as(
            "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE active ORDER BY id",
        )
        .fetch_all(connection)
        .await?;
        Ok(rows.into_iter().map(view).collect())
    }

    async fn members_by_id(
        &self,
        connection: &mut PgConnection,
        ids: &[MemberId],
        order: MemberOrder,
    ) -> Result<Vec<MemberView>, Failure> {
        let ids: Vec<i64> = ids.iter().map(|id| id.0).collect();
        let rows: Vec<Row> = sqlx::query_as(match order {
            MemberOrder::Identifier => "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE id = ANY($1) ORDER BY id",
            MemberOrder::LastNameFirst => "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE id = ANY($1) ORDER BY lower(last_name), lower(first_name), id",
            MemberOrder::FirstNameFirst => "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE id = ANY($1) ORDER BY lower(first_name), lower(last_name), id",
        })
        .bind(&ids)
        .fetch_all(connection)
        .await?;
        Ok(rows.into_iter().map(view).collect())
    }

    async fn hold_members_against_deletion(
        &self,
        connection: &mut PgConnection,
        ids: &[MemberId],
    ) -> Result<Vec<MemberId>, Failure> {
        let ids: Vec<i64> = ids.iter().map(|id| id.0).collect();
        let held: Vec<i64> = sqlx::query_scalar(
            "SELECT id FROM roster.members WHERE id = ANY($1) ORDER BY id FOR KEY SHARE",
        )
        .bind(&ids)
        .fetch_all(connection)
        .await?;
        Ok(held.into_iter().map(MemberId).collect())
    }

    async fn hold_member(
        &self,
        connection: &mut PgConnection,
        id: MemberId,
    ) -> Result<Option<MemberView>, Failure> {
        let row: Option<Row> = sqlx::query_as(
            "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE id = $1 FOR SHARE",
        )
        .bind(id.0)
        .fetch_optional(connection)
        .await?;
        Ok(row.map(view))
    }

    async fn hold_members(
        &self,
        connection: &mut PgConnection,
        ids: &[MemberId],
    ) -> Result<Vec<MemberView>, Failure> {
        let ids: Vec<i64> = ids.iter().map(|id| id.0).collect();
        let rows: Vec<Row> = sqlx::query_as(
            "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE id = ANY($1) ORDER BY id FOR SHARE",
        )
        .bind(&ids)
        .fetch_all(connection)
        .await?;
        Ok(rows.into_iter().map(view).collect())
    }

    async fn member_by_mail(
        &self,
        connection: &mut PgConnection,
        mail: &str,
    ) -> Result<Option<MemberView>, Failure> {
        let row: Option<Row> = sqlx::query_as(
            "SELECT id, first_name, last_name, mail, language, active, section_id, sheet_music_form FROM roster.members WHERE lower(mail) = lower($1)",
        )
        .bind(mail.trim())
        .fetch_optional(connection)
        .await?;
        Ok(row.map(view))
    }

    async fn record_of_member(
        &self,
        connection: &mut PgConnection,
        id: MemberId,
    ) -> Result<Option<MemberRecord>, Failure> {
        let row: Option<RecordRow> = sqlx::query_as("SELECT members.id, members.first_name, members.last_name, members.mail, members.language, members.active, members.created_at, sections.id AS section_id, sections.name AS section_name, members.sheet_music_form FROM roster.members LEFT JOIN roster.sections ON sections.id = members.section_id WHERE members.id = $1")
            .bind(id.0)
            .fetch_optional(connection)
            .await?;
        Ok(row.map(MemberRecord::from))
    }
}
