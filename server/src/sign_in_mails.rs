mod integration {
    use std::time::Duration;

    use axum::http::StatusCode;
    use serde_json::{Value, json};

    use crate::access::testing::make_organizer;
    use crate::address_changes::integration::DELIVERED;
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
}
