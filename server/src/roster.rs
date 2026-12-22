use access_adapters::RosterEvents;
use roster_adapters::{MemberPorts, Tables};
use roster_application::{
    Language, MemberEvent, MemberEvents, MemberId, MemberView, Refused, SupportedLanguages,
};
use sqlx::PgConnection;
use use_case::Failure;

use crate::api::AppState;
use crate::database::sqlx_error;
use crate::{access, delivery, invitations, line_ups, localization, project_links};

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

impl MemberPorts for AppState {
    type Events = Receivers;
    type Languages = Catalogs;

    fn events(&self) -> Receivers {
        Receivers::on(self.time_zone.today())
    }

    fn languages(&self) -> Catalogs {
        Catalogs
    }
}

impl MemberEvents<PgConnection> for Receivers {
    async fn announce(
        &self,
        connection: &mut PgConnection,
        event: MemberEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        let access = RosterEvents::new(access_adapters::Tables, access::members(self.today()));
        if let Err(refused) = access.announce(connection, event.clone()).await? {
            return Ok(Err(refused));
        }
        let delivery = delivery::roster_events();
        match event {
            MemberEvent::AboutToBeDeactivated(_) => Ok(Ok(())),
            MemberEvent::ContactChanged { .. } => delivery.announce(connection, event).await,
            MemberEvent::AboutToBeDeleted(MemberId(id)) => {
                invitations::delete_of_member(connection, id).await?;
                if let Err(refused) = delivery.announce(connection, event).await? {
                    return Ok(Err(refused));
                }
                project_links::delete_of_member(connection, id).await?;
                line_ups::leave_line_ups(connection, id).await?;
                Ok(Ok(()))
            }
            MemberEvent::BecameActive(MemberId(id)) => {
                invitations::place_returned_member(connection, id, self.today()).await?;
                Ok(Ok(()))
            }
        }
    }
}

pub async fn member(
    connection: &mut PgConnection,
    id: i64,
) -> Result<Option<MemberView>, sqlx::Error> {
    roster_application::member_in(&Tables, connection, MemberId(id))
        .await
        .map_err(sqlx_error)
}

pub async fn active_members(connection: &mut PgConnection) -> Result<Vec<MemberView>, sqlx::Error> {
    roster_application::active_members_in(&Tables, connection)
        .await
        .map_err(sqlx_error)
}

pub async fn sections(
    connection: &mut PgConnection,
) -> Result<Vec<roster_application::SectionView>, sqlx::Error> {
    roster_application::sections_in(&Tables, connection)
        .await
        .map_err(sqlx_error)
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
