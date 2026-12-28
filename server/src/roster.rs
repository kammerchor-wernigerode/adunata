use access_adapters::{RosterEvents, SignInMailWithdrawal};
use access_application::sign_in_links_to_old_address_in;
use roster_adapters::MemberPorts;
use roster_application::{
    Language, LinksToOldAddress, MemberEvent, MemberEvents, MemberId, Refused, SupportedLanguages,
};
use sqlx::PgConnection;
use use_case::Failure;

use crate::api::AppState;
use crate::participation::Settings;
use crate::{access, delivery, localization};

#[derive(Clone, Copy)]
pub struct Catalogs;

impl SupportedLanguages for Catalogs {
    fn supports(&self, language: &Language) -> bool {
        localization::is_supported(language.as_str())
    }
}

pub struct Receivers {
    settings: Settings,
}

impl Receivers {
    pub fn new(settings: Settings) -> Self {
        Self { settings }
    }
}

impl MemberPorts for AppState {
    type Events = Receivers;
    type Languages = Catalogs;

    fn events(&self) -> Receivers {
        Receivers::new(self.participation())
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
        let members = access::members(&self.settings);
        let access = RosterEvents::new(access_adapters::Tables, members);
        if let Err(refused) = access.announce(connection, event.clone()).await? {
            return Ok(Err(refused));
        }
        let participation = self.settings.roster_events_on(self.settings.today());
        if let Err(refused) = participation.announce(connection, event.clone()).await? {
            return Ok(Err(refused));
        }
        let sign_in_mail = SignInMailWithdrawal::new(access::waiting_mails());
        if let Err(refused) = sign_in_mail.announce(connection, event.clone()).await? {
            return Ok(Err(refused));
        }
        delivery::roster_events().announce(connection, event).await
    }
}

impl LinksToOldAddress<PgConnection> for Receivers {
    async fn count_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<usize, Failure> {
        let to_sign_in = sign_in_links_to_old_address_in(
            &access_adapters::Tables,
            &access::SystemClock,
            connection,
            member,
        )
        .await?;
        let participation = self.settings.roster_events_on(self.settings.today());
        Ok(to_sign_in + participation.count_of(connection, member).await?)
    }
}

#[cfg(test)]
mod integration {
    use std::pin::pin;
    use std::time::Duration;

    use roster_adapters::Tables;
    use roster_application::{
        MailAddress, MemberId, MemberOrder, MemberQueries, MemberRepository, PersonName,
        hold_members_against_deletion_in, hold_members_in, members_in,
    };

    use crate::database::testing::{fresh_database, until_requests_wait};

    const MEMBERS: &str = "INSERT INTO roster.members (first_name, last_name, mail, language, active) VALUES ('Ben', 'adler', 'Ben@Example.org', 'de', true), ('Anna', 'Adler', 'anna@example.org', 'de', false), ('Clara', 'Berg', 'clara@example.org', 'en', true), ('Aaron', 'Adler', 'aaron@example.org', 'de', true)";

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
        let by_id = Tables
            .members_by_id(&mut connection, &ids, MemberOrder::Identifier)
            .await
            .unwrap();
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
    #[tokio::test]
    async fn members_come_in_the_order_the_caller_names() {
        let database = fresh_database().await;
        let pool = database.pool();
        let ids: Vec<i64> = sqlx::query_scalar("INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('ben', 'Berg', 'a@example.org', 'de'), ('Anna', 'berg', 'b@example.org', 'de'), ('Ben', 'adler', 'c@example.org', 'de'), ('Ben', 'Adler', 'd@example.org', 'de'), ('Clara', 'Adler', 'e@example.org', 'de') RETURNING id")
            .fetch_all(&pool)
            .await
            .unwrap();
        let named: Vec<MemberId> = ids.iter().rev().copied().map(MemberId).collect();
        let mut connection = pool.acquire().await.unwrap();
        for (order, expected) in [
            (MemberOrder::Identifier, [0, 1, 2, 3, 4]),
            (MemberOrder::LastNameFirst, [2, 3, 4, 1, 0]),
            (MemberOrder::FirstNameFirst, [1, 2, 3, 0, 4]),
        ] {
            let found: Vec<i64> = members_in(&Tables, &mut *connection, &named, order)
                .await
                .unwrap()
                .into_iter()
                .map(|member| member.id.0)
                .collect();
            assert_eq!(found, expected.map(|index| ids[index]), "{order:?}");
        }
    }

    #[tokio::test]
    async fn a_change_of_held_members_waits_and_a_second_holder_does_not() {
        let database = fresh_database().await;
        let pool = database.pool();
        sqlx::query(MEMBERS).execute(&pool).await.unwrap();
        let ids: Vec<i64> = sqlx::query_scalar("SELECT id FROM roster.members ORDER BY id LIMIT 2")
            .fetch_all(&pool)
            .await
            .unwrap();
        let named = [MemberId(ids[1]), MemberId(999), MemberId(ids[0])];
        let mut holder = pool.begin().await.unwrap();
        let held = hold_members_in(&Tables, &mut *holder, &named).await;
        let held: Vec<i64> = held.unwrap().iter().map(|member| member.id.0).collect();
        assert_eq!(held, ids);

        let mut second = pool.begin().await.unwrap();
        let held = hold_members_in(&Tables, &mut *second, &named);
        let held = tokio::time::timeout(Duration::from_secs(5), held)
            .await
            .expect("a second holder must not wait");
        assert_eq!(held.unwrap().len(), 2);
        holder.rollback().await.unwrap();

        let mut change = pool.begin().await.unwrap();
        let mut loaded = pin!(Tables.load_for_change(&mut change, MemberId(ids[0])));
        tokio::select! {
            _ = &mut loaded => panic!("the change must wait for the holder that is left"),
            () = until_requests_wait(&pool, 1) => {}
        }
        second.rollback().await.unwrap();
        assert!(loaded.await.unwrap().is_some());
    }

    #[tokio::test]
    async fn a_held_member_may_get_a_new_name_and_its_deletion_waits() {
        let database = fresh_database().await;
        let pool = database.pool();
        sqlx::query(MEMBERS).execute(&pool).await.unwrap();
        let ids: Vec<i64> = sqlx::query_scalar("SELECT id FROM roster.members ORDER BY id LIMIT 2")
            .fetch_all(&pool)
            .await
            .unwrap();
        let mut holder = pool.begin().await.unwrap();
        let named = [MemberId(ids[1]), MemberId(999), MemberId(ids[0])];
        let held = hold_members_against_deletion_in(&Tables, &mut *holder, &named).await;
        assert_eq!(held.unwrap(), [MemberId(ids[0]), MemberId(ids[1])]);

        let mut change = pool.begin().await.unwrap();
        let loaded = Tables.load_for_change(&mut change, MemberId(ids[0]));
        let mut member = tokio::time::timeout(Duration::from_secs(5), loaded)
            .await
            .expect("a change of a held member must not wait")
            .unwrap()
            .unwrap();
        let mut details = member.details().clone();
        details.first_name = PersonName::new("Benno").unwrap();
        member.revise(details, false);
        assert_eq!(Tables.store(&mut change, &member).await.unwrap(), Ok(()));
        change.commit().await.unwrap();

        let deletion = tokio::spawn({
            let pool = pool.clone();
            let id = ids[1];
            async move {
                sqlx::query("DELETE FROM roster.members WHERE id = $1")
                    .bind(id)
                    .execute(&pool)
                    .await
            }
        });
        until_requests_wait(&pool, 1).await;
        assert!(!deletion.is_finished(), "the deletion must wait");
        holder.rollback().await.unwrap();
        deletion.await.unwrap().unwrap();
    }
}
