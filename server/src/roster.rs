use axum::extract::Request;
use axum::http::StatusCode;
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use roster_adapters::Tables;
use roster_application::{
    Language, MemberEvent, MemberEvents, MemberId, MemberView, Refused, SupportedLanguages,
};
use sqlx::PgConnection;
use use_case::Failure;
use web::UseCase;

use crate::{access, database, invitations, localization, mail, project_links, projects, secret};

pub const LAST_ORGANIZER: Refused = Refused("last organizer");

pub struct Catalogs;

impl SupportedLanguages for Catalogs {
    fn supports(&self, language: &Language) -> bool {
        localization::is_supported(language.as_str())
    }
}

#[deprecated(
    note = "adapter that hands Roster events to receivers in the old code, removed context by context as each context takes over its part"
)]
pub struct Receivers {
    today: time::Date,
}

#[expect(deprecated, reason = "the transitional adapter builds itself")]
impl Receivers {
    pub fn on(today: time::Date) -> Self {
        Self { today }
    }

    fn today(&self) -> time::Date {
        self.today
    }
}

impl MemberEvents<PgConnection> for Receivers {
    async fn announce(
        &self,
        connection: &mut PgConnection,
        event: MemberEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        match event {
            MemberEvent::AboutToBeDeactivated(MemberId(id)) => {
                Ok(access::member_about_to_be_deactivated(connection, id)
                    .await?
                    .map_err(|_| LAST_ORGANIZER))
            }
            MemberEvent::AboutToBeDeleted(MemberId(id)) => {
                if access::member_about_to_be_deleted(connection, id)
                    .await?
                    .is_err()
                {
                    return Ok(Err(LAST_ORGANIZER));
                }
                mail::withdraw_of_member(connection, id).await?;
                invitations::delete_of_member(connection, id).await?;
                project_links::delete_of_member(connection, id).await?;
                projects::leave_line_ups(connection, id).await?;
                Ok(Ok(()))
            }
            MemberEvent::BecameActive(MemberId(id)) => {
                invitations::place_returned_member(connection, id, self.today()).await?;
                Ok(Ok(()))
            }
        }
    }
}

pub async fn log_action(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    let Some(UseCase(use_case)) = response.extensions_mut().remove::<UseCase>() else {
        return response;
    };
    let Some(failure) = response.extensions_mut().remove::<Failure>() else {
        tracing::info!(
            use_case,
            status = response.status().as_u16(),
            "action finished"
        );
        return response;
    };
    let error_id = secret::try_generate().map_or_else(
        |_| "unavailable".to_owned(),
        |secret| secret[..16].to_owned(),
    );
    if let Some(database) = failure
        .cause::<sqlx::Error>()
        .and_then(sqlx::Error::as_database_error)
    {
        tracing::error!(
            error_id,
            use_case,
            code = database.code().as_deref(),
            constraint = database.constraint(),
            "action failed in the database"
        );
    } else {
        tracing::error!(error_id, use_case, cause = %failure, "action failed");
    }
    (StatusCode::INTERNAL_SERVER_ERROR, error_id).into_response()
}

fn into_sqlx(failure: &Failure) -> sqlx::Error {
    let temporary = failure
        .cause::<sqlx::Error>()
        .is_some_and(database::is_temporary_error);
    if temporary {
        sqlx::Error::Io(std::io::Error::other(failure.to_string()))
    } else {
        sqlx::Error::Protocol(failure.to_string())
    }
}

pub async fn member(
    connection: &mut PgConnection,
    id: i64,
) -> Result<Option<MemberView>, sqlx::Error> {
    roster_application::member_in(&Tables, connection, MemberId(id))
        .await
        .map_err(|failure| into_sqlx(&failure))
}

pub async fn members(
    connection: &mut PgConnection,
    ids: &[i64],
) -> Result<Vec<MemberView>, sqlx::Error> {
    let ids: Vec<MemberId> = ids.iter().copied().map(MemberId).collect();
    roster_application::members_in(&Tables, connection, &ids)
        .await
        .map_err(|failure| into_sqlx(&failure))
}

pub async fn member_by_mail(
    connection: &mut PgConnection,
    mail: &str,
) -> Result<Option<MemberView>, sqlx::Error> {
    roster_application::member_by_mail_in(&Tables, connection, mail)
        .await
        .map_err(|failure| into_sqlx(&failure))
}

pub async fn active_members(connection: &mut PgConnection) -> Result<Vec<MemberView>, sqlx::Error> {
    roster_application::active_members_in(&Tables, connection)
        .await
        .map_err(|failure| into_sqlx(&failure))
}

pub async fn sections(
    connection: &mut PgConnection,
) -> Result<Vec<roster_application::SectionView>, sqlx::Error> {
    roster_application::sections_in(&Tables, connection)
        .await
        .map_err(|failure| into_sqlx(&failure))
}

#[cfg(test)]
mod tests {
    use use_case::Failure;

    use super::into_sqlx;
    use crate::database;

    #[test]
    fn a_temporary_database_error_stays_temporary_for_the_exit_status() {
        let lost = Failure::new(sqlx::Error::Io(std::io::ErrorKind::ConnectionReset.into()));
        assert_eq!(database::exit_status(&into_sqlx(&lost)), 75);
        let refused = Failure::new(sqlx::Error::RowNotFound);
        assert_eq!(
            database::exit_status(&into_sqlx(&refused)),
            database::exit_status(&sqlx::Error::RowNotFound)
        );
    }
}

#[cfg(test)]
mod integration {
    use roster_adapters::Tables;
    use roster_application::{MailAddress, MemberId, MemberQueries, MemberRepository};

    use crate::database::testing::fresh_database;

    const MEMBERS: &str = "INSERT INTO members (first_name, last_name, mail, language, active) VALUES ('Ben', 'adler', 'Ben@Example.org', 'de', true), ('Anna', 'Adler', 'anna@example.org', 'de', false), ('Clara', 'Berg', 'clara@example.org', 'en', true), ('Aaron', 'Adler', 'aaron@example.org', 'de', true)";

    fn names(members: &[roster_application::MemberView]) -> Vec<&str> {
        members
            .iter()
            .map(|member| member.first_name.as_str())
            .collect()
    }

    #[tokio::test]
    async fn named_queries_follow_the_rules_of_roster() {
        let database = fresh_database().await;
        let pool = database.pool();
        sqlx::query(MEMBERS).execute(&pool).await.unwrap();
        let mut connection = pool.acquire().await.unwrap();

        let all = Tables.all_members(&mut connection).await.unwrap();
        assert_eq!(names(&all), ["Aaron", "Anna", "Ben", "Clara"]);

        let active = Tables.active_members(&mut connection).await.unwrap();
        assert_eq!(names(&active), ["Ben", "Clara", "Aaron"]);

        let found = Tables
            .member_by_mail(&mut connection, " ben@EXAMPLE.org ")
            .await
            .unwrap();
        assert_eq!(
            found.map(|member| member.mail),
            Some("Ben@Example.org".to_owned())
        );
        let inactive = Tables
            .member_by_mail(&mut connection, "ANNA@example.org")
            .await
            .unwrap();
        assert!(inactive.is_some_and(|member| !member.active));

        let ids: Vec<MemberId> = active
            .iter()
            .map(|member| member.id)
            .chain([MemberId(999)])
            .collect();
        let by_id = Tables.members_by_id(&mut connection, &ids).await.unwrap();
        assert_eq!(names(&by_id), ["Ben", "Clara", "Aaron"]);

        let locked = Tables
            .load_for_change_by_mail(
                &mut connection,
                &MailAddress::new("CLARA@example.org").unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(
            locked.map(|member| member.details().mail.as_str().to_owned()),
            Some("clara@example.org".to_owned())
        );
    }
}
