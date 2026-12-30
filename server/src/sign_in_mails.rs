mod integration {
    use std::time::Duration;

    use axum::body::Body;
    use axum::http::{Request, StatusCode, header};
    use serde_json::{Value, json};

    use crate::access::testing::{make_organizer, session_cookie};
    use crate::address_changes::integration::{DELIVERED, NEW_ADDRESS};
    use crate::database::testing::until_requests_wait;
    use crate::invitations::testing::fail_waiting_mails;
    use crate::project_links::testing::{Answer, Instance, instance};

    const KEPT_WAITING: &str = "UPDATE delivery.messages SET attempts = attempts + 1, next_attempt_at = now() + interval '1 minute'";

    async fn organizer(instance: &Instance, name: &str) -> i64 {
        let mail = format!("{name}@example.org");
        make_organizer(&instance.pool, &mail, name, "Tester", "de").await
    }

    async fn instance_with_ada() -> (Instance, i64) {
        let instance = instance().await;
        let ada = organizer(&instance, "ada").await;
        (instance, ada)
    }

    impl Instance {
        async fn queue_sign_in(&self, mail: &str) -> String {
            let path = "/api/sign-in-requests";
            let requested = self
                .as_organizer("POST", path, &json!({ "mail": mail }))
                .await;
            assert_eq!(requested.status, StatusCode::ACCEPTED, "{}", requested.text);
            self.waiting().await.last().unwrap().secret("sign-in")
        }

        async fn sign_in_mails(&self, member: i64) -> Vec<String> {
            sqlx::query_scalar("SELECT CASE WHEN sent_at IS NOT NULL THEN 'sent' WHEN failed_at IS NOT NULL THEN 'failed' ELSE 'waiting' END FROM delivery.messages WHERE reference = 'sign-in/' || $1::bigint ORDER BY id")
                .bind(member)
                .fetch_all(&self.pool)
                .await
                .unwrap()
        }

        async fn revoke_role(&self, member: i64) -> Answer {
            let path = format!("/api/organizers/{member}");
            self.as_organizer("DELETE", &path, &Value::Null).await
        }

        async fn assert_revokes_role(&self, member: i64) {
            let revoked = self.revoke_role(member).await;
            assert_eq!(revoked.status, StatusCode::NO_CONTENT, "{}", revoked.text);
        }

        async fn assert_changes(&self, member: i64, changes: Value) {
            let saved = self.change(member, changes).await;
            assert_eq!(saved.status, StatusCode::OK, "{}", saved.text);
        }
    }

    #[tokio::test]
    async fn a_revocation_withdraws_every_waiting_sign_in_mail() {
        let (instance, ada) = instance_with_ada().await;
        for _ in 0..3 {
            instance.queue_sign_in("ada@example.org").await;
        }
        assert_eq!(instance.sign_in_mails(ada).await, ["waiting"; 3]);
        instance.assert_revokes_role(ada).await;
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn a_revocation_keeps_sent_and_failed_sign_in_mails() {
        let (instance, ada) = instance_with_ada().await;
        instance.queue_sign_in("ada@example.org").await;
        instance.deliver().await;
        instance.queue_sign_in("ada@example.org").await;
        fail_waiting_mails(&instance.pool).await;
        instance.queue_sign_in("ada@example.org").await;
        instance.assert_revokes_role(ada).await;
        assert_eq!(instance.sign_in_mails(ada).await, ["sent", "failed"]);
    }

    #[tokio::test]
    async fn a_revocation_keeps_every_other_mail_to_the_member() {
        let (instance, ada) = instance_with_ada().await;
        let reminded = instance.weekend().await;
        instance.mailed_invitation(reminded, ada).await;
        let cancelled = instance.weekend().await;
        instance.mailed_invitation(cancelled, ada).await;
        let invited = instance.weekend().await;
        instance.queue_invitation(invited, ada).await;
        let path = format!("/api/gatherings/{reminded}/reminders");
        let sent = instance.as_organizer("POST", &path, &Value::Null).await;
        assert!(sent.status.is_success(), "{}", sent.text);
        instance.cancel(cancelled).await;
        let project = instance.project("Passion").await;
        instance.gathering_in(project, 5, 6).await;
        let asked = instance.invite(project, &[ada]).await;
        assert_eq!(asked.status, StatusCode::CREATED, "{}", asked.text);
        let others: Vec<String> = subjects(&instance).await;
        assert_eq!(others.len(), 4, "{others:?}");

        instance.queue_sign_in("ada@example.org").await;
        instance.assert_revokes_role(ada).await;
        assert_eq!(subjects(&instance).await, others);
    }

    async fn subjects(instance: &Instance) -> Vec<String> {
        let waiting = instance.waiting().await;
        waiting.into_iter().map(|mail| mail.subject).collect()
    }

    #[tokio::test]
    async fn a_revocation_keeps_the_sign_in_mail_to_another_organizer() {
        let (instance, ada) = instance_with_ada().await;
        let ben = organizer(&instance, "ben").await;
        instance.queue_sign_in("ada@example.org").await;
        let of_ben = instance.queue_sign_in("ben@example.org").await;
        instance.assert_revokes_role(ada).await;
        assert_eq!(instance.sign_in_mails(ada).await, [""; 0]);
        assert_eq!(instance.sign_in_mails(ben).await, ["waiting"]);
        assert!(instance.signs_in(&of_ben).await);
    }

    #[tokio::test]
    async fn a_role_that_returns_brings_no_old_sign_in_mail_back() {
        let (instance, ada) = instance_with_ada().await;
        instance.queue_sign_in("ada@example.org").await;
        instance.assert_revokes_role(ada).await;
        let path = format!("/api/organizers/{ada}");
        let granted = instance.as_organizer("PUT", &path, &Value::Null).await;
        assert_eq!(granted.status, StatusCode::NO_CONTENT, "{}", granted.text);
        let link = instance.queue_sign_in("ada@example.org").await;
        assert_eq!(instance.sign_in_mails(ada).await, ["waiting"]);
        assert!(instance.signs_in(&link).await);
    }

    async fn sign_in_mails_after_a_revocation_during_a_delivery(
        outcome: &'static str,
    ) -> Vec<String> {
        let (instance, ada) = instance_with_ada().await;
        instance.queue_sign_in("ada@example.org").await;
        let mut delivery = instance.delivery().await;
        tokio::join!(instance.assert_revokes_role(ada), async {
            until_requests_wait(&instance.pool, 1).await;
            sqlx::query(outcome).execute(&mut *delivery).await.unwrap();
            delivery.commit().await.unwrap();
        });
        instance.sign_in_mails(ada).await
    }

    #[tokio::test]
    async fn a_revocation_during_a_delivery_that_succeeds_keeps_the_sent_mail() {
        let mails = sign_in_mails_after_a_revocation_during_a_delivery(DELIVERED).await;
        assert_eq!(mails, ["sent"]);
    }

    #[tokio::test]
    async fn a_revocation_during_a_delivery_that_fails_withdraws_the_mail() {
        let mails = sign_in_mails_after_a_revocation_during_a_delivery(KEPT_WAITING).await;
        assert!(mails.is_empty(), "{mails:?}");
    }

    #[tokio::test]
    async fn an_organizer_cannot_regain_the_role_while_its_revocation_waits_for_a_delivery() {
        let (instance, ada) = instance_with_ada().await;
        let cookie = session_cookie(&instance.pool, ada).await;
        instance.queue_sign_in("ada@example.org").await;
        let mut delivery = instance.delivery().await;
        let grant_to_herself = Request::put(format!("/api/organizers/{ada}"))
            .header(header::COOKIE, cookie)
            .body(Body::empty())
            .unwrap();
        let ((), granted, ()) = tokio::join!(
            instance.assert_revokes_role(ada),
            async {
                until_requests_wait(&instance.pool, 1).await;
                instance.request(grant_to_herself).await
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
        assert_eq!(granted.status, StatusCode::UNAUTHORIZED, "{}", granted.text);
        assert_eq!(granted.text, "");
        let holds_role: bool = sqlx::query_scalar(
            "SELECT EXISTS (SELECT 1 FROM access.organizers WHERE member_id = $1)",
        )
        .bind(ada)
        .fetch_one(&instance.pool)
        .await
        .unwrap();
        assert!(!holds_role);
    }

    #[tokio::test]
    async fn a_revocation_does_not_wait_for_the_delivery_of_an_invitation() {
        let (instance, ada) = instance_with_ada().await;
        let weekend = instance.weekend().await;
        instance.queue_invitation(weekend, ada).await;
        let delivery = instance.delivery().await;
        instance.queue_sign_in("ada@example.org").await;
        tokio::time::timeout(Duration::from_secs(5), instance.assert_revokes_role(ada))
            .await
            .expect("a revocation must not wait for the delivery of an invitation");
        assert_eq!(instance.sign_in_mails(ada).await, [""; 0]);
        delivery.rollback().await.unwrap();
        assert_eq!(instance.waiting().await.len(), 1);
    }

    #[tokio::test]
    async fn a_revocation_does_not_wait_for_a_save_that_will_ask_about_a_working_link() {
        let (instance, ada) = instance_with_ada().await;
        instance.queue_sign_in("ada@example.org").await;
        instance.deliver().await;
        let weekend = instance.weekend().await;
        instance.queue_invitation(weekend, ada).await;
        let delivery = instance.delivery().await;
        let (asked, ()) = tokio::join!(
            instance.change(ada, json!({ "mail": NEW_ADDRESS })),
            async {
                until_requests_wait(&instance.pool, 1).await;
                tokio::time::timeout(Duration::from_secs(5), instance.assert_revokes_role(ada))
                    .await
                    .expect("a revocation must not wait for a save that will ask");
                delivery.rollback().await.unwrap();
            }
        );
        assert_eq!(asked.status, StatusCode::CONFLICT, "{}", asked.text);
    }

    #[tokio::test]
    async fn a_revocation_and_a_new_address_never_block_each_other_over_an_expired_link() {
        let (instance, ada) = instance_with_ada().await;
        instance.queue_sign_in("ada@example.org").await;
        sqlx::query("UPDATE access.sign_in_links SET expires_at = now() - interval '1 second'")
            .execute(&instance.pool)
            .await
            .unwrap();
        let delivery = instance.delivery().await;
        tokio::join!(
            instance.assert_changes(ada, json!({ "mail": NEW_ADDRESS })),
            async {
                until_requests_wait(&instance.pool, 1).await;
                instance.assert_revokes_role(ada).await;
            },
            async {
                until_requests_wait(&instance.pool, 2).await;
                delivery.rollback().await.unwrap();
            }
        );
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn a_deactivation_withdraws_the_waiting_sign_in_mail() {
        let (instance, ada) = instance_with_ada().await;
        instance.queue_sign_in("ada@example.org").await;
        instance
            .assert_changes(ada, json!({ "active": false }))
            .await;
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn a_new_address_withdraws_the_waiting_sign_in_mail() {
        let (instance, ada) = instance_with_ada().await;
        instance.queue_sign_in("ada@example.org").await;
        let changes = json!({ "mail": NEW_ADDRESS, "newLinks": false });
        instance.assert_changes(ada, changes).await;
        assert_eq!(instance.mails().await, 0);
    }

    #[tokio::test]
    async fn a_deactivation_with_a_new_address_keeps_only_the_invitation_mail() {
        let (instance, ada) = instance_with_ada().await;
        let weekend = instance.weekend().await;
        let link = instance.queue_invitation(weekend, ada).await;
        instance.queue_sign_in("ada@example.org").await;
        let changes = json!({ "active": false, "mail": NEW_ADDRESS, "newLinks": false });
        instance.assert_changes(ada, changes).await;
        let mail = instance.only_waiting_mail().await;
        assert_eq!(mail.recipient, NEW_ADDRESS);
        assert_eq!(mail.secret("invitation"), link);
    }

    #[tokio::test]
    async fn a_new_name_or_case_keeps_the_sign_in_mail_and_its_link() {
        let (instance, ada) = instance_with_ada().await;
        let link = instance.queue_sign_in("ada@example.org").await;
        for changes in [
            json!({ "lastName": "Bergmann" }),
            json!({ "mail": "Ada@example.org" }),
        ] {
            instance.assert_changes(ada, changes).await;
            assert_eq!(instance.sign_in_mails(ada).await, ["waiting"]);
        }
        assert!(instance.signs_in(&link).await);
    }

    #[tokio::test]
    async fn the_last_organizer_keeps_the_sign_in_mail_and_its_link() {
        let instance = instance().await;
        let root: i64 = sqlx::query_scalar("SELECT id FROM roster.members")
            .fetch_one(&instance.pool)
            .await
            .unwrap();
        let link = instance.queue_sign_in("root@example.org").await;
        for refused in [
            instance.revoke_role(root).await,
            instance.change(root, json!({ "active": false })).await,
        ] {
            assert_eq!(refused.status, StatusCode::UNPROCESSABLE_ENTITY);
        }
        assert_eq!(instance.sign_in_mails(root).await, ["waiting"]);
        assert!(instance.signs_in(&link).await);
    }

    #[tokio::test]
    async fn a_change_that_fails_at_its_end_keeps_the_sign_in_mail_and_its_link() {
        let (instance, ada) = instance_with_ada().await;
        let link = instance.queue_sign_in("ada@example.org").await;
        for statement in [
            "CREATE FUNCTION fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'withdrawn'; END $$",
            "CREATE CONSTRAINT TRIGGER fail AFTER DELETE ON delivery.messages DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fail()",
        ] {
            sqlx::query(statement)
                .execute(&instance.pool)
                .await
                .unwrap();
        }
        let new_address = json!({ "mail": NEW_ADDRESS, "newLinks": false });
        for failed in [
            instance.revoke_role(ada).await,
            instance.change(ada, json!({ "active": false })).await,
            instance.change(ada, new_address).await,
        ] {
            assert_eq!(failed.status, StatusCode::INTERNAL_SERVER_ERROR);
        }
        assert_eq!(instance.sign_in_mails(ada).await, ["waiting"]);
        assert!(instance.signs_in(&link).await);
    }

    #[tokio::test]
    async fn a_deactivation_holds_no_sign_in_mail_while_it_waits_for_an_invitation() {
        let (instance, ada) = instance_with_ada().await;
        let weekend = instance.weekend().await;
        instance.mailed_invitation(weekend, ada).await;
        instance.queue_sign_in("ada@example.org").await;
        let mut holder = instance.pool.begin().await.unwrap();
        sqlx::query("SELECT 1 FROM participation.invitations FOR UPDATE")
            .execute(&mut *holder)
            .await
            .unwrap();
        let changes = json!({ "active": false, "mail": NEW_ADDRESS, "newLinks": false });
        tokio::join!(instance.assert_changes(ada, changes), async {
            until_requests_wait(&instance.pool, 1).await;
            sqlx::query("SELECT 1 FROM delivery.messages FOR UPDATE NOWAIT")
                .execute(&mut *holder)
                .await
                .expect("the sign-in mail must be free");
            holder.rollback().await.unwrap();
        });
        assert_eq!(instance.sign_in_mails(ada).await, [""; 0]);
    }
}
