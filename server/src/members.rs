#[cfg(test)]
mod integration {
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use delivery_application::{Frame, Recipient, queue_message_in};
    use roster_adapters::{Database, MemberInput, Tables, member_details};
    use roster_application::{
        MemberDetails, MemberId, MemberOutcome, MemberView, OrganizerProof, change_member_in,
        delete_member_in,
    };
    use serde_json::{Value, json};
    use sqlx::PgPool;
    use tokio::task::JoinHandle;
    use tower::ServiceExt;

    use crate::access::testing::signed_in_organizer;
    use crate::api;
    use crate::database::testing::{FreshDatabase, fresh_database, until_requests_wait};
    use crate::delivery;
    use crate::delivery::testing::{mailpit_message, setting_port, unique_token};
    use crate::invitations;
    use crate::participation::testing::change_line_up_within;
    use crate::roster::{Catalogs, Receivers};

    /// A test database with one signed-in organizer, Root Organizer, who sends every request.
    struct Instance {
        _database: FreshDatabase,
        pool: PgPool,
        root: i64,
        cookie: String,
    }

    async fn instance() -> Instance {
        let database = fresh_database().await;
        let pool = database.pool();
        let (root, cookie) = signed_in_organizer(&pool).await;
        Instance {
            _database: database,
            pool,
            root,
            cookie,
        }
    }

    async fn send(
        pool: PgPool,
        cookie: String,
        method: &'static str,
        path: String,
        body: Value,
    ) -> (StatusCode, Value) {
        let request = Request::builder()
            .method(method)
            .uri(path)
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::COOKIE, cookie)
            .body(Body::from(body.to_string()))
            .unwrap();
        let response = api::router(api::testing::state(pool))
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

    impl Instance {
        async fn send(
            &self,
            method: &'static str,
            path: &str,
            body: &Value,
        ) -> (StatusCode, Value) {
            send(
                self.pool.clone(),
                self.cookie.clone(),
                method,
                path.to_owned(),
                body.clone(),
            )
            .await
        }

        fn start(
            &self,
            method: &'static str,
            path: String,
            body: Value,
        ) -> JoinHandle<(StatusCode, Value)> {
            tokio::spawn(send(
                self.pool.clone(),
                self.cookie.clone(),
                method,
                path,
                body,
            ))
        }

        fn start_change(&self, member: &Value) -> JoinHandle<(StatusCode, Value)> {
            self.start(
                "PUT",
                format!("/api/members/{}", member["id"]),
                member.clone(),
            )
        }

        fn start_deletion(&self, id: i64) -> JoinHandle<(StatusCode, Value)> {
            self.start("DELETE", format!("/api/members/{id}"), Value::Null)
        }

        async fn grant(&self, id: &Value) -> (StatusCode, Value) {
            self.send("PUT", &format!("/api/organizers/{id}"), &Value::Null)
                .await
        }

        async fn revoke(&self, id: &Value) -> (StatusCode, Value) {
            self.send("DELETE", &format!("/api/organizers/{id}"), &Value::Null)
                .await
        }

        async fn organizers(&self) -> Value {
            self.send("GET", "/api/organizers", &Value::Null).await.1
        }

        async fn add(&self, member: &Value) -> Value {
            let (status, added) = self.send("POST", "/api/members", member).await;
            assert_eq!(status, StatusCode::CREATED, "{added}");
            added
        }

        async fn change(&self, member: &Value) -> (StatusCode, Value) {
            self.send("PUT", &format!("/api/members/{}", member["id"]), member)
                .await
        }

        async fn root(&self) -> Value {
            self.stored(&json!(self.root)).await
        }

        async fn stored(&self, id: &Value) -> Value {
            let (_, list) = self.send("GET", "/api/members", &Value::Null).await;
            list.as_array()
                .unwrap()
                .iter()
                .find(|member| member["id"] == *id)
                .unwrap()
                .clone()
        }

        async fn organizer(&self, first_name: &str) -> Value {
            let added = self
                .add(&json!({ "firstName": first_name, "lastName": "Organizer", "mail": format!("{first_name}@example.org"), "language": "de" }))
                .await;
            let (status, _) = self.grant(&added["id"]).await;
            assert_eq!(status, StatusCode::NO_CONTENT);
            added
        }

        async fn active_organizers(&self) -> i64 {
            sqlx::query_scalar("SELECT count(*) FROM access.organizers JOIN roster.members ON members.id = organizers.member_id WHERE members.active")
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn active_mail_addresses(&self) -> Vec<String> {
            roster_application::active_members(&Database::new(self.pool.clone()), &Tables)
                .await
                .unwrap()
                .into_iter()
                .map(|member| member.mail)
                .collect()
        }
    }

    async fn request_link(pool: &PgPool, mail: &str) -> String {
        let (status, _) = send(
            pool.clone(),
            String::new(),
            "POST",
            "/api/sign-in-requests".to_owned(),
            json!({ "mail": mail }),
        )
        .await;
        assert_eq!(status, StatusCode::ACCEPTED);
        let text: String =
            sqlx::query_scalar("SELECT text_body FROM delivery.messages ORDER BY id DESC LIMIT 1")
                .fetch_one(pool)
                .await
                .unwrap();
        let (_, rest) = text.split_once("/sign-in#").unwrap();
        rest[..64].to_owned()
    }

    async fn redeem(pool: &PgPool, secret: &str) -> StatusCode {
        let request = Request::post("/api/sessions")
            .header(header::AUTHORIZATION, format!("Bearer {secret}"))
            .body(Body::empty())
            .unwrap();
        api::router(api::testing::state(pool.clone()))
            .oneshot(request)
            .await
            .unwrap()
            .status()
    }

    async fn session_of(pool: &PgPool, cookie: &str) -> StatusCode {
        let path = "/api/session".to_owned();
        send(pool.clone(), cookie.to_owned(), "GET", path, Value::Null)
            .await
            .0
    }

    fn proof() -> OrganizerProof {
        OrganizerProof::issued_by_access()
    }

    fn ada() -> Value {
        json!({ "firstName": "Ada", "lastName": "Lovelace", "mail": "Ada@Example.org", "language": "en" })
    }

    #[tokio::test]
    async fn request_without_a_session() {
        let instance = instance().await;
        let request = Request::get("/api/members").body(Body::empty()).unwrap();
        let response = api::router(api::testing::state(instance.pool.clone()))
            .oneshot(request)
            .await
            .unwrap();
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn add_a_member() {
        let instance = instance().await;
        let added = instance.add(&ada()).await;
        assert_eq!(added["active"], true);
        assert_eq!(instance.organizers().await, json!([instance.root]));
        assert!(
            instance
                .active_mail_addresses()
                .await
                .contains(&"Ada@Example.org".to_owned())
        );
    }

    #[tokio::test]
    async fn sheet_music_form_is_stored_changed_and_removed() {
        let instance = instance().await;
        assert_eq!(
            instance.root().await.get("sheetMusicForm"),
            Some(&Value::Null)
        );
        let mut ada = ada();
        ada["sheetMusicForm"] = json!("paper");
        let mut ada = instance.add(&ada).await;
        assert_eq!(ada["sheetMusicForm"], "paper");

        ada["sheetMusicForm"] = json!("digital");
        let (status, changed) = instance.change(&ada).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(changed["sheetMusicForm"], "digital");

        let section = json!({ "name": "Alto", "memberIds": [ada["id"]] });
        let (status, _) = instance.send("POST", "/api/sections", &section).await;
        assert_eq!(status, StatusCode::CREATED);
        let stored = instance.stored(&ada["id"]).await;
        assert!(stored["sectionId"].is_i64(), "{stored}");
        assert_eq!(stored["sheetMusicForm"], "digital");

        ada.as_object_mut().unwrap().remove("sheetMusicForm");
        let (status, _) = instance.change(&ada).await;
        assert_eq!(status, StatusCode::OK);
        let stored = instance.stored(&ada["id"]).await;
        assert_eq!(stored["sheetMusicForm"], Value::Null);
    }

    #[tokio::test]
    async fn unknown_sheet_music_form_stores_nothing() {
        let instance = instance().await;
        let mut added = instance.add(&ada()).await;
        added["sheetMusicForm"] = json!("both");
        added["firstName"] = json!("Augusta");
        let (status, _) = instance.change(&added).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(instance.stored(&added["id"]).await["firstName"], "Ada");

        added["mail"] = json!("augusta@example.org");
        let (status, _) = instance.send("POST", "/api/members", &added).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert!(
            !instance
                .active_mail_addresses()
                .await
                .contains(&"augusta@example.org".to_owned())
        );
    }

    #[tokio::test]
    async fn duplicate_address() {
        let instance = instance().await;
        instance.add(&ada()).await;
        let mut twin = ada();
        twin["mail"] = json!("ada@example.ORG");
        twin["firstName"] = json!("Augusta");
        let (status, body) = instance.send("POST", "/api/members", &twin).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "mail", "code": "taken", "conflict": "Ada@Example.org" }] })
        );
    }

    #[tokio::test]
    async fn change_the_mail_address() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["mail"] = json!("countess@example.org");
        let (status, body) = instance.change(&change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(body["mail"], "countess@example.org");
        let addresses = instance.active_mail_addresses().await;
        assert!(addresses.contains(&"countess@example.org".to_owned()));
        assert!(!addresses.contains(&"Ada@Example.org".to_owned()));
    }

    async fn queue_mail(pool: &PgPool, member: &Value, token: &str) {
        let mut connection = pool.acquire().await.unwrap();
        let text = |field: &str| member[field].as_str().unwrap().to_owned();
        let message = delivery_application::NewMessage {
            recipient: Recipient {
                member: MemberId(member["id"].as_i64().unwrap()),
                address: text("mail"),
                name: format!("{} {}", text("firstName"), text("lastName")),
            },
            reference: None,
            subject: format!("Waiting {token}"),
            preheader: String::new(),
            text: token.to_owned(),
            html: token.to_owned(),
            language: "en".to_owned(),
            calendar: None,
            expires_at: None,
        };
        queue_message_in(
            &delivery_adapters::Tables,
            &mut *connection,
            &Frame::default(),
            &message,
        )
        .await
        .unwrap();
    }

    async fn deliver(pool: &PgPool, port: u16) {
        delivery::deliver_due(pool, &delivery::testing::delivery(port))
            .await
            .unwrap();
    }

    async fn recipient_of(token: &str) -> (String, String) {
        let to = mailpit_message(token).await["To"].clone();
        assert_eq!(to.as_array().unwrap().len(), 1);
        let text = |key: &str| to[0][key].as_str().unwrap().to_owned();
        (text("Address"), text("Name"))
    }

    #[tokio::test]
    async fn address_changed_while_the_mail_server_is_down() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        let token = unique_token();
        queue_mail(&instance.pool, &change, &token).await;
        deliver(&instance.pool, 1).await;
        change["mail"] = json!("countess@example.org");
        assert_eq!(instance.change(&change).await.0, StatusCode::OK);
        sqlx::query("UPDATE delivery.messages SET next_attempt_at = now()")
            .execute(&instance.pool)
            .await
            .unwrap();
        deliver(&instance.pool, setting_port("ADNT_SMTP_PORT")).await;
        assert_eq!(recipient_of(&token).await.0, "countess@example.org");
    }

    #[tokio::test]
    async fn name_changed_while_a_mail_waits() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        let token = unique_token();
        queue_mail(&instance.pool, &change, &token).await;
        change["lastName"] = json!("King");
        assert_eq!(instance.change(&change).await.0, StatusCode::OK);
        deliver(&instance.pool, setting_port("ADNT_SMTP_PORT")).await;
        assert_eq!(recipient_of(&token).await.1, "Ada King");
    }

    #[tokio::test]
    async fn mail_to_another_member_keeps_its_address() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        let grace = instance
            .add(&json!({ "firstName": "Grace", "lastName": "Hopper", "mail": "grace@example.org", "language": "en" }))
            .await;
        let (to_ada, to_grace) = (unique_token(), unique_token());
        queue_mail(&instance.pool, &change, &to_ada).await;
        queue_mail(&instance.pool, &grace, &to_grace).await;
        change["mail"] = json!("countess@example.org");
        assert_eq!(instance.change(&change).await.0, StatusCode::OK);
        deliver(&instance.pool, setting_port("ADNT_SMTP_PORT")).await;
        assert_eq!(recipient_of(&to_ada).await.0, "countess@example.org");
        assert_eq!(recipient_of(&to_grace).await.0, "grace@example.org");
    }

    #[tokio::test]
    async fn a_change_whose_correction_of_mails_fails_keeps_the_old_address() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        let token = unique_token();
        queue_mail(&instance.pool, &change, &token).await;
        sqlx::raw_sql("CREATE FUNCTION refuse_correction() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused'; END $$; CREATE TRIGGER refuse_correction BEFORE UPDATE ON delivery.messages FOR EACH ROW EXECUTE FUNCTION refuse_correction();")
            .execute(&instance.pool)
            .await
            .unwrap();
        change["mail"] = json!("countess@example.org");
        assert_eq!(
            instance.change(&change).await.0,
            StatusCode::INTERNAL_SERVER_ERROR
        );
        assert!(
            instance
                .active_mail_addresses()
                .await
                .contains(&"Ada@Example.org".to_owned())
        );
        sqlx::query("DROP TRIGGER refuse_correction ON delivery.messages")
            .execute(&instance.pool)
            .await
            .unwrap();
        deliver(&instance.pool, setting_port("ADNT_SMTP_PORT")).await;
        assert_eq!(recipient_of(&token).await.0, "Ada@Example.org");
    }

    #[tokio::test]
    async fn a_new_address_waits_for_no_finished_mail_that_the_retention_holds() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        sqlx::query("INSERT INTO delivery.messages (member_id, sent_at) VALUES ($1, now())")
            .bind(change["id"].as_i64().unwrap())
            .execute(&instance.pool)
            .await
            .unwrap();
        let mut retention = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM delivery.messages FOR UPDATE")
            .execute(&mut *retention)
            .await
            .unwrap();
        change["mail"] = json!("countess@example.org");
        let limit = std::time::Duration::from_secs(10);
        let (status, _) = tokio::time::timeout(limit, instance.change(&change))
            .await
            .expect("the change must not wait");
        assert_eq!(status, StatusCode::OK);
        retention.rollback().await.unwrap();
    }

    #[tokio::test]
    async fn an_action_whose_event_reaches_a_receiver_writes_one_entry() {
        let instance = instance().await;
        let mut change = instance.organizer("clara").await;
        change["active"] = json!(false);
        let ((status, _), records) = crate::test_logs::logged_while(instance.change(&change)).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "change a member");
        assert_eq!(records[0]["fields"]["status"], 200);
    }

    #[tokio::test]
    async fn a_change_that_fails_in_the_database_stores_nothing_and_logs_one_identifier() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["lastName"] = json!("Byron");
        sqlx::raw_sql(
            "CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Ada Lovelace may not change'; END $$; CREATE TRIGGER refuse_change BEFORE UPDATE ON roster.members FOR EACH ROW EXECUTE FUNCTION refuse_change();",
        )
        .execute(&instance.pool)
        .await
        .unwrap();

        let request = Request::builder()
            .method("PUT")
            .uri(format!("/api/members/{}", change["id"]))
            .header(header::CONTENT_TYPE, "application/json")
            .header(header::COOKIE, &instance.cookie)
            .body(Body::from(change.to_string()))
            .unwrap();
        let (response, records) = crate::test_logs::logged_while(
            api::router(api::testing::state(instance.pool.clone())).oneshot(request),
        )
        .await;
        let response = response.unwrap();
        assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        let body: String = serde_json::from_slice(&body).unwrap();

        assert_eq!(records.len(), 1, "{records:?}");
        let fields = &records[0]["fields"];
        assert_eq!(fields["use_case"], "change a member");
        assert_eq!(fields["error_id"], json!(body));
        assert_eq!(body.len(), 16);
        let entry = records[0].to_string();
        assert!(
            !entry.contains("Ada") && !entry.contains("Lovelace") && !entry.contains("Byron"),
            "{entry}"
        );
        let stored: String =
            sqlx::query_scalar("SELECT last_name FROM roster.members WHERE id = $1")
                .bind(change["id"].as_i64().unwrap())
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert_eq!(stored, "Lovelace");
    }

    #[tokio::test]
    async fn deactivate_a_member() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["active"] = json!(false);
        let (status, _) = instance.change(&change).await;
        assert_eq!(status, StatusCode::OK);
        let (_, list) = instance.send("GET", "/api/members", &Value::Null).await;
        assert!(
            list.as_array()
                .unwrap()
                .iter()
                .any(|member| member["id"] == change["id"] && member["active"] == false)
        );
        assert!(
            !instance
                .active_mail_addresses()
                .await
                .contains(&"Ada@Example.org".to_owned())
        );
    }

    #[tokio::test]
    async fn list_is_sorted_by_last_name() {
        let instance = instance().await;
        for (first, last, mail) in [
            ("Clara", "schumann", "clara@example.org"),
            ("Johannes", "Brahms", "jb@example.org"),
        ] {
            instance
                .add(&json!({ "firstName": first, "lastName": last, "mail": mail, "language": "de" }))
                .await;
        }
        let (_, list) = instance.send("GET", "/api/members", &Value::Null).await;
        let names: Vec<&str> = list
            .as_array()
            .unwrap()
            .iter()
            .map(|member| member["lastName"].as_str().unwrap())
            .collect();
        assert_eq!(names, vec!["Brahms", "Organizer", "schumann"]);
    }

    #[tokio::test]
    async fn invalid_fields() {
        let instance = instance().await;
        let (status, body) = instance
            .send(
                "POST",
                "/api/members",
                &json!({ "firstName": " ", "lastName": "x".repeat(101), "mail": "no-address", "language": "fr" }),
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [
                { "field": "firstName", "code": "required" },
                { "field": "lastName", "code": "tooLong" },
                { "field": "mail", "code": "invalid" },
                { "field": "language", "code": "invalid" },
            ] })
        );
    }

    #[tokio::test]
    async fn control_characters_in_the_names() {
        let instance = instance().await;
        let mut anna = ada();
        anna["firstName"] = json!("An\u{0}na");
        let (status, body) = instance.send("POST", "/api/members", &anna).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "firstName", "code": "invalid" }] })
        );
        let mut stored = instance.add(&ada()).await;
        stored["lastName"] = json!("Mül\u{1b}ler");
        let (status, body) = instance.change(&stored).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "lastName", "code": "invalid" }] })
        );
        let (_, list) = instance.send("GET", "/api/members", &Value::Null).await;
        let last_names: Vec<&str> = list
            .as_array()
            .unwrap()
            .iter()
            .map(|member| member["lastName"].as_str().unwrap())
            .collect();
        assert_eq!(last_names, ["Lovelace", "Organizer"]);
    }

    #[tokio::test]
    async fn trimmed_line_break_in_a_name_is_allowed() {
        let instance = instance().await;
        let mut member = ada();
        member["lastName"] = json!("Müller\n");
        let added = instance.add(&member).await;
        assert_eq!(added["lastName"], "Müller");
    }

    #[tokio::test]
    async fn nul_in_the_mail_address() {
        let instance = instance().await;
        let mut member = ada();
        member["mail"] = json!("an\u{0}na@example.org");
        let (status, body) = instance.send("POST", "/api/members", &member).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "mail", "code": "invalid" }] })
        );
        assert_eq!(instance.active_mail_addresses().await.len(), 1);
    }

    #[tokio::test]
    async fn changed_address_with_an_invisible_character_keeps_the_old_one() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["mail"] = json!("ada@exam\u{200b}ple.org");
        let (status, body) = instance.change(&change).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "mail", "code": "invalid" }] })
        );
        assert!(
            instance
                .active_mail_addresses()
                .await
                .contains(&"Ada@Example.org".to_owned())
        );
    }

    #[tokio::test]
    async fn revoke_the_last_organizer() {
        let instance = instance().await;
        let (status, body) = instance.revoke(&json!(instance.root)).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "organizer", "code": "lastOrganizer" }] })
        );
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn deactivate_the_last_organizer() {
        let instance = instance().await;
        let mut only = instance.root().await;
        only["active"] = json!(false);
        let (status, body) = instance.change(&only).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "active", "code": "lastOrganizer" }] })
        );
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn revoke_one_of_two_organizers() {
        let instance = instance().await;
        let second = instance.organizer("clara").await;
        let (status, _) = instance.revoke(&second["id"]).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(instance.active_organizers().await, 1);
    }

    fn deactivated(member: &Value) -> Value {
        let mut change = member.clone();
        change["active"] = json!(false);
        change
    }

    fn assert_last_organizer((status, body): (StatusCode, Value), field: &str) {
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": field, "code": "lastOrganizer" }] })
        );
    }

    #[tokio::test]
    async fn two_concurrent_revocations_leave_one_organizer() {
        let instance = instance().await;
        let second = instance.organizer("clara").await;
        let mut transaction = instance.pool.begin().await.unwrap();
        let locked: Vec<i64> = sqlx::query_scalar(
            "SELECT member_id FROM access.organizers ORDER BY member_id FOR UPDATE",
        )
        .fetch_all(&mut *transaction)
        .await
        .unwrap();
        assert_eq!(locked.len(), 2);
        let other = instance.start(
            "DELETE",
            format!("/api/organizers/{}", second["id"]),
            Value::Null,
        );
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("DELETE FROM access.organizers WHERE member_id = $1")
            .bind(instance.root)
            .execute(&mut *transaction)
            .await
            .unwrap();
        transaction.commit().await.unwrap();

        assert_last_organizer(other.await.unwrap(), "organizer");
        assert_eq!(instance.active_organizers().await, 1);
    }

    fn details(member: &Value) -> MemberDetails {
        let text = |field: &str| member[field].as_str().unwrap().to_owned();
        let input = MemberInput {
            first_name: text("firstName"),
            last_name: text("lastName"),
            mail: text("mail"),
            language: text("language"),
        };
        member_details(&input, member["sectionId"].as_i64(), None, &Catalogs).unwrap()
    }

    async fn deactivate_through_roster(
        connection: &mut sqlx::PgConnection,
        member: &Value,
    ) -> MemberOutcome<MemberView> {
        change_member_in(
            &Tables,
            &Receivers::new(api::testing::settings()),
            &Catalogs,
            connection,
            &proof(),
            MemberId(member["id"].as_i64().unwrap()),
            details(member),
            false,
            None,
        )
        .await
    }

    #[tokio::test]
    async fn a_member_stored_under_older_rules_can_still_be_changed_and_deleted() {
        let instance = instance().await;
        let id: i64 = sqlx::query_scalar("INSERT INTO roster.members (first_name, last_name, mail, language) VALUES (E'Ad\\u0007a', 'Lovelace', 'ada', 'en') RETURNING id")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        let mut member = ada();
        member["id"] = json!(id);
        member["active"] = json!(true);
        member["sectionId"] = Value::Null;
        let (status, _) = instance.change(&member).await;
        assert_eq!(status, StatusCode::OK);
        let (status, _) = instance
            .send("DELETE", &format!("/api/members/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
    }

    #[tokio::test]
    async fn two_concurrent_deactivations_leave_one_organizer() {
        let instance = instance().await;
        let first = instance.root().await;
        let second = instance.organizer("clara").await;
        let mut transaction = instance.pool.begin().await.unwrap();
        deactivate_through_roster(&mut transaction, &first)
            .await
            .unwrap()
            .unwrap();
        let other = instance.start_change(&deactivated(&second));
        until_requests_wait(&instance.pool, 1).await;
        transaction.commit().await.unwrap();

        assert_last_organizer(other.await.unwrap(), "active");
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn deactivating_another_organizer_takes_the_role_away() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await;
        let mut connection = instance.pool.acquire().await.unwrap();
        let deactivated = deactivate_through_roster(&mut connection, &clara)
            .await
            .unwrap()
            .unwrap();
        assert!(!deactivated.active);
        let roles: Vec<i64> = sqlx::query_scalar("SELECT member_id FROM access.organizers")
            .fetch_all(&instance.pool)
            .await
            .unwrap();
        assert_eq!(roles, vec![instance.root]);
    }

    #[tokio::test]
    async fn refused_removal_of_the_last_organizer_changes_nothing() {
        let instance = instance().await;
        let mut only = instance.root().await;
        only["firstName"] = json!("Renamed");
        only["active"] = json!(false);
        let (status, _) = instance.change(&only).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        let (status, _) = instance
            .send(
                "DELETE",
                &format!("/api/members/{}", instance.root),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        let root = instance.root().await;
        assert_eq!(
            (&root["firstName"], &root["active"]),
            (&json!("Root"), &json!(true))
        );
        assert_eq!(instance.organizers().await, json!([instance.root]));
        assert_eq!(
            count(&instance.pool, "access.sessions", instance.root).await,
            1
        );
    }

    #[tokio::test]
    async fn deletion_lets_a_writer_of_an_invitation_reference_an_organizer() {
        let instance = instance().await;
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let organizer = instance.organizer("clara").await;
        let organizer_id = organizer["id"].as_i64().unwrap();
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        let mut writer = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(gathering)
            .execute(&mut *writer)
            .await
            .unwrap();
        let invite = "INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, false)";
        sqlx::query(invite)
            .bind(gathering)
            .bind(id)
            .execute(&mut *writer)
            .await
            .unwrap();
        let deleting = instance.start_deletion(id);
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query(invite)
            .bind(gathering)
            .bind(organizer_id)
            .execute(&mut *writer)
            .await
            .expect("the writer must reference the organizer while the deletion waits");
        writer.commit().await.unwrap();
        assert_eq!(deleting.await.unwrap().0, StatusCode::NO_CONTENT);
        let invited: Vec<i64> = sqlx::query_scalar(
            "SELECT member_id FROM participation.invitations WHERE gathering_id = $1",
        )
        .bind(gathering)
        .fetch_all(&instance.pool)
        .await
        .unwrap();
        assert_eq!(invited, vec![organizer_id]);
    }

    async fn project(pool: &PgPool) -> i64 {
        sqlx::query_scalar("INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id")
            .fetch_one(pool)
            .await
            .unwrap()
    }

    /// An open transaction that holds the project and has put the members in its line-up, so it holds a key-share lock on each of them.
    async fn writer_of_line_up(
        pool: &PgPool,
        project: i64,
        members: &[i64],
    ) -> sqlx::Transaction<'static, sqlx::Postgres> {
        let mut writer = pool.begin().await.unwrap();
        change_line_up_within(&mut writer, project, members, &[]).await;
        writer
    }

    /// A member of the line-up of a project with one upcoming gathering at which the member has no invitation yet, as after an activation that placed nothing.
    async fn member_missing_from_a_gathering(instance: &Instance) -> (Value, i64) {
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let project = project(&instance.pool).await;
        let gathering = invitations::testing::gathering(&instance.pool, "Probe", 3, 4).await;
        sqlx::query(
            "INSERT INTO planning.gathering_projects (gathering_id, project_id) VALUES ($1, $2)",
        )
        .bind(gathering)
        .bind(project)
        .execute(&instance.pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO participation.line_ups (project_id, member_id) VALUES ($1, $2)")
            .bind(project)
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        (member, gathering)
    }

    async fn invited(instance: &Instance, gathering: i64) -> i64 {
        sqlx::query_scalar("SELECT count(*) FROM participation.invitations WHERE gathering_id = $1")
            .bind(gathering)
            .fetch_one(&instance.pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn activation_after_a_concurrent_deactivation_places_the_member() {
        let instance = instance().await;
        let (member, gathering) = member_missing_from_a_gathering(&instance).await;
        let id = member["id"].as_i64().unwrap();
        let mut deactivating = instance.pool.begin().await.unwrap();
        sqlx::query("UPDATE roster.members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&mut *deactivating)
            .await
            .unwrap();
        let activating = instance.start_change(&member);
        until_requests_wait(&instance.pool, 1).await;
        deactivating.commit().await.unwrap();
        assert_eq!(activating.await.unwrap().0, StatusCode::OK);
        assert_eq!(invited(&instance, gathering).await, 1);
    }

    #[tokio::test]
    async fn activating_a_member_leaves_the_organizers_unlocked() {
        let instance = instance().await;
        let (mut member, gathering) = member_missing_from_a_gathering(&instance).await;
        let id = member["id"].as_i64().unwrap();
        sqlx::query("UPDATE roster.members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        let mut holding = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT member_id FROM access.organizers FOR UPDATE")
            .execute(&mut *holding)
            .await
            .unwrap();
        member["active"] = json!(true);
        let outcome =
            tokio::time::timeout(std::time::Duration::from_secs(5), instance.change(&member))
                .await
                .expect("the activation must not wait for the rows of the organizers");
        assert_eq!(outcome.0, StatusCode::OK);
        holding.rollback().await.unwrap();
        assert_eq!(invited(&instance, gathering).await, 1);
    }

    #[tokio::test]
    async fn activation_lets_a_writer_of_the_gathering_reference_the_member() {
        let instance = instance().await;
        let (mut member, gathering) = member_missing_from_a_gathering(&instance).await;
        let id = member["id"].as_i64().unwrap();
        sqlx::query("UPDATE roster.members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        let mut writer = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.gatherings WHERE id = $1 FOR UPDATE")
            .bind(gathering)
            .execute(&mut *writer)
            .await
            .unwrap();
        member["active"] = json!(true);
        let activating = instance.start_change(&member);
        until_requests_wait(&instance.pool, 1).await;
        sqlx::query("INSERT INTO access.sign_in_links (member_id, secret_hash, created_at, expires_at) VALUES ($1, '\\x03', now(), now())")
            .bind(id)
            .execute(&mut *writer)
            .await
            .expect("the writer must reference the member while the activation waits");
        writer.commit().await.unwrap();
        assert_eq!(activating.await.unwrap().0, StatusCode::OK);
        assert_eq!(invited(&instance, gathering).await, 1);
    }

    #[tokio::test]
    async fn deactivation_after_a_concurrent_promotion_keeps_the_last_organizer() {
        let instance = instance().await;
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let mut promoting = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT id FROM roster.members WHERE id = $1 FOR NO KEY UPDATE")
            .bind(id)
            .execute(&mut *promoting)
            .await
            .unwrap();
        sqlx::query("INSERT INTO access.organizers (member_id) VALUES ($1)")
            .bind(id)
            .execute(&mut *promoting)
            .await
            .unwrap();
        sqlx::query("DELETE FROM access.organizers WHERE member_id = $1")
            .bind(instance.root)
            .execute(&mut *promoting)
            .await
            .unwrap();
        let deactivating = instance.start_change(&deactivated(&member));
        until_requests_wait(&instance.pool, 1).await;
        promoting.commit().await.unwrap();
        assert_last_organizer(deactivating.await.unwrap(), "active");
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn deletion_lets_a_writer_of_a_line_up_reference_an_organizer() {
        let instance = instance().await;
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let organizer = instance.organizer("clara").await;
        let organizer_id = organizer["id"].as_i64().unwrap();
        let project = project(&instance.pool).await;
        let mut writer = writer_of_line_up(&instance.pool, project, &[id]).await;
        let deleting = instance.start_deletion(id);
        until_requests_wait(&instance.pool, 1).await;
        change_line_up_within(&mut writer, project, &[organizer_id], &[]).await;
        writer.commit().await.unwrap();
        assert_eq!(deleting.await.unwrap().0, StatusCode::NO_CONTENT);
        let line_up: Vec<i64> = sqlx::query_scalar(
            "SELECT member_id FROM participation.line_ups WHERE project_id = $1",
        )
        .bind(project)
        .fetch_all(&instance.pool)
        .await
        .unwrap();
        assert_eq!(line_up, vec![organizer_id]);
        assert_eq!(count(&instance.pool, "participation.line_ups", id).await, 0);
        let remaining: i64 =
            sqlx::query_scalar("SELECT count(*) FROM roster.members WHERE id = $1")
                .bind(id)
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert_eq!(remaining, 0);
    }

    #[tokio::test]
    async fn deleting_an_organizer_lets_a_writer_of_a_line_up_reference_another_organizer() {
        let instance = instance().await;
        let organizer = instance.organizer("clara").await;
        let id = organizer["id"].as_i64().unwrap();
        let project = project(&instance.pool).await;
        let mut writer = writer_of_line_up(&instance.pool, project, &[id]).await;
        let deleting = instance.start_deletion(id);
        until_requests_wait(&instance.pool, 1).await;
        change_line_up_within(&mut writer, project, &[instance.root], &[]).await;
        writer.commit().await.unwrap();
        assert_eq!(deleting.await.unwrap().0, StatusCode::NO_CONTENT);
        let line_up: Vec<i64> = sqlx::query_scalar(
            "SELECT member_id FROM participation.line_ups WHERE project_id = $1",
        )
        .bind(project)
        .fetch_all(&instance.pool)
        .await
        .unwrap();
        assert_eq!(line_up, vec![instance.root]);
        assert_eq!(instance.active_organizers().await, 1);
    }

    #[tokio::test]
    async fn removing_an_organizer_ignores_key_share_locks_on_the_organizers() {
        for case in ["revocation", "deactivation"] {
            let instance = instance().await;
            let second = instance.organizer("clara").await;
            let second_id = second["id"].as_i64().unwrap();
            let project = project(&instance.pool).await;
            let writer =
                writer_of_line_up(&instance.pool, project, &[second_id, instance.root]).await;
            let removal = async {
                if case == "revocation" {
                    instance.revoke(&second["id"]).await
                } else {
                    instance.change(&deactivated(&second)).await
                }
            };
            let (status, body) = tokio::time::timeout(std::time::Duration::from_secs(5), removal)
                .await
                .unwrap_or_else(|_| {
                    panic!("the {case} waits for a writer that references the organizers")
                });
            assert!(status.is_success(), "{case}: {body}");
            writer.commit().await.unwrap();
            assert_eq!(instance.active_organizers().await, 1, "{case}");
            let line_up: Vec<i64> = sqlx::query_scalar(
                "SELECT member_id FROM participation.line_ups WHERE project_id = $1 ORDER BY member_id",
            )
            .bind(project)
            .fetch_all(&instance.pool)
            .await
            .unwrap();
            assert_eq!(line_up, vec![instance.root, second_id], "{case}");
        }
    }

    async fn standing_at(instance: &Instance, gathering: i64) -> (Option<String>, bool, bool) {
        sqlx::query_as("SELECT taken_out, notified, secret_hash IS NOT NULL FROM participation.invitations WHERE gathering_id = $1")
            .bind(gathering)
            .fetch_one(&instance.pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn reactivation_brings_back_only_gatherings_left_with_the_line_up() {
        let instance = instance().await;
        let member = instance.add(&ada()).await;
        let id = member["id"].as_i64().unwrap();
        let project = project(&instance.pool).await;
        let taken_off = invitations::testing::gathering(&instance.pool, "Stimmprobe", 3, 4).await;
        let left = invitations::testing::gathering(&instance.pool, "Probe", 5, 6).await;
        let answered = invitations::testing::gathering(&instance.pool, "Konzert", 7, 8).await;
        sqlx::query("INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT unnest($1::bigint[]), $2")
            .bind([taken_off, left, answered])
            .bind(project)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO participation.line_ups (project_id, member_id) VALUES ($1, $2)")
            .bind(project)
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, notified, secret_hash, taken_out) VALUES ($1, $4, true, '\\x01', 'gathering'), ($2, $4, true, '\\x02', 'line_up'), ($3, $4, true, '\\x03', NULL)")
            .bind(taken_off)
            .bind(left)
            .bind(answered)
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, changed_by) SELECT id, 'accepted', 'member' FROM participation.invitations WHERE gathering_id = $1")
            .bind(answered)
            .execute(&instance.pool)
            .await
            .unwrap();
        sqlx::query("UPDATE roster.members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        let (status, _) = instance.change(&member).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(
            standing_at(&instance, taken_off).await,
            (Some("gathering".to_owned()), true, true)
        );
        assert_eq!(standing_at(&instance, left).await, (None, false, false));
        assert_eq!(standing_at(&instance, answered).await, (None, true, true));
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.responses")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        assert_eq!(responses, 1);
    }

    #[tokio::test]
    async fn activation_waits_for_a_gathering_that_joins_the_project() {
        let instance = instance().await;
        let (mut member, _) = member_missing_from_a_gathering(&instance).await;
        let id = member["id"].as_i64().unwrap();
        sqlx::query("UPDATE roster.members SET active = false WHERE id = $1")
            .bind(id)
            .execute(&instance.pool)
            .await
            .unwrap();
        let mut joining = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM planning.projects FOR SHARE")
            .execute(&mut *joining)
            .await
            .unwrap();
        let joined: i64 = sqlx::query_scalar("INSERT INTO planning.gatherings (title, places, first_day, last_day) VALUES ('Konzert', ARRAY['Wernigerode'], $1, $1) RETURNING id")
            .bind(api::testing::day(6))
            .fetch_one(&mut *joining)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO planning.gathering_projects (gathering_id, project_id) SELECT $1, id FROM planning.projects",
        )
        .bind(joined)
        .execute(&mut *joining)
        .await
        .unwrap();
        member["active"] = json!(true);
        let activating = instance.start_change(&member);
        until_requests_wait(&instance.pool, 1).await;
        joining.commit().await.unwrap();
        assert_eq!(activating.await.unwrap().0, StatusCode::OK);
        assert_eq!(invited(&instance, joined).await, 1);
    }

    #[tokio::test]
    async fn role_only_for_active_members() {
        let instance = instance().await;
        let mut change = instance.add(&ada()).await;
        change["active"] = json!(false);
        instance.change(&change).await;
        let (status, body) = instance.grant(&change["id"]).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "organizer", "code": "invalid" }] })
        );
        assert_eq!(instance.organizers().await, json!([instance.root]));
    }

    #[tokio::test]
    async fn an_unknown_member_gets_no_role() {
        let instance = instance().await;
        let (status, _) = instance.grant(&json!(999)).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn a_grant_and_a_revocation_are_safe_to_repeat() {
        let instance = instance().await;
        let ada = instance.add(&ada()).await["id"].clone();
        for _ in 0..2 {
            assert_eq!(instance.grant(&ada).await.0, StatusCode::NO_CONTENT);
            assert_eq!(instance.organizers().await, json!([instance.root, ada]));
        }
        for _ in 0..2 {
            assert_eq!(instance.revoke(&ada).await.0, StatusCode::NO_CONTENT);
            assert_eq!(instance.organizers().await, json!([instance.root]));
        }
    }

    #[tokio::test]
    async fn concurrent_grant_and_deactivation_leave_no_inactive_organizer() {
        let instance = instance().await;
        let ada = instance.add(&ada()).await;
        let mut deactivating = instance.pool.begin().await.unwrap();
        deactivate_through_roster(&mut deactivating, &ada)
            .await
            .unwrap()
            .unwrap();
        let granting = instance.start("PUT", format!("/api/organizers/{}", ada["id"]), Value::Null);
        until_requests_wait(&instance.pool, 1).await;
        deactivating.commit().await.unwrap();
        let (status, body) = granting.await.unwrap();
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY, "{body}");
        assert_eq!(instance.organizers().await, json!([instance.root]));
    }

    async fn role_holders(instance: &Instance) -> Vec<i64> {
        sqlx::query_scalar("SELECT member_id FROM access.organizers ORDER BY member_id")
            .fetch_all(&instance.pool)
            .await
            .unwrap()
    }

    async fn revocation_in_progress(
        instance: &Instance,
        organizer: i64,
    ) -> sqlx::Transaction<'static, sqlx::Postgres> {
        let mut revoking = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT member_id FROM access.organizers ORDER BY member_id FOR UPDATE")
            .execute(&mut *revoking)
            .await
            .unwrap();
        for statement in [
            "DELETE FROM access.organizers WHERE member_id = $1",
            "DELETE FROM access.sessions WHERE member_id = $1",
        ] {
            sqlx::query(statement)
                .bind(organizer)
                .execute(&mut *revoking)
                .await
                .unwrap();
        }
        revoking
    }

    fn start_grant(instance: &Instance, member: i64) -> JoinHandle<(StatusCode, Value)> {
        instance.start("PUT", format!("/api/organizers/{member}"), Value::Null)
    }

    async fn until_grant_waits(
        instance: &Instance,
        granting: &mut JoinHandle<(StatusCode, Value)>,
    ) {
        let ended = tokio::select! {
            ended = granting => Some(ended.unwrap()),
            () = until_requests_wait(&instance.pool, 1) => None,
        };
        assert_eq!(ended, None, "the grant ended without waiting for a lock");
    }

    #[tokio::test]
    async fn a_grant_while_its_organizer_loses_the_role_counts_only_if_the_revocation_fails() {
        for (revoked, expected) in [
            (true, StatusCode::UNAUTHORIZED),
            (false, StatusCode::NO_CONTENT),
        ] {
            let instance = instance().await;
            let clara = instance.organizer("clara").await["id"].as_i64().unwrap();
            let ada = instance.add(&ada()).await["id"].as_i64().unwrap();
            let revoking = revocation_in_progress(&instance, instance.root).await;
            let mut granting = start_grant(&instance, ada);
            until_grant_waits(&instance, &mut granting).await;
            let holders = if revoked {
                revoking.commit().await.unwrap();
                vec![clara]
            } else {
                revoking.rollback().await.unwrap();
                vec![instance.root, clara, ada]
            };
            let (status, body) = granting.await.unwrap();
            assert_eq!(status, expected, "revoked: {revoked}, {body}");
            assert_eq!(role_holders(&instance).await, holders, "revoked: {revoked}");
        }
    }

    #[tokio::test]
    async fn a_grant_during_the_revocation_of_another_organizer_succeeds() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await["id"].as_i64().unwrap();
        let ada = instance.add(&ada()).await["id"].as_i64().unwrap();
        let revoking = revocation_in_progress(&instance, clara).await;
        let mut granting = start_grant(&instance, ada);
        until_grant_waits(&instance, &mut granting).await;
        revoking.commit().await.unwrap();
        let (status, body) = granting.await.unwrap();
        assert_eq!(status, StatusCode::NO_CONTENT, "{body}");
        assert_eq!(role_holders(&instance).await, [instance.root, ada]);
    }

    #[tokio::test]
    async fn an_organizer_who_is_deactivated_or_deleted_meanwhile_grants_no_role() {
        for loss in ["deactivation", "deletion"] {
            for to_themselves in [true, false] {
                let case = format!("{loss}, to themselves: {to_themselves}");
                let instance = instance().await;
                let clara = instance.organizer("clara").await["id"].as_i64().unwrap();
                let ada = instance.add(&ada()).await["id"].as_i64().unwrap();
                let root = instance.root().await;
                let mut losing = instance.pool.begin().await.unwrap();
                if loss == "deactivation" {
                    deactivate_through_roster(&mut losing, &root)
                        .await
                        .unwrap()
                        .unwrap();
                } else {
                    delete_member_in(
                        &Tables,
                        &Receivers::new(api::testing::settings()),
                        &mut *losing,
                        &proof(),
                        MemberId(instance.root),
                    )
                    .await
                    .unwrap()
                    .unwrap();
                }
                let member = if to_themselves { instance.root } else { ada };
                let mut granting = start_grant(&instance, member);
                until_grant_waits(&instance, &mut granting).await;
                losing.commit().await.unwrap();
                let (status, body) = granting.await.unwrap();
                assert_eq!(status, StatusCode::UNAUTHORIZED, "{case}: {body}");
                assert_eq!(role_holders(&instance).await, [clara], "{case}");
            }
        }
    }

    #[tokio::test]
    async fn a_repeated_grant_and_a_deactivation_of_its_member_end_without_a_deadlock() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await;
        let id = clara["id"].as_i64().unwrap();
        let mut holding = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM access.organizers WHERE member_id = $1 FOR UPDATE")
            .bind(instance.root)
            .execute(&mut *holding)
            .await
            .unwrap();
        let mut granting = start_grant(&instance, id);
        until_grant_waits(&instance, &mut granting).await;
        let deactivating = instance.start_change(&deactivated(&clara));
        until_requests_wait(&instance.pool, 2).await;
        holding.rollback().await.unwrap();
        let (status, body) = granting.await.unwrap();
        assert_eq!(status, StatusCode::NO_CONTENT, "{body}");
        let (status, body) = deactivating.await.unwrap();
        assert_eq!(status, StatusCode::OK, "{body}");
        assert_eq!(body["active"], false);
        assert_eq!(role_holders(&instance).await, [instance.root]);
    }

    #[tokio::test]
    async fn a_link_requested_during_a_revocation_does_not_survive_it() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await;
        let id = clara["id"].as_i64().unwrap();
        let mut revoking = instance.pool.begin().await.unwrap();
        sqlx::query("DELETE FROM access.organizers WHERE member_id = $1")
            .bind(id)
            .execute(&mut *revoking)
            .await
            .unwrap();
        let requesting = tokio::spawn(send(
            instance.pool.clone(),
            String::new(),
            "POST",
            "/api/sign-in-requests".to_owned(),
            json!({ "mail": "clara@example.org" }),
        ));
        until_requests_wait(&instance.pool, 1).await;
        revoking.commit().await.unwrap();
        let (status, _) = requesting.await.unwrap();
        assert_eq!(status, StatusCode::ACCEPTED);
        let links: i64 =
            sqlx::query_scalar("SELECT count(*) FROM access.sign_in_links WHERE member_id = $1")
                .bind(id)
                .fetch_one(&instance.pool)
                .await
                .unwrap();
        assert_eq!(links, 0);
    }

    #[tokio::test]
    async fn a_malformed_id_without_a_session_answers_like_every_request_without_one() {
        let instance = instance().await;
        for method in ["PUT", "DELETE"] {
            let ((status, _), records) = crate::test_logs::logged_while(send(
                instance.pool.clone(),
                String::new(),
                method,
                "/api/organizers/abc".to_owned(),
                Value::Null,
            ))
            .await;
            assert_eq!(status, StatusCode::UNAUTHORIZED, "{method}");
            assert_eq!(records.len(), 1, "{method} {records:?}");
        }
    }

    #[tokio::test]
    async fn a_role_that_returns_brings_neither_session_nor_link_back() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await;
        let id = clara["id"].as_i64().unwrap();
        let cookie = crate::access::testing::session_cookie(&instance.pool, id).await;
        let old_link = request_link(&instance.pool, "clara@example.org").await;
        assert_eq!(session_of(&instance.pool, &cookie).await, StatusCode::OK);

        assert_eq!(
            instance.revoke(&clara["id"]).await.0,
            StatusCode::NO_CONTENT
        );
        assert_eq!(
            session_of(&instance.pool, &cookie).await,
            StatusCode::UNAUTHORIZED
        );
        assert_eq!(instance.grant(&clara["id"]).await.0, StatusCode::NO_CONTENT);

        assert_eq!(
            session_of(&instance.pool, &cookie).await,
            StatusCode::UNAUTHORIZED
        );
        assert_eq!(
            redeem(&instance.pool, &old_link).await,
            StatusCode::UNAUTHORIZED
        );
        let new_link = request_link(&instance.pool, "clara@example.org").await;
        assert_eq!(redeem(&instance.pool, &new_link).await, StatusCode::CREATED);
    }

    #[tokio::test]
    async fn a_grant_is_logged_once_and_its_check_of_the_session_not_at_all() {
        let instance = instance().await;
        let ada = instance.add(&ada()).await;
        let ((status, _), records) =
            crate::test_logs::logged_while(instance.grant(&ada["id"])).await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(records[0]["fields"]["use_case"], "grant the organizer role");
        assert_eq!(records[0]["fields"]["status"], 204);
    }

    #[tokio::test]
    async fn a_revocation_that_fails_in_the_database_keeps_role_and_session() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await;
        let id = clara["id"].as_i64().unwrap();
        crate::access::testing::session_cookie(&instance.pool, id).await;
        sqlx::raw_sql("CREATE FUNCTION refuse_deletion() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'clara stays'; END $$; CREATE TRIGGER refuse_deletion BEFORE DELETE ON access.sessions FOR EACH ROW EXECUTE FUNCTION refuse_deletion();")
            .execute(&instance.pool)
            .await
            .unwrap();
        let request = Request::delete(format!("/api/organizers/{id}"))
            .header(header::COOKIE, &instance.cookie)
            .body(Body::empty())
            .unwrap();
        let (response, records) = crate::test_logs::logged_while(
            api::router(api::testing::state(instance.pool.clone())).oneshot(request),
        )
        .await;
        let response = response.unwrap();
        assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        assert_eq!(records.len(), 1, "{records:?}");
        assert_eq!(
            records[0]["fields"]["use_case"],
            "revoke the organizer role"
        );
        assert_eq!(
            records[0]["fields"]["error_id"],
            serde_json::from_slice::<Value>(&body).unwrap()
        );
        assert!(!records[0].to_string().contains("clara"), "{records:?}");
        assert_eq!(instance.organizers().await, json!([instance.root, id]));
        assert_eq!(count(&instance.pool, "access.sessions", id).await, 1);
    }

    #[tokio::test]
    async fn delete_the_last_organizer() {
        let instance = instance().await;
        let (status, body) = instance
            .send(
                "DELETE",
                &format!("/api/members/{}", instance.root),
                &Value::Null,
            )
            .await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(
            body,
            json!({ "errors": [{ "field": "member", "code": "lastOrganizer" }] })
        );
        assert_eq!(instance.active_organizers().await, 1);
    }

    async fn count(pool: &PgPool, table: &str, member_id: i64) -> i64 {
        sqlx::query_scalar(sqlx::AssertSqlSafe(format!(
            "SELECT count(*) FROM {table} WHERE member_id = $1"
        )))
        .bind(member_id)
        .fetch_one(pool)
        .await
        .unwrap()
    }

    /// Covers the scenarios "Delete a member" and "Member deleted while a mail waits". Each table that references a member adds its rows here.
    #[tokio::test]
    async fn delete_a_member_with_everything_that_belongs_to_it() {
        let instance = instance().await;
        let clara = instance.organizer("clara").await;
        let id = clara["id"].as_i64().unwrap();
        let pool = &instance.pool;
        sqlx::query("INSERT INTO delivery.messages (recipient, member_id, subject, text_body, html_body) VALUES ('clara@example.org', $1, 's', 't', 'h')")
            .bind(id)
            .execute(pool)
            .await
            .unwrap();
        crate::access::testing::session_cookie(pool, id).await;
        sqlx::query("INSERT INTO access.sign_in_links (member_id, secret_hash, created_at, expires_at) VALUES ($1, '\\x01', now(), now())")
            .bind(id)
            .execute(pool)
            .await
            .unwrap();

        let gathering = invitations::testing::gathering(pool, "Rehearsal weekend", 10, 12).await;
        sqlx::query("INSERT INTO participation.invitations (gathering_id, member_id, secret_hash, notified) VALUES ($1, $2, '\\x02', true)")
            .bind(gathering)
            .bind(id)
            .execute(pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO participation.responses (invitation_id, status, beds, changed_by) SELECT id, 'accepted', 'none', 'member' FROM participation.invitations WHERE member_id = $1")
            .bind(id)
            .execute(pool)
            .await
            .unwrap();
        for statement in [
            "INSERT INTO delivery.messages (member_id, sent_at) VALUES ($1, now())",
            "INSERT INTO delivery.messages (member_id, failed_at) VALUES ($1, now())",
        ] {
            sqlx::query(statement).bind(id).execute(pool).await.unwrap();
        }
        let project = project(pool).await;
        for statement in [
            "INSERT INTO participation.line_ups (project_id, member_id) VALUES ($2, $1)",
            "INSERT INTO participation.project_links (project_id, member_id, asked) VALUES ($2, $1, true)",
        ] {
            sqlx::query(statement)
                .bind(id)
                .bind(project)
                .execute(pool)
                .await
                .unwrap();
        }

        let (status, _) = instance
            .send("DELETE", &format!("/api/members/{id}"), &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NO_CONTENT);
        let (_, list) = instance.send("GET", "/api/members", &Value::Null).await;
        assert!(
            list.as_array()
                .unwrap()
                .iter()
                .all(|member| member["id"] != id)
        );
        for table in [
            "delivery.messages",
            "access.sessions",
            "access.sign_in_links",
            "participation.invitations",
            "participation.line_ups",
            "participation.project_links",
            "access.organizers",
        ] {
            assert_eq!(count(pool, table, id).await, 0, "{table}");
        }
        let responses: i64 = sqlx::query_scalar("SELECT count(*) FROM participation.responses")
            .fetch_one(pool)
            .await
            .unwrap();
        assert_eq!(responses, 0);
    }

    async fn section(pool: &PgPool, name: &str) -> i64 {
        sqlx::query_scalar("INSERT INTO roster.sections (name, position) VALUES ($1, (SELECT count(*) FROM roster.sections)) RETURNING id")
            .bind(name)
            .fetch_one(pool)
            .await
            .unwrap()
    }

    #[tokio::test]
    async fn new_member_has_no_section() {
        let instance = instance().await;
        let added = instance.add(&ada()).await;
        assert_eq!(added["sectionId"], Value::Null);
        assert_eq!(instance.root().await["sectionId"], Value::Null);
    }

    #[tokio::test]
    async fn add_change_and_remove_a_section() {
        let instance = instance().await;
        let alto = section(&instance.pool, "Alto").await;
        let tenor = section(&instance.pool, "Tenor").await;
        let mut member = ada();
        member["sectionId"] = json!(alto);
        let mut change = instance.add(&member).await;
        assert_eq!(change["sectionId"], alto);
        change["sectionId"] = json!(tenor);
        let (status, stored) = instance.change(&change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(stored["sectionId"], tenor);
        change["sectionId"] = Value::Null;
        let (status, stored) = instance.change(&change).await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(stored["sectionId"], Value::Null);
    }

    #[tokio::test]
    async fn unknown_section() {
        let instance = instance().await;
        let unknown = json!({ "errors": [{ "field": "sectionId", "code": "invalid" }] });
        let mut member = ada();
        member["sectionId"] = json!(999);
        let (status, body) = instance.send("POST", "/api/members", &member).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, unknown);
        assert!(
            !instance
                .active_mail_addresses()
                .await
                .contains(&"Ada@Example.org".to_owned())
        );

        let alto = section(&instance.pool, "Alto").await;
        member["sectionId"] = json!(alto);
        let mut change = instance.add(&member).await;
        change["sectionId"] = json!(999);
        let (status, body) = instance.change(&change).await;
        assert_eq!(status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(body, unknown);
        assert_eq!(
            instance.send("GET", "/api/members", &Value::Null).await.1[0]["sectionId"],
            alto
        );
    }

    #[tokio::test]
    async fn delete_an_unknown_member() {
        let instance = instance().await;
        let (status, _) = instance
            .send("DELETE", "/api/members/999", &Value::Null)
            .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn change_an_unknown_member() {
        let instance = instance().await;
        let mut change = ada();
        change["active"] = json!(true);
        let (status, _) = instance.send("PUT", "/api/members/999", &change).await;
        assert_eq!(status, StatusCode::NOT_FOUND);
    }
}
