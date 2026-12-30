pub mod integration {
    use axum::body::Body;
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};
    use sqlx::{Postgres, Transaction};

    use crate::access::testing::{make_organizer, session_cookie};
    use crate::api::testing::day;
    use crate::database::testing::until_requests_wait;
    use crate::invitations::testing::gathering;
    use crate::participation::testing::{ask_within, invite_within};
    use crate::project_links::testing::{Answer, Instance, instance, no, yes};

    pub const DELIVERED: &str = "UPDATE delivery.messages SET sent_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL WHERE sent_at IS NULL AND failed_at IS NULL";
    pub const NEW_ADDRESS: &str = "new@example.org";

    #[derive(Debug, sqlx::FromRow)]
    pub struct Waiting {
        pub recipient: String,
        pub subject: String,
        text_body: String,
    }

    impl Waiting {
        pub fn secret(&self, page: &str) -> String {
            let marker = format!("/{page}#");
            let start = self.text_body.find(&marker).unwrap() + marker.len();
            self.text_body[start..start + 64].to_owned()
        }
    }

    impl Instance {
        pub async fn waiting(&self) -> Vec<Waiting> {
            sqlx::query_as("SELECT recipient, subject, text_body FROM delivery.messages WHERE sent_at IS NULL AND failed_at IS NULL ORDER BY id")
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }

        pub async fn deliver(&self) {
            sqlx::query(DELIVERED).execute(&self.pool).await.unwrap();
        }

        pub async fn only_waiting_mail(&self) -> Waiting {
            let mut waiting = self.waiting().await;
            assert_eq!(waiting.len(), 1, "{waiting:?}");
            waiting.remove(0)
        }

        pub async fn queue_invitation(&self, gathering: i64, member: i64) -> String {
            let path = format!("/api/gatherings/{gathering}/invitations");
            let invited = self
                .as_organizer("POST", &path, &json!({ "memberIds": [member] }))
                .await;
            assert_eq!(invited.status, StatusCode::CREATED, "{}", invited.text);
            self.only_waiting_mail().await.secret("invitation")
        }

        pub async fn mailed_invitation(&self, gathering: i64, member: i64) -> String {
            let secret = self.queue_invitation(gathering, member).await;
            self.deliver().await;
            secret
        }

        async fn mailed_project(&self, project: i64, member: i64) -> String {
            let invited = self.invite(project, &[member]).await;
            assert_eq!(invited.status, StatusCode::CREATED, "{}", invited.text);
            let secret = self.only_waiting_mail().await.secret("project");
            self.deliver().await;
            secret
        }

        async fn reminded(&self, project: i64, member: i64) -> String {
            let reminded = self
                .remind(project, &json!({ "memberIds": [member] }))
                .await;
            assert!(reminded.status.is_success(), "{}", reminded.text);
            let secret = self.only_waiting_mail().await.secret("project");
            self.deliver().await;
            secret
        }

        async fn requested_sign_in(&self, mail: &str) -> String {
            let path = "/api/sign-in-requests";
            let requested = self
                .as_organizer("POST", path, &json!({ "mail": mail }))
                .await;
            assert!(requested.status.is_success(), "{}", requested.text);
            self.only_waiting_mail().await.secret("sign-in")
        }

        pub async fn signs_in(&self, secret: &str) -> bool {
            self.with_secret("POST", "/api/sessions", secret, &Value::Null)
                .await
                .status
                == StatusCode::CREATED
        }

        async fn opens(&self, secret: &str) -> bool {
            let path = "/api/invitation";
            let answer = self.with_secret("GET", path, secret, &Value::Null).await;
            answer.status == StatusCode::OK
        }

        async fn opens_project(&self, secret: &str) -> bool {
            self.page(secret).await.status == StatusCode::OK
        }

        async fn stored(&self, member: i64) -> Value {
            let members = self.as_organizer("GET", "/api/members", &Value::Null).await;
            let mut members = members.json.as_array().unwrap().iter();
            members.find(|known| known["id"] == member).unwrap().clone()
        }

        pub async fn change(&self, member: i64, changes: Value) -> Answer {
            let mut form = self.stored(member).await;
            for (field, value) in changes.as_object().unwrap() {
                form[field] = value.clone();
            }
            self.as_organizer("PUT", &format!("/api/members/{member}"), &form)
                .await
        }

        async fn change_address(&self, member: i64, new_links: bool) {
            let changed = self
                .change(
                    member,
                    json!({ "mail": NEW_ADDRESS, "newLinks": new_links }),
                )
                .await;
            assert_eq!(changed.status, StatusCode::OK, "{}", changed.text);
            assert_eq!(self.stored(member).await["mail"], NEW_ADDRESS);
        }

        async fn change_without_decision(&self, member: i64) -> Answer {
            self.change(member, json!({ "mail": NEW_ADDRESS })).await
        }

        async fn assert_asks(&self, member: i64, count: usize) {
            let before = self.stored(member).await;
            let asked = self.change_without_decision(member).await;
            assert_eq!(asked.status, StatusCode::CONFLICT, "{}", asked.text);
            assert_eq!(asked.json, json!({ "count": count }));
            assert_eq!(self.stored(member).await, before);
        }

        async fn assert_saves_without_a_question(&self, member: i64) {
            let changed = self.change_without_decision(member).await;
            assert_eq!(changed.status, StatusCode::OK, "{}", changed.text);
        }

        pub async fn weekend(&self) -> i64 {
            gathering(&self.pool, "Rehearsal weekend", 10, 12).await
        }

        async fn end(&self, gathering: i64, days_ago: i32) {
            sqlx::query(
                "UPDATE planning.gatherings SET first_day = $2, last_day = $2 WHERE id = $1",
            )
            .bind(gathering)
            .bind(day(-days_ago))
            .execute(&self.pool)
            .await
            .unwrap();
        }

        pub async fn cancel(&self, gathering: i64) {
            let path = format!("/api/gatherings/{gathering}/cancellation");
            let cancelled = self.as_organizer("POST", &path, &Value::Null).await;
            assert!(cancelled.status.is_success(), "{}", cancelled.text);
        }

        async fn invitation(&self, gathering: i64, member: i64) -> i64 {
            sqlx::query_scalar("SELECT id FROM participation.invitations WHERE gathering_id = $1 AND member_id = $2")
                .bind(gathering)
                .bind(member)
                .fetch_one(&self.pool)
                .await
                .unwrap()
        }

        async fn revoke_invitation(&self, gathering: i64, member: i64) {
            let id = self.invitation(gathering, member).await;
            let path = format!("/api/invitations/{id}/revocation");
            let revoked = self.as_organizer("POST", &path, &Value::Null).await;
            assert!(revoked.status.is_success(), "{}", revoked.text);
        }

        pub async fn delivery(&self) -> Transaction<'static, Postgres> {
            let mut delivery = self.pool.begin().await.unwrap();
            sqlx::query("SELECT id FROM delivery.messages FOR UPDATE")
                .execute(&mut *delivery)
                .await
                .unwrap();
            delivery
        }

        async fn until_it_waits<T>(
            &self,
            waiting: i64,
            action: &mut (impl Future<Output = T> + Unpin),
        ) -> Option<T> {
            tokio::select! {
                ended = action => Some(ended),
                () = until_requests_wait(&self.pool, waiting) => None,
            }
        }

        async fn change_address_before_the_commit_of(
            &self,
            sender: Transaction<'static, Postgres>,
            member: i64,
        ) {
            let mut change = Box::pin(self.change_address(member, false));
            let ended = self.until_it_waits(1, &mut change).await;
            sender.commit().await.unwrap();
            if ended.is_none() {
                change.await;
            }
        }

        async fn change_address_during_the_end_of(&self, method: &str, path: &str) {
            let anna = self.member("Anna").await;
            let weekend = self.weekend().await;
            self.mailed_invitation(weekend, anna).await;
            let mut holder = self.pool.begin().await.unwrap();
            sqlx::query("SELECT id FROM planning.gatherings FOR UPDATE")
                .execute(&mut *holder)
                .await
                .unwrap();
            let path = path.replace("{id}", &weekend.to_string());
            let (ended, (), ()) = tokio::join!(
                self.as_organizer(method, &path, &Value::Null),
                async {
                    until_requests_wait(&self.pool, 1).await;
                    self.change_address(anna, false).await;
                },
                async {
                    until_requests_wait(&self.pool, 2).await;
                    holder.rollback().await.unwrap();
                }
            );
            assert!(ended.status.is_success(), "{}", ended.text);
            let mail = self.only_waiting_mail().await;
            assert!(mail.subject.starts_with("Abgesagt"), "{}", mail.subject);
            assert_eq!(mail.recipient, NEW_ADDRESS);
        }
    }

    #[tokio::test]
    async fn links_of_every_kind_stop_and_the_session_stays() {
        let instance = instance().await;
        let ada = make_organizer(&instance.pool, "ada@example.org", "Ada", "Tester", "de").await;
        let session = session_cookie(&instance.pool, ada).await;
        let used = instance.requested_sign_in("ada@example.org").await;
        assert!(instance.signs_in(&used).await);
        instance.deliver().await;
        let to_sign_in = instance.requested_sign_in("ada@example.org").await;
        instance.deliver().await;
        let weekend = instance.weekend().await;
        let to_gathering = instance.mailed_invitation(weekend, ada).await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let to_project = instance.mailed_project(project, ada).await;

        instance.assert_asks(ada, 3).await;
        assert!(instance.opens(&to_gathering).await);
        assert!(instance.opens_project(&to_project).await);

        instance.change_address(ada, true).await;
        assert!(!instance.opens(&to_gathering).await);
        assert!(!instance.opens_project(&to_project).await);
        assert!(!instance.signs_in(&to_sign_in).await);
        let waiting = instance.waiting().await;
        assert_eq!(waiting.len(), 2, "{waiting:?}");
        for mail in &waiting {
            assert_eq!(mail.recipient, NEW_ADDRESS);
            assert!(!mail.text_body.contains("/sign-in#"));
        }

        let request = Request::get("/api/session")
            .header(header::COOKIE, session)
            .body(Body::empty())
            .unwrap();
        assert_eq!(instance.request(request).await.status, StatusCode::OK);
        let used_links: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM access.sign_in_links WHERE used_at IS NOT NULL",
        )
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert_eq!(used_links, 1);
        instance.deliver().await;
        let requested = instance.requested_sign_in(NEW_ADDRESS).await;
        assert!(instance.signs_in(&requested).await);
    }

    #[tokio::test]
    async fn an_expired_sign_in_link_asks_nothing() {
        let instance = instance().await;
        let ada = make_organizer(&instance.pool, "ada@example.org", "Ada", "Tester", "de").await;
        instance.requested_sign_in("ada@example.org").await;
        sqlx::query("UPDATE access.sign_in_links SET expires_at = now() - interval '1 second'")
            .execute(&instance.pool)
            .await
            .unwrap();
        instance.assert_saves_without_a_question(ada).await;
    }

    #[tokio::test]
    async fn a_link_in_the_old_mailbox_stops_and_the_response_stays() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let ben = instance.member("Ben").await;
        let weekend = instance.weekend().await;
        let of_anna = instance.mailed_invitation(weekend, anna).await;
        let of_ben = instance.mailed_invitation(weekend, ben).await;
        instance.respond(&of_anna, &yes()).await;

        instance.change_address(anna, false).await;
        assert!(!instance.opens(&of_anna).await);
        let path = "/api/invitation/response";
        let response = instance.with_secret("PUT", path, &of_anna, &no("")).await;
        assert_eq!(response.status, StatusCode::NOT_FOUND);
        assert_eq!(
            instance.standing(weekend, anna).await,
            Some((true, false, Some("accepted".to_owned())))
        );
        assert!(instance.waiting().await.is_empty());
        assert!(instance.opens(&of_ben).await);
    }

    #[tokio::test]
    async fn a_new_link_opens_the_response_form_with_the_earlier_response() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        let old = instance.mailed_invitation(weekend, anna).await;
        instance.respond(&old, &yes()).await;

        instance.change_address(anna, true).await;
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        let new = mail.secret("invitation");
        let path = "/api/invitation";
        let page = instance.with_secret("GET", path, &new, &Value::Null).await;
        assert_eq!(page.status, StatusCode::OK);
        assert_eq!(page.json["response"]["status"], "accepted", "{}", page.text);
        assert!(!instance.opens(&old).await);
    }

    #[tokio::test]
    async fn the_number_counts_links_that_work_and_went_out() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let upcoming = instance.weekend().await;
        instance.mailed_invitation(upcoming, anna).await;
        let ended = instance.weekend().await;
        let to_ended = instance.mailed_invitation(ended, anna).await;
        instance.end(ended, 7).await;
        let revoked = instance.weekend().await;
        instance.mailed_invitation(revoked, anna).await;
        instance.revoke_invitation(revoked, anna).await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        instance.mailed_project(project, anna).await;

        instance.assert_asks(anna, 3).await;
        instance.change_address(anna, true).await;
        assert!(!instance.opens(&to_ended).await);
        assert_eq!(instance.waiting().await.len(), 2);
        assert_eq!(
            instance.standing(revoked, anna).await,
            Some((true, false, None))
        );
    }

    #[tokio::test]
    async fn a_link_that_no_mail_carried_stays_and_does_not_count() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let project = instance.project("Passion").await;
        let first = instance.gathering_in(project, 5, 6).await;
        instance.gathering_in(project, 7, 8).await;
        instance.gathering_in(project, 9, 10).await;
        let to_project = instance.mailed_project(project, anna).await;
        let without_mail = instance.invitation_link(first, anna).await;

        instance.assert_asks(anna, 1).await;
        instance.cancel(first).await;
        instance.deliver().await;
        instance.assert_asks(anna, 1).await;
        instance.change_address(anna, false).await;
        assert!(!instance.opens_project(&to_project).await);
        assert!(instance.opens(&without_mail).await);
    }

    #[tokio::test]
    async fn links_stop_without_a_new_mail_where_none_can_go_out() {
        for case in ["cancelled", "taken out", "inactive"] {
            let instance = instance().await;
            let anna = instance.member("Anna").await;
            let weekend = instance.weekend().await;
            let link = instance.mailed_invitation(weekend, anna).await;
            match case {
                "cancelled" => {
                    instance.cancel(weekend).await;
                    instance.deliver().await;
                }
                "taken out" => instance.take_out(weekend, anna).await,
                _ => {}
            }
            let form =
                json!({ "mail": NEW_ADDRESS, "active": case != "inactive", "newLinks": true });
            let changed = instance.change(anna, form).await;
            assert_eq!(changed.status, StatusCode::OK, "{case}: {}", changed.text);
            assert!(!instance.opens(&link).await, "{case}");
            assert!(instance.waiting().await.is_empty(), "{case}");
            assert_eq!(
                instance.standing(weekend, anna).await,
                Some((true, false, None)),
                "{case}"
            );
        }
    }

    #[tokio::test]
    async fn a_waiting_cancellation_keeps_no_link() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        let link = instance.mailed_invitation(weekend, anna).await;
        instance.cancel(weekend).await;
        instance.change_address(anna, true).await;
        assert!(!instance.opens(&link).await);
        assert_eq!(instance.only_waiting_mail().await.recipient, NEW_ADDRESS);
    }

    #[tokio::test]
    async fn a_mail_queued_while_the_cancellation_waited_counts_once_it_left() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        let link = instance.mailed_invitation(weekend, anna).await;
        let mut sender = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT id FROM planning.gatherings FOR UPDATE")
            .execute(&mut *sender)
            .await
            .unwrap();
        tokio::join!(instance.cancel(weekend), async {
            until_requests_wait(&instance.pool, 1).await;
            sqlx::query("UPDATE delivery.messages SET created_at = clock_timestamp()")
                .execute(&mut *sender)
                .await
                .unwrap();
            sender.commit().await.unwrap();
        });
        instance.assert_asks(anna, 1).await;
        instance.change_address(anna, false).await;
        assert!(!instance.opens(&link).await);
    }

    #[tokio::test]
    async fn a_first_invitation_queued_during_the_change_goes_to_the_new_address() {
        let instance = instance().await;
        let clara = instance.member("Clara").await;
        let weekend = instance.weekend().await;
        let mut sender = instance.pool.begin().await.unwrap();
        assert_eq!(invite_within(&mut sender, weekend, &[clara]).await, 1);
        instance
            .change_address_before_the_commit_of(sender, clara)
            .await;
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        assert!(instance.opens(&mail.secret("invitation")).await);
    }

    #[tokio::test]
    async fn a_first_mail_of_a_project_queued_during_the_change_goes_to_the_new_address() {
        let instance = instance().await;
        let mia = instance.member("Mia").await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 9, 10).await;
        let mut sender = instance.pool.begin().await.unwrap();
        assert_eq!(ask_within(&mut sender, project, &[mia]).await, 1);
        instance
            .change_address_before_the_commit_of(sender, mia)
            .await;
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        assert!(instance.opens_project(&mail.secret("project")).await);
    }

    #[tokio::test]
    async fn an_invitation_waits_for_a_change_that_is_being_saved() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        instance.queue_invitation(weekend, anna).await;
        let delivery = instance.delivery().await;
        let mut sender = instance.pool.begin().await.unwrap();
        let mut change = Box::pin(instance.change_address(anna, false));
        assert!(instance.until_it_waits(1, &mut change).await.is_none());
        let named = [anna];
        let mut queueing = Box::pin(invite_within(&mut sender, advent, &named));
        let queued = instance.until_it_waits(2, &mut queueing).await;
        delivery.rollback().await.unwrap();
        change.await;
        let queued = match queued {
            Some(queued) => queued,
            None => queueing.as_mut().await,
        };
        drop(queueing);
        sender.commit().await.unwrap();
        assert_eq!(queued, 1);
        let waiting = instance.waiting().await;
        let recipients: Vec<&str> = waiting.iter().map(|mail| mail.recipient.as_str()).collect();
        assert_eq!(recipients, [NEW_ADDRESS, NEW_ADDRESS]);
    }

    #[tokio::test]
    async fn two_mails_queued_one_after_the_other_during_the_change_go_to_the_new_address() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let mut first = instance.pool.begin().await.unwrap();
        assert_eq!(invite_within(&mut first, weekend, &[anna]).await, 1);
        let mut change = Box::pin(instance.change_address(anna, false));
        assert!(instance.until_it_waits(1, &mut change).await.is_none());
        let mut second = instance.pool.begin().await.unwrap();
        assert_eq!(invite_within(&mut second, advent, &[anna]).await, 1);
        first.commit().await.unwrap();
        assert!(instance.until_it_waits(1, &mut change).await.is_none());
        second.commit().await.unwrap();
        change.await;
        let waiting = instance.waiting().await;
        let recipients: Vec<&str> = waiting.iter().map(|mail| mail.recipient.as_str()).collect();
        assert_eq!(recipients, [NEW_ADDRESS, NEW_ADDRESS]);
    }

    #[tokio::test]
    async fn a_change_during_a_cancellation_ends_without_a_deadlock() {
        instance()
            .await
            .change_address_during_the_end_of("POST", "/api/gatherings/{id}/cancellation")
            .await;
    }

    #[tokio::test]
    async fn a_change_during_a_deletion_ends_without_a_deadlock() {
        instance()
            .await
            .change_address_during_the_end_of("DELETE", "/api/gatherings/{id}")
            .await;
    }

    #[tokio::test]
    async fn a_waiting_invitation_mail_keeps_its_link_and_asks_nothing() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        let link = instance.queue_invitation(weekend, anna).await;
        instance.assert_saves_without_a_question(anna).await;
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        assert_eq!(mail.secret("invitation"), link);
        assert!(instance.opens(&link).await);
    }

    #[tokio::test]
    async fn a_delivery_that_ends_while_the_change_waits_counts() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        instance.queue_invitation(weekend, anna).await;
        let mut delivery = instance.delivery().await;
        let (asked, ()) = tokio::join!(instance.change_without_decision(anna), async {
            until_requests_wait(&instance.pool, 1).await;
            sqlx::query(DELIVERED)
                .execute(&mut *delivery)
                .await
                .unwrap();
            delivery.commit().await.unwrap();
        });
        assert_eq!(asked.status, StatusCode::CONFLICT, "{}", asked.text);
        assert_eq!(asked.json, json!({ "count": 1 }));
    }

    #[tokio::test]
    async fn a_resend_during_the_change_ends_without_a_deadlock() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        instance.queue_invitation(weekend, anna).await;
        let invitation = instance.invitation(weekend, anna).await;
        let path = format!("/api/invitations/{invitation}/resend");
        let mut delivery = instance.delivery().await;
        let ((), resent, ()) = tokio::join!(
            instance.change_address(anna, true),
            async {
                until_requests_wait(&instance.pool, 1).await;
                instance.as_organizer("POST", &path, &Value::Null).await
            },
            async {
                until_requests_wait(&instance.pool, 2).await;
                sqlx::query(DELIVERED)
                    .execute(&mut *delivery)
                    .await
                    .unwrap();
                delivery.commit().await.unwrap();
            }
        );
        assert_eq!(resent.status, StatusCode::NO_CONTENT, "{}", resent.text);
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        assert!(instance.opens(&mail.secret("invitation")).await);
    }

    #[tokio::test]
    async fn a_link_that_went_out_after_the_question_stops_too() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let first = instance.weekend().await;
        let known = instance.mailed_invitation(first, anna).await;
        instance.assert_asks(anna, 1).await;
        let second = instance.weekend().await;
        let later = instance.mailed_invitation(second, anna).await;
        instance.change_address(anna, false).await;
        assert!(!instance.opens(&known).await);
        assert!(!instance.opens(&later).await);
    }

    #[tokio::test]
    async fn a_taken_address_is_refused_before_the_question() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        instance.member("Ben").await;
        let weekend = instance.weekend().await;
        let link = instance.mailed_invitation(weekend, anna).await;
        let refused = instance
            .change(anna, json!({ "mail": "ben@example.org" }))
            .await;
        assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(refused.json["errors"][0]["field"], "mail");
        assert_eq!(refused.json["errors"][0]["code"], "taken");
        assert!(instance.opens(&link).await);
    }

    #[tokio::test]
    async fn a_change_that_fails_after_the_links_stopped_keeps_them() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        let link = instance.mailed_invitation(weekend, anna).await;
        sqlx::query("ALTER TABLE delivery.messages ADD CONSTRAINT no_mail CHECK (recipient <> 'new@example.org') NOT VALID")
            .execute(&instance.pool)
            .await
            .unwrap();
        let failed = instance
            .change(anna, json!({ "mail": NEW_ADDRESS, "newLinks": true }))
            .await;
        assert_eq!(failed.status, StatusCode::INTERNAL_SERVER_ERROR);
        assert!(instance.opens(&link).await);
        assert_eq!(instance.stored(anna).await["mail"], "Anna@example.org");
        assert!(instance.waiting().await.is_empty());
    }

    #[tokio::test]
    async fn a_new_name_or_case_stops_no_link() {
        let instance = instance().await;
        let anna = instance.member("Anna").await;
        let weekend = instance.weekend().await;
        let link = instance.mailed_invitation(weekend, anna).await;
        for changes in [
            json!({ "lastName": "Bergmann" }),
            json!({ "mail": "anna@example.org" }),
        ] {
            let changed = instance.change(anna, changes).await;
            assert_eq!(changed.status, StatusCode::OK, "{}", changed.text);
        }
        assert_eq!(instance.stored(anna).await["mail"], "anna@example.org");
        assert!(instance.opens(&link).await);
        assert!(instance.waiting().await.is_empty());
    }

    #[tokio::test]
    async fn a_member_of_the_line_up_stays_with_a_revoked_link() {
        let instance = instance().await;
        let clara = instance.member("Clara").await;
        let project = instance.project("Passion").await;
        let rehearsal = instance.gathering_in(project, 5, 6).await;
        instance.add(project, &[clara]).await;
        instance.set_notified(project, &[clara]).await;
        let link = instance.reminded(project, clara).await;
        let answered = instance.answer(&link, rehearsal, &yes()).await;
        assert_eq!(answered.status, StatusCode::OK, "{}", answered.text);

        instance.change_address(clara, true).await;
        assert!(!instance.opens_project(&link).await);
        assert_eq!(instance.line_up(project).await, vec![clara]);
        assert_eq!(instance.link_state(project, clara).await, "revoked");
        let (_, _, status) = instance.standing(rehearsal, clara).await.unwrap();
        assert_eq!(status.as_deref(), Some("accepted"));
        assert!(
            instance.waiting().await.is_empty(),
            "a member who answered everything gets no reminder"
        );
    }

    #[tokio::test]
    async fn a_new_link_to_a_project_follows_the_state_of_the_member() {
        let instance = instance().await;
        let mia = instance.member("Mia").await;
        let clara = instance.member("Clara").await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let of_mia = instance.mailed_project(project, mia).await;
        instance.add(project, &[clara]).await;
        instance.set_notified(project, &[clara]).await;
        let of_clara = instance.reminded(project, clara).await;

        instance.change_address(mia, true).await;
        let again = instance.only_waiting_mail().await;
        assert_eq!(again.recipient, NEW_ADDRESS);
        assert!(!instance.opens_project(&of_mia).await);
        assert!(instance.opens_project(&again.secret("project")).await);
        assert!(instance.asked(project, mia).await);
        instance.deliver().await;

        let form = json!({ "mail": "clara@example.net", "newLinks": true });
        let changed = instance.change(clara, form).await;
        assert_eq!(changed.status, StatusCode::OK, "{}", changed.text);
        let reminder = instance.only_waiting_mail().await;
        assert_eq!(reminder.recipient, "clara@example.net");
        assert_ne!(reminder.subject, again.subject);
        assert!(!instance.opens_project(&of_clara).await);
        assert!(instance.opens_project(&reminder.secret("project")).await);
    }

    #[tokio::test]
    async fn a_member_of_the_line_up_who_is_not_notified_gets_one_notification() {
        let instance = instance().await;
        let clara = instance.member("Clara").await;
        let project = instance.project("Passion").await;
        let rehearsal = instance.titled_in(project, "Probe", 5, 6).await;
        let old = instance.mailed_project(project, clara).await;
        instance
            .execute(
                "UPDATE planning.gatherings SET cancelled_at = now() WHERE id = $1",
                rehearsal,
            )
            .await;
        instance.titled_in(project, "Konzert", 9, 10).await;
        instance.add(project, &[clara]).await;

        instance.change_address(clara, true).await;
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        assert_eq!(mail.subject, "Einladung: Passion, ein Treffen");
        assert!(mail.text_body.contains("\nKonzert\n"), "{}", mail.text_body);
        assert!(!instance.opens_project(&old).await);
        assert!(instance.opens_project(&mail.secret("project")).await);
    }

    #[tokio::test]
    async fn an_old_link_to_a_gathering_stops() {
        let instance = instance().await;
        let clara = instance.member("Clara").await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let old = instance.mailed_invitation(advent, clara).await;
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        instance.deliver().await;
        assert!(instance.opens_project(&old).await);

        instance.assert_asks(clara, 1).await;
        instance.change_address(clara, false).await;
        assert!(!instance.opens_project(&old).await);
        assert!(!instance.opens(&old).await);
        assert!(instance.asked(project, clara).await);
    }

    #[tokio::test]
    async fn a_new_link_replaces_a_waiting_mail_from_before_the_asking_stopped() {
        let instance = instance().await;
        let mia = instance.member("Mia").await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let old = instance.mailed_invitation(advent, mia).await;
        let invited = instance.invite(project, &[mia]).await;
        assert_eq!(invited.status, StatusCode::CREATED, "{}", invited.text);
        let outdated = instance.only_waiting_mail().await.secret("project");
        let path = format!("/api/projects/{project}/asked/{mia}");
        let stopped = instance.as_organizer("DELETE", &path, &Value::Null).await;
        assert_eq!(stopped.status, StatusCode::NO_CONTENT, "{}", stopped.text);
        let joined = instance.join_from_step(advent, &[project]).await;
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert!(instance.opens_project(&old).await);
        assert!(!instance.opens_project(&outdated).await);

        instance.assert_asks(mia, 1).await;
        instance.change_address(mia, true).await;
        assert!(!instance.opens_project(&old).await);
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        assert!(instance.opens_project(&mail.secret("project")).await);
    }

    #[tokio::test]
    async fn a_join_during_the_change_leaves_no_old_link_behind() {
        let instance = instance().await;
        let clara = instance.member("Clara").await;
        let project = instance.project("Weihnachtsoratorium").await;
        instance.gathering_in(project, 9, 10).await;
        let advent = gathering(&instance.pool, "Adventssingen", 5, 6).await;
        let old = instance.mailed_invitation(advent, clara).await;
        let delivery = instance.delivery().await;
        let before = instance.stored(clara).await;
        let form = json!({ "mail": NEW_ADDRESS, "newLinks": false });
        let joining = [project];
        let (joined, changed, ()) = tokio::join!(
            instance.join_from_step(advent, &joining),
            async {
                until_requests_wait(&instance.pool, 1).await;
                instance.change(clara, form).await
            },
            async {
                until_requests_wait(&instance.pool, 2).await;
                delivery.commit().await.unwrap();
            }
        );
        assert_eq!(joined.status, StatusCode::OK, "{}", joined.text);
        assert_eq!(changed.status, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(instance.stored(clara).await, before);
        assert!(instance.opens_project(&old).await);

        instance.change_address(clara, false).await;
        assert!(!instance.opens_project(&old).await);
    }

    #[tokio::test]
    async fn a_waiting_project_mail_keeps_its_link() {
        let instance = instance().await;
        let mia = instance.member("Mia").await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let invited = instance.invite(project, &[mia]).await;
        assert_eq!(invited.status, StatusCode::CREATED, "{}", invited.text);
        instance.assert_saves_without_a_question(mia).await;
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        assert!(instance.opens_project(&mail.secret("project")).await);
    }

    #[tokio::test]
    async fn a_link_to_an_ended_project_stops_uncounted_and_stays_stopped() {
        let instance = instance().await;
        let mia = instance.member("Mia").await;
        let project = instance.project("Passion").await;
        let rehearsal = instance.gathering_in(project, 5, 6).await;
        let link = instance.mailed_project(project, mia).await;
        instance.end(rehearsal, 1).await;
        instance.assert_saves_without_a_question(mia).await;
        instance.gathering_in(project, 30, 31).await;
        assert!(!instance.opens_project(&link).await);
        assert_eq!(instance.link_state(project, mia).await, "revoked");
    }
}
