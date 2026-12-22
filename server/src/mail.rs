use std::fmt::Write;
use std::time::Duration;

use lettre::message::header::ContentType;
use lettre::message::header::{HeaderName, HeaderValue};
use lettre::message::{Attachment, Mailbox, MultiPart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};
use sqlx::{PgConnection, PgPool};
use time::OffsetDateTime;

use fluent_bundle::FluentArgs;

use crate::configuration::{Encryption, LegalLinks, Smtp};
use crate::localization;

const BATCH_SIZE: usize = 10;

pub type Transport = AsyncSmtpTransport<Tokio1Executor>;

pub struct Mail {
    /// The bare mail address. Delivery adds the display name of the member.
    pub recipient: String,
    pub member_id: Option<i64>,
    pub invitation_id: Option<i64>,
    /// The project whose mail this is, so the mail state of a member in a project can be read from its newest mail.
    pub project_id: Option<i64>,
    pub subject: String,
    /// The hidden text a mail client shows next to the subject in the inbox. Only the HTML part carries it.
    pub preheader: String,
    pub text: String,
    /// The content of the HTML part. `enqueue` puts it into the frame after the preheader.
    pub html: String,
    /// The language of the recipient, such as `de`, which the HTML part declares.
    pub language: String,
    /// The calendar file sent as the attachment `gathering.ics`.
    pub calendar: Option<String>,
    /// The name of the ensemble, which `enqueue` puts above the card and at the start of the plain text.
    pub ensemble_name: Option<String>,
}

/// What every mail of the instance shows besides its content: the legal links of the footer and the name of the ensemble.
#[derive(Clone, Debug, Default)]
pub struct Instance {
    pub legal_links: LegalLinks,
    pub ensemble_name: Option<String>,
}

pub struct Delivery {
    pub transport: Transport,
    pub sender: Mailbox,
    pub max_attempts: i32,
    /// While mail confinement is on, the address that receives every mail instead of its recipient.
    pub confine_to: Option<lettre::Address>,
}

#[derive(sqlx::FromRow)]
struct PendingMail {
    id: i64,
    recipient: String,
    recipient_name: Option<String>,
    subject: String,
    text_body: String,
    html_body: String,
    calendar: Option<String>,
    attempts: i32,
}

/// Escapes a text for the HTML part of a mail. Every value that people entered passes through it.
pub fn escape_html(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

const PAGE: (&str, &str) = ("#eef1f2", "#10161a");
const SURFACE: (&str, &str) = ("#ffffff", "#1a2329");
const TEXT: (&str, &str) = ("#17232b", "#f1f4f5");
pub const SEPARATOR: (&str, &str) = ("#c9d1d6", "#36434b");
/// Colour of muted text, such as notes and dates, in the light and in the dark scheme.
pub const MUTED: (&str, &str) = ("#55646d", "#a9b6bd");
pub const STRIP_EDGE: (&str, &str) = ("#7c8a93", "#7f8d96");
const BUTTON: (&str, &str) = ("#2f4a5a", "#9cc3d5");
const BUTTON_LABEL: (&str, &str) = ("#ffffff", "#0d1b22");
/// The fonts of the device, so that the mail loads nothing.
const FONTS: &str = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/// The style element of the frame: links in the text colour, the dark scheme for mail clients that honour it and a surface from edge to edge on screens up to 480 px. No rule for the text colour reaches the button or muted text, which have their own colours in each scheme.
fn frame_style() -> String {
    let (page_light, page_dark) = PAGE;
    let (surface_dark, separator_dark) = (SURFACE.1, SEPARATOR.1);
    let (text_light, text_dark) = TEXT;
    let separator_light = SEPARATOR.0;
    let (muted_dark, edge_dark) = (MUTED.1, STRIP_EDGE.1);
    let (button_dark, label_dark) = (BUTTON.1, BUTTON_LABEL.1);
    format!(
        "a {{ color: {text_light}; text-decoration: underline; }} hr {{ border: 0; border-top: 1px solid {separator_light}; }} @media (prefers-color-scheme: dark) {{ .letterhead {{ color: {text_dark} !important; }} body, .page {{ background: {page_dark} !important; }} .surface {{ background: {surface_dark} !important; border-color: {separator_dark} !important; }} .content, .content p:not(.muted), a:not(.button) {{ color: {text_dark} !important; }} .content .muted {{ color: {muted_dark} !important; }} .content a.button {{ background: {button_dark} !important; color: {label_dark} !important; }} .content .strip {{ border-color: {edge_dark} !important; }} .content .strip td {{ border-color: {separator_dark} !important; }} hr {{ border-top-color: {separator_dark} !important; }} }} @media (max-width: 480px) {{ .letterhead {{ padding: 16px 20px 0 !important; font-size: 16px !important; line-height: 22px !important; }} .gutter {{ padding: 0 !important; }} .surface {{ border-left: 0 !important; border-right: 0 !important; border-radius: 0 !important; }} }} body {{ margin: 0; background: {page_light}; }}"
    )
}

/// The main action of a mail: a link styled as a button. Inline styles carry the light scheme, the style element the dark one.
pub fn button(link: &str, label: &str) -> String {
    let (background, color) = (BUTTON.0, BUTTON_LABEL.0);
    format!(
        "<a class=\"button\" href=\"{}\" style=\"display: inline-block; background: {background}; color: {color}; font-weight: 600; text-decoration: none; padding: 13px 28px; border-radius: 8px;\">{}</a>",
        escape_html(link),
        escape_html(label)
    )
}

pub fn heading(text: &str) -> String {
    format!(
        "<h1 style=\"margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 26px; line-height: 1.2; font-weight: 700;\">{}</h1>",
        escape_html(text)
    )
}

pub fn muted(text: &str, margin: &str) -> String {
    let color = MUTED.0;
    format!(
        "<p class=\"muted\" style=\"margin: {margin}; color: {color}; font-size: 14px; line-height: 20px;\">{}</p>",
        escape_html(text)
    )
}

/// The footer that links the privacy notice and the imprint, labelled in the given language, as plain text and as HTML. Both are empty when neither address is set.
pub fn legal_footer(legal_links: &LegalLinks, language: &str) -> (String, String) {
    let localizer = localization::localizer();
    let links: Vec<(String, &String)> = [
        ("privacy-notice", &legal_links.privacy),
        ("imprint", &legal_links.imprint),
    ]
    .into_iter()
    .filter_map(|(id, url)| {
        url.as_ref()
            .map(|url| (localizer.message(language, id, &FluentArgs::new()), url))
    })
    .collect();
    if links.is_empty() {
        return (String::new(), String::new());
    }
    let mut text = String::from("\n--\n");
    let mut html = String::from("<hr>");
    for (label, url) in links {
        writeln!(text, "{label}: {url}").expect("writing to a string cannot fail");
        write!(
            html,
            "<p><a href=\"{}\">{}</a></p>",
            escape_html(url),
            escape_html(&label)
        )
        .expect("writing to a string cannot fail");
    }
    (text, html)
}

fn letterhead(ensemble_name: Option<&str>) -> String {
    let color = TEXT.0;
    ensemble_name.map_or_else(String::new, |name| {
        format!(
            "<p class=\"letterhead\" style=\"max-width: 560px; margin: 0 auto 12px; padding: 0 4px; text-align: left; color: {color}; font-family: Georgia, 'Times New Roman', serif; font-size: 18px; line-height: 24px; font-weight: 700;\">{}</p>",
            escape_html(name)
        )
    })
}

/// Puts the HTML part of a mail into a complete document with the language of the recipient and the escaped subject as its title, and starts its body with the hidden escaped preheader. Inline styles carry the light scheme, so a mail client that drops the style element still shows the surface as a card. The surface is at most 560 px wide, and the tables of the frame are marked as presentation.
fn framed(
    html: &str,
    subject: &str,
    preheader: &str,
    language: &str,
    ensemble_name: Option<&str>,
) -> String {
    let preheader = escape_html(preheader);
    let letterhead = letterhead(ensemble_name);
    let title = escape_html(subject);
    let language = escape_html(language);
    let style = frame_style();
    let (page, surface, text, separator) = (PAGE.0, SURFACE.0, TEXT.0, SEPARATOR.0);
    format!(
        "<!DOCTYPE html><html lang=\"{language}\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"color-scheme\" content=\"light dark\"><meta name=\"supported-color-schemes\" content=\"light dark\"><title>{title}</title><style>{style}</style></head><body style=\"margin: 0; padding: 0; background: {page};\"><div style=\"display:none; mso-hide:all;\">{preheader}</div><table role=\"presentation\" class=\"page\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background: {page};\"><tr><td class=\"gutter\" align=\"center\" style=\"padding: 24px 16px;\">{letterhead}<table role=\"presentation\" class=\"surface\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width: 560px; background: {surface}; border: 1px solid {separator}; border-radius: 12px;\"><tr><td class=\"content\" style=\"padding: 20px; font-family: {FONTS}; font-size: 16px; line-height: 24px; color: {text}; text-align: left; overflow-wrap: anywhere; word-break: break-word;\">{html}</td></tr></table></td></tr></table></body></html>"
    )
}

pub fn transport(smtp: &Smtp) -> Result<Transport, lettre::transport::smtp::Error> {
    let builder = match smtp.encryption {
        Encryption::StartTls => Transport::starttls_relay(&smtp.host)?,
        Encryption::Tls => Transport::relay(&smtp.host)?,
        Encryption::None => Transport::builder_dangerous(&smtp.host),
    }
    .port(smtp.port);
    let builder = match (&smtp.username, &smtp.password) {
        (Some(username), Some(password)) => {
            builder.credentials(Credentials::new(username.clone(), password.clone()))
        }
        _ => builder,
    };
    Ok(builder.build())
}

/// Adds a mail to the outbox. The HTML part goes in inside the frame with its preheader, and the plain text starts with the name of the ensemble if it is set.
pub async fn enqueue(connection: &mut PgConnection, mail: &Mail) -> Result<(), sqlx::Error> {
    let ensemble_name = mail.ensemble_name.as_deref();
    sqlx::query("INSERT INTO mail_outbox (recipient, member_id, invitation_id, subject, text_body, html_body, calendar, project_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)")
        .bind(&mail.recipient)
        .bind(mail.member_id)
        .bind(mail.invitation_id)
        .bind(&mail.subject)
        .bind(plain_text(&mail.text, ensemble_name))
        .bind(framed(
            &mail.html,
            &mail.subject,
            &mail.preheader,
            &mail.language,
            ensemble_name,
        ))
        .bind(&mail.calendar)
        .bind(mail.project_id)
        .execute(connection)
        .await
        .map(|_| ())
}

/// Deletes every mail about the given invitations that still waits in the outbox. Sent and failed mail stays as the record of the newest mail. A mail that is being delivered is waited for and stays once it is sent.
pub async fn drop_waiting(
    connection: &mut PgConnection,
    invitation_ids: &[i64],
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM mail_outbox WHERE invitation_id = ANY($1) AND sent_at IS NULL AND failed_at IS NULL")
        .bind(invitation_ids)
        .execute(connection)
        .await
        .map(|_| ())
}

pub async fn delete_of_invitations(
    connection: &mut PgConnection,
    invitation_ids: &[i64],
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM mail_outbox WHERE invitation_id = ANY($1)")
        .bind(invitation_ids)
        .execute(connection)
        .await
        .map(|_| ())
}

pub async fn delete_of_projects(
    connection: &mut PgConnection,
    project_ids: &[i64],
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM mail_outbox WHERE project_id = ANY($1)")
        .bind(project_ids)
        .execute(connection)
        .await
        .map(|_| ())
}

pub async fn detach_waiting_queued_at(
    connection: &mut PgConnection,
    invitation_ids: &[i64],
    queued_at: OffsetDateTime,
) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE mail_outbox SET invitation_id = NULL WHERE invitation_id = ANY($1) AND created_at = $2 AND sent_at IS NULL AND failed_at IS NULL")
        .bind(invitation_ids)
        .bind(queued_at)
        .execute(connection)
        .await
        .map(|_| ())
}

fn plain_text(text: &str, ensemble_name: Option<&str>) -> String {
    ensemble_name.map_or_else(|| text.to_owned(), |name| format!("{name}\n\n{text}"))
}

pub async fn run(pool: PgPool, delivery: Delivery, interval: Duration) {
    loop {
        if let Err(error) = deliver_due(&pool, &delivery).await {
            tracing::error!(error = %error, "mail outbox could not be processed");
        }
        tokio::time::sleep(interval).await;
    }
}

/// Delivers due mail, each in its own transaction, so a mail the server accepted stays marked as sent whatever happens to the next one.
pub async fn deliver_due(pool: &PgPool, delivery: &Delivery) -> Result<(), sqlx::Error> {
    for _ in 0..BATCH_SIZE {
        let mut transaction = pool.begin().await?;
        let pending: Option<PendingMail> = sqlx::query_as(
            "SELECT outbox.id, COALESCE(members.mail, outbox.recipient) AS recipient, members.first_name || ' ' || members.last_name AS recipient_name, outbox.subject, outbox.text_body, outbox.html_body, outbox.calendar, outbox.attempts FROM mail_outbox outbox LEFT JOIN members ON members.id = outbox.member_id WHERE outbox.sent_at IS NULL AND outbox.failed_at IS NULL AND outbox.next_attempt_at <= now() ORDER BY outbox.id LIMIT 1 FOR UPDATE OF outbox SKIP LOCKED",
        )
        .fetch_optional(&mut *transaction)
        .await?;
        let Some(mail) = pending else {
            return transaction.commit().await;
        };
        if let Err(failure) = send(delivery, &mail).await {
            tracing::warn!(
                outbox_id = mail.id,
                attempt = mail.attempts + 1,
                %failure,
                "mail delivery failed"
            );
            schedule_retry(&mut transaction, &mail, delivery.max_attempts).await?;
        } else {
            mark_sent(&mut transaction, mail.id).await?;
        }
        transaction.commit().await?;
    }
    Ok(())
}

/// Sends one mail, to the redirect address while mail confinement is on. A failure names only its kind, because messages from mail servers often repeat the recipient.
async fn send(delivery: &Delivery, mail: &PendingMail) -> Result<(), String> {
    let address: lettre::Address = mail
        .recipient
        .parse()
        .map_err(|_| "invalid recipient".to_owned())?;
    let builder = Message::builder().from(delivery.sender.clone());
    let builder = match &delivery.confine_to {
        Some(redirect) => {
            builder
                .to(Mailbox::new(None, redirect.clone()))
                .raw_header(HeaderValue::new(
                    HeaderName::new_from_ascii_str("X-Original-To"),
                    address.to_string(),
                ))
        }
        None => builder.to(Mailbox::new(mail.recipient_name.clone(), address)),
    };
    let alternative =
        MultiPart::alternative_plain_html(mail.text_body.clone(), mail.html_body.clone());
    let body = match &mail.calendar {
        Some(calendar) => MultiPart::mixed().multipart(alternative).singlepart(
            Attachment::new("gathering.ics".to_owned()).body(
                calendar.clone(),
                ContentType::parse("text/calendar; charset=utf-8")
                    .expect("the content type is valid"),
            ),
        ),
        None => alternative,
    };
    let message = builder
        .subject(&mail.subject)
        .multipart(body)
        .map_err(|_| "invalid message".to_owned())?;
    delivery
        .transport
        .send(message)
        .await
        .map(|_| ())
        .map_err(|error| failure_kind(&error))
}

/// Describes a failed delivery without data from the mail server. Client errors are fixed texts of lettre and therefore safe to log.
fn failure_kind(error: &lettre::transport::smtp::Error) -> String {
    if error.is_client() {
        error.to_string()
    } else if error.is_permanent() {
        "permanent rejection".to_owned()
    } else if error.is_transient() {
        "temporary rejection".to_owned()
    } else if error.is_tls() || failed_handshake(error) {
        "encryption".to_owned()
    } else if error.is_timeout() {
        "timeout".to_owned()
    } else {
        "connection".to_owned()
    }
}

/// lettre reports a failed TLS handshake, such as a rejected certificate, as a connection error. tokio-rustls hands the error of rustls on inside an I/O error of kind `InvalidData`. An I/O error of that kind without an inner error, such as invalid UTF-8 in a reply of the mail server, is no handshake.
fn failed_handshake(error: &(dyn std::error::Error + 'static)) -> bool {
    std::iter::successors(error.source(), |cause| cause.source()).any(|cause| {
        cause.downcast_ref::<std::io::Error>().is_some_and(|io| {
            io.kind() == std::io::ErrorKind::InvalidData && io.get_ref().is_some()
        })
    })
}

async fn mark_sent(connection: &mut PgConnection, id: i64) -> Result<(), sqlx::Error> {
    sqlx::query("UPDATE mail_outbox SET sent_at = now(), attempts = attempts + 1, recipient = NULL, subject = NULL, text_body = NULL, html_body = NULL, calendar = NULL WHERE id = $1")
        .bind(id)
        .execute(connection)
        .await
        .map(|_| ())
}

async fn schedule_retry(
    connection: &mut PgConnection,
    mail: &PendingMail,
    max_attempts: i32,
) -> Result<(), sqlx::Error> {
    let attempts = mail.attempts + 1;
    sqlx::query(
        "UPDATE mail_outbox SET attempts = $2, next_attempt_at = now() + make_interval(secs => LEAST(10 * power(2, $2 - 1), 3600)), failed_at = CASE WHEN $2 >= $3 THEN now() END, recipient = CASE WHEN $2 < $3 THEN recipient END, subject = CASE WHEN $2 < $3 THEN subject END, text_body = CASE WHEN $2 < $3 THEN text_body END, html_body = CASE WHEN $2 < $3 THEN html_body END, calendar = CASE WHEN $2 < $3 THEN calendar END WHERE id = $1",
    )
    .bind(mail.id)
    .bind(attempts)
    .bind(max_attempts)
    .execute(connection)
    .await
    .map(|_| ())
}

#[deprecated(
    note = "transitional receiver of a Roster event in the old code of Delivery, removed by the change that moves Delivery"
)]
pub async fn withdraw_of_member(
    connection: &mut PgConnection,
    member_id: i64,
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM mail_outbox WHERE member_id = $1")
        .bind(member_id)
        .execute(connection)
        .await
        .map(|_| ())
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
            username: None,
            password: None,
        }
    }

    pub fn delivery(port: u16) -> Delivery {
        Delivery {
            transport: transport(&smtp(port, Encryption::None)).unwrap(),
            sender: "Adunata <adunata@example.org>".parse().unwrap(),
            max_attempts: 3,
            confine_to: None,
        }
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

    #[test]
    fn escape_every_character_with_meaning_in_html() {
        assert_eq!(
            escape_html(r#"<a href="x" title='y'>&</a>"#),
            "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;"
        );
    }

    #[test]
    fn frame_states_the_language() {
        assert!(
            framed("<p>Hallo</p>", "Einladung", "Preheader", "de", None)
                .contains("<html lang=\"de\">")
        );
    }

    #[test]
    fn frame_escapes_the_subject_in_its_title() {
        let document = framed("<p>Text</p>", "<b>Rehearsal</b>", "Preheader", "en", None);
        assert!(
            document.contains("<title>&lt;b&gt;Rehearsal&lt;/b&gt;</title>"),
            "{document}"
        );
        assert!(!document.contains("<b>"), "{document}");
    }

    #[test]
    fn frame_marks_its_tables_as_presentation() {
        let document = framed("<p>Text</p>", "Subject", "Preheader", "en", None);
        assert_eq!(document.matches("<table").count(), 2);
        assert_eq!(document.matches("<table role=\"presentation\"").count(), 2);
    }

    #[test]
    fn frame_colours_links_in_each_scheme() {
        let style = frame_style();
        let (light, dark) = style
            .split_once("@media (prefers-color-scheme: dark)")
            .unwrap();
        assert!(
            light.contains(&format!("a {{ color: {};", TEXT.0)),
            "{style}"
        );
        assert!(
            dark.contains(&format!("a:not(.button) {{ color: {} !important;", TEXT.1)),
            "{style}"
        );
    }

    #[test]
    fn rules_of_the_style() {
        let style = frame_style();
        let (light, rest) = style
            .split_once("@media (prefers-color-scheme: dark)")
            .unwrap();
        let (dark, narrow) = rest.split_once("@media (max-width: 480px)").unwrap();
        assert!(
            dark.contains(
                ".content a.button { background: #9cc3d5 !important; color: #0d1b22 !important; }"
            ),
            "{style}"
        );
        assert!(
            dark.contains(".content .muted { color: #a9b6bd !important; }"),
            "{style}"
        );
        assert!(!light.contains("#9cc3d5") && !narrow.contains("#9cc3d5"));
        assert!(!narrow.contains("button"), "{narrow}");
        for rule in style
            .split('}')
            .filter(|rule| rule.contains("color:") && rule.contains("!important"))
        {
            let selectors = rule.split('{').next().unwrap();
            for selector in selectors.split(',').map(str::trim) {
                let reaches_button =
                    selector == "a" || selector == ".content a" || selector.ends_with(" a");
                let reaches_muted = selector == ".content p" || selector == "p";
                assert!(!reaches_button && !reaches_muted, "{rule}");
            }
        }
    }

    #[test]
    fn button_carries_the_light_scheme_inline() {
        let button = button(
            "https://adunata.example.org/invitation#1",
            "Jetzt antworten",
        );
        assert!(
            button.starts_with(
                "<a class=\"button\" href=\"https://adunata.example.org/invitation#1\""
            )
        );
        assert!(button.contains(
            "background: #2f4a5a; color: #ffffff; font-weight: 600; text-decoration: none;"
        ));
        assert!(button.contains("border-radius: 8px;"));
        assert!(button.ends_with(">Jetzt antworten</a>"));
    }

    #[test]
    fn frame_loads_nothing_from_a_network() {
        let document = framed("", "Subject", "Preheader", "en", None);
        assert!(!document.contains("http"), "{document}");
        assert!(!document.contains("url("), "{document}");
    }

    #[test]
    fn frame_breaks_long_links() {
        assert!(
            framed("", "Subject", "Preheader", "en", None).contains("overflow-wrap: anywhere;")
        );
    }

    #[test]
    fn frame_keeps_the_content() {
        let content =
            "<p>Answer <a href=\"https://adunata.example.org/invitation#1\">here</a>.</p>";
        assert!(framed(content, "Subject", "Preheader", "en", None).contains(content));
    }

    #[test]
    fn frame_shows_the_escaped_name_above_the_surface() {
        let document = framed(
            "<p>Text</p>",
            "Subject",
            "Preheader",
            "en",
            Some("<b>Lindenhall</b> & Friends"),
        );
        let (_, rest) = document.split_once("<td class=\"gutter\"").unwrap();
        let (between, _) = rest.split_once("<table").unwrap();
        assert!(
            between.contains(">&lt;b&gt;Lindenhall&lt;/b&gt; &amp; Friends</p>"),
            "{between}"
        );
        assert!(between.contains("class=\"letterhead\""), "{between}");
        assert!(
            between.contains("font-family: Georgia, 'Times New Roman', serif; font-size: 18px;"),
            "{between}"
        );
        assert!(!document.contains("<b>"), "{document}");
    }

    #[test]
    fn frame_without_a_name_holds_nothing_above_the_surface() {
        let document = framed("<p>Text</p>", "Subject", "Preheader", "en", None);
        assert!(
            document.contains(
                "style=\"padding: 24px 16px;\"><table role=\"presentation\" class=\"surface\""
            ),
            "{document}"
        );
    }

    #[test]
    fn frame_starts_the_body_with_the_hidden_escaped_preheader() {
        let document = framed("<p>Text</p>", "Subject", "Come & <b>see</b>", "en", None);
        let (_, body) = document.split_once("<body").unwrap();
        let (_, body) = body.split_once('>').unwrap();
        assert!(
            body.starts_with(
                "<div style=\"display:none; mso-hide:all;\">Come &amp; &lt;b&gt;see&lt;/b&gt;</div><table role=\"presentation\" class=\"page\""
            ),
            "{body}"
        );
    }

    #[test]
    fn letterhead_in_the_dark_scheme_and_on_narrow_screens() {
        let style = frame_style();
        let (_, rest) = style
            .split_once("@media (prefers-color-scheme: dark)")
            .unwrap();
        let (dark, narrow) = rest.split_once("@media (max-width: 480px)").unwrap();
        assert!(
            dark.contains(&format!(".letterhead {{ color: {} !important; }}", TEXT.1)),
            "{style}"
        );
        assert!(
            narrow.contains(
                ".letterhead { padding: 16px 20px 0 !important; font-size: 16px !important;"
            ),
            "{style}"
        );
    }

    #[test]
    fn plain_text_starts_with_the_name() {
        assert_eq!(
            plain_text("Hello", Some("Vocal Ensemble Lindenhall")),
            "Vocal Ensemble Lindenhall\n\nHello"
        );
        assert_eq!(plain_text("Hello", None), "Hello");
    }

    #[derive(Debug)]
    struct Wrapped(std::io::Error);

    impl std::fmt::Display for Wrapped {
        fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
            formatter.write_str("wrapped")
        }
    }

    impl std::error::Error for Wrapped {
        fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
            Some(&self.0)
        }
    }

    #[test]
    fn invalid_data_below_the_error_is_a_failed_handshake() {
        let rejected = Wrapped(std::io::Error::new(
            std::io::ErrorKind::InvalidData,
            "invalid peer certificate",
        ));
        assert!(failed_handshake(&rejected));
    }

    #[test]
    fn invalid_data_without_inner_error_is_no_failed_handshake() {
        let garbled = Wrapped(std::io::Error::from(std::io::ErrorKind::InvalidData));
        assert!(!failed_handshake(&garbled));
    }

    #[test]
    fn refused_connection_is_no_failed_handshake() {
        let refused = Wrapped(std::io::Error::from(std::io::ErrorKind::ConnectionRefused));
        assert!(!failed_handshake(&refused));
    }

    mod integration {
        use super::*;
        use crate::database::testing::fresh_database;
        use crate::mail::testing::{
            delivery, mailpit_get, mailpit_message, mailpit_raw, setting_port, smtp, unique_token,
        };
        use crate::test_logs::captured_logs;
        use tokio::io::{AsyncReadExt, AsyncWriteExt};

        fn confined_delivery() -> Delivery {
            Delivery {
                confine_to: Some("test@example.org".parse().unwrap()),
                ..delivery(setting_port("ADNT_SMTP_PORT"))
            }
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
            let member_id: i64 = sqlx::query_scalar(
                    "INSERT INTO members (first_name, last_name, mail, language) VALUES ('Ada', 'Lovelace', 'ada@example.org', 'en') RETURNING id",
                )
                .fetch_one(pool)
                .await
                .unwrap();
            let mut connection = pool.acquire().await.unwrap();
            let mail = Mail {
                recipient: "ada@example.org".to_owned(),
                member_id: Some(member_id),
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Invitation {token}"),
                text: format!("Plain {token}"),
                html: format!("<p>Rich {token}</p>"),
                language: "en".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
        }

        #[tokio::test]
        async fn mail_of_a_project_keeps_its_project_after_delivery() {
            let database = fresh_database().await;
            let pool = database.pool();
            let project: i64 =
                sqlx::query_scalar("INSERT INTO projects (name) VALUES ('Passion') RETURNING id")
                    .fetch_one(&pool)
                    .await
                    .unwrap();
            let mut connection = pool.acquire().await.unwrap();
            let mail = Mail {
                recipient: "clara@example.org".to_owned(),
                member_id: None,
                invitation_id: None,
                project_id: Some(project),
                preheader: String::new(),
                subject: "Einladung".to_owned(),
                text: String::new(),
                html: String::new(),
                language: "de".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
            let id: i64 = sqlx::query_scalar("SELECT id FROM mail_outbox")
                .fetch_one(&pool)
                .await
                .unwrap();
            mark_sent(&mut connection, id).await.unwrap();
            let stored: Option<i64> = sqlx::query_scalar("SELECT project_id FROM mail_outbox")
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
                let id: i64 =
                    sqlx::query_scalar("INSERT INTO projects (name) VALUES ($1) RETURNING id")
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
                let mail = Mail {
                    recipient: "clara@example.org".to_owned(),
                    member_id: None,
                    invitation_id: None,
                    project_id,
                    preheader: String::new(),
                    subject: subject.to_owned(),
                    text: String::new(),
                    html: String::new(),
                    language: "de".to_owned(),
                    calendar: None,
                    ensemble_name: None,
                };
                enqueue(&mut connection, &mail).await.unwrap();
            }
            let ids: Vec<i64> = sqlx::query_scalar("SELECT id FROM mail_outbox ORDER BY id")
                .fetch_all(&pool)
                .await
                .unwrap();
            mark_sent(&mut connection, ids[0]).await.unwrap();
            sqlx::query("UPDATE mail_outbox SET failed_at = now(), recipient = NULL, subject = NULL, text_body = NULL, html_body = NULL WHERE id = $1")
                .bind(ids[1])
                .execute(&pool)
                .await
                .unwrap();
            delete_of_projects(&mut connection, &projects[..1])
                .await
                .unwrap();
            let left: Vec<i64> = sqlx::query_scalar("SELECT id FROM mail_outbox ORDER BY id")
                .fetch_all(&pool)
                .await
                .unwrap();
            assert_eq!(left, ids[3..]);
        }

        #[tokio::test]
        async fn drop_waiting_keeps_sent_mail_and_other_invitations() {
            let database = fresh_database().await;
            let pool = database.pool();
            let gathering = crate::invitations::testing::gathering(&pool, "Probe", 3, 4).await;
            let mut invitation_ids = Vec::new();
            for first_name in ["Clara", "Ben"] {
                let member = crate::invitations::testing::member(&pool, first_name, "de").await;
                let id: i64 = sqlx::query_scalar("INSERT INTO invitations (gathering_id, member_id, notified) VALUES ($1, $2, true) RETURNING id")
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
                let mail = Mail {
                    recipient: "clara@example.org".to_owned(),
                    member_id: None,
                    invitation_id: Some(invitation_id),
                    project_id: None,
                    preheader: String::new(),
                    subject: subject.to_owned(),
                    text: String::new(),
                    html: String::new(),
                    language: "de".to_owned(),
                    calendar: None,
                    ensemble_name: None,
                };
                enqueue(&mut connection, &mail).await.unwrap();
            }
            let sent: i64 = sqlx::query_scalar("SELECT id FROM mail_outbox WHERE subject = 'sent'")
                .fetch_one(&pool)
                .await
                .unwrap();
            mark_sent(&mut connection, sent).await.unwrap();
            drop_waiting(&mut connection, &invitation_ids[..1])
                .await
                .unwrap();
            let left: Vec<(i64, Option<String>)> =
                sqlx::query_as("SELECT invitation_id, subject FROM mail_outbox ORDER BY id")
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
            let mut connection = pool.acquire().await.unwrap();
            let mail = Mail {
                recipient: "organizer@example.org".to_owned(),
                member_id: None,
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Response {token}"),
                text: format!("Plain {token}"),
                html: format!("<p>Rich {token}</p>"),
                language: "en".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
        }

        async fn state(pool: &PgPool) -> (i32, bool, bool) {
            sqlx::query_as(
                "SELECT attempts, sent_at IS NOT NULL, failed_at IS NOT NULL FROM mail_outbox",
            )
            .fetch_one(pool)
            .await
            .unwrap()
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

            sqlx::query("UPDATE mail_outbox SET next_attempt_at = now()")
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
            let outbox_id: i64 = sqlx::query_scalar("SELECT id FROM mail_outbox")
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

        #[tokio::test]
        async fn server_offers_no_encryption() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            enqueue_test_mail(&pool, &token).await;
            let port = setting_port("ADNT_SMTP_PORT");
            let encrypted = Delivery {
                transport: transport(&smtp(port, Encryption::StartTls)).unwrap(),
                ..delivery(port)
            };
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
                "SELECT EXTRACT(EPOCH FROM next_attempt_at - now())::float8 FROM mail_outbox",
            )
            .fetch_one(pool)
            .await
            .unwrap()
        }

        async fn make_due(pool: &PgPool) {
            sqlx::query("UPDATE mail_outbox SET next_attempt_at = now()")
                .execute(pool)
                .await
                .unwrap();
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
                    "SELECT recipient IS NOT NULL OR subject IS NOT NULL OR text_body IS NOT NULL OR html_body IS NOT NULL OR calendar IS NOT NULL FROM mail_outbox",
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
            for attempt in 1..=3 {
                assert!(
                    content_left(&pool).await,
                    "content must stay for attempt {attempt}"
                );
                make_due(&pool).await;
                deliver_due(&pool, &delivery(1)).await.unwrap();
            }
            assert_eq!(state(&pool).await, (3, false, true));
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
            let mail = Mail {
                recipient: "organizer@example.org".to_owned(),
                member_id: None,
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Links {token}"),
                text: format!("Answer here: {link}"),
                html: format!("<p>Answer <a href=\"{link}\">here</a>.</p>"),
                language: "en".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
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
            let mail = Mail {
                recipient: "organizer@example.org".to_owned(),
                member_id: None,
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Frame {token}"),
                text: format!("Plain {token}"),
                html: format!("<p>Rich {token}</p>"),
                language: "de".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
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
            let mail = Mail {
                recipient: "organizer@example.org".to_owned(),
                member_id: None,
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: title.clone(),
                text: title.clone(),
                html: format!("<p>{}</p>", escape_html(&title)),
                language: "en".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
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
            let member_id: i64 = sqlx::query_scalar(
                    "INSERT INTO members (first_name, last_name, mail, language) VALUES ('Ada', 'Lovelace', 'ada@example.org', 'en') RETURNING id",
                )
                .fetch_one(&pool)
                .await
                .unwrap();
            let mut connection = pool.acquire().await.unwrap();
            let mail = Mail {
                recipient: "ada@example.org".to_owned(),
                member_id: Some(member_id),
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Named {token}"),
                text: token.clone(),
                html: format!("<p>{token}</p>"),
                language: "en".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
            drop(connection);
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            let message = mailpit_message(&token).await;
            assert_eq!(message["To"][0]["Name"], "Ada Lovelace");
            assert_eq!(message["To"][0]["Address"], "ada@example.org");
        }

        #[tokio::test]
        async fn mail_waiting_for_a_member_goes_to_the_current_address() {
            let database = fresh_database().await;
            let pool = database.pool();
            let token = unique_token();
            let member_id: i64 = sqlx::query_scalar(
                    "INSERT INTO members (first_name, last_name, mail, language) VALUES ('Ada', 'Lovelace', 'old@example.org', 'en') RETURNING id",
                )
                .fetch_one(&pool)
                .await
                .unwrap();
            let mut connection = pool.acquire().await.unwrap();
            let mail = Mail {
                recipient: "old@example.org".to_owned(),
                member_id: Some(member_id),
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Moved {token}"),
                text: token.clone(),
                html: format!("<p>{token}</p>"),
                language: "en".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
            drop(connection);
            sqlx::query("UPDATE members SET mail = 'new@example.org'")
                .execute(&pool)
                .await
                .unwrap();
            deliver_due(&pool, &delivery(setting_port("ADNT_SMTP_PORT")))
                .await
                .unwrap();
            assert_eq!(
                mailpit_message(&token).await["To"][0]["Address"],
                "new@example.org"
            );
        }

        #[tokio::test]
        async fn action_fails_after_its_mail_was_added() {
            let database = fresh_database().await;
            let pool = database.pool();
            let mut transaction = pool.begin().await.unwrap();
            let mail = Mail {
                recipient: "organizer@example.org".to_owned(),
                member_id: None,
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: "Rolled back".to_owned(),
                text: "Rolled back".to_owned(),
                html: "<p>Rolled back</p>".to_owned(),
                language: "en".to_owned(),
                calendar: None,
                ensemble_name: None,
            };
            enqueue(&mut transaction, &mail).await.unwrap();
            transaction.rollback().await.unwrap();
            let mails: i64 = sqlx::query_scalar("SELECT count(*) FROM mail_outbox")
                .fetch_one(&pool)
                .await
                .unwrap();
            assert_eq!(mails, 0, "a rolled back action must take its mail with it");
        }

        const CALENDAR: &str = "BEGIN:VCALENDAR\r\nSUMMARY:Chorprobe in Drübeck mit Gäste-Öffnung\r\nEND:VCALENDAR\r\n";

        async fn enqueue_calendar_mail(pool: &PgPool, token: &str) {
            let mut connection = pool.acquire().await.unwrap();
            let mail = Mail {
                recipient: "organizer@example.org".to_owned(),
                member_id: None,
                invitation_id: None,
                project_id: None,
                preheader: "Preheader".to_owned(),
                subject: format!("Calendar {token}"),
                text: format!("Plain {token}"),
                html: format!("<p>Rich {token}</p>"),
                language: "en".to_owned(),
                calendar: Some(CALENDAR.to_owned()),
                ensemble_name: None,
            };
            enqueue(&mut connection, &mail).await.unwrap();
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
            let kept: Option<String> = sqlx::query_scalar("SELECT calendar FROM mail_outbox")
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
            for _ in 0..3 {
                make_due(&pool).await;
                deliver_due(&pool, &delivery(1)).await.unwrap();
            }
            assert_eq!(state(&pool).await, (3, false, true));
            assert!(!content_left(&pool).await);
        }

        #[tokio::test]
        async fn finished_mail_cannot_keep_its_calendar_file() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_calendar_mail(&pool, &unique_token()).await;
            let refused = sqlx::query("UPDATE mail_outbox SET sent_at = now(), recipient = NULL, subject = NULL, text_body = NULL, html_body = NULL")
                .execute(&pool)
                .await;
            assert!(refused.is_err());
        }

        #[tokio::test]
        async fn permanent_failure() {
            let database = fresh_database().await;
            let pool = database.pool();
            enqueue_test_mail(&pool, &unique_token()).await;
            for _ in 0..3 {
                sqlx::query("UPDATE mail_outbox SET next_attempt_at = now()")
                    .execute(&pool)
                    .await
                    .unwrap();
                deliver_due(&pool, &delivery(1)).await.unwrap();
            }
            assert_eq!(state(&pool).await, (3, false, true));
        }
    }
}
