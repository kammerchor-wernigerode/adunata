#[cfg(test)]
mod tests {
    use time::macros::datetime;

    use participation_adapters::csv;
    use participation_application::{
        Answer, Beds, Car, ChangedBy, GatheringId, InvitationId, Member, MemberId, OverviewRow,
        Period, Response, ResponseStatus, Section, SectionId, Standing,
    };

    use crate::roster::Catalogs;

    fn row(last_name: &str, first_name: &str) -> OverviewRow {
        OverviewRow {
            member: Member {
                id: MemberId(1),
                first_name: first_name.to_owned(),
                last_name: last_name.to_owned(),
                mail: "member@example.org".to_owned(),
                language: "en".to_owned(),
                section: None,
                sheet_music_form: None,
                active: true,
            },
            standing: Standing {
                id: Some(InvitationId(1)),
                gathering: GatheringId(1),
                member: MemberId(1),
                link_active: true,
                notified: true,
                taken_out: None,
                answer: None,
            },
            outside_span: false,
            mail: None,
            remindable: false,
            notifiable: false,
        }
    }

    fn in_section(id: i64, mut row: OverviewRow) -> OverviewRow {
        row.member.section = Some(SectionId(id));
        row
    }

    fn accepting(
        (period, beds, car, comment): (Period, Option<Beds>, Option<Car>, Option<&str>),
        mut row: OverviewRow,
    ) -> OverviewRow {
        let comment = comment.map(str::to_owned);
        row.standing.answer = Some(Answer {
            response: Response::restored(ResponseStatus::Accepted, period, beds, car, comment),
            changed_by: ChangedBy::Member,
            changed_at: datetime!(2027-02-20 09:30 UTC),
        });
        row
    }

    fn plainly_accepting(row: OverviewRow) -> OverviewRow {
        accepting((Period::default(), None, None, None), row)
    }

    fn records(rows: &[OverviewRow], language: &str) -> Vec<String> {
        records_with(rows, &[], language)
    }

    fn records_with(rows: &[OverviewRow], sections: &[Section], language: &str) -> Vec<String> {
        csv(rows, sections, &Catalogs, language)
            .trim_start_matches('\u{feff}')
            .split_terminator("\r\n")
            .map(str::to_owned)
            .collect()
    }

    #[test]
    fn member_needs_beds() {
        let period = Period {
            arrival: Some(datetime!(2027-03-14 18:00)),
            departure: Some(datetime!(2027-03-16 15:00)),
        };
        let answer = (period, Some(Beds::Need(2)), Some(Car::None), Some("vegan"));
        let anna = accepting(answer, in_section(1, row("Becker", "Anna")));
        assert_eq!(
            records_with(&[anna], &sections(), "en")[1],
            "Becker,Anna,Alto,Accepted,2027-03-14 18:00,2027-03-16 15:00,2,,,,vegan"
        );
    }

    fn sections() -> Vec<Section> {
        vec![
            Section {
                id: SectionId(1),
                name: "Alto".to_owned(),
            },
            Section {
                id: SectionId(2),
                name: "=Bass".to_owned(),
            },
        ]
    }

    #[test]
    fn pending_member_with_a_section() {
        let sophie = in_section(1, row("Graf", "Sophie"));
        assert_eq!(
            records_with(&[sophie], &sections(), "en")[1],
            "Graf,Sophie,Alto,Pending,,,,,,,"
        );
    }

    #[test]
    fn member_without_a_section() {
        assert_eq!(
            records_with(&[row("Graf", "Sophie")], &sections(), "en")[1],
            "Graf,Sophie,,Pending,,,,,,,"
        );
    }

    #[test]
    fn section_name_that_looks_like_a_formula() {
        let ben = in_section(2, row("Kraus", "Ben"));
        assert_eq!(
            records_with(&[ben], &sections(), "en")[1],
            "Kraus,Ben,'=Bass,Pending,,,,,,,"
        );
    }

    #[test]
    fn member_offers_beds() {
        let answer = (Period::default(), Some(Beds::Offer(3)), None, None);
        let felix = accepting(answer, row("Kraus", "Felix"));
        assert_eq!(records(&[felix], "en")[1], "Kraus,Felix,,Accepted,,,,3,,,");
    }

    #[test]
    fn full_car() {
        let car = Some(Car::Drive { free_seats: 0 });
        let answer = (Period::default(), Some(Beds::None), car, None);
        let lena = accepting(answer, row("Vogt", "Lena"));
        assert_eq!(records(&[lena], "en")[1], "Vogt,Lena,,Accepted,,,,,0,,");
    }

    #[test]
    fn member_looks_for_a_ride() {
        let answer = (Period::default(), Some(Beds::None), Some(Car::Ride), None);
        let jonas = accepting(answer, row("Weber", "Jonas"));
        assert_eq!(records(&[jonas], "en")[1], "Weber,Jonas,,Accepted,,,,,,1,");
    }

    #[test]
    fn pending_invitation() {
        assert_eq!(
            records(&[row("Graf", "Sophie")], "en")[1],
            "Graf,Sophie,,Pending,,,,,,,"
        );
    }

    #[test]
    fn member_not_notified_yet() {
        let mut anna = in_section(1, row("Becker", "Anna"));
        anna.standing.notified = false;
        assert_eq!(
            records_with(std::slice::from_ref(&anna), &sections(), "en")[1],
            "Becker,Anna,Alto,not notified yet,,,,,,,"
        );
        assert_eq!(
            records_with(std::slice::from_ref(&anna), &sections(), "de")[1],
            "Becker,Anna,Alto,noch nicht benachrichtigt,,,,,,,"
        );
        let answered = plainly_accepting(anna);
        assert_eq!(
            records_with(&[answered], &sections(), "en")[1],
            "Becker,Anna,Alto,Accepted,,,,,,,"
        );
    }

    #[test]
    fn only_an_arrival_stated() {
        let period = Period {
            arrival: Some(datetime!(2027-03-14 18:00)),
            departure: None,
        };
        let answer = (period, Some(Beds::None), None, None);
        let ben = accepting(answer, row("Kraus", "Ben"));
        assert_eq!(
            records(&[ben], "en")[1],
            "Kraus,Ben,,Accepted,2027-03-14 18:00,,,,,,"
        );
    }

    #[test]
    fn headings_per_language() {
        let accepted = plainly_accepting(row("Becker", "Anna"));
        assert_eq!(
            records(std::slice::from_ref(&accepted), "de"),
            [
                "Nachname,Vorname,Register,Status,Ankunft,Abreise,Betten gesucht,Betten angeboten,Freie Plätze,Plätze gesucht,Kommentar",
                "Becker,Anna,,Zugesagt,,,,,,,"
            ]
        );
        let english = [
            "Last name,First name,Section,Status,Arrival,Departure,Beds needed,Beds offered,Free seats,Seats needed,Comment",
            "Becker,Anna,,Accepted,,,,,,,",
        ];
        assert_eq!(records(std::slice::from_ref(&accepted), "en"), english);
        assert_eq!(records(&[accepted], "fr"), english);
    }

    #[test]
    fn byte_order_mark_and_line_ends() {
        let file = csv(&[row("Graf", "Sophie")], &[], &Catalogs, "en");
        assert_eq!(&file.as_bytes()[..3], [0xEF, 0xBB, 0xBF]);
        assert!(file.ends_with(",Pending,,,,,,,\r\n"), "{file}");
        assert_eq!(file.matches("\r\n").count(), 2);
    }
}

#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tower::ServiceExt;

    use time::Date;

    use crate::access::testing::{session_cookie, signed_in_organizer};
    use crate::api;
    use crate::configuration::{Retention, RetentionPeriod};
    use crate::database::testing::{fresh_database, until_requests_wait};
    use crate::delete_expired_data_once;
    use crate::invitations::testing::{gathering, member, send};
    use crate::participation::testing::{expire, notify_within, take_back_within, take_off_within};
    use crate::secret;
    use crate::settings::testing::set;
    use crate::test_logs::{logged_while, logged_while_at};

    /// Invites one member to a gathering through the API and returns the secret from the queued mail.
    async fn invited(pool: &PgPool, first: i32, last: i32) -> String {
        let (_, cookie) = signed_in_organizer(pool).await;
        let clara = member(pool, "Clara", "de").await;
        let weekend = gathering(pool, "Rehearsal weekend", first, last).await;
        sqlx::query("UPDATE planning.gatherings SET first_day = $2, last_day = $3 WHERE id = $1")
            .bind(weekend)
            .bind(api::testing::day(10))
            .bind(api::testing::day(12))
            .execute(pool)
            .await
            .unwrap();
        let (status, _) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "POST",
            &format!("/api/gatherings/{weekend}/invitations"),
            &json!({ "memberIds": [clara] }),
        )
        .await;
        assert_eq!(status, StatusCode::CREATED);
        sqlx::query("UPDATE planning.gatherings SET first_day = $2, last_day = $3 WHERE id = $1")
            .bind(weekend)
            .bind(api::testing::day(first))
            .bind(api::testing::day(last))
            .execute(pool)
            .await
            .unwrap();
        let text: String = sqlx::query_scalar(
            "SELECT text_body FROM delivery.messages WHERE reference LIKE 'invitation/%'",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        let start = text.find("/invitation#").unwrap() + "/invitation#".len();
        text[start..start + 64].to_owned()
    }

    async fn open(pool: &PgPool, secret: Option<&str>) -> (StatusCode, Value) {
        let mut request = Request::get("/api/invitation");
        if let Some(secret) = secret {
            request = request.header(header::AUTHORIZATION, format!("Bearer {secret}"));
        }
        let response = api::router(api::testing::state(pool.clone()))
            .oneshot(request.body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (
            status,
            serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        )
    }

    async fn answer(pool: &PgPool, secret: &str, body: &Value) -> (StatusCode, Value) {
        let request = Request::put("/api/invitation/response")
            .header(header::AUTHORIZATION, format!("Bearer {secret}"))
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(body.to_string()))
            .unwrap();
        let response = api::router(api::testing::state(pool.clone()))
            .oneshot(request)
            .await
            .unwrap();
        let status = response.status();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (
            status,
            serde_json::from_slice(&bytes).unwrap_or(Value::Null),
        )
    }

    async fn first_day(pool: &PgPool) -> String {
        let day: Date = sqlx::query_scalar("SELECT first_day FROM planning.gatherings")
            .fetch_one(pool)
            .await
            .unwrap();
        day.to_string()
    }

    async fn row(pool: &PgPool) -> Value {
        let text: String = sqlx::query_scalar(
            "SELECT row_to_json(stored)::text FROM (SELECT status, to_char(arrival, 'YYYY-MM-DD\"T\"HH24:MI') AS arrival, to_char(departure, 'YYYY-MM-DD\"T\"HH24:MI') AS departure, beds, bed_count AS \"bedCount\", car, needs_ride AS \"needsRide\", free_seats AS \"freeSeats\", comment, changed_by AS \"changedBy\" FROM participation.responses) stored",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        serde_json::from_str(&text).unwrap()
    }

    async fn rejected(pool: &PgPool, secret: &str, body: Value) -> Value {
        let (status, errors) = answer(pool, secret, &body).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "{body}");
        errors
    }

    #[tokio::test]
    async fn accept() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let body = json!({ "status": "accepted", "arrival": format!("{day}T18:00"), "beds": "none", "car": "none" });
        let (status, stored) = answer(&pool, &secret, &body).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(stored["arrival"], format!("{day}T18:00"));
        assert_eq!(row(&pool).await["status"], "accepted");
        assert_eq!(row(&pool).await["changedBy"], "member");
    }

    #[tokio::test]
    async fn personal_link_holds_neither_section_nor_sheet_music_form() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        sqlx::query("WITH alto AS (INSERT INTO roster.sections (name, position) VALUES ('Alto', 1) RETURNING id) UPDATE roster.members SET section_id = (SELECT id FROM alto), sheet_music_form = 'digital' WHERE first_name = 'Clara'")
            .execute(&pool)
            .await
            .unwrap();
        let (status, page) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        let text = page.to_string();
        assert!(!text.contains("sectionId"), "{text}");
        assert!(!text.contains("sheetMusicForm"), "{text}");
        assert!(!text.contains("Alto"), "{text}");
    }

    #[tokio::test]
    async fn attendees_hold_neither_section_nor_sheet_music_form() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(&pool, &[("Anna", Some("accepted"), None)]).await;
        sqlx::query("WITH alto AS (INSERT INTO roster.sections (name, position) VALUES ('Alto', 1) RETURNING id) UPDATE roster.members SET section_id = (SELECT id FROM alto), sheet_music_form = 'digital'")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        let text = page["attendees"].to_string();
        assert!(text.contains("Anna"), "{text}");
        assert!(!text.contains("section"), "{text}");
        assert!(!text.contains("sheetMusicForm"), "{text}");
        assert!(!text.contains("Alto"), "{text}");
    }

    #[tokio::test]
    async fn decline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let body = json!({ "status": "declined", "arrival": format!("{day}T18:00"), "beds": "need", "bedCount": 2, "car": "drive", "freeSeats": 3 });
        assert_eq!(answer(&pool, &secret, &body).await.0, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(stored["status"], "declined");
        assert_eq!(
            (
                stored["arrival"].clone(),
                stored["beds"].clone(),
                stored["bedCount"].clone(),
                stored["car"].clone(),
                stored["freeSeats"].clone()
            ),
            (
                Value::Null,
                Value::Null,
                Value::Null,
                Value::Null,
                Value::Null
            )
        );
    }

    #[tokio::test]
    async fn period_outside_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let before: Date = sqlx::query_scalar("SELECT first_day - 1 FROM planning.gatherings")
            .fetch_one(&pool)
            .await
            .unwrap();
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "arrival": format!("{before}T18:00"), "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "arrival", "code": "invalid" }] })
        );
    }

    #[tokio::test]
    async fn leave_before_arrival() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let errors = rejected(&pool, &secret, json!({ "status": "accepted", "arrival": format!("{day}T18:00"), "departure": format!("{day}T17:30"), "beds": "none", "car": "none" })).await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "departure", "code": "beforeArrival" }] })
        );
    }

    #[tokio::test]
    async fn leave_at_the_time_of_arrival() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let errors = rejected(&pool, &secret, json!({ "status": "accepted", "arrival": format!("{day}T18:00"), "departure": format!("{day}T18:00"), "beds": "none", "car": "none" })).await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "departure", "code": "beforeArrival" }] })
        );
    }

    #[tokio::test]
    async fn stored_equal_times_still_show_but_cannot_be_saved_again() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let (arrival, later) = (format!("{day}T18:00"), format!("{day}T19:00"));
        let (status, _) = answer(&pool, &secret, &json!({ "status": "accepted", "arrival": arrival, "departure": later, "beds": "none", "car": "none" })).await;
        assert_eq!(status, StatusCode::OK);
        sqlx::query("UPDATE participation.responses SET departure = arrival")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["arrival"], json!(arrival));
        assert_eq!(page["response"]["departure"], json!(arrival));
        let (status, errors) = answer(&pool, &secret, &json!({ "status": "accepted", "arrival": arrival, "departure": arrival, "beds": "none", "car": "none" })).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "departure", "code": "beforeArrival" }] })
        );
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["departure"], json!(arrival));
    }

    #[tokio::test]
    async fn time_between_the_steps() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "arrival": format!("{day}T18:10"), "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "arrival", "code": "invalid" }] })
        );
    }

    #[tokio::test]
    async fn offer_beds() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        assert_eq!(
            answer(
                &pool,
                &secret,
                &json!({ "status": "tentative", "beds": "offer", "bedCount": 2, "car": "none" })
            )
            .await
            .0,
            StatusCode::OK
        );
        let stored = row(&pool).await;
        assert_eq!(
            (stored["beds"].clone(), stored["bedCount"].clone()),
            (json!("offer"), json!(2))
        );
    }

    #[tokio::test]
    async fn need_without_a_count() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "need", "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "bedCount", "code": "required" }] })
        );
    }

    #[tokio::test]
    async fn more_than_20_beds() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "offer", "bedCount": 21, "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "bedCount", "code": "tooLarge" }] })
        );
    }

    #[tokio::test]
    async fn comment_with_a_decline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        assert_eq!(
            answer(
                &pool,
                &secret,
                &json!({ "status": "declined", "comment": " Urlaub " })
            )
            .await
            .0,
            StatusCode::OK
        );
        assert_eq!(row(&pool).await["comment"], "Urlaub");
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "declined", "comment": "x".repeat(2001) }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "comment", "code": "tooLong" }] })
        );
    }

    #[tokio::test]
    async fn nul_in_the_comment() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "declined", "comment": "Ur\u{0}laub" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "comment", "code": "invalid" }] })
        );
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.responses")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn comment_keeps_line_breaks_and_tabs() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (status, _) = answer(
            &pool,
            &secret,
            &json!({ "status": "declined", "comment": "Urlaub\r\n\tbis Sonntag" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["comment"], "Urlaub\r\n\tbis Sonntag");
    }

    #[tokio::test]
    async fn coming_without_beds() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "car": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "beds", "code": "required" }] })
        );
    }

    async fn invitation_id(pool: &PgPool) -> i64 {
        sqlx::query_scalar("SELECT id FROM participation.invitations")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    async fn answer_as_organizer(pool: &PgPool, body: &Value) -> (StatusCode, Value) {
        let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM access.organizers")
            .fetch_one(pool)
            .await
            .unwrap();
        let cookie = session_cookie(pool, organizer).await;
        let id = invitation_id(pool).await;
        send(
            api::testing::state(pool.clone()),
            &cookie,
            "PUT",
            &format!("/api/invitations/{id}/response"),
            body,
        )
        .await
    }

    async fn move_start(pool: &PgPool, first: i32, last: i32) {
        sqlx::query("UPDATE planning.gatherings SET first_day = $1, last_day = $2")
            .bind(api::testing::day(first))
            .bind(api::testing::day(last))
            .execute(pool)
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn change_from_tentative_to_accepted() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(&pool, &secret, &json!({ "status": "tentative", "beds": "need", "bedCount": 1, "car": "none", "comment": "Maybe later" })).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["status"], "tentative");
        assert_eq!(page["response"]["bedCount"], 1);
        assert_eq!(page["response"]["comment"], "Maybe later");
        let (status, _) = answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "need", "bedCount": 1, "car": "none" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["status"], "accepted");
    }

    #[tokio::test]
    async fn open_the_link_after_the_start() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        move_start(&pool, 0, 2).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "begun");
        assert_eq!(page["response"]["status"], "accepted");
        let errors = rejected(&pool, &secret, json!({ "status": "declined" })).await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "gathering", "code": "begun" }] })
        );
    }

    #[tokio::test]
    async fn answer_on_a_members_behalf() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        move_start(&pool, -1, 1).await;
        let (status, _) = answer_as_organizer(
            &pool,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (stored["status"].clone(), stored["changedBy"].clone()),
            (json!("accepted"), json!("organizer"))
        );
    }

    #[tokio::test]
    async fn nul_in_a_comment_entered_by_an_organizer() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        let (status, _) =
            answer_as_organizer(&pool, &json!({ "status": "declined", "comment": "Urlaub" })).await;
        assert_eq!(status, StatusCode::OK);
        let (status, errors) = answer_as_organizer(
            &pool,
            &json!({ "status": "declined", "comment": "Ur\u{0}laub" }),
        )
        .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "comment", "code": "invalid" }] })
        );
        assert_eq!(row(&pool).await["comment"], "Urlaub");
    }

    #[tokio::test]
    async fn member_opens_the_link_afterwards() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer_as_organizer(
            &pool,
            &json!({ "status": "tentative", "beds": "offer", "bedCount": 3, "car": "none" }),
        )
        .await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "open");
        assert_eq!(page["response"]["status"], "tentative");
        assert_eq!(page["response"]["bedCount"], 3);
    }

    /// Invites members with the given responses next to Clara, who opens her link. `None` leaves an invitation pending.
    async fn gathering_with(
        pool: &PgPool,
        responses: &[(&str, Option<&str>, Option<&str>)],
    ) -> String {
        let secret = invited(pool, 10, 12).await;
        let gathering_id: i64 = sqlx::query_scalar("SELECT id FROM planning.gatherings")
            .fetch_one(pool)
            .await
            .unwrap();
        for (name, status, comment) in responses {
            let member_id = member(pool, name, "de").await;
            let invitation_id: i64 = sqlx::query_scalar(
                "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
            )
            .bind(gathering_id)
            .bind(member_id)
            .fetch_one(pool)
            .await
            .unwrap();
            if let Some(status) = status {
                let beds = if *status == "declined" {
                    None
                } else {
                    Some("none")
                };
                sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, comment, changed_by) VALUES ($1, $2, $3, $4, 'member')")
                    .bind(invitation_id)
                    .bind(status)
                    .bind(beds)
                    .bind(comment)
                    .execute(pool)
                    .await
                    .unwrap();
            }
        }
        secret
    }

    #[tokio::test]
    async fn member_looks_at_attendees() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(
            &pool,
            &[
                ("Anna", Some("accepted"), None),
                ("Ben", Some("accepted"), None),
                ("Clemens", Some("accepted"), None),
                ("Felix", Some("tentative"), None),
                ("Moritz", Some("declined"), None),
                ("Sophie", Some("declined"), None),
            ],
        )
        .await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(
            page["attendees"],
            json!({
                "coming": [
                    { "name": "Anna Tester", "status": "accepted" },
                    { "name": "Ben Tester", "status": "accepted" },
                    { "name": "Clemens Tester", "status": "accepted" },
                    { "name": "Felix Tester", "status": "tentative" },
                ],
                "declined": 2,
                "pending": 1,
            })
        );
    }

    #[tokio::test]
    async fn comment_of_another_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(
            &pool,
            &[("Anna", Some("accepted"), Some("Ich bringe Kuchen mit"))],
        )
        .await;
        let (_, page) = open(&pool, Some(&secret)).await;
        let text = page.to_string();
        assert!(!text.contains("Kuchen"), "{text}");
        assert!(!text.contains("example.org"), "{text}");
    }

    #[tokio::test]
    async fn no_attendees_after_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(&pool, &[("Anna", Some("accepted"), None)]).await;
        move_start(&pool, -3, -1).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["attendees"], Value::Null);
    }

    async fn overview_of(pool: &PgPool) -> Value {
        let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM access.organizers")
            .fetch_one(pool)
            .await
            .unwrap();
        let cookie = session_cookie(pool, organizer).await;
        let gathering_id: i64 = sqlx::query_scalar("SELECT id FROM planning.gatherings")
            .fetch_one(pool)
            .await
            .unwrap();
        let (status, overview) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "GET",
            &format!("/api/gatherings/{gathering_id}/overview"),
            &Value::Null,
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        overview
    }

    async fn download(pool: &PgPool, query: &str, signed_in: bool) -> (StatusCode, String, String) {
        let gathering_id: i64 = sqlx::query_scalar("SELECT id FROM planning.gatherings")
            .fetch_one(pool)
            .await
            .unwrap_or(0);
        let mut request = Request::get(format!(
            "/api/gatherings/{gathering_id}/overview.csv{query}"
        ));
        if signed_in {
            let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM access.organizers")
                .fetch_one(pool)
                .await
                .unwrap();
            let cookie = session_cookie(pool, organizer).await;
            request = request.header(header::COOKIE, cookie);
        }
        let response = api::router(api::testing::state(pool.clone()))
            .oneshot(request.body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let disposition = response
            .headers()
            .get(header::CONTENT_DISPOSITION)
            .map(|value| value.to_str().unwrap().to_owned())
            .unwrap_or_default();
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (
            status,
            disposition,
            String::from_utf8(bytes.to_vec()).unwrap(),
        )
    }

    #[tokio::test]
    async fn overview_counts_the_cancellation_mails_of_a_deletion() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let open = gathering(&pool, "Probenwochenende", 10, 12).await;
        let cancelled = gathering(&pool, "Konzert", 20, 20).await;
        let ended = gathering(&pool, "Herbstcamp", -10, -8).await;
        let mut notified = Vec::new();
        for index in 0..10 {
            notified.push(member(&pool, &format!("Member{index}"), "en").await);
        }
        let asked = [
            member(&pool, "Clara", "en").await,
            member(&pool, "Mia", "en").await,
        ];
        for gathering_id in [open, cancelled, ended] {
            sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, secret_hash, notified) SELECT $1, member_id, gen_random_uuid()::text::bytea, true FROM unnest($2::bigint[]) AS member_id")
                .bind(gathering_id)
                .bind(&notified)
                .execute(&pool)
                .await
                .unwrap();
            for member_id in asked.into_iter().chain([notified[0]]) {
                crate::invitations::testing::named_by_project_mail(&pool, gathering_id, member_id)
                    .await;
            }
        }
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1")
            .bind(cancelled)
            .execute(&pool)
            .await
            .unwrap();
        for (gathering_id, mails) in [(open, 12), (cancelled, 0), (ended, 0)] {
            let (status, overview) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "GET",
                &format!("/api/gatherings/{gathering_id}/overview"),
                &Value::Null,
            )
            .await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(
                overview["cancellationMails"],
                json!(mails),
                "{gathering_id}"
            );
        }
    }

    #[tokio::test]
    async fn overview_names_who_is_left_to_invite_and_who_gets_a_mail() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[
                ("Anna", None, None),
                ("Ben", None, None),
                ("Dora", None, None),
                ("Emil", Some("accepted"), None),
            ],
        )
        .await;
        member(&pool, "Frida", "de").await;
        for change in [
            "UPDATE participation.invitations SET secret_hash = gen_random_uuid()::text::bytea WHERE member_id IN (SELECT id FROM roster.members WHERE first_name <> 'Ben')",
            "UPDATE participation.invitations SET notified = false, secret_hash = NULL WHERE member_id = (SELECT id FROM roster.members WHERE first_name = 'Dora')",
            "UPDATE roster.members SET active = false WHERE first_name = 'Anna'",
        ] {
            sqlx::query(change).execute(&pool).await.unwrap();
        }
        let overview = overview_of(&pool).await;
        let active_members: i64 =
            sqlx::query_scalar("SELECT count(*) FROM roster.members WHERE active")
                .fetch_one(&pool)
                .await
                .unwrap();
        let active_rows = 4;
        assert_eq!(
            overview["leftToInvite"],
            json!(active_members - active_rows)
        );
        let flags: Vec<Value> = overview["rows"]
            .as_array()
            .unwrap()
            .iter()
            .map(|row| json!([row["firstName"], row["remindable"], row["notifiable"]]))
            .collect();
        for expected in [
            json!(["Anna", true, false]),
            json!(["Ben", false, false]),
            json!(["Clara", true, false]),
            json!(["Dora", false, true]),
            json!(["Emil", false, false]),
        ] {
            assert!(flags.contains(&expected), "{expected} in {flags:?}");
        }
    }

    #[tokio::test]
    async fn overview_names_sections() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(&pool, &[("Ben", None, None)]).await;
        sqlx::query(
            "INSERT INTO roster.sections (name, position) VALUES ('Tenor', 0), ('Alto', 1)",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query("UPDATE roster.members SET section_id = (SELECT id FROM roster.sections WHERE name = 'Alto') WHERE first_name = 'Clara'")
            .execute(&pool)
            .await
            .unwrap();
        let alto: i64 = sqlx::query_scalar("SELECT id FROM roster.sections WHERE name = 'Alto'")
            .fetch_one(&pool)
            .await
            .unwrap();
        let overview = overview_of(&pool).await;
        let names: Vec<&Value> = overview["sections"]
            .as_array()
            .unwrap()
            .iter()
            .map(|section| &section["name"])
            .collect();
        assert_eq!(names, [&json!("Tenor"), &json!("Alto")]);
        let section_of = |first_name: &str| {
            overview["rows"]
                .as_array()
                .unwrap()
                .iter()
                .find(|row| row["firstName"] == first_name)
                .unwrap()["sectionId"]
                .clone()
        };
        assert_eq!(section_of("Clara"), json!(alto));
        assert_eq!(section_of("Ben"), Value::Null);
    }

    #[tokio::test]
    async fn download_every_invitation() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[("Anna", Some("accepted"), None), ("Ben", None, None)],
        )
        .await;
        let (status, disposition, file) = download(&pool, "?language=de", true).await;
        assert_eq!(status, StatusCode::OK);
        assert!(
            disposition.starts_with("attachment; filename=\"Rehearsal weekend "),
            "{disposition}"
        );
        let records: Vec<&str> = file.split_terminator("\r\n").collect();
        assert_eq!(
            records,
            [
                "\u{feff}Nachname,Vorname,Register,Status,Ankunft,Abreise,Betten gesucht,Betten angeboten,Freie Plätze,Plätze gesucht,Kommentar",
                "Tester,Anna,,Zugesagt,,,,,,,",
                "Tester,Ben,,Offen,,,,,,,",
                "Tester,Clara,,Offen,,,,,,,",
            ]
        );
    }

    #[tokio::test]
    async fn download_in_english_for_unsupported_language() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        for query in ["", "?language=en", "?language=fr"] {
            let (status, _, file) = download(&pool, query, true).await;
            assert_eq!(status, StatusCode::OK);
            assert!(
                file.starts_with("\u{feff}Last name,First name,Section,Status,Arrival,Departure,Beds needed,Beds offered,Free seats,Seats needed,Comment\r\n"),
                "{query}: {file}"
            );
        }
    }

    #[tokio::test]
    async fn download_of_gathering_without_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        signed_in_organizer(&pool).await;
        gathering(&pool, "Leer", 10, 12).await;
        let (status, _, file) = download(&pool, "", true).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(file.matches("\r\n").count(), 1, "{file}");
    }

    #[tokio::test]
    async fn download_without_session() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        let (status, _, file) = download(&pool, "", false).await;
        assert_eq!(status, StatusCode::UNAUTHORIZED);
        assert!(!file.contains("Clara"));
    }

    #[tokio::test]
    async fn download_of_unknown_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        signed_in_organizer(&pool).await;
        let (status, _, _) = download(&pool, "", true).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn plan_beds() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[
                ("Anna", None, None),
                ("Ben", None, None),
                ("Felix", None, None),
                ("Moritz", Some("declined"), None),
            ],
        )
        .await;
        for (name, beds, count) in [
            ("Anna", "need", 1),
            ("Ben", "need", 1),
            ("Felix", "offer", 3),
        ] {
            sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, bed_count, changed_by) SELECT invitations.id, 'accepted', $2, $3, 'member' FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE members.first_name = $1")
                .bind(name)
                .bind(beds)
                .bind(count)
                .execute(&pool)
                .await
                .unwrap();
        }
        let overview = overview_of(&pool).await;
        assert_eq!(
            overview["totals"],
            json!({ "accepted": 3, "tentative": 0, "declined": 1, "pending": 1, "bedsNeeded": 2, "bedsOffered": 3, "cars": 0, "freeSeats": 0, "rides": 0 })
        );
        let anna = overview["rows"]
            .as_array()
            .unwrap()
            .iter()
            .find(|row| row["firstName"] == "Anna")
            .unwrap()
            .clone();
        assert_eq!(
            (
                anna["status"].clone(),
                anna["beds"].clone(),
                anna["bedCount"].clone(),
                anna["changedBy"].clone()
            ),
            (json!("accepted"), json!("need"), json!(1), json!("member"))
        );
    }

    #[tokio::test]
    async fn overview_gives_the_last_change_as_an_instant_in_utc() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[("Anna", Some("accepted"), None), ("Ben", None, None)],
        )
        .await;
        sqlx::query("UPDATE participation.responses SET changed_at = TIMESTAMPTZ '2026-12-16 18:04:00 Europe/Berlin'")
            .execute(&pool)
            .await
            .unwrap();
        let overview = overview_of(&pool).await;
        let changed_at = |name: &str| {
            overview["rows"]
                .as_array()
                .unwrap()
                .iter()
                .find(|row| row["firstName"] == name)
                .unwrap()["changedAt"]
                .clone()
        };
        assert_eq!(changed_at("Anna"), json!("2026-12-16T17:04:00Z"));
        assert_eq!(changed_at("Ben"), Value::Null);
    }

    #[tokio::test]
    async fn plan_rides() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[
                ("Anna", None, None),
                ("Ben", None, None),
                ("Felix", None, None),
                ("Moritz", Some("accepted"), None),
            ],
        )
        .await;
        for (name, car, seats) in [
            ("Anna", true, Some(3_i16)),
            ("Ben", true, Some(0)),
            ("Felix", false, None),
        ] {
            sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, car, free_seats, changed_by) SELECT invitations.id, 'accepted', 'none', $2, $3, 'member' FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE members.first_name = $1")
                .bind(name)
                .bind(car)
                .bind(seats)
                .execute(&pool)
                .await
                .unwrap();
        }
        let overview = overview_of(&pool).await;
        assert_eq!(
            (
                overview["totals"]["cars"].clone(),
                overview["totals"]["freeSeats"].clone()
            ),
            (json!(2), json!(3))
        );
        let car_of = |name: &str| {
            let row = overview["rows"]
                .as_array()
                .unwrap()
                .iter()
                .find(|row| row["firstName"] == name)
                .unwrap();
            (row["car"].clone(), row["freeSeats"].clone())
        };
        assert_eq!(car_of("Anna"), (json!("drive"), json!(3)));
        assert_eq!(car_of("Ben"), (json!("drive"), json!(0)));
        assert_eq!(car_of("Felix"), (json!("none"), Value::Null));
        assert_eq!(car_of("Moritz"), (Value::Null, Value::Null));
        assert_eq!(overview["totals"]["rides"], json!(0));
    }

    #[tokio::test]
    async fn demand_next_to_supply() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering_with(
            &pool,
            &[
                ("Anna", None, None),
                ("Ben", None, None),
                ("Felix", None, None),
            ],
        )
        .await;
        for (name, car, needs_ride, seats) in [
            ("Anna", true, false, Some(3_i16)),
            ("Ben", false, true, None),
            ("Felix", false, true, None),
        ] {
            sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, car, needs_ride, free_seats, changed_by) SELECT invitations.id, 'accepted', 'none', $2, $3, $4, 'member' FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE members.first_name = $1")
                .bind(name)
                .bind(car)
                .bind(needs_ride)
                .bind(seats)
                .execute(&pool)
                .await
                .unwrap();
        }
        let overview = overview_of(&pool).await;
        assert_eq!(
            (
                overview["totals"]["cars"].clone(),
                overview["totals"]["freeSeats"].clone(),
                overview["totals"]["rides"].clone()
            ),
            (json!(1), json!(3), json!(2))
        );
        let rides = overview["rows"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|row| row["car"] == "ride" && row["freeSeats"].is_null())
            .count();
        assert_eq!(rides, 2);
    }

    #[tokio::test]
    async fn ride_of_another_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(&pool, &[("Anna", None, None)]).await;
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, car, needs_ride, changed_by) SELECT invitations.id, 'accepted', 'none', false, true, 'member' FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE members.first_name = 'Anna'")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        let text = page.to_string();
        assert!(text.contains("Anna"), "{text}");
        assert!(!text.contains("ride"), "{text}");
    }

    #[tokio::test]
    async fn looking_for_a_ride() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let body = json!({ "status": "accepted", "beds": "none", "car": "ride", "freeSeats": 2 });
        let (status, saved) = answer(&pool, &secret, &body).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(saved["car"], "ride");
        let stored = row(&pool).await;
        assert_eq!(
            (
                stored["car"].clone(),
                stored["needsRide"].clone(),
                stored["freeSeats"].clone()
            ),
            (json!(false), json!(true), Value::Null)
        );
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["car"], "ride");
    }

    #[tokio::test]
    async fn unknown_car_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        for car in [json!(true), json!("bus")] {
            let body = json!({ "status": "accepted", "beds": "none", "car": car });
            assert!(answer(&pool, &secret, &body).await.0.is_client_error());
        }
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.responses")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn organizer_states_a_ride() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        let (status, _) = answer_as_organizer(
            &pool,
            &json!({ "status": "accepted", "beds": "none", "car": "ride" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (stored["car"].clone(), stored["needsRide"].clone()),
            (json!(false), json!(true))
        );
    }

    #[tokio::test]
    async fn database_refuses_a_ride_that_contradicts_the_response() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        for (status, beds, car) in [
            ("declined", None, None),
            ("accepted", Some("none"), Some(true)),
            ("accepted", Some("none"), None),
        ] {
            let result = sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, car, free_seats, needs_ride, changed_by) SELECT id, $1, $2, $3, CASE WHEN $3 THEN 2 END, true, 'member' FROM participation.invitations")
                .bind(status)
                .bind(beds)
                .bind(car)
                .execute(&pool)
                .await;
            assert!(result.is_err(), "{status} {car:?}");
        }
    }

    #[tokio::test]
    async fn car_of_another_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = gathering_with(&pool, &[("Anna", None, None)]).await;
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, car, free_seats, changed_by) SELECT invitations.id, 'accepted', 'none', true, 4, 'member' FROM participation.invitations JOIN roster.members ON members.id = invitations.member_id WHERE members.first_name = 'Anna'")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        let attendees = page["attendees"].to_string();
        assert!(!attendees.contains("car"), "{attendees}");
        assert!(!attendees.contains("freeSeats"), "{attendees}");
        assert_eq!(page["response"], Value::Null);
    }

    #[tokio::test]
    async fn car_with_free_seats() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        for (status, seats) in [("accepted", 3), ("tentative", 0)] {
            let body =
                json!({ "status": status, "beds": "none", "car": "drive", "freeSeats": seats });
            assert_eq!(answer(&pool, &secret, &body).await.0, StatusCode::OK);
            let stored = row(&pool).await;
            assert_eq!(
                (stored["car"].clone(), stored["freeSeats"].clone()),
                (json!(true), json!(seats))
            );
        }
    }

    #[tokio::test]
    async fn no_car_drops_the_count() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let body = json!({ "status": "accepted", "beds": "none", "car": "none", "freeSeats": 2 });
        assert_eq!(answer(&pool, &secret, &body).await.0, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (stored["car"].clone(), stored["freeSeats"].clone()),
            (json!(false), Value::Null)
        );
    }

    #[tokio::test]
    async fn coming_without_a_car_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "car", "code": "required" }] })
        );
    }

    #[tokio::test]
    async fn car_without_a_count() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "none", "car": "drive" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "freeSeats", "code": "required" }] })
        );
    }

    #[tokio::test]
    async fn count_out_of_range() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        for seats in [9, -1] {
            let errors = rejected(
                &pool,
                &secret,
                json!({ "status": "accepted", "beds": "none", "car": "drive", "freeSeats": seats }),
            )
            .await;
            assert_eq!(
                errors,
                json!({ "errors": [{ "field": "freeSeats", "code": "invalid" }] })
            );
        }
        let stored: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.responses")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stored, 0);
    }

    #[tokio::test]
    async fn response_from_before_the_change() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, changed_by) SELECT id, 'accepted', 'none', 'member' FROM participation.invitations")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["car"], Value::Null);
        let errors = rejected(
            &pool,
            &secret,
            json!({ "status": "accepted", "beds": "none" }),
        )
        .await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "car", "code": "required" }] })
        );
    }

    #[tokio::test]
    async fn organizer_states_the_car() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        let (status, _) = answer_as_organizer(
            &pool,
            &json!({ "status": "accepted", "beds": "none", "car": "drive", "freeSeats": 2 }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (stored["car"].clone(), stored["freeSeats"].clone()),
            (json!(true), json!(2))
        );
    }

    #[tokio::test]
    async fn database_refuses_a_car_that_contradicts_the_response() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        for (status, beds, car, seats) in [
            ("declined", None, Some(true), Some(2_i16)),
            ("declined", None, Some(false), None),
            ("accepted", Some("none"), Some(false), Some(2)),
            ("accepted", Some("none"), Some(true), None),
            ("accepted", Some("none"), Some(true), Some(9)),
        ] {
            let result = sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, car, free_seats, changed_by) SELECT id, $1, $2, $3, $4, 'member' FROM participation.invitations")
                .bind(status)
                .bind(beds)
                .bind(car)
                .bind(seats)
                .execute(&pool)
                .await;
            assert!(result.is_err(), "{status} {car:?} {seats:?}");
        }
    }

    #[tokio::test]
    async fn no_period_stated() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        let overview = overview_of(&pool).await;
        let clara = &overview["rows"][0];
        assert_eq!(
            (
                clara["arrival"].clone(),
                clara["departure"].clone(),
                clara["outsideSpan"].clone()
            ),
            (Value::Null, Value::Null, json!(false))
        );
    }

    #[tokio::test]
    async fn shorten_a_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let day = first_day(&pool).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "arrival": format!("{day}T18:00"), "beds": "none", "car": "none" }),
        )
        .await;
        let organizer: i64 = sqlx::query_scalar("SELECT member_id FROM access.organizers")
            .fetch_one(&pool)
            .await
            .unwrap();
        let cookie = session_cookie(&pool, organizer).await;
        let gathering_id: i64 = sqlx::query_scalar("SELECT id FROM planning.gatherings")
            .fetch_one(&pool)
            .await
            .unwrap();
        let shorter = json!({ "title": "Rehearsal weekend", "places": ["Drübeck Abbey"], "start": { "date": api::testing::day(11).to_string() }, "end": { "date": api::testing::day(12).to_string() }, "notifyMembers": false });
        let (status, _) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "PUT",
            &format!("/api/gatherings/{gathering_id}"),
            &shorter,
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let overview = overview_of(&pool).await;
        assert_eq!(overview["rows"][0]["status"], "accepted");
        assert_eq!(overview["rows"][0]["arrival"], format!("{day}T18:00"));
        assert_eq!(overview["rows"][0]["outsideSpan"], true);
    }

    #[tokio::test]
    async fn failed_mail_appears_at_its_invitation() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        sqlx::query("UPDATE delivery.messages SET failed_at = now(), attempts = 8, recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL")
            .execute(&pool)
            .await
            .unwrap();
        let overview = overview_of(&pool).await;
        assert_eq!(overview["rows"][0]["mail"], "failed");
        assert_eq!(overview["rows"][0]["linkActive"], true);
    }

    /// A gathering that ended the given number of days ago with one accepted response that carries a comment.
    async fn ended_with_comment(pool: &PgPool, days_ago: i32) {
        let gathering = gathering(pool, "Herbstcamp", -days_ago - 2, -days_ago).await;
        let anna = member(pool, "Anna", "de").await;
        let invitation: i64 = sqlx::query_scalar(
            "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id",
        )
        .bind(gathering)
        .bind(anna)
        .fetch_one(pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, comment, changed_by) VALUES ($1, 'accepted', 'none', 'Kuchen', 'member')")
            .bind(invitation)
            .execute(pool)
            .await
            .unwrap();
    }

    async fn left(pool: &PgPool) -> (i64, i64, i64, i64) {
        sqlx::query_as("SELECT (SELECT count(*) FROM planning.gatherings), (SELECT count(*) FROM participation.invitations), (SELECT count(*) FROM participation.responses), (SELECT count(*) FROM participation.responses WHERE comment IS NOT NULL)")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    fn retention(comments: RetentionPeriod, responses: RetentionPeriod) -> Retention {
        Retention {
            comments,
            responses,
        }
    }

    fn today() -> Date {
        api::testing::day(0)
    }

    #[tokio::test]
    async fn default_retention() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 31).await;
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 1, 1, 0));
    }

    #[tokio::test]
    async fn mails_about_expired_invitations_expire_with_them() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 366).await;
        let expired: i64 = sqlx::query_scalar("SELECT id FROM participation.invitations")
            .fetch_one(&pool)
            .await
            .unwrap();
        let recent = gathering(&pool, "Herbstcamp", -33, -31).await;
        let kept: i64 = sqlx::query_scalar("INSERT INTO participation.invitations (gathering_id, member_id, notified) SELECT $1, member_id, true FROM participation.invitations RETURNING id")
            .bind(recent)
            .fetch_one(&pool)
            .await
            .unwrap();
        crate::invitations::testing::store_mails_about(&pool, expired).await;
        crate::invitations::testing::store_mails_about(&pool, kept).await;
        run_default_retention(&pool).await;
        assert_eq!(
            crate::invitations::testing::invitations_with_mails(&pool).await,
            [(kept, 3)]
        );
    }

    #[tokio::test]
    async fn gatherings_named_by_a_mail_of_the_project_expire_with_the_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        let clara = member(&pool, "Clara", "de").await;
        crate::project_links::testing::create(&pool, project, clara).await;
        for (title, days_ago) in [("Herbstcamp", 31), ("Sommercamp", 366)] {
            let ended = gathering(&pool, title, -days_ago - 2, -days_ago).await;
            sqlx::query("INSERT INTO participation.project_mail_gatherings (project_id, member_id, gathering_id) VALUES ($1, $2, $3)")
                .bind(project)
                .bind(clara)
                .bind(ended)
                .execute(&pool)
                .await
                .unwrap();
        }
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        let left: Vec<String> = sqlx::query_scalar("SELECT gatherings.title FROM participation.project_mail_gatherings JOIN planning.gatherings ON gatherings.id = project_mail_gatherings.gathering_id")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(left, vec!["Herbstcamp".to_owned()]);
    }

    #[tokio::test]
    async fn stored_declines_of_asked_members_expire() {
        let database = fresh_database().await;
        let pool = database.pool();
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        let clara = member(&pool, "Clara", "de").await;
        crate::project_links::testing::create(&pool, project, clara).await;
        let later = gathering(&pool, "Probe", -32, -30).await;
        join(&pool, later, project).await;
        for (title, days_ago) in [("Herbstcamp", 31), ("Sommercamp", 366)] {
            let ended = gathering(&pool, title, -days_ago - 2, -days_ago).await;
            join(&pool, ended, project).await;
            sqlx::query("INSERT INTO participation.asked_declines (project_id, member_id, gathering_id, comment) VALUES ($1, $2, $3, 'Urlaub')")
                .bind(project)
                .bind(clara)
                .bind(ended)
                .execute(&pool)
                .await
                .unwrap();
        }
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        let left: Vec<(String, Option<String>)> = sqlx::query_as("SELECT gatherings.title, asked_declines.comment FROM participation.asked_declines JOIN planning.gatherings ON gatherings.id = asked_declines.gathering_id")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(left, vec![("Herbstcamp".to_owned(), None)]);
        let asked: bool = sqlx::query_scalar("SELECT asked FROM participation.project_links")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert!(asked);
    }

    #[tokio::test]
    async fn old_links_of_gatherings_that_joined_a_project_expire_with_the_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        let clara = member(&pool, "Clara", "de").await;
        crate::project_links::testing::create(&pool, project, clara).await;
        for (title, days_ago) in [("Herbstcamp", 31), ("Sommercamp", 366)] {
            let ended = gathering(&pool, title, -days_ago - 2, -days_ago).await;
            sqlx::query("INSERT INTO participation.project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) VALUES ($1, $2, $3, $4, 'link')")
                .bind(project)
                .bind(clara)
                .bind(ended)
                .bind(title.as_bytes())
                .execute(&pool)
                .await
                .unwrap();
        }
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        let left: Vec<String> = sqlx::query_scalar("SELECT gatherings.title FROM participation.project_link_old_links JOIN planning.gatherings ON gatherings.id = project_link_old_links.gathering_id")
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(left, vec!["Herbstcamp".to_owned()]);
    }

    async fn join(pool: &PgPool, gathering: i64, project: i64) {
        sqlx::query(
            "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
        )
        .bind(gathering)
        .bind(project)
        .execute(pool)
        .await
        .unwrap();
    }

    async fn project_with_line_up(pool: &PgPool, gatherings: &[(i32, bool)]) -> (i64, String) {
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name, description) VALUES ('Weihnachtsoratorium', 'Bach') RETURNING id",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        for &(days_ago, cancelled) in gatherings {
            let id = gathering(pool, "Probe", -days_ago - 2, -days_ago).await;
            sqlx::query(
                "UPDATE planning.gatherings SET cancelled_at = CASE WHEN $2 THEN now() END WHERE id = $1",
            )
            .bind(id)
            .bind(cancelled)
            .execute(pool)
            .await
            .unwrap();
            join(pool, id, project).await;
        }
        let clara = member(pool, "Clara", "de").await;
        sqlx::query("INSERT INTO participation.line_ups (project_id, member_id) VALUES ($1, $2)")
            .bind(project)
            .bind(clara)
            .execute(pool)
            .await
            .unwrap();
        let mia = member(pool, "Mia", "de").await;
        let secret = crate::project_links::testing::create(pool, project, mia).await;
        (project, secret)
    }

    async fn line_up_and_asked(pool: &PgPool, project: i64) -> (Vec<String>, Vec<String>) {
        sqlx::query_as("SELECT ARRAY(SELECT members.first_name FROM participation.line_ups JOIN roster.members ON members.id = line_ups.member_id WHERE line_ups.project_id = $1), ARRAY(SELECT members.first_name FROM participation.project_links JOIN roster.members ON members.id = project_links.member_id WHERE project_links.project_id = $1 AND project_links.asked)")
            .bind(project)
            .fetch_one(pool)
            .await
            .unwrap()
    }

    async fn open_project(pool: &PgPool, secret: &str) -> StatusCode {
        let request = Request::get("/api/project")
            .header(header::AUTHORIZATION, format!("Bearer {secret}"))
            .body(Body::empty())
            .unwrap();
        api::router(api::testing::state(pool.clone()))
            .oneshot(request)
            .await
            .unwrap()
            .status()
    }

    fn kept() -> (Vec<String>, Vec<String>) {
        (vec!["Clara".to_owned()], vec!["Mia".to_owned()])
    }

    fn expired() -> (Vec<String>, Vec<String>) {
        (Vec::new(), Vec::new())
    }

    async fn run_default_retention(pool: &PgPool) {
        expire(
            pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
    }

    #[tokio::test]
    async fn line_up_of_a_project_past_the_period_expires() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, secret) = project_with_line_up(&pool, &[(366, false)]).await;
        sqlx::query("INSERT INTO delivery.messages (recipient, member_id, subject, text_body, html_body, reference, sent_at) SELECT NULL, member_id, NULL, NULL, NULL, 'project/' || project_id, now() FROM participation.project_links WHERE project_id = $1")
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, expired());
        assert_eq!(open_project(&pool, &secret).await, StatusCode::NOT_FOUND);
        let (name, description, gatherings, links, mails): (String, Option<String>, i64, i64, i64) = sqlx::query_as("SELECT name, description, (SELECT count(*) FROM planning.gathering_projects WHERE project_id = projects.id), (SELECT count(*) FROM participation.project_links), (SELECT count(*) FROM delivery.messages) FROM planning.projects WHERE id = $1")
            .bind(project)
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(
            (
                name.as_str(),
                description.as_deref(),
                gatherings,
                links,
                mails
            ),
            ("Weihnachtsoratorium", Some("Bach"), 1, 0, 0)
        );
    }

    #[tokio::test]
    async fn line_up_of_a_project_within_the_period_stays() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, _) = project_with_line_up(&pool, &[(365, false)]).await;
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
    }

    #[tokio::test]
    async fn cancelled_last_gathering_counts_for_the_line_up() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, _) = project_with_line_up(&pool, &[(400, false), (300, true)]).await;
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
    }

    #[tokio::test]
    async fn project_without_a_gathering_keeps_its_line_up() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, secret) = project_with_line_up(&pool, &[]).await;
        sqlx::query(
            "UPDATE planning.projects SET created_at = now() - interval '2 years' WHERE id = $1",
        )
        .bind(project)
        .execute(&pool)
        .await
        .unwrap();
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
        assert_eq!(open_project(&pool, &secret).await, StatusCode::OK);
    }

    #[tokio::test]
    async fn new_gathering_keeps_the_line_up() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, _) = project_with_line_up(&pool, &[(400, false), (-30, false)]).await;
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
    }

    #[tokio::test]
    async fn deleted_gathering_lets_the_line_up_expire_at_the_next_run() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, _) = project_with_line_up(&pool, &[(400, false), (100, false)]).await;
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
        sqlx::query("DELETE FROM planning.gatherings WHERE last_day = $1")
            .bind(api::testing::day(-100))
            .execute(&pool)
            .await
            .unwrap();
        run_default_retention(&pool).await;
        assert_eq!(line_up_and_asked(&pool, project).await, expired());
    }

    #[tokio::test]
    async fn line_up_stays_when_responses_are_kept() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (project, secret) = project_with_line_up(&pool, &[(730, false)]).await;
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Never),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(line_up_and_asked(&pool, project).await, kept());
        assert_eq!(link_hashes(&pool, project).await, [secret::hash(&secret)]);
    }

    async fn project_with_shortlist(pool: &PgPool, last_day_ago: Option<i32>) {
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES ('Weihnachtsoratorium') RETURNING id",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        if let Some(days) = last_day_ago {
            let id = gathering(pool, "Probe", -days - 2, -days).await;
            join(pool, id, project).await;
        }
        for name in ["Clara", "Mia"] {
            sqlx::query(
                "INSERT INTO participation.shortlists (project_id, member_id) VALUES ($1, $2)",
            )
            .bind(project)
            .bind(member(pool, name, "de").await)
            .execute(pool)
            .await
            .unwrap();
        }
    }

    async fn shortlisted(pool: &PgPool) -> i64 {
        sqlx::query_scalar("SELECT count(*) FROM participation.shortlists")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn a_shortlist_alone_expires_with_its_project() {
        let database = fresh_database().await;
        let pool = database.pool();
        project_with_shortlist(&pool, Some(366)).await;
        assert_eq!(
            logged_deletion(&pool).await,
            numbers(json!({ "line_ups_and_links": 2 }))
        );
        assert_eq!(shortlisted(&pool).await, 0);
    }

    #[tokio::test]
    async fn a_shortlist_within_the_period_or_without_a_gathering_stays() {
        for last_day_ago in [Some(365), None] {
            let database = fresh_database().await;
            let pool = database.pool();
            project_with_shortlist(&pool, last_day_ago).await;
            run_default_retention(&pool).await;
            assert_eq!(shortlisted(&pool).await, 2, "{last_day_ago:?}");
        }
    }

    async fn link_hashes(pool: &PgPool, project: i64) -> Vec<Vec<u8>> {
        sqlx::query_scalar(
            "SELECT secret_hash FROM participation.project_links WHERE project_id = $1",
        )
        .bind(project)
        .fetch_all(pool)
        .await
        .unwrap()
    }

    #[tokio::test]
    async fn keep_everything() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 730).await;
        expire(
            &pool,
            retention(RetentionPeriod::Never, RetentionPeriod::Never),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 1, 1, 1));
    }

    #[tokio::test]
    async fn responses_expire() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 91).await;
        expire(
            &pool,
            retention(RetentionPeriod::Never, RetentionPeriod::Days(90)),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 0, 0, 0));
    }

    #[tokio::test]
    async fn comments_expire() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 31).await;
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Never),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 1, 1, 0));
    }

    #[tokio::test]
    async fn comments_stay_within_their_period() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 30).await;
        expire(
            &pool,
            retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
            today(),
        )
        .await
        .unwrap();
        assert_eq!(left(&pool).await, (1, 1, 1, 1));
    }

    #[tokio::test]
    async fn changed_period_applies_in_the_next_run_of_the_deletion() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 20).await;
        let state = api::testing::state(pool.clone());
        delete_expired_data_once(&state).await;
        assert_eq!(left(&pool).await, (1, 1, 1, 1));
        set(&pool, "retention.comment-days", Some("10")).await;
        delete_expired_data_once(&state).await;
        assert_eq!(left(&pool).await, (1, 1, 1, 0));
    }

    #[tokio::test]
    async fn deletion_without_usable_settings_deletes_nothing() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 400).await;
        let state = api::testing::state(pool.clone());
        for (breaks, repairs) in [
            (
                "ALTER TABLE configuration.settings RENAME TO unreadable",
                "ALTER TABLE configuration.unreadable RENAME TO settings",
            ),
            (
                "INSERT INTO configuration.settings VALUES ('retention.comment-days', 'soon')",
                "DELETE FROM configuration.settings",
            ),
        ] {
            sqlx::query(breaks).execute(&pool).await.unwrap();
            let ((), records) = logged_while(delete_expired_data_once(&state)).await;
            assert_eq!(left(&pool).await, (1, 1, 1, 1), "{breaks}");
            let log = Value::from(records).to_string();
            assert!(
                log.contains("settings in the database are unusable"),
                "{log}"
            );
            assert!(!log.contains("soon"), "{log}");
            sqlx::query(repairs).execute(&pool).await.unwrap();
        }
        delete_expired_data_once(&state).await;
        assert_eq!(left(&pool).await, (1, 0, 0, 0));
    }

    #[tokio::test]
    async fn ended_sessions_go_without_usable_settings() {
        let database = fresh_database().await;
        let pool = database.pool();
        signed_in_organizer(&pool).await;
        sqlx::query("UPDATE access.sessions SET expires_at = now() - interval '1 second'")
            .execute(&pool)
            .await
            .unwrap();
        let state = api::testing::state(pool.clone());
        set(&pool, "retention.comment-days", Some("soon")).await;
        delete_expired_data_once(&state).await;
        let sessions: i64 = sqlx::query_scalar("SELECT count(*) FROM access.sessions")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(sessions, 0);
    }

    async fn execute(pool: &PgPool, statement: &'static str) {
        sqlx::query(statement).execute(pool).await.unwrap();
    }

    async fn records_of_deletion(pool: &PgPool, level: tracing::Level) -> Vec<Value> {
        let state = api::testing::state(pool.clone());
        let ((), records) = logged_while_at(level, delete_expired_data_once(&state)).await;
        records
    }

    fn entries_about_deleted_data(records: Vec<Value>) -> Vec<Value> {
        records
            .into_iter()
            .filter(|record| record["fields"]["message"] == "expired data deleted")
            .collect()
    }

    async fn logged_deletion(pool: &PgPool) -> Value {
        let records = records_of_deletion(pool, tracing::Level::INFO).await;
        let [entry] = entries_about_deleted_data(records).try_into().unwrap();
        assert_eq!(entry["level"], "INFO");
        entry["fields"].clone()
    }

    fn numbers(above_zero: Value) -> Value {
        let mut fields = json!({
            "message": "expired data deleted",
            "sessions": 0,
            "sign_in_links": 0,
            "comments": 0,
            "invitations_and_responses": 0,
            "pending_changes": 0,
            "line_ups_and_links": 0,
            "mails": 0,
        });
        let Value::Object(above_zero) = above_zero else {
            panic!("the numbers must be an object");
        };
        fields.as_object_mut().unwrap().extend(above_zero);
        fields
    }

    async fn end_sessions(pool: &PgPool) {
        execute(
            pool,
            "UPDATE access.sessions SET expires_at = now() - interval '1 second'",
        )
        .await;
    }

    async fn decline_for_asked(pool: &PgPool, gathering: i64) {
        sqlx::query("INSERT INTO participation.asked_declines (project_id, member_id, gathering_id, comment) SELECT project_id, member_id, $1, 'Urlaub' FROM participation.project_links")
            .bind(gathering)
            .execute(pool)
            .await
            .unwrap();
    }

    async fn keep_old_link_for_asked(pool: &PgPool, gathering: i64) {
        sqlx::query("INSERT INTO participation.project_link_old_links (project_id, member_id, gathering_id, secret_hash, link_hash) SELECT project_id, member_id, $1, 'old'::bytea, 'link'::bytea FROM participation.project_links")
            .bind(gathering)
            .execute(pool)
            .await
            .unwrap();
    }

    async fn only_gathering(pool: &PgPool) -> i64 {
        sqlx::query_scalar("SELECT id FROM planning.gatherings")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn deletion_logs_its_numbers_once_and_nothing_of_the_data() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (organizer, _) = signed_in_organizer(&pool).await;
        session_cookie(&pool, organizer).await;
        end_sessions(&pool).await;
        ended_with_comment(&pool, 31).await;
        let records = records_of_deletion(&pool, tracing::Level::INFO).await;
        let entries = entries_about_deleted_data(records);
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0]["level"], "INFO");
        assert_eq!(
            entries[0]["fields"],
            numbers(json!({ "sessions": 2, "comments": 1 }))
        );
        for word in ["Kuchen", "Anna", "Herbstcamp"] {
            assert!(!entries[0].to_string().contains(word), "{word}");
        }
        let records = records_of_deletion(&pool, tracing::Level::INFO).await;
        assert_eq!(entries_about_deleted_data(records), Vec::<Value>::new());
    }

    #[tokio::test]
    async fn answered_invitation_counts_with_its_response_and_not_its_comment() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 366).await;
        execute(&pool, "INSERT INTO delivery.messages (reference, sent_at) SELECT 'invitation/' || id, now() FROM participation.invitations").await;
        assert_eq!(
            logged_deletion(&pool).await,
            numbers(json!({ "invitations_and_responses": 2, "mails": 1 }))
        );
    }

    #[tokio::test]
    async fn records_of_an_asked_member_count_with_the_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        let project: i64 = sqlx::query_scalar(
            "INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        let clara = member(&pool, "Clara", "de").await;
        crate::project_links::testing::create(&pool, project, clara).await;
        let later = gathering(&pool, "Probe", -32, -30).await;
        let ended = gathering(&pool, "Sommercamp", -368, -366).await;
        for id in [later, ended] {
            join(&pool, id, project).await;
        }
        decline_for_asked(&pool, ended).await;
        keep_old_link_for_asked(&pool, ended).await;
        sqlx::query("INSERT INTO participation.project_mail_gatherings (project_id, member_id, gathering_id) VALUES ($1, $2, $3)")
            .bind(project)
            .bind(clara)
            .bind(ended)
            .execute(&pool)
            .await
            .unwrap();
        assert_eq!(
            logged_deletion(&pool).await,
            numbers(json!({ "invitations_and_responses": 3 }))
        );
    }

    #[tokio::test]
    async fn stored_decline_of_an_expired_project_counts_with_the_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        project_with_line_up(&pool, &[(366, false)]).await;
        decline_for_asked(&pool, only_gathering(&pool).await).await;
        execute(&pool, "INSERT INTO delivery.messages (reference, sent_at) SELECT 'project/' || id, now() FROM planning.projects").await;
        assert_eq!(
            logged_deletion(&pool).await,
            numbers(json!({ "line_ups_and_links": 2, "invitations_and_responses": 1, "mails": 1 }))
        );
    }

    #[tokio::test]
    async fn old_link_to_a_gathering_outside_the_expired_project_counts_with_the_link() {
        let database = fresh_database().await;
        let pool = database.pool();
        project_with_line_up(&pool, &[(366, false)]).await;
        execute(&pool, "DELETE FROM participation.line_ups").await;
        let outside = gathering(&pool, "Probe", 10, 12).await;
        keep_old_link_for_asked(&pool, outside).await;
        assert_eq!(
            logged_deletion(&pool).await,
            numbers(json!({ "line_ups_and_links": 2 }))
        );
    }

    #[tokio::test]
    async fn pending_change_counts_the_member_and_the_due_mail() {
        let database = fresh_database().await;
        let pool = database.pool();
        gathering(&pool, "Sommercamp", -368, -366).await;
        member(&pool, "Clara", "de").await;
        execute(&pool, "INSERT INTO participation.heard_schedules (gathering_id, member_id, first_day, last_day, places) SELECT gatherings.id, members.id, first_day, last_day, places FROM planning.gatherings, roster.members").await;
        execute(&pool, "INSERT INTO participation.waiting_change_mails (gathering_id, due_at) SELECT id, now() FROM planning.gatherings").await;
        assert_eq!(
            logged_deletion(&pool).await,
            numbers(json!({ "pending_changes": 2 }))
        );
    }

    #[tokio::test]
    async fn deletion_without_expired_data_is_logged_only_at_debug() {
        let database = fresh_database().await;
        let pool = database.pool();
        ended_with_comment(&pool, 30).await;
        let records = records_of_deletion(&pool, tracing::Level::INFO).await;
        assert_eq!(records, Vec::<Value>::new());
        let records = records_of_deletion(&pool, tracing::Level::DEBUG).await;
        let entries = entries_about_deleted_data(records);
        assert_eq!(entries.len(), 1);
        assert_eq!(entries[0]["level"], "DEBUG");
        assert_eq!(entries[0]["fields"], numbers(json!({})));
    }

    #[tokio::test]
    async fn failed_part_of_a_deletion_leaves_out_its_numbers() {
        let database = fresh_database().await;
        let pool = database.pool();
        signed_in_organizer(&pool).await;
        end_sessions(&pool).await;
        ended_with_comment(&pool, 31).await;
        set(&pool, "retention.comment-days", Some("soon")).await;
        let records = records_of_deletion(&pool, tracing::Level::INFO).await;
        let errors = |records: &[Value]| {
            records
                .iter()
                .filter(|record| record["level"] == "ERROR")
                .map(|record| record["fields"]["message"].as_str().unwrap().to_owned())
                .collect::<Vec<_>>()
        };
        let sessions_failed = "ended sessions and sign-in links could not be deleted".to_owned();
        let settings_failed = "expired data stays until the settings can be read again".to_owned();
        assert!(errors(&records).contains(&settings_failed), "{records:?}");
        let entries = entries_about_deleted_data(records);
        assert_eq!(entries.len(), 1);
        assert_eq!(
            entries[0]["fields"],
            json!({ "message": "expired data deleted", "sessions": 1, "sign_in_links": 0 })
        );

        execute(&pool, "ALTER TABLE access.sessions RENAME TO refused").await;
        let records = records_of_deletion(&pool, tracing::Level::INFO).await;
        let both = errors(&records);
        assert!(both.contains(&sessions_failed), "{records:?}");
        assert!(both.contains(&settings_failed), "{records:?}");
        assert_eq!(entries_about_deleted_data(records), Vec::<Value>::new());

        execute(&pool, "DELETE FROM configuration.settings").await;
        let records = records_of_deletion(&pool, tracing::Level::INFO).await;
        assert_eq!(errors(&records), [sessions_failed]);
        let entries = entries_about_deleted_data(records);
        assert_eq!(entries.len(), 1);
        assert_eq!(
            entries[0]["fields"],
            json!({
                "message": "expired data deleted",
                "comments": 1,
                "invitations_and_responses": 0,
                "pending_changes": 0,
                "line_ups_and_links": 0,
                "mails": 0,
            })
        );
    }

    #[tokio::test]
    async fn deletion_of_a_member_and_of_an_expired_project_end_without_a_deadlock() {
        let database = fresh_database().await;
        let pool = database.pool();
        project_with_line_up(&pool, &[(366, false)]).await;
        decline_for_asked(&pool, only_gathering(&pool).await).await;
        let mut deletion_of_member = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM participation.project_links FOR UPDATE")
            .execute(&mut *deletion_of_member)
            .await
            .unwrap();
        let run = tokio::spawn({
            let pool = pool.clone();
            async move {
                expire(
                    &pool,
                    retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
                    today(),
                )
                .await
            }
        });
        until_requests_wait(&pool, 1).await;
        sqlx::query("DELETE FROM participation.project_links")
            .execute(&mut *deletion_of_member)
            .await
            .unwrap();
        deletion_of_member.commit().await.unwrap();
        run.await.unwrap().unwrap();
    }

    #[tokio::test]
    async fn deletion_of_a_member_in_two_expired_projects_ends_without_a_deadlock() {
        for (insert, lock) in [
            (
                "INSERT INTO participation.project_links (project_id, member_id, secret_hash, asked) SELECT project_id, $2, NULL, true FROM planning.gathering_projects WHERE gathering_id = $1",
                "SELECT 1 FROM participation.project_links JOIN planning.gathering_projects USING (project_id) WHERE gathering_id = $1 AND member_id = $2 FOR UPDATE OF project_links",
            ),
            (
                "INSERT INTO participation.line_ups (project_id, member_id) SELECT project_id, $2 FROM planning.gathering_projects WHERE gathering_id = $1",
                "SELECT 1 FROM participation.line_ups JOIN planning.gathering_projects USING (project_id) WHERE gathering_id = $1 AND member_id = $2 FOR UPDATE OF line_ups",
            ),
            (
                "INSERT INTO participation.heard_schedules (gathering_id, member_id, first_day, last_day, places) SELECT id, $2, first_day, last_day, '{}' FROM planning.gatherings WHERE id = $1",
                "SELECT 1 FROM participation.heard_schedules WHERE gathering_id = $1 AND member_id = $2 FOR UPDATE",
            ),
        ] {
            let database = fresh_database().await;
            let pool = database.pool();
            let (_, cookie) = signed_in_organizer(&pool).await;
            let mut gatherings = Vec::new();
            for name in ["Messiah", "Elijah"] {
                let project: i64 = sqlx::query_scalar(
                    "INSERT INTO planning.projects (name) VALUES ($1) RETURNING id",
                )
                .bind(name)
                .fetch_one(&pool)
                .await
                .unwrap();
                let id = gathering(&pool, name, -368, -366).await;
                join(&pool, id, project).await;
                gatherings.push(id);
            }
            let ben = member(&pool, "Ben", "de").await;
            for id in gatherings.iter().rev() {
                sqlx::query(insert)
                    .bind(id)
                    .bind(ben)
                    .execute(&pool)
                    .await
                    .unwrap();
            }
            let mut holder = pool.begin().await.unwrap();
            sqlx::query(lock)
                .bind(gatherings[0])
                .bind(ben)
                .execute(&mut *holder)
                .await
                .unwrap();
            let run = tokio::spawn({
                let pool = pool.clone();
                async move {
                    expire(
                        &pool,
                        retention(RetentionPeriod::Days(30), RetentionPeriod::Days(365)),
                        today(),
                    )
                    .await
                }
            });
            until_requests_wait(&pool, 1).await;
            let deletion_of_member = tokio::spawn({
                let state = api::testing::state(pool.clone());
                async move {
                    let path = format!("/api/members/{ben}");
                    send(state, &cookie, "DELETE", &path, &Value::Null).await.0
                }
            });
            until_requests_wait(&pool, 2).await;
            holder.rollback().await.unwrap();
            run.await.unwrap().unwrap();
            assert_eq!(deletion_of_member.await.unwrap(), StatusCode::NO_CONTENT);
        }
    }

    #[tokio::test]
    async fn open_a_valid_link() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (status, page) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(page["firstName"], "Clara");
        assert_eq!(page["gathering"]["title"], "Rehearsal weekend");
        assert_eq!(page["state"], "open");
    }

    #[tokio::test]
    async fn guessed_link() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        for secret in [Some("0".repeat(64)), Some("not-even-hex".to_owned()), None] {
            let (status, body) = open(&pool, secret.as_deref()).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            assert_eq!(body, Value::Null, "the answer must reveal nothing");
        }
    }

    #[tokio::test]
    async fn open_after_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, -3, -1).await;
        let (status, page) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(page["state"], "ended");
    }

    #[tokio::test]
    async fn member_opens_a_cancelled_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now()")
            .execute(&pool)
            .await
            .unwrap();
        let (status, page) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(page["state"], "cancelled");
    }

    #[tokio::test]
    async fn personal_link_carries_only_the_names_of_projects() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["gathering"]["projectNames"], json!([]));
        let project: i64 = sqlx::query_scalar("INSERT INTO planning.projects (name, description) VALUES ('Passion 2028', 'Bach, BWV 245') RETURNING id")
            .fetch_one(&pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT id, $1 FROM planning.gatherings")
            .bind(project)
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["instanceTimeZone"], "Europe/Berlin");
        let gathering = page["gathering"].as_object().unwrap();
        assert_eq!(
            gathering.keys().collect::<Vec<_>>(),
            [
                "daysProbable",
                "description",
                "end",
                "lastDayToAnswer",
                "places",
                "placesProbable",
                "projectNames",
                "start",
                "title"
            ]
        );
        assert_eq!(gathering["projectNames"], json!(["Passion 2028"]));
        assert!(!page.to_string().contains("BWV 245"), "{page}");
        sqlx::query("UPDATE planning.projects SET name = 'Passion 2029'")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["gathering"]["projectNames"], json!(["Passion 2029"]));
    }

    #[tokio::test]
    async fn open_on_the_first_day() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 0, 2).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "begun");
    }

    async fn download_calendar(
        pool: &PgPool,
        secret: Option<&str>,
    ) -> (StatusCode, String, String) {
        let mut request = Request::get("/api/invitation/calendar");
        if let Some(secret) = secret {
            request = request.header(header::AUTHORIZATION, format!("Bearer {secret}"));
        }
        let response = api::router(api::testing::state(pool.clone()))
            .oneshot(request.body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let header_text = |name| {
            response
                .headers()
                .get(name)
                .map(|value: &header::HeaderValue| value.to_str().unwrap().to_owned())
                .unwrap_or_default()
        };
        let content_type = header_text(header::CONTENT_TYPE);
        let disposition = header_text(header::CONTENT_DISPOSITION);
        let bytes = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let body = String::from_utf8(bytes.to_vec()).unwrap();
        assert!(
            status != StatusCode::OK || disposition == "attachment; filename=\"gathering.ics\""
        );
        (status, content_type, body)
    }

    async fn respond(pool: &PgPool, secret: &str, status: &str) {
        let body = if status == "declined" {
            json!({ "status": status })
        } else {
            json!({ "status": status, "beds": "none", "car": "none" })
        };
        assert_eq!(answer(pool, secret, &body).await.0, StatusCode::OK);
    }

    /// A session of the organizer that `invited` stored and the id of its gathering.
    async fn organizer_and_gathering(pool: &PgPool) -> (String, i64) {
        let (organizer, gathering): (i64, i64) = sqlx::query_as(
            "SELECT (SELECT member_id FROM access.organizers), (SELECT id FROM planning.gatherings)",
        )
        .fetch_one(pool)
        .await
        .unwrap();
        (session_cookie(pool, organizer).await, gathering)
    }

    #[tokio::test]
    async fn accepted_member_adds_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], true);
        let (status, content_type, file) = download_calendar(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(content_type, "text/calendar; charset=utf-8");
        assert!(file.contains("SUMMARY:Rehearsal weekend\r\n"), "{file}");
        assert!(file.contains("STATUS:CONFIRMED\r\n"), "{file}");
        assert!(file.contains("SEQUENCE:0\r\n"), "{file}");
        assert!(
            !file.contains("Clara"),
            "the file holds nothing of the member"
        );
    }

    #[tokio::test]
    async fn marked_places_read_german_in_the_file_of_the_mail_and_of_the_page() {
        let database = fresh_database().await;
        let pool = database.pool();
        let (_, cookie) = signed_in_organizer(&pool).await;
        let clara = member(&pool, "Clara", "de").await;
        let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
        sqlx::query(
            "UPDATE planning.gatherings SET places = '{Hannover,Celle}', places_probable = true WHERE id = $1",
        )
        .bind(weekend)
        .execute(&pool)
        .await
        .unwrap();
        let (status, _) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "POST",
            &format!("/api/gatherings/{weekend}/invitations"),
            &json!({ "memberIds": [clara] }),
        )
        .await;
        assert_eq!(status, StatusCode::CREATED);
        let (text, attached): (String, String) =
            sqlx::query_as("SELECT text_body, calendar FROM delivery.messages")
                .fetch_one(&pool)
                .await
                .unwrap();
        let start = text.find("/invitation#").unwrap() + "/invitation#".len();
        let secret = &text[start..start + 64];
        respond(&pool, secret, "accepted").await;
        let file = download_calendar(&pool, Some(secret)).await.2;
        assert!(
            file.contains("LOCATION:Voraussichtlich Hannover\\, Celle\r\n"),
            "{file}"
        );
        assert_eq!(attached, file);
    }

    #[tokio::test]
    async fn tentative_member_of_a_cancelled_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "tentative").await;
        let (cookie, id) = organizer_and_gathering(&pool).await;
        let (status, _) = send(
            api::testing::state(pool.clone()),
            &cookie,
            "POST",
            &format!("/api/gatherings/{id}/cancellation"),
            &Value::Null,
        )
        .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], true);
        let (status, _, file) = download_calendar(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert!(file.contains("STATUS:CANCELLED\r\n"), "{file}");
        assert!(file.contains("SEQUENCE:1\r\n"), "{file}");
    }

    #[tokio::test]
    async fn entry_after_two_changes() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        let uid_before = download_calendar(&pool, Some(&secret))
            .await
            .2
            .lines()
            .find(|line| line.starts_with("UID:"))
            .unwrap()
            .to_owned();
        let (cookie, id) = organizer_and_gathering(&pool).await;
        let change = json!({ "title": "Rehearsal weekend", "places": ["Drübeck Abbey"], "start": { "date": api::testing::day(10).to_string() }, "end": { "date": api::testing::day(13).to_string() }, "notifyMembers": false });
        for _ in 0..2 {
            let (status, _) = send(
                api::testing::state(pool.clone()),
                &cookie,
                "PUT",
                &format!("/api/gatherings/{id}"),
                &change,
            )
            .await;
            assert_eq!(status, StatusCode::OK);
        }
        let (changed, created): (String, String) = sqlx::query_as(
            "SELECT to_char(changed_at AT TIME ZONE 'UTC', 'YYYYMMDD\"T\"HH24MISS\"Z\"'), to_char(created_at AT TIME ZONE 'UTC', 'YYYYMMDD\"T\"HH24MISS\"Z\"') FROM planning.gatherings",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        let file = download_calendar(&pool, Some(&secret)).await.2;
        assert!(file.contains("SEQUENCE:2\r\n"), "{file}");
        assert!(file.contains(&format!("DTSTAMP:{changed}\r\n")), "{file}");
        assert!(
            file.contains(&format!("LAST-MODIFIED:{changed}\r\n")),
            "{file}"
        );
        assert!(file.contains(&format!("CREATED:{created}\r\n")), "{file}");
        assert!(file.contains(&format!("{uid_before}\r\n")), "{file}");
    }

    #[tokio::test]
    async fn declined_or_pending_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], false);
        assert_eq!(
            download_calendar(&pool, Some(&secret)).await.0,
            StatusCode::NOT_FOUND
        );
        respond(&pool, &secret, "declined").await;
        assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], false);
        let (status, _, body) = download_calendar(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(body, "");
    }

    #[tokio::test]
    async fn calendar_after_the_gathering() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        sqlx::query("UPDATE planning.gatherings SET first_day = $1, last_day = $2")
            .bind(api::testing::day(-3))
            .bind(api::testing::day(-1))
            .execute(&pool)
            .await
            .unwrap();
        for cancelled in [false, true] {
            if cancelled {
                sqlx::query("UPDATE planning.gatherings SET cancelled_at = now()")
                    .execute(&pool)
                    .await
                    .unwrap();
            }
            assert_eq!(open(&pool, Some(&secret)).await.1["calendar"], false);
            assert_eq!(
                download_calendar(&pool, Some(&secret)).await.0,
                StatusCode::NOT_FOUND
            );
        }
    }

    #[tokio::test]
    async fn calendar_without_a_secret() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        for secret in [Some("0".repeat(64)), None] {
            let (status, _, body) = download_calendar(&pool, secret.as_deref()).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            assert_eq!(body, "", "the answer must reveal nothing");
        }
    }

    /// Sets the deadline of every gathering. A gathering that begins in ten days has its last day to answer today with 10 days and yesterday with 11.
    async fn set_deadline(pool: &PgPool, days: i32) {
        sqlx::query("UPDATE planning.gatherings SET response_deadline_days = $1")
            .bind(days)
            .execute(pool)
            .await
            .unwrap();
    }

    fn deadline_passed() -> Value {
        json!({ "errors": [{ "field": "gathering", "code": "deadlinePassed" }] })
    }

    #[tokio::test]
    async fn change_on_the_last_day_to_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        set_deadline(&pool, 10).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "open");
        assert_eq!(
            page["gathering"]["lastDayToAnswer"],
            api::testing::day(0).to_string()
        );
        let (status, _) = answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["status"], "accepted");
    }

    #[tokio::test]
    async fn open_the_link_after_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        set_deadline(&pool, 11).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "deadlinePassed");
        assert_eq!(page["response"]["status"], "accepted");
        assert_ne!(page["attendees"], Value::Null);
    }

    #[tokio::test]
    async fn late_decline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "drive", "freeSeats": 3 }),
        )
        .await;
        set_deadline(&pool, 11).await;
        let (status, _) = answer(
            &pool,
            &secret,
            &json!({ "status": "declined", "comment": "Krank" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        let stored = row(&pool).await;
        assert_eq!(
            (
                stored["status"].clone(),
                stored["comment"].clone(),
                stored["changedBy"].clone(),
                stored["car"].clone(),
                stored["freeSeats"].clone()
            ),
            (
                json!("declined"),
                json!("Krank"),
                json!("member"),
                Value::Null,
                Value::Null
            )
        );
    }

    #[tokio::test]
    async fn late_decline_clears_the_ride() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(
            &pool,
            &secret,
            &json!({ "status": "accepted", "beds": "none", "car": "ride" }),
        )
        .await;
        set_deadline(&pool, 11).await;
        let (status, saved) = answer(&pool, &secret, &json!({ "status": "declined" })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(saved["car"], Value::Null);
        assert_eq!(row(&pool).await["needsRide"], json!(false));
    }

    #[tokio::test]
    async fn decline_without_an_earlier_answer() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        set_deadline(&pool, 11).await;
        let (status, _) = answer(&pool, &secret, &json!({ "status": "declined" })).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["status"], "declined");
    }

    #[tokio::test]
    async fn accept_after_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        answer(&pool, &secret, &json!({ "status": "declined" })).await;
        set_deadline(&pool, 11).await;
        for status in ["accepted", "tentative"] {
            let errors = rejected(
                &pool,
                &secret,
                json!({ "status": status, "beds": "none", "car": "none" }),
            )
            .await;
            assert_eq!(errors, deadline_passed());
        }
        assert_eq!(row(&pool).await["status"], "declined");
    }

    #[tokio::test]
    async fn begun_wins_over_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 0, 2).await;
        set_deadline(&pool, 3).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "begun");
        let errors = rejected(&pool, &secret, json!({ "status": "declined" })).await;
        assert_eq!(
            errors,
            json!({ "errors": [{ "field": "gathering", "code": "begun" }] })
        );
    }

    #[tokio::test]
    async fn cancelled_wins_over_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        set_deadline(&pool, 11).await;
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now()")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "cancelled");
    }

    #[tokio::test]
    async fn organizer_after_the_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        invited(&pool, 10, 12).await;
        set_deadline(&pool, 11).await;
        let (status, _) = answer_as_organizer(
            &pool,
            &json!({ "status": "accepted", "beds": "none", "car": "none" }),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(row(&pool).await["status"], "accepted");
    }

    #[tokio::test]
    async fn page_without_a_deadline() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["gathering"]["lastDayToAnswer"], Value::Null);
    }

    #[tokio::test]
    async fn request_with_a_personal_link() {
        let logs = crate::test_logs::captured_logs();
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (status, _) = open(&pool, Some(&secret)).await;
        assert_eq!(status, StatusCode::OK);
        assert!(
            !logs.text().contains(&secret),
            "no log line may contain the secret"
        );
    }

    async fn take_out(pool: &PgPool, how: &str) {
        sqlx::query("UPDATE participation.invitations SET taken_out = $1")
            .bind(how)
            .execute(pool)
            .await
            .unwrap();
    }

    #[tokio::test]
    async fn old_link_of_a_taken_out_member() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        respond(&pool, &secret, "accepted").await;
        for how in ["gathering", "line_up"] {
            take_out(&pool, how).await;
            let (status, page) = open(&pool, Some(&secret)).await;
            assert_eq!(status, StatusCode::OK);
            assert_eq!(page["state"], "takenOut");
            assert_eq!(page["response"], Value::Null);
            assert_eq!(page["attendees"], Value::Null);
            assert_eq!(page["calendar"], false);
            assert_eq!(page["gathering"]["title"], "Rehearsal weekend");
            let (status, _, _) = download_calendar(&pool, Some(&secret)).await;
            assert_eq!(status, StatusCode::NOT_FOUND);
            let errors = rejected(&pool, &secret, json!({ "status": "declined" })).await;
            assert_eq!(
                errors,
                json!({ "errors": [{ "field": "gathering", "code": "takenOut" }] })
            );
        }
        assert_eq!(row(&pool).await["status"], "accepted");
    }

    #[tokio::test]
    async fn taken_out_after_the_end_and_after_a_cancellation() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, -5, -3).await;
        take_out(&pool, "gathering").await;
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "takenOut");
        assert_eq!(page["response"], Value::Null);
        sqlx::query("UPDATE planning.gatherings SET cancelled_at = now()")
            .execute(&pool)
            .await
            .unwrap();
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["state"], "cancelled");
    }

    #[tokio::test]
    async fn response_to_an_invitation_deleted_meanwhile() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let invitation: i64 = sqlx::query_scalar("SELECT id FROM participation.invitations")
            .fetch_one(&pool)
            .await
            .unwrap();
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        sqlx::query("DELETE FROM participation.invitations")
            .execute(&mut *holder)
            .await
            .unwrap();
        holder.commit().await.unwrap();
        assert_eq!(declining.await.unwrap().0, StatusCode::NOT_FOUND);
        assert_eq!(stored_responses(&pool).await, 0);
    }

    #[tokio::test]
    async fn member_response_after_taking_off_and_back_is_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id): (i64, i64) =
            sqlx::query_as("SELECT id, gathering_id FROM participation.invitations")
                .fetch_one(&pool)
                .await
                .unwrap();
        let (cookie, _) = organizer_and_gathering(&pool).await;
        let (project, clara): (i64, i64) = sqlx::query_as("WITH project AS (INSERT INTO planning.projects (name) VALUES ('Weihnachtsoratorium') RETURNING id) SELECT project.id, members.id FROM project, roster.members WHERE members.first_name = 'Clara'")
            .fetch_one(&pool)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
        )
        .bind(gathering_id)
        .bind(project)
        .execute(&pool)
        .await
        .unwrap();
        let state = api::testing::state(pool.clone());
        for (path, body) in [
            (
                format!("/api/projects/{project}/line-up"),
                json!({ "memberIds": [clara] }),
            ),
            (
                format!("/api/gatherings/{gathering_id}/line-up"),
                json!({ "takeOff": [invitation] }),
            ),
            (
                format!("/api/gatherings/{gathering_id}/line-up"),
                json!({ "takeBack": [invitation] }),
            ),
        ] {
            let (status, answer) = send(state.clone(), &cookie, "POST", &path, &body).await;
            assert!(status.is_success(), "{path} {answer}");
        }
        let declined = json!({ "status": "declined" });
        let (status, _) = answer(&pool, &secret, &declined).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert_eq!(stored_responses(&pool).await, 0);
        let path = format!("/api/invitations/{invitation}/response");
        let (status, _) = send(state, &cookie, "PUT", &path, &declined).await;
        assert_eq!(status, StatusCode::OK);
    }

    async fn in_line_up(pool: &PgPool) -> (i64, i64) {
        let (invitation, gathering_id): (i64, i64) =
            sqlx::query_as("SELECT id, gathering_id FROM participation.invitations")
                .fetch_one(pool)
                .await
                .unwrap();
        sqlx::query("WITH project AS (INSERT INTO planning.projects (name) VALUES ('Weihnachtsoratorium') RETURNING id), joined AS (INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT $1, id FROM project) INSERT INTO participation.line_ups (project_id, member_id) SELECT project.id, invitations.member_id FROM project, participation.invitations WHERE invitations.id = $2")
            .bind(gathering_id)
            .bind(invitation)
            .execute(pool)
            .await
            .unwrap();
        (invitation, gathering_id)
    }

    async fn decline_waiting_for(
        pool: &PgPool,
        invitation: i64,
        secret: &str,
    ) -> (
        sqlx::Transaction<'static, sqlx::Postgres>,
        tokio::task::JoinHandle<(StatusCode, Value)>,
    ) {
        let mut holder = pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM participation.invitations WHERE id = $1 FOR UPDATE")
            .bind(invitation)
            .execute(&mut *holder)
            .await
            .unwrap();
        let declining = tokio::spawn({
            let pool = pool.clone();
            let secret = secret.to_owned();
            async move { answer(&pool, &secret, &json!({ "status": "declined" })).await }
        });
        until_requests_wait(pool, 1).await;
        assert!(!declining.is_finished(), "the decline waits for the lock");
        (holder, declining)
    }

    async fn stored_responses(pool: &PgPool) -> i64 {
        sqlx::query_scalar("SELECT count(*) FROM participation.responses")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    async fn standing(pool: &PgPool, invitation: i64) -> (Option<String>, bool, bool) {
        sqlx::query_as(
            "SELECT taken_out, notified, secret_hash IS NOT NULL FROM participation.invitations WHERE id = $1",
        )
        .bind(invitation)
        .fetch_one(pool)
        .await
        .unwrap()
    }

    #[tokio::test]
    async fn member_response_waiting_for_a_take_off_is_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id) = in_line_up(&pool).await;
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        assert_eq!(
            take_off_within(&mut holder, gathering_id, &[invitation]).await,
            1
        );
        holder.commit().await.unwrap();
        let (status, body) = declining.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "gathering", "code": "takenOut" }] })
        );
        assert_eq!(stored_responses(&pool).await, 0);
        assert_eq!(
            standing(&pool, invitation).await,
            (Some("gathering".to_owned()), true, true)
        );
    }

    #[tokio::test]
    async fn member_response_waiting_for_a_take_off_and_back_is_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id) = in_line_up(&pool).await;
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        assert_eq!(
            take_off_within(&mut holder, gathering_id, &[invitation]).await,
            1
        );
        assert_eq!(
            take_back_within(&mut holder, gathering_id, &[invitation]).await,
            1
        );
        holder.commit().await.unwrap();
        assert_eq!(declining.await.unwrap().0, StatusCode::NOT_FOUND);
        assert_eq!(stored_responses(&pool).await, 0);
        assert_eq!(standing(&pool, invitation).await, (None, false, false));
    }

    #[tokio::test]
    async fn member_response_waiting_for_a_notification_of_others_is_stored() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id) = in_line_up(&pool).await;
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        let notified = notify_within(&mut holder, gathering_id).await;
        assert_eq!(notified, 0);
        holder.commit().await.unwrap();
        assert_eq!(declining.await.unwrap().0, StatusCode::OK);
        assert_eq!(stored_responses(&pool).await, 1);
        assert_eq!(standing(&pool, invitation).await, (None, true, true));
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(page["response"]["status"], "declined");
    }

    #[tokio::test]
    async fn old_link_response_waiting_for_a_take_back_and_notification_is_refused() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (invitation, gathering_id) = in_line_up(&pool).await;
        let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
        assert_eq!(
            take_off_within(&mut holder, gathering_id, &[invitation]).await,
            1
        );
        assert_eq!(
            take_back_within(&mut holder, gathering_id, &[invitation]).await,
            1
        );
        let notified = notify_within(&mut holder, gathering_id).await;
        assert_eq!(notified, 1);
        holder.commit().await.unwrap();
        assert_eq!(declining.await.unwrap().0, StatusCode::NOT_FOUND);
        let responses: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM participation.responses WHERE invitation_id = $1",
        )
        .bind(invitation)
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!(responses, 0);
        assert_eq!(standing(&pool, invitation).await, (None, true, true));
        assert_eq!(open(&pool, Some(&secret)).await.0, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn member_response_waiting_for_a_resend_or_revocation_is_refused() {
        for replaced_hash in [Some(secret::hash(&secret::generate())), None] {
            let database = fresh_database().await;
            let pool = database.pool();
            let secret = invited(&pool, 10, 12).await;
            let invitation: i64 = sqlx::query_scalar("SELECT id FROM participation.invitations")
                .fetch_one(&pool)
                .await
                .unwrap();
            let (mut holder, declining) = decline_waiting_for(&pool, invitation, &secret).await;
            sqlx::query("UPDATE participation.invitations SET secret_hash = $2 WHERE id = $1")
                .bind(invitation)
                .bind(&replaced_hash)
                .execute(&mut *holder)
                .await
                .unwrap();
            holder.commit().await.unwrap();
            assert_eq!(declining.await.unwrap().0, StatusCode::NOT_FOUND);
            assert_eq!(stored_responses(&pool).await, 0);
            assert_eq!(
                standing(&pool, invitation).await,
                (None, true, replaced_hash.is_some())
            );
        }
    }

    #[tokio::test]
    async fn refused_response_tells_a_taken_out_link_from_a_gone_one() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let (cookie, _) = organizer_and_gathering(&pool).await;
        take_out(&pool, "gathering").await;
        let invitation: i64 = sqlx::query_scalar("SELECT id FROM participation.invitations")
            .fetch_one(&pool)
            .await
            .unwrap();
        let declined = json!({ "status": "declined" });
        let (status, refused) = answer(&pool, &secret, &declined).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            refused,
            json!({ "errors": [{ "field": "gathering", "code": "takenOut" }] })
        );
        let (status, _) = answer(&pool, "replaced", &declined).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        for id in [invitation, invitation + 1] {
            let state = api::testing::state(pool.clone());
            let path = format!("/api/invitations/{id}/response");
            let (status, _) = send(state, &cookie, "PUT", &path, &declined).await;
            assert_eq!(status, StatusCode::NOT_FOUND, "{id}");
        }
        sqlx::query("UPDATE participation.invitations SET secret_hash = NULL")
            .execute(&pool)
            .await
            .unwrap();
        let (status, _) = answer(&pool, &secret, &declined).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn delete_of_keeps_the_responses_of_other_invitations() {
        let database = fresh_database().await;
        let pool = database.pool();
        let weekend = gathering(&pool, "Rehearsal weekend", 10, 12).await;
        let mut invitations = Vec::new();
        for first_name in ["Clara", "Ben"] {
            let member = member(&pool, first_name, "de").await;
            let invitation: i64 = sqlx::query_scalar("INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id")
                .bind(weekend)
                .bind(member)
                .fetch_one(&pool)
                .await
                .unwrap();
            sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) VALUES ($1, 'declined', 'member')")
                .bind(invitation)
                .execute(&pool)
                .await
                .unwrap();
            invitations.push(invitation);
        }
        sqlx::query("WITH project AS (INSERT INTO planning.projects (name) VALUES ('Weihnachtsoratorium') RETURNING id), joined AS (INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT $1, id FROM project) INSERT INTO participation.line_ups (project_id, member_id) SELECT project.id, invitations.member_id FROM project, participation.invitations")
            .bind(weekend)
            .execute(&pool)
            .await
            .unwrap();
        let mut connection = pool.acquire().await.unwrap();
        let taken_off = take_off_within(&mut connection, weekend, &invitations[..1]).await;
        assert_eq!(taken_off, 1);
        let left: Vec<i64> =
            sqlx::query_scalar("SELECT invitation_id FROM participation.responses")
                .fetch_all(&pool)
                .await
                .unwrap();
        assert_eq!(left, vec![invitations[1]]);
    }

    #[tokio::test]
    async fn taken_out_member_is_missing_from_the_attendees() {
        let database = fresh_database().await;
        let pool = database.pool();
        let secret = invited(&pool, 10, 12).await;
        let gathering: i64 = sqlx::query_scalar("SELECT id FROM planning.gatherings")
            .fetch_one(&pool)
            .await
            .unwrap();
        for (first_name, status) in [("Ben", Some("accepted")), ("Dora", None)] {
            let member = member(&pool, first_name, "de").await;
            let invitation: i64 = sqlx::query_scalar("INSERT INTO participation.invitations (gathering_id, member_id, notified, taken_out) VALUES ($1, $2, true, 'gathering') RETURNING id")
                .bind(gathering)
                .bind(member)
                .fetch_one(&pool)
                .await
                .unwrap();
            if let Some(status) = status {
                sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) VALUES ($1, $2, 'member')")
                    .bind(invitation)
                    .bind(status)
                    .execute(&pool)
                    .await
                    .unwrap();
            }
        }
        let (_, page) = open(&pool, Some(&secret)).await;
        assert_eq!(
            page["attendees"],
            json!({ "coming": [], "declined": 0, "pending": 1 })
        );
    }
}
