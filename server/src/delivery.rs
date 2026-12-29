use std::time::Duration;

use delivery_adapters::{RosterEvents, SmtpMailer, SmtpServer, Tables};
use lettre::message::Mailbox;
use roster_adapters::Database;
use sqlx::PgPool;
use use_case::Failure;

use crate::configuration::{Encryption, Smtp, ascii_address};
use crate::settings::CurrentSettings;

const BATCH_SIZE: usize = 10;

pub struct Delivery {
    pub mailer: SmtpMailer,
    pub longest_wait: time::Duration,
}

impl Delivery {
    pub fn new(
        smtp: &Smtp,
        sender: Mailbox,
        longest_wait: time::Duration,
        confine_to: Option<lettre::Address>,
    ) -> Result<Self, lettre::transport::smtp::Error> {
        let mailer = SmtpMailer {
            transport: delivery_adapters::transport(&server_of(smtp))?,
            sender,
            reply_to: None,
            confine_to,
            time_limit: delivery_adapters::TIME_LIMIT,
        };
        Ok(Self {
            mailer,
            longest_wait,
        })
    }

    fn answers_go_to(&mut self, contact_mail: Option<&lettre::Address>) {
        self.mailer.reply_to = contact_mail.and_then(ascii_address);
    }
}

fn server_of(smtp: &Smtp) -> SmtpServer {
    SmtpServer {
        host: smtp.host.clone(),
        port: smtp.port,
        encryption: match smtp.encryption {
            Encryption::StartTls => delivery_adapters::Encryption::StartTls,
            Encryption::Tls => delivery_adapters::Encryption::Tls,
            Encryption::None => delivery_adapters::Encryption::None,
        },
        hello_name: smtp.hello_name.clone(),
        credentials: smtp.username.clone().zip(smtp.password.clone()),
    }
}

pub async fn run(
    pool: PgPool,
    mut delivery: Delivery,
    current: CurrentSettings,
    interval: Duration,
) {
    loop {
        if let Err(error) = run_once(&pool, &mut delivery, &current).await {
            tracing::error!(%error, "mail outbox could not be processed");
        }
        tokio::time::sleep(interval).await;
    }
}

async fn run_once(
    pool: &PgPool,
    delivery: &mut Delivery,
    current: &CurrentSettings,
) -> Result<(), Failure> {
    let settings = current.refresh(pool).await.unwrap_or_else(|unusable| {
        unusable.log();
        current.last()
    });
    delivery.answers_go_to(settings.contact_mail.as_ref());
    deliver_due(pool, delivery).await
}

pub async fn deliver_due(pool: &PgPool, delivery: &Delivery) -> Result<(), Failure> {
    let database = Database::new(pool.clone());
    for _ in 0..BATCH_SIZE {
        let attempt = delivery_application::deliver_next_message(
            &database,
            &Tables,
            &delivery.mailer,
            delivery.longest_wait,
        )
        .await?;
        let Some(attempt) = attempt else {
            return Ok(());
        };
        if let Err(failure) = attempt.outcome {
            if attempt.failed_for_good {
                tracing::error!(
                    outbox_id = attempt.message.0,
                    attempt = attempt.number,
                    %failure,
                    "mail failed for good"
                );
            } else {
                tracing::warn!(
                    outbox_id = attempt.message.0,
                    attempt = attempt.number,
                    %failure,
                    "mail delivery failed"
                );
            }
        }
        attempt.stored?;
    }
    Ok(())
}

pub fn roster_events() -> RosterEvents<Tables> {
    RosterEvents::new(Tables)
}

#[cfg(test)]
pub mod testing {
    use super::*;
    use crate::configuration::test_setting;
    use std::sync::atomic::{AtomicU32, Ordering};
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    static NEXT: AtomicU32 = AtomicU32::new(0);

    pub fn setting_port(name: &str) -> u16 {
        test_setting(name)
            .and_then(|value| value.parse().ok())
            .unwrap_or_else(|| panic!("{name} must name the port of the test Mailpit"))
    }

    pub fn smtp(port: u16, encryption: Encryption) -> Smtp {
        Smtp {
            host: "127.0.0.1".to_owned(),
            port,
            encryption,
            hello_name: None,
            username: None,
            password: None,
        }
    }

    pub fn delivery(port: u16) -> Delivery {
        delivery_with(port, Encryption::None, None, None)
    }

    pub fn delivery_with(
        port: u16,
        encryption: Encryption,
        reply_to: Option<&lettre::Address>,
        confine_to: Option<lettre::Address>,
    ) -> Delivery {
        let sender = "Adunata <adunata@example.org>".parse().unwrap();
        let longest_wait = time::Duration::hours(24);
        let mut delivery =
            Delivery::new(&smtp(port, encryption), sender, longest_wait, confine_to).unwrap();
        delivery.answers_go_to(reply_to);
        delivery
    }

    pub fn unique_token() -> String {
        format!(
            "mail{}x{}x",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        )
    }

    pub async fn mailpit_message(token: &str) -> serde_json::Value {
        let port = setting_port("MAILPIT_UI_PORT");
        let search = mailpit_get(port, &format!("/api/v1/search?query={token}")).await;
        let id = search["messages"][0]["ID"]
            .as_str()
            .unwrap_or_else(|| panic!("Mailpit holds no mail for {token}: {search}"));
        mailpit_get(port, &format!("/api/v1/message/{id}")).await
    }

    pub async fn mailpit_get(port: u16, path: &str) -> serde_json::Value {
        let mut stream = tokio::net::TcpStream::connect(("127.0.0.1", port))
            .await
            .unwrap();
        let request = format!("GET {path} HTTP/1.0\r\nHost: localhost\r\n\r\n");
        stream.write_all(request.as_bytes()).await.unwrap();
        let mut response = String::new();
        stream.read_to_string(&mut response).await.unwrap();
        serde_json::from_str(response.split("\r\n\r\n").nth(1).unwrap_or_default()).unwrap()
    }

    pub async fn mailpit_raw(port: u16, path: &str) -> Vec<u8> {
        let mut stream = tokio::net::TcpStream::connect(("127.0.0.1", port))
            .await
            .unwrap();
        let request = format!("GET {path} HTTP/1.0\r\nHost: localhost\r\n\r\n");
        stream.write_all(request.as_bytes()).await.unwrap();
        let mut response = Vec::new();
        stream.read_to_end(&mut response).await.unwrap();
        let start = response
            .windows(4)
            .position(|window| window == b"\r\n\r\n")
            .unwrap()
            + 4;
        response[start..].to_vec()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::api;
    use crate::configuration::LegalLinks;
    use crate::participation::Settings;

    fn legal_footer(legal_links: &LegalLinks, language: &str) -> (String, String) {
        let settings = Settings {
            legal_links: legal_links.clone(),
            ..api::testing::settings()
        };
        settings.letters().footer(language)
    }

    fn legal_links(privacy: Option<&str>, imprint: Option<&str>) -> LegalLinks {
        LegalLinks {
            privacy: privacy.map(str::to_owned),
            imprint: imprint.map(str::to_owned),
        }
    }

    #[test]
    fn legal_footer_with_both_addresses_in_english() {
        let (text, html) = legal_footer(
            &legal_links(
                Some("https://a.example/privacy"),
                Some("https://a.example/imprint"),
            ),
            "en",
        );
        assert_eq!(
            text,
            "\n--\nPrivacy notice: https://a.example/privacy\nImprint: https://a.example/imprint\n"
        );
        assert_eq!(
            html,
            "<hr><p><a href=\"https://a.example/privacy\">Privacy notice</a></p><p><a href=\"https://a.example/imprint\">Imprint</a></p>"
        );
    }

    #[test]
    fn legal_footer_with_only_the_imprint_in_german() {
        let (text, html) =
            legal_footer(&legal_links(None, Some("https://a.example/imprint")), "de");
        assert_eq!(text, "\n--\nImpressum: https://a.example/imprint\n");
        assert_eq!(
            html,
            "<hr><p><a href=\"https://a.example/imprint\">Impressum</a></p>"
        );
    }

    #[test]
    fn legal_footer_labels_the_privacy_notice_in_german() {
        let (text, _) = legal_footer(&legal_links(Some("https://a.example/privacy"), None), "de");
        assert_eq!(
            text,
            "\n--\nDatenschutzerklärung: https://a.example/privacy\n"
        );
    }

    #[test]
    fn legal_footer_is_empty_without_addresses() {
        assert_eq!(
            legal_footer(&LegalLinks::default(), "en"),
            (String::new(), String::new())
        );
    }

    #[test]
    fn legal_footer_escapes_the_address() {
        let (_, html) = legal_footer(
            &legal_links(None, Some("https://a.example/?a=1&b=\"2\"")),
            "en",
        );
        assert!(html.contains("href=\"https://a.example/?a=1&amp;b=&quot;2&quot;\""));
    }

    mod integration {
        use super::*;
        use crate::configuration::GivenSettings;
        use crate::database::testing::fresh_database;
        use crate::delivery::testing::{
            delivery, delivery_with, mailpit_get, mailpit_message, mailpit_raw, setting_port, smtp,
            unique_token,
        };
        use crate::participation::testing::suppliers;
        use crate::settings::testing::set;
        use crate::test_logs::{captured_logs, logged_while};
        use delivery_application::{
            Clock, Frame, MemberId, NewMessage, NewestMessage, Progress, Recipient, Reference,
            newest_messages_in, queue_message_in,
        };
        use lettre::transport::smtp::extension::ClientId;
        use participation_application::{InvitationId, MailSubject, Messages, ProjectId};
        use sqlx::PgConnection;
        use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt};

        async fn queue(connection: &mut PgConnection, message: &NewMessage) -> Result<(), Failure> {
            queue_message_in(&Tables, connection, &Frame::default(), message).await
        }

        fn confined_delivery() -> Delivery {
            let redirect = "test@example.org".parse().unwrap();
            let port = setting_port("ADNT_SMTP_PORT");
            delivery_with(port, Encryption::None, None, Some(redirect))
        }

        async fn recipient_at(pool: &PgPool, address: &str) -> Recipient {
            sqlx::query("INSERT INTO roster.members (first_name, last_name, mail, language) SELECT 'Olga', 'Organizer', $1, 'en' WHERE NOT EXISTS (SELECT 1 FROM roster.members WHERE lower(mail) = lower($1))")
                .bind(address)
                .execute(pool)
                .await
                .unwrap();
            let (id, name): (i64, String) = sqlx::query_as(
                "SELECT id, first_name || ' ' || last_name FROM roster.members WHERE lower(mail) = lower($1)",
            )
            .bind(address)
            .fetch_one(pool)
            .await
            .unwrap();
            Recipient {
                member: roster_application::MemberId(id),
                address: address.to_owned(),
                name,
            }
        }

        async fn mark_sent(connection: &mut PgConnection, id: i64) -> Result<(), sqlx::Error> {
            sqlx::query("UPDATE delivery.messages SET sent_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL WHERE id = $1")
                .bind(id)
                .execute(connection)
                .await
                .map(|_| ())
        }

        async fn mailpit_headers(token: &str) -> serde_json::Value {
            let port = setting_port("MAILPIT_UI_PORT");
            let search = mailpit_get(port, &format!("/api/v1/search?query={token}")).await;
            let id = search["messages"][0]["ID"]
                .as_str()
                .unwrap_or_else(|| panic!("Mailpit holds no mail for {token}: {search}"));
            mailpit_get(port, &format!("/api/v1/message/{id}/headers")).await
        }

        async fn enqueue_member_mail(pool: &PgPool, token: &str) {
            sqlx::query(
                    "INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Ada', 'Lovelace', 'ada@example.org', 'en')",
                )
                .execute(pool)
                .await
                .unwrap();
            let mut connection = pool.acquire().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(pool, "ada@example.org").await,
                reference: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Invitation {token}"),
                text: format!("Plain {token}"),
                html: format!("<p>Rich {token}</p>"),
                language: "en".to_owned(),
                calendar: None,
                expires_at: None,
            };
            queue(&mut connection, &mail).await.unwrap();
        }

        async fn message(pool: &PgPool, member: MemberId, about: &str) -> i64 {
            sqlx::query_scalar("INSERT INTO delivery.messages (member_id, reference, recipient, subject, text_body, html_body) VALUES ($1, $2, 'a@example.org', 'S', 'T', 'H') RETURNING id")
                .bind(member.0)
                .bind(about)
                .fetch_one(pool)
                .await
                .unwrap()
        }

        async fn mark_failed(pool: &PgPool, id: i64) {
            sqlx::query("UPDATE delivery.messages SET failed_at = now(), recipient = NULL, subject = NULL, text_body = NULL, html_body = NULL WHERE id = $1")
                .bind(id)
                .execute(pool)
                .await
                .unwrap();
        }

        #[tokio::test]
        async fn the_newest_message_counts_per_reference_and_member() {
            let database = fresh_database().await;
            let pool = database.pool();
            let anna = recipient_at(&pool, "anna@example.org").await.member;
            let ben = recipient_at(&pool, "ben@example.org").await.member;
            let mut connection = pool.acquire().await.unwrap();
            let failed_first = message(&pool, anna, "project/1").await;
            mark_failed(&pool, failed_first).await;
            message(&pool, anna, "project/1").await;
            message(&pool, ben, "project/1").await;
            let failed_last = message(&pool, ben, "project/1").await;
            mark_failed(&pool, failed_last).await;
            let sent = message(&pool, anna, "invitation/1").await;
            mark_sent(&mut connection, sent).await.unwrap();
            message(&pool, anna, "project/2").await;

            let named = ["project/1", "invitation/1", "invitation/2"]
                .map(|about| Reference(about.to_owned()));
            let queued: Vec<time::OffsetDateTime> = sqlx::query_scalar(
                "SELECT created_at FROM delivery.messages WHERE id = ANY($1) ORDER BY id",
            )
            .bind([failed_first, failed_last, sent])
            .fetch_all(&pool)
            .await
            .unwrap();
            let newest = |about: &str, member, progress, finished: usize| NewestMessage {
                reference: Reference(about.to_owned()),
                member,
                progress,
                first_finished_queued_at: Some(queued[finished]),
            };
            assert_eq!(
                newest_messages_in(&Tables, &mut *connection, &named)
                    .await
                    .unwrap(),
                [
                    newest("invitation/1", anna, Progress::Sent, 2),
                    newest("project/1", anna, Progress::Waiting, 0),
                    newest("project/1", ben, Progress::Failed, 1),
                ]
            );
        }

        #[tokio::test]
        async fn mail_of_a_project_keeps_its_project_after_delivery() {
            let database = fresh_database().await;
            let pool = database.pool();
            let project: i64 = sqlx::query_scalar(
                "INSERT INTO planning.projects (name) VALUES ('Passion') RETURNING id",
            )
            .fetch_one(&pool)
            .await
            .unwrap();
            let mut connection = pool.acquire().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(&pool, "clara@example.org").await,
                reference: Some(Reference(format!("project/{project}"))),
                preheader: String::new(),
                subject: "Einladung".to_owned(),
                text: String::new(),
                html: String::new(),
                language: "de".to_owned(),
                calendar: None,
                expires_at: None,
            };
            queue(&mut connection, &mail).await.unwrap();
            let id: i64 = sqlx::query_scalar("SELECT id FROM delivery.messages")
                .fetch_one(&pool)
                .await
                .unwrap();
            mark_sent(&mut connection, id).await.unwrap();
            let stored: Option<i64> = sqlx::query_scalar(
                "SELECT substring(reference FROM '^project/(.*)$')::bigint FROM delivery.messages",
            )
            .fetch_one(&pool)
            .await
            .unwrap();
            assert_eq!(stored, Some(project));
        }

        #[tokio::test]
        async fn delete_of_projects_keeps_other_projects_and_invitations() {
            let database = fresh_database().await;
            let pool = database.pool();
            let mut projects = Vec::new();
            for name in ["Passion", "Requiem"] {
                let id: i64 = sqlx::query_scalar(
                    "INSERT INTO planning.projects (name) VALUES ($1) RETURNING id",
                )
                .bind(name)
                .fetch_one(&pool)
                .await
                .unwrap();
                projects.push(id);
            }
            let mut connection = pool.acquire().await.unwrap();
            for (project_id, subject) in [
                (Some(projects[0]), "sent"),
                (Some(projects[0]), "failed"),
                (Some(projects[0]), "waiting"),
                (Some(projects[1]), "other project"),
                (None, "invitation"),
            ] {
                let mail = NewMessage {
                    recipient: recipient_at(&pool, "clara@example.org").await,
                    reference: project_id.map(|id| Reference(format!("project/{id}"))),
                    preheader: String::new(),
                    subject: subject.to_owned(),
                    text: String::new(),
                    html: String::new(),
                    language: "de".to_owned(),
                    calendar: None,
                    expires_at: None,
                };
                queue(&mut connection, &mail).await.unwrap();
            }
            let ids: Vec<i64> = sqlx::query_scalar("SELECT id FROM delivery.messages ORDER BY id")
                .fetch_all(&pool)
                .await
                .unwrap();
            mark_sent(&mut connection, ids[0]).await.unwrap();
            sqlx::query("UPDATE delivery.messages SET failed_at = now(), recipient = NULL, recipient_name = NULL, subject = NULL, text_body = NULL, html_body = NULL WHERE id = $1")
                .bind(ids[1])
                .execute(&pool)
                .await
                .unwrap();
            suppliers()
                .remove(
                    &mut connection,
                    &[MailSubject::Project(ProjectId(projects[0]))],
                )
                .await
                .unwrap();
            let left: Vec<i64> = sqlx::query_scalar("SELECT id FROM delivery.messages ORDER BY id")
                .fetch_all(&pool)
                .await
                .unwrap();
            assert_eq!(left, ids[3..]);
        }

        #[tokio::test]
        async fn withdrawal_for_one_member_keeps_the_project_mail_of_another() {
            let database = fresh_database().await;
            let pool = database.pool();
            let mia = recipient_at(&pool, "mia@example.org").await.member;
            let ben = recipient_at(&pool, "ben@example.org").await.member;
            message(&pool, mia, "project/1").await;
            let to_ben = message(&pool, ben, "project/1").await;
            let mut connection = pool.acquire().await.unwrap();
            let project = MailSubject::Project(ProjectId(1));
            suppliers()
                .withdraw_for_member(&mut connection, mia, &[project])
                .await
                .unwrap();
            let left: Vec<i64> = sqlx::query_scalar("SELECT id FROM delivery.messages")
                .fetch_all(&pool)
                .await
                .unwrap();
            assert_eq!(left, vec![to_ben]);
        }

        #[tokio::test]
        async fn drop_waiting_keeps_sent_mail_and_other_invitations() {
            let database = fresh_database().await;
            let pool = database.pool();
            let gathering = crate::invitations::testing::gathering(&pool, "Probe", 3, 4).await;
            let mut invitation_ids = Vec::new();
            for first_name in ["Clara", "Ben"] {
                let member = crate::invitations::testing::member(&pool, first_name, "de").await;
                let id: i64 = sqlx::query_scalar("INSERT INTO participation.invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id")
                    .bind(gathering)
                    .bind(member)
                    .fetch_one(&pool)
                    .await
                    .unwrap();
                invitation_ids.push(id);
            }
            let mut connection = pool.acquire().await.unwrap();
            for (invitation_id, subject) in [
                (invitation_ids[0], "sent"),
                (invitation_ids[0], "waiting"),
                (invitation_ids[1], "other"),
            ] {
                let mail = NewMessage {
                    recipient: recipient_at(&pool, "clara@example.org").await,
                    reference: Some(Reference(format!("invitation/{invitation_id}"))),
                    preheader: String::new(),
                    subject: subject.to_owned(),
                    text: String::new(),
                    html: String::new(),
                    language: "de".to_owned(),
                    calendar: None,
                    expires_at: None,
                };
                queue(&mut connection, &mail).await.unwrap();
            }
            let sent: i64 =
                sqlx::query_scalar("SELECT id FROM delivery.messages WHERE subject = 'sent'")
                    .fetch_one(&pool)
                    .await
                    .unwrap();
            mark_sent(&mut connection, sent).await.unwrap();
            suppliers()
                .withdraw(
                    &mut connection,
                    &[MailSubject::Invitation(InvitationId(invitation_ids[0]))],
                )
                .await
                .unwrap();
            let left: Vec<(i64, Option<String>)> =
                sqlx::query_as("SELECT substring(reference FROM '^invitation/(.*)$')::bigint, subject FROM delivery.messages ORDER BY id")
                    .fetch_all(&pool)
                    .await
                    .unwrap();
            assert_eq!(
                left,
                vec![
                    (invitation_ids[0], None),
                    (invitation_ids[1], Some("other".to_owned()))
                ]
            );
        }

        #[tokio::test]
        async fn confined_mail_goes_to_the_redirect_address() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_member_mail(&pool, &token).await;
            deliver_due(&pool, &confined_delivery()).await.unwrap();
            let message = mailpit_message(&token).await;
            let to: Vec<&str> = message["To"]
                .as_array()
                .unwrap()
                .iter()
                .map(|to| to["Address"].as_str().unwrap())
                .collect();
            assert_eq!(to, ["test@example.org"]);
            assert_eq!(message["Cc"].as_array().map_or(0, Vec::len), 0);
            assert_eq!(message["Bcc"].as_array().map_or(0, Vec::len), 0);
            assert_eq!(message["Subject"], format!("Invitation {token}"));
            assert_eq!(
                message["Text"].as_str().unwrap().trim(),
                format!("Plain {token}")
            );
            assert!(
                message["HTML"]
                    .as_str()
                    .unwrap()
                    .contains(&format!("<p>Rich {token}</p>"))
            );
            assert_eq!(
                mailpit_headers(&token).await["X-Original-To"],
                serde_json::json!(["ada@example.org"])
            );
        }

        #[tokio::test]
        async fn mail_waiting_from_before_the_start_is_confined() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let options = pool.connect_options().as_ref().clone();
            pool.close().await;

            let restarted = PgPool::connect_with(options).await.unwrap();
            deliver_due(&restarted, &confined_delivery()).await.unwrap();
            let message = mailpit_message(&token).await;
            assert_eq!(message["To"][0]["Address"], "test@example.org");
            assert_eq!(message["To"].as_array().unwrap().len(), 1);
            assert_eq!(
                mailpit_headers(&token).await["X-Original-To"],
                serde_json::json!(["organizer@example.org"])
            );
        }

        #[tokio::test]
        async fn unconfined_mail_has_no_original_recipient() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert!(mailpit_headers(&token).await.get("X-Original-To").is_none());
        }

        #[tokio::test]
        async fn answers_go_to_the_contact_mail_address() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let contact: lettre::Address = "orga@example.org".parse().unwrap();
            let port = setting_port("ADNT_SMTP_PORT");
            let answered = delivery_with(port, Encryption::None, Some(&contact), None);
            deliver_due(&pool, &answered).await.unwrap();
            let headers = mailpit_headers(&token).await;
            assert_eq!(headers["Reply-To"], serde_json::json!(["orga@example.org"]));
            assert_eq!(
                mailpit_message(&token).await["From"]["Address"],
                "adunata@example.org"
            );
        }

        #[tokio::test]
        async fn mail_after_a_change_carries_the_new_contact_mail_address() {
            let database = fresh_database().await;
            let pool = database.pool();
            let current = CurrentSettings::read_first(&pool, GivenSettings::default())
                .await
                .unwrap();
            let mut delivery = delivery(setting_port("ADNT_SMTP_PORT"));
            for contact in ["orga@example.org", "office@example.org"] {
                set(&pool, "contact.mail", Some(contact)).await;
                let token = unique_token();
                enqueue_test_mail(&pool, &token).await;
                run_once(&pool, &mut delivery, &current).await.unwrap();
                assert_eq!(
                    mailpit_headers(&token).await["Reply-To"],
                    serde_json::json!([contact])
                );
            }
        }

        #[tokio::test]
        async fn international_domain_of_the_contact_mail_address_is_sent_in_ascii() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let contact: lettre::Address = "orga@bücher.example".parse().unwrap();
            let port = setting_port("ADNT_SMTP_PORT");
            let answered = delivery_with(port, Encryption::None, Some(&contact), None);
            deliver_due(&pool, &answered).await.unwrap();
            assert_eq!(
                mailpit_headers(&token).await["Reply-To"],
                serde_json::json!(["orga@xn--bcher-kva.example"])
            );
        }

        #[tokio::test]
        async fn answers_to_confined_mail_go_to_the_contact_mail_address() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_member_mail(&pool, &token).await;
            let contact: lettre::Address = "orga@example.org".parse().unwrap();
            let redirect = "test@example.org".parse().unwrap();
            let port = setting_port("ADNT_SMTP_PORT");
            let confined = delivery_with(port, Encryption::None, Some(&contact), Some(redirect));
            deliver_due(&pool, &confined).await.unwrap();
            let headers = mailpit_headers(&token).await;
            assert_eq!(headers["To"], serde_json::json!(["test@example.org"]));
            assert_eq!(headers["Reply-To"], serde_json::json!(["orga@example.org"]));
            assert_eq!(
                headers["X-Original-To"],
                serde_json::json!(["ada@example.org"])
            );
        }

        #[tokio::test]
        async fn mail_without_a_contact_mail_address_has_no_reply_to() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert!(mailpit_headers(&token).await.get("Reply-To").is_none());
        }

        async fn message_ids(token: &str) -> Vec<String> {
            let port = setting_port("MAILPIT_UI_PORT");
            let search = mailpit_get(port, &format!("/api/v1/search?query={token}")).await;
            let mut ids = Vec::new();
            for found in search["messages"].as_array().unwrap() {
                let id = found["ID"].as_str().unwrap();
                let raw = mailpit_raw(port, &format!("/api/v1/message/{id}/raw")).await;
                let raw = String::from_utf8(raw).unwrap();
                let (headers, _) = raw.split_once("\r\n\r\n").unwrap();
                ids.extend(headers.lines().filter_map(|line| {
                    let (name, value) = line.split_once(": ")?;
                    name.eq_ignore_ascii_case("Message-ID")
                        .then(|| value.to_owned())
                }));
            }
            ids
        }

        #[tokio::test]
        async fn mails_of_one_transaction_have_message_ids_of_their_own() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            let recipient = recipient_at(&pool, "organizer@example.org").await;
            let mut transaction = pool.begin().await.unwrap();
            for subject in ["First", "Second"] {
                let mail = NewMessage {
                    recipient: recipient.clone(),
                    reference: None,
                    preheader: "Preheader".to_owned(),
                    subject: format!("{subject} {token}"),
                    text: format!("Plain {token}"),
                    html: format!("<p>Rich {token}</p>"),
                    language: "en".to_owned(),
                    calendar: None,
                    expires_at: None,
                };
                queue(&mut transaction, &mail).await.unwrap();
            }
            transaction.commit().await.unwrap();
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            let ids = message_ids(&token).await;
            assert_eq!(ids.len(), 2, "{ids:?}");
            assert_ne!(ids[0], ids[1]);
            for id in ids {
                assert!(id.starts_with('<') && id.ends_with("@example.org>"), "{id}");
            }
        }

        #[tokio::test]
        async fn mail_sent_a_second_time_keeps_its_message_id() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let mailpit = delivery(setting_port("ADNT_SMTP_PORT"));
            deliver_due(&pool, &mailpit).await.unwrap();
            sqlx::query("UPDATE delivery.messages SET sent_at = NULL, next_attempt_at = now(), recipient = 'organizer@example.org', subject = $1, text_body = $1, html_body = $1")
                .bind(format!("Response {token}"))
                .execute(&pool)
                .await
                .unwrap();
            deliver_due(&pool, &mailpit).await.unwrap();
            let ids = message_ids(&token).await;
            assert_eq!(ids.len(), 2, "{ids:?}");
            assert_eq!(ids[0], ids[1]);
        }

        async fn mailpit_count(token: &str) -> u64 {
            let port = setting_port("MAILPIT_UI_PORT");
            let mut stream = tokio::net::TcpStream::connect(("127.0.0.1", port))
                .await
                .unwrap();
            let request =
                format!("GET /api/v1/search?query={token} HTTP/1.0\r\nHost: localhost\r\n\r\n");
            stream.write_all(request.as_bytes()).await.unwrap();
            let mut response = String::new();
            stream.read_to_string(&mut response).await.unwrap();
            let body = response.split("\r\n\r\n").nth(1).unwrap_or_default();
            let json: serde_json::Value = serde_json::from_str(body).unwrap();
            json["messages_count"].as_u64().unwrap()
        }

        async fn enqueue_test_mail(pool: &PgPool, token: &str) {
            enqueue_mail_until(pool, token, None).await;
        }

        async fn enqueue_mail_until(
            pool: &PgPool,
            token: &str,
            expires_at: Option<time::OffsetDateTime>,
        ) {
            let mut connection = pool.acquire().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(pool, "organizer@example.org").await,
                reference: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Response {token}"),
                text: format!("Plain {token}"),
                html: format!("<p>Rich {token}</p>"),
                language: "en".to_owned(),
                calendar: None,
                expires_at,
            };
            queue(&mut connection, &mail).await.unwrap();
        }

        async fn state(pool: &PgPool) -> (i32, bool, bool) {
            sqlx::query_as(
                "SELECT attempts, sent_at IS NOT NULL, failed_at IS NOT NULL FROM delivery.messages",
            )
            .fetch_one(pool)
            .await
            .unwrap()
        }

        #[tokio::test]
        async fn silent_mail_server_ends_the_attempt() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_test_mail(&pool, &unique_token()).await;
            let silent = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
            let mut delivery = delivery(silent.local_addr().unwrap().port());
            delivery.mailer.time_limit = Duration::from_millis(100);
            tokio::time::timeout(Duration::from_secs(30), deliver_due(&pool, &delivery))
                .await
                .expect("the delivery must end by itself")
                .unwrap();
            assert_eq!(state(&pool).await, (1, false, false));
        }

        #[tokio::test]
        async fn mail_server_comes_back() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;

            deliver_due(&pool, &delivery(1)).await.unwrap();
            assert_eq!(state(&pool).await, (1, false, false));
            assert_eq!(mailpit_count(&token).await, 0);

            sqlx::query("UPDATE delivery.messages SET next_attempt_at = now()")
                .execute(&pool)
                .await
                .unwrap();
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert_eq!(state(&pool).await, (2, true, false));
            assert_eq!(mailpit_count(&token).await, 1);
        }

        #[tokio::test]
        async fn log_a_failed_mail_delivery() {
            let logs = captured_logs();
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let outbox_id: i64 = sqlx::query_scalar("SELECT id FROM delivery.messages")
                .fetch_one(&pool)
                .await
                .unwrap();
            deliver_due(&pool, &delivery(1)).await.unwrap();

            let output = logs.text();
            let entries: Vec<serde_json::Value> = output
                .lines()
                .map(|line| serde_json::from_str(line).unwrap())
                .filter(|entry: &serde_json::Value| {
                    entry["fields"]["message"] == "mail delivery failed"
                })
                .collect();
            assert!(!entries.is_empty(), "a failed delivery must be logged");
            assert!(
                entries
                    .iter()
                    .all(|entry| entry["fields"]["failure"].is_string())
            );
            assert!(
                entries
                    .iter()
                    .any(|entry| entry["fields"]["outbox_id"] == outbox_id),
                "{output}"
            );
            assert!(!output.contains("organizer@example.org"), "{output}");
            assert!(!output.contains(&token), "{output}");
        }

        #[tokio::test]
        async fn send_through_the_configured_server() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            let message = mailpit_message(&token).await;
            assert_eq!(message["From"]["Address"], "adunata@example.org");
            assert_eq!(message["To"][0]["Address"], "organizer@example.org");
        }

        async fn first_command_with(hello_name: Option<ClientId>) -> String {
            let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
            let port = listener.local_addr().unwrap().port();
            let smtp = Smtp {
                hello_name,
                ..smtp(port, Encryption::None)
            };
            let sender = "Adunata <adunata@example.org>".parse().unwrap();
            let delivery = Delivery::new(&smtp, sender, time::Duration::hours(24), None).unwrap();
            let first_command = async {
                let (stream, _) = listener.accept().await.unwrap();
                let mut stream = tokio::io::BufReader::new(stream);
                stream.write_all(b"220 localhost\r\n").await.unwrap();
                let mut command = String::new();
                stream.read_line(&mut command).await.unwrap();
                command
            };
            tokio::select! {
                command = first_command => command,
                result = delivery.mailer.transport.test_connection() => {
                    panic!("the client gave up before it sent a command: {result:?}")
                }
            }
        }

        #[tokio::test]
        async fn mail_server_receives_the_configured_name() {
            for (name, command) in [
                (
                    ClientId::Domain("adunata.example.org".to_owned()),
                    "EHLO adunata.example.org\r\n",
                ),
                (
                    ClientId::Ipv6("2001:db8::1".parse().unwrap()),
                    "EHLO [IPv6:2001:db8::1]\r\n",
                ),
            ] {
                assert_eq!(first_command_with(Some(name)).await, command);
            }
        }

        #[tokio::test]
        async fn mail_server_receives_the_host_name_without_a_configured_name() {
            let command = first_command_with(None).await;
            assert_eq!(command, format!("EHLO {}\r\n", ClientId::default()));
            assert_ne!(command, "EHLO [127.0.0.1]\r\n");
        }

        #[tokio::test]
        async fn server_offers_no_encryption() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let port = setting_port("ADNT_SMTP_PORT");
            let encrypted = delivery_with(port, Encryption::StartTls, None, None);
            let logs = captured_logs();
            deliver_due(&pool, &encrypted).await.unwrap();
            assert_eq!(state(&pool).await, (1, false, false));
            assert_eq!(mailpit_count(&token).await, 0);
            let output = logs.text();
            let reasons: Vec<String> = output
                .lines()
                .map(|line| serde_json::from_str::<serde_json::Value>(line).unwrap())
                .filter(|entry| entry["fields"]["message"] == "mail delivery failed")
                .filter_map(|entry| entry["fields"]["failure"].as_str().map(str::to_owned))
                .collect();
            assert!(
                reasons.iter().any(|reason| reason.contains("STARTTLS")),
                "the log must name the missing encryption: {reasons:?}"
            );
        }

        async fn retry_delay_seconds(pool: &PgPool) -> f64 {
            sqlx::query_scalar(
                "SELECT EXTRACT(EPOCH FROM next_attempt_at - now())::float8 FROM delivery.messages",
            )
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn make_due(pool: &PgPool) {
            sqlx::query("UPDATE delivery.messages SET next_attempt_at = now()")
                .execute(pool)
                .await
                .unwrap();
        }

        async fn end_the_longest_wait(pool: &PgPool) {
            sqlx::query("UPDATE delivery.messages SET created_at = now() - interval '24 hours'")
                .execute(pool)
                .await
                .unwrap();
        }

        fn failures(records: &[serde_json::Value]) -> Vec<(&str, &str, u64, &str)> {
            records
                .iter()
                .map(|record| (record, &record["fields"]))
                .filter(|(_, fields)| fields["failure"].is_string())
                .map(|(record, fields)| {
                    (
                        record["level"].as_str().unwrap(),
                        fields["message"].as_str().unwrap(),
                        fields["attempt"].as_u64().unwrap(),
                        fields["failure"].as_str().unwrap(),
                    )
                })
                .collect()
        }

        async fn mail_server_that_refuses_recipients() -> u16 {
            let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
            let port = listener.local_addr().unwrap().port();
            tokio::spawn(async move {
                let (stream, _) = listener.accept().await.unwrap();
                let (reader, mut writer) = stream.into_split();
                writer.write_all(b"220 localhost\r\n").await.unwrap();
                let mut commands = tokio::io::BufReader::new(reader).lines();
                while let Ok(Some(command)) = commands.next_line().await {
                    let reply: &[u8] = if command.starts_with("RCPT") {
                        b"550 5.1.1 <organizer@example.org> is unknown\r\n"
                    } else {
                        b"250 localhost\r\n"
                    };
                    if writer.write_all(reply).await.is_err() {
                        return;
                    }
                }
            });
            port
        }

        #[tokio::test]
        async fn refusal_of_the_mail_server_keeps_the_mail_waiting() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_test_mail(&pool, &unique_token()).await;
            let port = mail_server_that_refuses_recipients().await;
            let refusing = delivery(port);
            let (delivered, records) = logged_while(deliver_due(&pool, &refusing)).await;
            delivered.unwrap();
            assert_eq!(state(&pool).await, (1, false, false));
            assert!(content_left(&pool).await);
            assert_eq!(
                failures(&records),
                [("WARN", "mail delivery failed", 1, "permanent rejection 550")]
            );
            let logged = serde_json::to_string(&records).unwrap();
            assert!(!logged.contains("5.1.1"), "{logged}");
            assert!(!logged.contains("organizer@example.org"), "{logged}");
        }

        #[tokio::test]
        async fn mail_with_an_unusable_recipient_fails_at_its_first_attempt() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_test_mail(&pool, &unique_token()).await;
            sqlx::query("UPDATE delivery.messages SET recipient = 'no address'")
                .execute(&pool)
                .await
                .unwrap();
            let unreachable = delivery(1);
            let (delivered, records) = logged_while(deliver_due(&pool, &unreachable)).await;
            delivered.unwrap();
            assert_eq!(state(&pool).await, (1, false, true));
            assert!(!content_left(&pool).await);
            assert_eq!(
                failures(&records),
                [("ERROR", "mail failed for good", 1, "invalid recipient")]
            );
        }

        fn in_an_hour() -> time::OffsetDateTime {
            time::OffsetDateTime::now_utc() + time::Duration::HOUR
        }

        #[tokio::test]
        async fn clock_of_the_outbox_moves_on_within_a_transaction() {
            let database = fresh_database().await;
            let mut transaction = database.pool().begin().await.unwrap();
            let first = Tables.now(&mut transaction).await.unwrap();
            let second = Tables.now(&mut transaction).await.unwrap();
            assert!(second > first, "{second} must be later than {first}");
        }

        #[tokio::test]
        async fn mail_that_expired_before_its_first_attempt_never_reaches_the_mail_server() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            let an_hour_ago = in_an_hour() - time::Duration::hours(2);
            enqueue_mail_until(&pool, &token, Some(an_hour_ago)).await;
            let mailpit = delivery(setting_port("ADNT_SMTP_PORT"));
            let (delivered, records) = logged_while(deliver_due(&pool, &mailpit)).await;
            delivered.unwrap();
            assert_eq!(mailpit_count(&token).await, 0);
            assert_eq!(state(&pool).await, (0, false, true));
            assert!(!content_left(&pool).await);
            assert_eq!(
                failures(&records),
                [("ERROR", "mail failed for good", 0, "expired")]
            );
        }

        #[tokio::test]
        async fn mail_that_expires_during_an_outage_fails_with_the_attempts_made() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_mail_until(&pool, &token, Some(in_an_hour())).await;
            for _ in 0..2 {
                deliver_due(&pool, &delivery(1)).await.unwrap();
                make_due(&pool).await;
            }
            assert_eq!(state(&pool).await, (2, false, false));
            sqlx::query("UPDATE delivery.messages SET expires_at = now()")
                .execute(&pool)
                .await
                .unwrap();
            let mailpit = delivery(setting_port("ADNT_SMTP_PORT"));
            let (delivered, records) = logged_while(deliver_due(&pool, &mailpit)).await;
            delivered.unwrap();
            assert_eq!(mailpit_count(&token).await, 0);
            assert_eq!(state(&pool).await, (2, false, true));
            assert!(!content_left(&pool).await);
            assert_eq!(
                failures(&records),
                [("ERROR", "mail failed for good", 2, "expired")]
            );
            let logged = serde_json::to_string(&records).unwrap();
            assert!(!logged.contains("organizer@example.org"), "{logged}");
            assert!(!logged.contains(&token), "{logged}");
        }

        #[tokio::test]
        async fn mail_whose_expiry_is_ahead_is_delivered() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_mail_until(&pool, &token, Some(in_an_hour())).await;
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert_eq!(state(&pool).await, (1, true, false));
            assert_eq!(mailpit_count(&token).await, 1);
        }

        #[tokio::test]
        async fn mail_that_is_due_longest_goes_first() {
            let database = fresh_database().await;
            let pool = database.pool();
            for _ in 0..2 {
                enqueue_test_mail(&pool, &unique_token()).await;
            }
            let ids: Vec<i64> = sqlx::query_scalar("SELECT id FROM delivery.messages ORDER BY id")
                .fetch_all(&pool)
                .await
                .unwrap();
            sqlx::query("UPDATE delivery.messages SET next_attempt_at = now() - interval '1 hour' WHERE id = $1")
                .bind(ids[1])
                .execute(&pool)
                .await
                .unwrap();
            let unreachable = delivery(1);
            let (delivered, records) = logged_while(deliver_due(&pool, &unreachable)).await;
            delivered.unwrap();
            let tried: Vec<i64> = records
                .iter()
                .filter_map(|record| record["fields"]["outbox_id"].as_i64())
                .collect();
            assert_eq!(tried, [ids[1], ids[0]]);
        }

        #[tokio::test]
        async fn retry_delays_grow() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_test_mail(&pool, &unique_token()).await;
            deliver_due(&pool, &delivery(1)).await.unwrap();
            let first = retry_delay_seconds(&pool).await;
            make_due(&pool).await;
            deliver_due(&pool, &delivery(1)).await.unwrap();
            let second = retry_delay_seconds(&pool).await;
            assert!((9.0..=10.0).contains(&first), "first delay was {first}");
            assert!((19.0..=20.0).contains(&second), "second delay was {second}");
        }

        #[tokio::test]
        async fn restart_with_pending_mail() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let options = pool.connect_options().as_ref().clone();
            pool.close().await;

            let restarted = PgPool::connect_with(options).await.unwrap();
            deliver_due(&restarted, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert_eq!(state(&restarted).await, (1, true, false));
            assert_eq!(mailpit_count(&token).await, 1);
        }

        async fn content_left(pool: &PgPool) -> bool {
            sqlx::query_scalar(
                    "SELECT recipient IS NOT NULL OR recipient_name IS NOT NULL OR subject IS NOT NULL OR text_body IS NOT NULL OR html_body IS NOT NULL OR calendar IS NOT NULL FROM delivery.messages",
                )
                .fetch_one(pool)
                .await
                .unwrap()
        }

        #[tokio::test]
        async fn accepted_mail_loses_its_content() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_test_mail(&pool, &unique_token()).await;
            assert!(content_left(&pool).await);
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert_eq!(state(&pool).await, (1, true, false));
            assert!(!content_left(&pool).await);
        }

        #[tokio::test]
        async fn failed_mail_loses_its_content() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_test_mail(&pool, &unique_token()).await;
            deliver_due(&pool, &delivery(1)).await.unwrap();
            assert!(content_left(&pool).await);
            end_the_longest_wait(&pool).await;
            make_due(&pool).await;
            deliver_due(&pool, &delivery(1)).await.unwrap();
            assert_eq!(state(&pool).await, (2, false, true));
            assert!(!content_left(&pool).await);
        }

        #[tokio::test]
        async fn accepted_mail() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let mailpit = delivery(setting_port("ADNT_SMTP_PORT"));
            deliver_due(&pool, &mailpit).await.unwrap();
            make_due(&pool).await;
            deliver_due(&pool, &mailpit).await.unwrap();
            assert_eq!(state(&pool).await, (1, true, false));
            assert_eq!(mailpit_count(&token).await, 1);
        }

        #[tokio::test]
        async fn both_parts_hold_every_link() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            let link = format!("https://adunata.example.org/invitations/{token}");
            let mut connection = pool.acquire().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(&pool, "organizer@example.org").await,
                reference: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Links {token}"),
                text: format!("Answer here: {link}"),
                html: format!("<p>Answer <a href=\"{link}\">here</a>.</p>"),
                language: "en".to_owned(),
                calendar: None,
                expires_at: None,
            };
            queue(&mut connection, &mail).await.unwrap();
            drop(connection);
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            let message = mailpit_message(&token).await;
            assert!(message["Text"].as_str().unwrap().contains(&link));
            assert!(message["HTML"].as_str().unwrap().contains(&link));
        }

        #[tokio::test]
        async fn html_part_is_a_framed_document_in_the_language_of_the_member() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            let mut connection = pool.acquire().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(&pool, "organizer@example.org").await,
                reference: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Frame {token}"),
                text: format!("Plain {token}"),
                html: format!("<p>Rich {token}</p>"),
                language: "de".to_owned(),
                calendar: None,
                expires_at: None,
            };
            queue(&mut connection, &mail).await.unwrap();
            drop(connection);
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            let html = mailpit_message(&token).await["HTML"]
                .as_str()
                .unwrap()
                .trim()
                .to_owned();
            assert!(
                html.starts_with("<!DOCTYPE html><html lang=\"de\">"),
                "{html}"
            );
            assert!(html.ends_with("</html>"), "{html}");
            assert!(html.contains(&format!("<p>Rich {token}</p>")), "{html}");
        }

        #[tokio::test]
        async fn title_with_markup() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            let title = format!("<b>Rehearsal</b> {token}");
            let mut connection = pool.acquire().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(&pool, "organizer@example.org").await,
                reference: None,
                preheader: "Preheader".to_owned(),
                subject: title.clone(),
                text: title.clone(),
                html: format!("<p>{}</p>", delivery_application::escape_html(&title)),
                language: "en".to_owned(),
                calendar: None,
                expires_at: None,
            };
            queue(&mut connection, &mail).await.unwrap();
            drop(connection);
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            let html = mailpit_message(&token).await["HTML"]
                .as_str()
                .unwrap()
                .to_owned();
            assert!(html.contains("&lt;b&gt;Rehearsal&lt;/b&gt;"), "{html}");
            assert!(!html.contains("<b>"), "{html}");
        }

        #[tokio::test]
        async fn mail_to_a_member_carries_the_name() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            sqlx::query(
                    "INSERT INTO roster.members (first_name, last_name, mail, language) VALUES ('Ada', 'Lovelace', 'ada@example.org', 'en')",
                )
                .execute(&pool)
                .await
                .unwrap();
            let mut connection = pool.acquire().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(&pool, "ada@example.org").await,
                reference: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Named {token}"),
                text: token.clone(),
                html: format!("<p>{token}</p>"),
                language: "en".to_owned(),
                calendar: None,
                expires_at: None,
            };
            queue(&mut connection, &mail).await.unwrap();
            drop(connection);
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            let message = mailpit_message(&token).await;
            assert_eq!(message["To"][0]["Name"], "Ada Lovelace");
            assert_eq!(message["To"][0]["Address"], "ada@example.org");
        }

        #[tokio::test]
        async fn action_fails_after_its_mail_was_added() {
            let database = fresh_database().await;
            let pool = database.pool();
            let mut transaction = pool.begin().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(&pool, "organizer@example.org").await,
                reference: None,
                preheader: "Preheader".to_owned(),
                subject: "Rolled back".to_owned(),
                text: "Rolled back".to_owned(),
                html: "<p>Rolled back</p>".to_owned(),
                language: "en".to_owned(),
                calendar: None,
                expires_at: None,
            };
            queue(&mut transaction, &mail).await.unwrap();
            transaction.rollback().await.unwrap();
            let mails: i64 = sqlx::query_scalar("SELECT count(*) FROM delivery.messages")
                .fetch_one(&pool)
                .await
                .unwrap();
            assert_eq!(mails, 0, "a rolled back action must take its mail with it");
        }

        const CALENDAR: &str = "BEGIN:VCALENDAR\r\nSUMMARY:Chorprobe in Drübeck mit Gäste-Öffnung\r\nEND:VCALENDAR\r\n";

        async fn enqueue_calendar_mail(pool: &PgPool, token: &str) {
            let mut connection = pool.acquire().await.unwrap();
            let mail = NewMessage {
                recipient: recipient_at(pool, "organizer@example.org").await,
                reference: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Calendar {token}"),
                text: format!("Plain {token}"),
                html: format!("<p>Rich {token}</p>"),
                language: "en".to_owned(),
                calendar: Some(CALENDAR.to_owned()),
                expires_at: None,
            };
            queue(&mut connection, &mail).await.unwrap();
        }

        async fn assert_calendar_attachment(token: &str) {
            let message = mailpit_message(token).await;
            assert!(message["Text"].as_str().unwrap().contains(token));
            assert!(message["HTML"].as_str().unwrap().contains(token));
            let attachments = message["Attachments"].as_array().unwrap();
            assert_eq!(attachments.len(), 1, "{message}");
            let attachment = &attachments[0];
            assert_eq!(attachment["FileName"], "gathering.ics");
            assert_eq!(attachment["ContentType"], "text/calendar");
            let id = message["ID"].as_str().unwrap();
            let port = setting_port("MAILPIT_UI_PORT");
            let raw =
                String::from_utf8(mailpit_raw(port, &format!("/api/v1/message/{id}/raw")).await)
                    .unwrap();
            assert!(
                raw.to_ascii_lowercase()
                    .contains("content-type: text/calendar; charset=utf-8"),
                "{raw}"
            );
            let part_id = attachment["PartID"].as_str().unwrap();
            let content = mailpit_raw(port, &format!("/api/v1/message/{id}/part/{part_id}")).await;
            assert_eq!(content, CALENDAR.as_bytes());
        }

        #[tokio::test]
        async fn mail_with_a_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_calendar_mail(&pool, &token).await;
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert_calendar_attachment(&token).await;
            assert!(!content_left(&pool).await);
        }

        #[tokio::test]
        async fn mail_without_a_calendar_file_has_no_attachment() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            let message = mailpit_message(&token).await;
            assert_eq!(message["Attachments"].as_array().map_or(0, Vec::len), 0);
            assert!(message["Text"].as_str().unwrap().contains(&token));
            assert!(message["HTML"].as_str().unwrap().contains(&token));
        }

        #[tokio::test]
        async fn retry_keeps_the_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_calendar_mail(&pool, &token).await;
            deliver_due(&pool, &delivery(1)).await.unwrap();
            let kept: Option<String> = sqlx::query_scalar("SELECT calendar FROM delivery.messages")
                .fetch_one(&pool)
                .await
                .unwrap();
            assert_eq!(kept.as_deref(), Some(CALENDAR));
            make_due(&pool).await;
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert_eq!(state(&pool).await, (2, true, false));
            assert_calendar_attachment(&token).await;
        }

        #[tokio::test]
        async fn failed_mail_loses_its_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_calendar_mail(&pool, &unique_token()).await;
            end_the_longest_wait(&pool).await;
            deliver_due(&pool, &delivery(1)).await.unwrap();
            assert_eq!(state(&pool).await, (1, false, true));
            assert!(!content_left(&pool).await);
        }

        #[tokio::test]
        async fn finished_mail_cannot_keep_its_calendar_file_or_the_name() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_calendar_mail(&pool, &unique_token()).await;
            for (calendar, name) in [("calendar", "NULL"), ("NULL", "recipient_name")] {
                let finish = format!(
                    "UPDATE delivery.messages SET sent_at = now(), recipient = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = {calendar}, recipient_name = {name}"
                );
                let refused = sqlx::query(sqlx::AssertSqlSafe(finish))
                    .execute(&pool)
                    .await;
                assert!(refused.is_err(), "{calendar} {name}");
            }
        }

        #[tokio::test]
        async fn permanent_failure() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_test_mail(&pool, &unique_token()).await;
            let unreachable = delivery(1);
            let (delivered, first) = logged_while(deliver_due(&pool, &unreachable)).await;
            delivered.unwrap();
            assert_eq!(state(&pool).await, (1, false, false));
            end_the_longest_wait(&pool).await;
            make_due(&pool).await;
            let (delivered, last) = logged_while(deliver_due(&pool, &unreachable)).await;
            delivered.unwrap();
            assert_eq!(state(&pool).await, (2, false, true));
            assert_eq!(
                failures(&first),
                [("WARN", "mail delivery failed", 1, "connection")]
            );
            assert_eq!(
                failures(&last),
                [("ERROR", "mail failed for good", 2, "connection")]
            );
        }
    }
}
