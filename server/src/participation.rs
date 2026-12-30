use axum::http::request::Parts;
use axum::response::Response;
use fluent_bundle::FluentArgs;
use participation_adapters::{
    Contexts, Letters, OrganizerCheck, PlanningEvents, RosterEvents, Snapshots, Tables, TextValue,
    Texts, TimesForm, Wiring,
};
use participation_application::{
    Clock, DeletedRows, OrganizerProof, PlannedTimes, RetentionPeriods, Secret, SecretHash, Secrets,
};
use roster_adapters::Database;
use sqlx::PgPool;
use time::{Date, OffsetDateTime};
use use_case::Failure;

use crate::api::AppState;
use crate::configuration::{
    Changeable, InstanceTimeZone, LegalLinks, PublicUrl, Retention, RetentionPeriod,
};
use crate::roster::Catalogs;
use crate::time_zones::BundledTimeZones;
use crate::{localization, secret};

pub type Suppliers = Contexts<
    roster_adapters::Tables,
    planning_adapters::Tables,
    BundledTimeZones,
    delivery_adapters::Tables,
    Catalogs,
>;

#[derive(Clone)]
pub struct Settings {
    pub time_zone: InstanceTimeZone,
    pub public_url: PublicUrl,
    pub legal_links: LegalLinks,
    pub contact_mail: Option<lettre::Address>,
    pub ensemble_name: Option<String>,
}

pub struct SystemInstance {
    today: Date,
}

impl Settings {
    pub fn new(time_zone: InstanceTimeZone, public_url: PublicUrl, changeable: Changeable) -> Self {
        Self {
            time_zone,
            public_url,
            legal_links: changeable.legal_links,
            contact_mail: changeable.contact_mail,
            ensemble_name: changeable.ensemble_name,
        }
    }

    pub fn today(&self) -> Date {
        self.time_zone.today()
    }

    fn suppliers(&self) -> Suppliers {
        Contexts {
            roster: roster_adapters::Tables,
            planning: planning_adapters::Tables,
            zones: BundledTimeZones,
            delivery: delivery_adapters::Tables,
            letters: self.letters(),
        }
    }

    pub fn letters(&self) -> Letters<Catalogs> {
        Letters {
            texts: Catalogs,
            time_zone: self.time_zone.name().to_owned(),
            invitation_page: self.public_url.link("/invitation"),
            project_page: self.public_url.link("/project"),
            privacy_notice: self.legal_links.privacy.clone(),
            imprint: self.legal_links.imprint.clone(),
            has_contact_mail: self.contact_mail.is_some(),
            ensemble_name: self.ensemble_name.clone(),
        }
    }

    pub fn planning_events_on(&self, today: Date) -> PlanningEvents<Suppliers, SystemInstance> {
        PlanningEvents::new(self.suppliers(), SystemInstance { today })
    }

    pub fn roster_events_on(&self, today: Date) -> RosterEvents<Suppliers, SystemInstance> {
        RosterEvents::new(self.suppliers(), SystemInstance { today })
    }
}

impl Clock for SystemInstance {
    fn today(&self) -> Date {
        self.today
    }

    fn now(&self) -> OffsetDateTime {
        OffsetDateTime::now_utc()
    }
}

impl Secrets for SystemInstance {
    fn create(&self) -> Result<Secret, Failure> {
        let text = secret::try_generate()?;
        Ok(Secret {
            hash: self.hash(&text),
            text,
        })
    }

    fn hash(&self, text: &str) -> SecretHash {
        SecretHash(secret::hash(text))
    }
}

impl Texts for Catalogs {
    fn text(&self, language: &str, id: &str, values: &[(&str, TextValue)]) -> String {
        let mut args = FluentArgs::new();
        for (name, value) in values {
            match value {
                TextValue::Text(text) => args.set(*name, text.clone()),
                TextValue::Number(number) => args.set(*name, *number),
            }
        }
        localization::localizer().message(language, id, &args)
    }

    fn date_span(&self, language: &str, first_day: Date, last_day: Date) -> String {
        localization::localizer().date_span(language, first_day, last_day)
    }

    fn full_date(&self, language: &str, first_day: Date, last_day: Date) -> String {
        localization::localizer().full_date(language, first_day, last_day)
    }

    fn times(
        &self,
        language: &str,
        form: TimesForm,
        days: (Date, Date),
        times: &PlannedTimes,
        instance_time_zone: &str,
    ) -> String {
        localization::localizer().times(language, form, days, times, instance_time_zone)
    }

    fn short_weekday(&self, language: &str, day: Date) -> String {
        localization::localizer().short_weekday(language, day)
    }

    fn place(&self, language: &str, places: &[String], first_day: Date, probable: bool) -> String {
        localization::localizer().place(language, places, first_day, probable)
    }

    fn enumeration(&self, language: &str, names: &[String]) -> String {
        localization::joined_places(language, names)
    }
}

impl OrganizerCheck for AppState {
    async fn organizer(&self, parts: &mut Parts) -> Result<OrganizerProof, Response> {
        access_adapters::check(parts, self)
            .await
            .map(|_| OrganizerProof::issued_by_access())
    }
}

impl Wiring for AppState {
    type Transactions = Database;
    type Suppliers = Suppliers;
    type Instance = SystemInstance;
    type Texts = Catalogs;

    fn transactions(&self) -> Database {
        Database::new(self.pool.clone())
    }

    fn snapshots(&self) -> Snapshots {
        Snapshots::new(self.pool.clone())
    }

    fn suppliers(&self) -> Suppliers {
        self.participation().suppliers()
    }

    fn instance(&self) -> SystemInstance {
        SystemInstance {
            today: self.participation().today(),
        }
    }

    fn texts(&self) -> Catalogs {
        Catalogs
    }

    fn time_zone(&self) -> String {
        self.time_zone.name().to_owned()
    }
}

fn days_of(period: RetentionPeriod) -> Option<u32> {
    match period {
        RetentionPeriod::Days(days) => Some(days),
        RetentionPeriod::Never => None,
    }
}

pub async fn delete_expired(
    pool: &PgPool,
    settings: &Settings,
    retention: Retention,
    today: Date,
) -> Result<DeletedRows, Failure> {
    let periods = RetentionPeriods {
        days_of_comments: days_of(retention.comments),
        days_of_responses: days_of(retention.responses),
    };
    participation_application::delete_expired(
        &Database::new(pool.clone()),
        &Tables,
        &settings.suppliers(),
        &SystemInstance { today },
        periods,
    )
    .await
}

pub async fn send_due_change_mails(pool: &PgPool, settings: &Settings) {
    let sent = participation_application::send_due_change_mails(
        &Database::new(pool.clone()),
        &Tables,
        &settings.suppliers(),
        &SystemInstance {
            today: settings.today(),
        },
    )
    .await;
    match sent {
        Ok(failed) => {
            for (gathering, error) in failed {
                tracing::error!(gathering = gathering.0, %error, "mails about a changed gathering could not be queued");
            }
        }
        Err(error) => {
            tracing::error!(%error, "gatherings with due mails about a change could not be read");
        }
    }
}

#[cfg(test)]
pub mod testing {
    use std::sync::Mutex;

    use participation_adapters::calendar_with;
    use participation_application::{
        GatheringId, GatheringLineUpChange, InvitationId, LineUpChange, LineUpSaved, MemberId,
        PlannedGathering, ProjectId, Schedule, ask_members, change_line_up,
        change_line_up_at_gathering, invite_members, notify_members,
    };
    use sqlx::PgConnection;
    use use_case::Transactions;

    use super::*;
    use crate::api;

    struct Lent<'c>(Mutex<Option<&'c mut PgConnection>>);

    impl<'c> Lent<'c> {
        fn new(connection: &'c mut PgConnection) -> Self {
            Self(Mutex::new(Some(connection)))
        }
    }

    impl<'c> Transactions for Lent<'c> {
        type Connection = PgConnection;
        type Transaction = &'c mut PgConnection;

        fn begin(&self) -> impl Future<Output = Result<Self::Transaction, Failure>> + Send {
            let connection = self.0.lock().unwrap().take();
            std::future::ready(Ok(connection.expect("a use case begins one transaction")))
        }

        fn commit(&self, _: Self::Transaction) -> impl Future<Output = Result<(), Failure>> + Send {
            std::future::ready(Ok(()))
        }
    }

    pub fn proof() -> OrganizerProof {
        OrganizerProof::issued_by_access()
    }

    fn today() -> Date {
        api::testing::day(0)
    }

    pub fn suppliers() -> Suppliers {
        api::testing::settings().suppliers()
    }

    pub fn instance() -> SystemInstance {
        SystemInstance { today: today() }
    }

    pub async fn change_line_up_within(
        connection: &mut PgConnection,
        project: i64,
        joining: &[i64],
        leaving: &[i64],
    ) -> LineUpSaved {
        let change = LineUpChange {
            joining: joining.iter().copied().map(MemberId).collect(),
            leaving: leaving.iter().copied().map(MemberId).collect(),
        };
        change_line_up(
            &Lent::new(connection),
            &Tables,
            &suppliers(),
            &instance(),
            &proof(),
            ProjectId(project),
            &change,
        )
        .await
        .unwrap()
        .expect("the project must exist")
    }

    async fn change_at_gathering_within(
        connection: &mut PgConnection,
        gathering: i64,
        take_off: &[i64],
        take_back: &[i64],
    ) -> usize {
        let change = GatheringLineUpChange {
            take_off: take_off.iter().copied().map(InvitationId).collect(),
            take_back: take_back.iter().copied().map(InvitationId).collect(),
        };
        let changed = change_line_up_at_gathering(
            &Lent::new(connection),
            &Tables,
            &suppliers(),
            &instance(),
            &proof(),
            GatheringId(gathering),
            &change,
        )
        .await
        .unwrap()
        .expect("the gathering must be open");
        changed.taken_off + changed.taken_back
    }

    pub async fn take_off_within(
        connection: &mut PgConnection,
        gathering: i64,
        invitations: &[i64],
    ) -> usize {
        change_at_gathering_within(connection, gathering, invitations, &[]).await
    }

    pub async fn take_back_within(
        connection: &mut PgConnection,
        gathering: i64,
        invitations: &[i64],
    ) -> usize {
        change_at_gathering_within(connection, gathering, &[], invitations).await
    }

    pub async fn notify_within(connection: &mut PgConnection, gathering: i64) -> usize {
        notify_members(
            &Lent::new(connection),
            &Tables,
            &suppliers(),
            &instance(),
            &proof(),
            GatheringId(gathering),
        )
        .await
        .unwrap()
        .expect("the gathering must be open")
    }

    pub async fn invite_within(
        connection: &mut PgConnection,
        gathering: i64,
        members: &[i64],
    ) -> usize {
        let members: Vec<MemberId> = members.iter().copied().map(MemberId).collect();
        invite_members(
            &Lent::new(connection),
            &Tables,
            &suppliers(),
            &instance(),
            &proof(),
            GatheringId(gathering),
            &members,
        )
        .await
        .unwrap()
        .expect("the gathering must be open")
    }

    pub async fn ask_within(connection: &mut PgConnection, project: i64, members: &[i64]) -> usize {
        let members: Vec<MemberId> = members.iter().copied().map(MemberId).collect();
        ask_members(
            &Lent::new(connection),
            &Tables,
            &suppliers(),
            &instance(),
            &proof(),
            ProjectId(project),
            &members,
        )
        .await
        .unwrap()
        .expect("the project must have an open gathering")
    }

    pub async fn planned(pool: &PgPool, gathering: i64) -> PlannedGathering {
        let mut connection = pool.acquire().await.unwrap();
        suppliers()
            .gathering(&mut connection, GatheringId(gathering), today())
            .await
            .unwrap()
            .expect("the gathering must exist")
    }

    pub fn calendar_in(language: &str, gatherings: &[PlannedGathering]) -> String {
        calendar_with(&super::Catalogs, language, gatherings)
    }

    pub async fn calendar_file_of(pool: &PgPool, gathering: i64) -> String {
        calendar_in("en", &[planned(pool, gathering).await])
    }

    pub fn uid_in(calendar: &str) -> String {
        calendar
            .lines()
            .find(|line| line.starts_with("UID:"))
            .expect("an event has a UID")
            .to_owned()
    }

    pub async fn expire(pool: &PgPool, retention: Retention, today: Date) -> Result<(), Failure> {
        delete_expired(pool, &api::testing::settings(), retention, today).await?;
        Ok(())
    }
}

#[cfg(test)]
mod integration {
    use axum::http::StatusCode;
    use participation_application::{
        Beds, Car, ChangedBy, Decline, GatheringId, Invitation, InvitationQueries,
        InvitationRefusal, InvitationRepository, LineUp, LineUpQueries, LineUpRepository, MemberId,
        MemberOrder, Members, OldLink, Period, ProjectId, Response, ResponseCounts, ResponseStatus,
        TakenOut, resend_invitation,
    };
    use serde_json::{Value, json};
    use sqlx::PgConnection;
    use time::macros::{datetime, offset};
    use use_case::Transactions;

    use super::testing::{instance, proof, suppliers};
    use super::*;
    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{fresh_database, until_requests_wait};
    use crate::invitations::testing::{gathering, member, send};
    use crate::test_logs::logged_while;

    const ANSWERED_AT: OffsetDateTime = datetime!(2027-03-14 12:00:00.123456 UTC);

    async fn project(pool: &PgPool, name: &str) -> ProjectId {
        let id =
            sqlx::query_scalar("INSERT INTO planning.projects (name) VALUES ($1) RETURNING id")
                .bind(name)
                .fetch_one(pool)
                .await
                .unwrap();
        ProjectId(id)
    }

    fn hash(text: &str) -> SecretHash {
        SecretHash(text.as_bytes().to_vec())
    }

    fn response(status: ResponseStatus, beds: Option<Beds>, car: Option<Car>) -> Response {
        let period = Period {
            arrival: Some(datetime!(2027-03-14 18:00)),
            departure: None,
        };
        Response::restored(status, period, beds, car, Some("vegan".to_owned()))
    }

    async fn stored(connection: &mut PgConnection, invitation: Invitation) -> Invitation {
        Tables
            .store_invitations(connection, &[invitation])
            .await
            .unwrap()
            .remove(0)
    }

    #[tokio::test]
    async fn a_stored_invitation_loads_again_with_every_kind_of_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let weekend = GatheringId(gathering(&pool, "Probe", 3, 4).await);
        let answers = [
            response(
                ResponseStatus::Accepted,
                Some(Beds::Need(2)),
                Some(Car::Drive { free_seats: 0 }),
            ),
            response(
                ResponseStatus::Accepted,
                Some(Beds::Offer(20)),
                Some(Car::Ride),
            ),
            response(ResponseStatus::Tentative, Some(Beds::None), Some(Car::None)),
            response(ResponseStatus::Accepted, Some(Beds::None), None),
            Response::declined(None),
        ];
        let mut connection = pool.acquire().await.unwrap();
        for (index, answer) in answers.into_iter().enumerate() {
            let clara = MemberId(member(&pool, &format!("Clara{index}"), "de").await);
            let mut invitation = Invitation::placed(weekend, clara);
            invitation.mailed(hash(&format!("link {index}")));
            let author = if index == 0 {
                ChangedBy::Organizer
            } else {
                ChangedBy::Member
            };
            invitation.respond(answer, author, ANSWERED_AT);
            let mut invitation = stored(&mut connection, invitation).await;
            let id = invitation.id().unwrap();
            let loaded = Tables.load_for_change(&mut connection, id).await.unwrap();
            assert_eq!(loaded.as_ref(), Some(&invitation));
            invitation.take_out(TakenOut::WithLineUp);
            assert_eq!(
                stored(&mut connection, invitation.clone()).await,
                invitation
            );
            let at_gathering = Tables
                .load_for_change_at(&mut connection, &[weekend], &[clara])
                .await
                .unwrap();
            assert_eq!(at_gathering, [invitation]);
        }
    }

    #[tokio::test]
    async fn an_invitation_locked_after_a_wait_shows_the_answer_stored_meanwhile() {
        let database = fresh_database().await;
        let pool = database.pool();
        let weekend = GatheringId(gathering(&pool, "Probe", 3, 4).await);
        let clara = MemberId(member(&pool, "Clara", "de").await);
        let mut connection = pool.acquire().await.unwrap();
        let id = stored(&mut connection, Invitation::placed(weekend, clara))
            .await
            .id()
            .unwrap();
        let mut holder = pool.begin().await.unwrap();
        let mut held = Tables
            .load_for_change(&mut holder, id)
            .await
            .unwrap()
            .unwrap();
        let waiting = tokio::spawn({
            let pool = pool.clone();
            async move {
                let mut connection = pool.acquire().await.unwrap();
                Tables.load_for_change(&mut connection, id).await.unwrap()
            }
        });
        until_requests_wait(&pool, 1).await;
        held.respond(Response::declined(None), ChangedBy::Member, ANSWERED_AT);
        stored(&mut holder, held.clone()).await;
        holder.commit().await.unwrap();
        assert_eq!(waiting.await.unwrap(), Some(held));
    }

    #[tokio::test]
    async fn storing_an_unchanged_answer_leaves_its_comment_cleared_meanwhile() {
        let database = fresh_database().await;
        let pool = database.pool();
        let weekend = GatheringId(gathering(&pool, "Probe", 3, 4).await);
        let clara = MemberId(member(&pool, "Clara", "de").await);
        let mut connection = pool.acquire().await.unwrap();
        let mut invitation = Invitation::placed(weekend, clara);
        let ill = Response::declined(Some("ill".to_owned()));
        invitation.respond(ill, ChangedBy::Member, ANSWERED_AT);
        let mut loaded = stored(&mut connection, invitation).await;
        Tables
            .clear_comments_of_responses_at(&mut connection, &[weekend])
            .await
            .unwrap();
        loaded.revoke();
        stored(&mut connection, loaded).await;
        let standings = Tables
            .standings_at(&mut connection, &[weekend])
            .await
            .unwrap();
        assert_eq!(standings[0].response(), Some(&Response::declined(None)));
    }

    #[tokio::test]
    async fn counts_follow_the_rule_of_the_domain() {
        let database = fresh_database().await;
        let pool = database.pool();
        let weekend = GatheringId(gathering(&pool, "Probe", 3, 4).await);
        let empty = GatheringId(gathering(&pool, "Leer", 3, 4).await);
        let mut connection = pool.acquire().await.unwrap();
        for (name, notified, status, taken_out) in [
            ("Placed", false, None, None),
            ("Pending", true, None, None),
            ("Accepted", true, Some(ResponseStatus::Accepted), None),
            ("Tentative", true, Some(ResponseStatus::Tentative), None),
            ("Declined", false, Some(ResponseStatus::Declined), None),
            ("By hand", true, None, Some(TakenOut::ByHand)),
            ("With line-up", true, None, Some(TakenOut::WithLineUp)),
        ] {
            let id = MemberId(member(&pool, name, "de").await);
            let mut invitation = Invitation::placed(weekend, id);
            if notified {
                invitation.mailed(hash(name));
            }
            if let Some(status) = status {
                let answer = Response::restored(status, Period::default(), None, None, None);
                invitation.respond(answer, ChangedBy::Member, ANSWERED_AT);
            }
            if let Some(reason) = taken_out {
                invitation.take_out(reason);
            }
            stored(&mut connection, invitation).await;
        }
        let gatherings = [weekend, empty];
        let counts = Tables
            .counts_at(&mut connection, &gatherings)
            .await
            .unwrap();
        let standings = Tables
            .standings_at(&mut connection, &gatherings)
            .await
            .unwrap();
        let expected = ResponseCounts {
            accepted: 1,
            tentative: 1,
            declined: 1,
            pending: 2,
            notified: 3,
        };
        assert_eq!(ResponseCounts::of(standings), expected);
        assert_eq!(counts, [(weekend, expected)]);
    }

    fn assert_same(found: &LineUp, expected: &LineUp) {
        assert_eq!(found.project(), expected.project());
        assert_eq!(found.members(), expected.members());
        assert_eq!(found.shortlisted(), expected.shortlisted());
        assert_eq!(found.links(), expected.links());
    }

    async fn line_up(connection: &mut PgConnection, project: ProjectId) -> LineUp {
        Tables
            .line_ups(connection, &[project])
            .await
            .unwrap()
            .remove(0)
    }

    #[tokio::test]
    async fn a_line_up_loads_again_as_stored_and_empty_without_rows() {
        let database = fresh_database().await;
        let pool = database.pool();
        let passion = project(&pool, "Passion").await;
        let requiem = project(&pool, "Requiem").await;
        let first = GatheringId(gathering(&pool, "Probe", 3, 4).await);
        let second = GatheringId(gathering(&pool, "Konzert", 5, 6).await);
        let clara = MemberId(member(&pool, "Clara", "de").await);
        let ben = MemberId(member(&pool, "Ben", "de").await);
        let mia = MemberId(member(&pool, "Mia", "de").await);
        let pia = MemberId(member(&pool, "Pia", "de").await);
        let mut connection = pool.acquire().await.unwrap();
        let mut expected = LineUp::empty(passion);
        expected.shortlist(&[mia, pia], &[], &[mia, pia]);
        expected.ask(clara, hash("clara"), &[first, second]);
        expected.ask_through_join(clara, hash("unused"), Some((first, hash("old"))));
        expected.decline(clara, first, Some("ill".to_owned()), ANSWERED_AT);
        expected.decline(clara, second, None, ANSWERED_AT);
        expected.join(&[ben]);
        Tables
            .store_line_up(&mut connection, &expected)
            .await
            .unwrap();
        let found = Tables
            .line_ups(&mut connection, &[requiem, passion])
            .await
            .unwrap();
        assert_same(&found[0], &LineUp::empty(requiem));
        assert_same(&found[1], &expected);

        let mut changed = found[1].clone();
        changed.join(&[clara, mia]);
        changed.remove(&[ben]);
        Tables
            .store_line_up(&mut connection, &changed)
            .await
            .unwrap();
        assert_same(&line_up(&mut connection, passion).await, &changed);
        assert_eq!(changed.declines(clara), []);

        changed.remind(clara, hash("new"), &[first]);
        changed.decline(clara, first, None, ANSWERED_AT);
        changed.ask_through_join(clara, hash("unused"), Some((first, hash("older"))));
        Tables
            .store_line_up(&mut connection, &changed)
            .await
            .unwrap();
        assert_same(&line_up(&mut connection, passion).await, &changed);
    }

    #[tokio::test]
    async fn storing_a_line_up_leaves_a_member_deleted_meanwhile_deleted() {
        let database = fresh_database().await;
        let pool = database.pool();
        let passion = project(&pool, "Passion").await;
        let ben = MemberId(member(&pool, "Ben", "de").await);
        let clara = MemberId(member(&pool, "Clara", "de").await);
        let mut connection = pool.acquire().await.unwrap();
        let mut both = LineUp::empty(passion);
        both.join(&[ben, clara]);
        both.remind(ben, hash("ben"), &[]);
        Tables.store_line_up(&mut connection, &both).await.unwrap();
        let mut loaded = line_up(&mut connection, passion).await;
        Tables
            .delete_from_line_ups(&mut connection, ben)
            .await
            .unwrap();
        sqlx::query("DELETE FROM roster.members WHERE id = $1")
            .bind(ben.0)
            .execute(&pool)
            .await
            .unwrap();
        loaded.remind(clara, hash("clara"), &[]);
        Tables
            .store_line_up(&mut connection, &loaded)
            .await
            .unwrap();
        let left = line_up(&mut connection, passion).await;
        assert!(left.holds(clara) && !left.holds(ben));
        assert_eq!(left.links().keys().collect::<Vec<_>>(), [&clara]);
    }

    #[tokio::test]
    async fn revoking_a_link_never_brings_back_traces_of_a_gathering_deleted_meanwhile() {
        let database = fresh_database().await;
        let pool = database.pool();
        let passion = project(&pool, "Passion").await;
        let probe = gathering(&pool, "Probe", 3, 4).await;
        let clara = MemberId(member(&pool, "Clara", "de").await);
        let mut connection = pool.acquire().await.unwrap();
        let mut asked = LineUp::empty(passion);
        asked.ask(clara, hash("clara"), &[GatheringId(probe)]);
        asked.ask_through_join(
            clara,
            hash("unused"),
            Some((GatheringId(probe), hash("old"))),
        );
        asked.decline(clara, GatheringId(probe), None, ANSWERED_AT);
        Tables.store_line_up(&mut connection, &asked).await.unwrap();
        let mut loaded = line_up(&mut connection, passion).await;
        Tables
            .delete_traces_of_gatherings(&mut connection, &[GatheringId(probe)])
            .await
            .unwrap();
        sqlx::query("DELETE FROM planning.gatherings WHERE id = $1")
            .bind(probe)
            .execute(&pool)
            .await
            .unwrap();
        assert!(loaded.revoke_link(clara));
        Tables
            .store_line_up(&mut connection, &loaded)
            .await
            .unwrap();
        let left = line_up(&mut connection, passion).await;
        let link = &left.links()[&clara];
        assert_eq!(link.secret, None);
        assert_eq!(link.declines, Vec::<Decline>::new());
        assert_eq!(link.old_links, Vec::<OldLink>::new());
        assert!(link.named.is_empty());
    }

    #[tokio::test]
    async fn a_link_and_an_old_link_lead_to_their_project_and_an_unknown_one_to_none() {
        let database = fresh_database().await;
        let pool = database.pool();
        let passion = project(&pool, "Passion").await;
        let requiem = project(&pool, "Requiem").await;
        let probe = GatheringId(gathering(&pool, "Probe", 3, 4).await);
        let clara = MemberId(member(&pool, "Clara", "de").await);
        let ben = MemberId(member(&pool, "Ben", "de").await);
        let mut connection = pool.acquire().await.unwrap();
        let mut asked = LineUp::empty(passion);
        asked.ask(clara, hash("clara"), &[probe]);
        asked.ask_through_join(clara, hash("unused"), Some((probe, hash("old"))));
        Tables.store_line_up(&mut connection, &asked).await.unwrap();
        let mut held = LineUp::empty(requiem);
        held.join(&[ben]);
        Tables.store_line_up(&mut connection, &held).await.unwrap();
        for (secret, expected) in [
            ("clara", Some(passion)),
            ("old", Some(passion)),
            ("unused", None),
        ] {
            let found = Tables
                .project_of_link(&mut connection, &hash(secret))
                .await
                .unwrap();
            assert_eq!(found, expected, "{secret}");
        }
        assert_eq!(
            Tables.members_named(&mut connection, probe).await.unwrap(),
            [clara]
        );
        assert_eq!(
            Tables.projects_with(&mut connection, clara).await.unwrap(),
            []
        );
        assert_eq!(
            Tables.projects_with(&mut connection, ben).await.unwrap(),
            [requiem]
        );
        let empty = project(&pool, "Motetten").await;
        let planned = project(&pool, "Messiah").await;
        let mut shortlisting = LineUp::empty(planned);
        shortlisting.shortlist(&[clara], &[], &[clara]);
        Tables
            .store_line_up(&mut connection, &shortlisting)
            .await
            .unwrap();
        let named = [empty, requiem, passion, planned];
        let with_rows = Tables
            .projects_with_line_up_or_links(&mut connection, &named)
            .await
            .unwrap();
        assert_eq!(with_rows, [passion, requiem, planned]);
    }

    #[tokio::test]
    async fn a_snapshot_still_shows_a_member_deleted_between_two_reads() {
        let database = fresh_database().await;
        let pool = database.pool();
        let clara = MemberId(member(&pool, "Clara", "de").await);
        let ben = MemberId(member(&pool, "Ben", "de").await);
        let snapshots = Snapshots::new(pool.clone());
        let mut snapshot = snapshots.begin().await.unwrap();
        let order = MemberOrder::LastNameFirst;
        let first = suppliers()
            .members(&mut snapshot, &[clara], order)
            .await
            .unwrap();
        assert_eq!(first.len(), 1);
        sqlx::query("DELETE FROM roster.members WHERE id = $1")
            .bind(ben.0)
            .execute(&pool)
            .await
            .unwrap();
        let second = suppliers()
            .members(&mut snapshot, &[ben], order)
            .await
            .unwrap();
        assert_eq!(second.len(), 1);
        let written = sqlx::query("DELETE FROM roster.members")
            .execute(&mut *snapshot)
            .await
            .unwrap_err();
        let written = written
            .as_database_error()
            .unwrap()
            .code()
            .unwrap()
            .into_owned();
        assert_eq!(written, "25006", "a snapshot only reads");
    }

    #[tokio::test]
    async fn a_resend_refuses_an_invitation_that_replaced_the_chosen_one_meanwhile() {
        let database = fresh_database().await;
        let pool = database.pool();
        let weekend = GatheringId(gathering(&pool, "Probe", 3, 4).await);
        let clara = MemberId(member(&pool, "Clara", "de").await);
        let mut connection = pool.acquire().await.unwrap();
        let chosen = stored(&mut connection, Invitation::placed(weekend, clara))
            .await
            .id()
            .unwrap();
        let mut holder = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(weekend.0)
            .execute(&mut *holder)
            .await
            .unwrap();
        let resending = tokio::spawn({
            let database = Database::new(pool.clone());
            async move {
                resend_invitation(
                    &database,
                    &Tables,
                    &suppliers(),
                    &instance(),
                    &proof(),
                    chosen,
                )
                .await
                .unwrap()
            }
        });
        until_requests_wait(&pool, 1).await;
        Tables
            .delete_invitations(&mut holder, &[chosen])
            .await
            .unwrap();
        let replacement = stored(&mut holder, Invitation::placed(weekend, clara)).await;
        assert_ne!(replacement.id(), Some(chosen));
        holder.commit().await.unwrap();
        assert_eq!(resending.await.unwrap(), Err(InvitationRefusal::NotFound));
        let left = Tables
            .standings_at(&mut connection, &[weekend])
            .await
            .unwrap();
        assert_eq!(left, [replacement.standing()]);
        let mails: i64 = sqlx::query_scalar("SELECT count(*) FROM delivery.messages")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(mails, 0);
    }

    async fn post(pool: &PgPool, cookie: &str, path: &str, body: &Value) -> (StatusCode, Value) {
        send(
            api::testing::state(pool.clone()),
            cookie,
            "POST",
            path,
            body,
        )
        .await
    }

    #[tokio::test]
    async fn a_mail_that_waited_for_a_member_goes_to_the_address_changed_meanwhile() {
        for action in ["invite", "notify", "ask"] {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let weekend = gathering(&pool, "Probe", 3, 4).await;
            let anna = member(&pool, "Anna", "de").await;
            let ben = member(&pool, "Ben", "de").await;
            let body = match action {
                "notify" => json!({}),
                _ => json!({ "memberIds": [anna, ben] }),
            };
            let path = match action {
                "invite" => format!("/api/gatherings/{weekend}/invitations"),
                "notify" => {
                    sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, notified) SELECT $1, unnest($2::bigint[]), false")
                        .bind(weekend)
                        .bind([anna, ben])
                        .execute(&pool)
                        .await
                        .unwrap();
                    format!("/api/gatherings/{weekend}/notifications")
                }
                _ => {
                    let passion = project(&pool, "Passion").await.0;
                    sqlx::query("INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)")
                        .bind(weekend)
                        .bind(passion)
                        .execute(&pool)
                        .await
                        .unwrap();
                    format!("/api/projects/{passion}/invitations")
                }
            };
            let mut holder = pool.begin().await.unwrap();
            sqlx::query("SELECT 1 FROM roster.members WHERE id = $1 FOR UPDATE")
                .bind(anna)
                .execute(&mut *holder)
                .await
                .unwrap();
            let mailing = tokio::spawn({
                let pool = pool.clone();
                async move { post(&pool, &cookie, &path, &body).await }
            });
            until_requests_wait(&pool, 1).await;
            sqlx::query("UPDATE roster.members SET mail = 'new@example.org' WHERE id = $1")
                .bind(ben)
                .execute(&pool)
                .await
                .unwrap();
            holder.rollback().await.unwrap();
            assert_eq!(mailing.await.unwrap().0, StatusCode::CREATED, "{action}");
            let address: String =
                sqlx::query_scalar("SELECT recipient FROM delivery.messages WHERE member_id = $1")
                    .bind(ben)
                    .fetch_one(&pool)
                    .await
                    .unwrap();
            assert_eq!(address, "new@example.org", "{action}");
        }
    }

    #[tokio::test]
    async fn an_invitation_whose_mail_fails_stores_nothing_and_names_one_identifier() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (root, cookie) = signed_in_organizer(&pool).await;
        let weekend = gathering(&pool, "Probe", 3, 4).await;
        sqlx::raw_sql("CREATE FUNCTION refuse_mail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no mail for Root'; END $$; CREATE TRIGGER refuse_mail BEFORE INSERT ON delivery.messages FOR EACH ROW EXECUTE FUNCTION refuse_mail();")
            .execute(&pool)
            .await
            .unwrap();
        let path = format!("/api/gatherings/{weekend}/invitations");
        let body = json!({ "memberIds": [root] });
        let ((status, body), records) = logged_while(post(&pool, &cookie, &path, &body)).await;
        assert_eq!(status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(
            records[0]["fields"]["use_case"],
            "invite members to a gathering"
        );
        assert_eq!(records[0]["fields"]["error_id"], body);
        assert!(!records[0].to_string().contains("Root"), "{records:?}");
        let mut connection = pool.acquire().await.unwrap();
        let standings = Tables
            .standings_at(&mut connection, &[GatheringId(weekend)])
            .await
            .unwrap();
        assert_eq!(standings, []);
    }

    #[tokio::test]
    async fn a_planned_gathering_carries_offset_and_rule_of_each_time() {
        let database = fresh_database().await;
        let pool = database.pool();
        let id = gathering(&pool, "Rehearsal weekend", 5, 7).await;
        assert_eq!(super::testing::planned(&pool, id).await.times, None);
        sqlx::query("UPDATE planning.gatherings SET first_day = '2099-03-27', last_day = '2099-03-29', start_time = '08:00', start_zone = 'Europe/Berlin', end_time = '21:00', end_zone = 'Europe/Lisbon' WHERE id = $1")
            .bind(id)
            .execute(&pool)
            .await
            .unwrap();
        let times = super::testing::planned(&pool, id).await.times.unwrap();
        assert_eq!(times.start.zone, "Europe/Berlin");
        assert_eq!(times.start.offset, offset!(+1));
        assert_eq!(times.start.rules[0].began, datetime!(2098-10-26 03:00));
        assert_eq!(times.end.zone, "Europe/Lisbon");
        assert_eq!(times.end.offset, offset!(+1));
        assert_eq!(times.end.rules[0].began, datetime!(2099-03-29 01:00));
        assert!(times.end.rules[0].daylight);
        let half = sqlx::query("UPDATE planning.gatherings SET end_zone = NULL WHERE id = $1")
            .bind(id)
            .execute(&pool)
            .await;
        assert!(half.is_err(), "the table must hold all four values or none");
    }
}
