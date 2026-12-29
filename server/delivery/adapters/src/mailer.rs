use std::time::Duration;

use delivery_application::{DeliveryFailure, Letter, Mailer};
use lettre::message::header::{ContentType, HeaderName, HeaderValue};
use lettre::message::{Attachment, Mailbox, MultiPart};
use lettre::transport::smtp::Error;
use lettre::transport::smtp::authentication::Credentials;
use lettre::transport::smtp::extension::ClientId;
use lettre::transport::smtp::response::{Code, Severity};
use lettre::{Address, AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};

pub const TIME_LIMIT: Duration = Duration::from_mins(2);

pub type SmtpTransport = AsyncSmtpTransport<Tokio1Executor>;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Encryption {
    StartTls,
    Tls,
    None,
}

#[derive(Clone, Debug)]
pub struct SmtpServer {
    pub host: String,
    pub port: u16,
    pub encryption: Encryption,
    pub hello_name: Option<ClientId>,
    pub credentials: Option<(String, String)>,
}

pub fn transport(server: &SmtpServer) -> Result<SmtpTransport, Error> {
    let builder = match server.encryption {
        Encryption::StartTls => SmtpTransport::starttls_relay(&server.host)?,
        Encryption::Tls => SmtpTransport::relay(&server.host)?,
        Encryption::None => SmtpTransport::builder_dangerous(&server.host),
    }
    .port(server.port);
    let builder = match &server.credentials {
        Some((username, password)) => {
            builder.credentials(Credentials::new(username.clone(), password.clone()))
        }
        None => builder,
    };
    let builder = match &server.hello_name {
        Some(name) => builder.hello_name(name.clone()),
        None => builder,
    };
    Ok(builder.build())
}

pub struct SmtpMailer {
    pub transport: SmtpTransport,
    pub sender: Mailbox,
    pub reply_to: Option<Address>,
    pub confine_to: Option<Address>,
    pub time_limit: Duration,
}

impl Mailer for SmtpMailer {
    async fn send(&self, identifier: &str, letter: &Letter) -> Result<(), DeliveryFailure> {
        let message = self.message(identifier, letter)?;
        match tokio::time::timeout(self.time_limit, self.transport.send(message)).await {
            Ok(Ok(_)) => Ok(()),
            Ok(Err(error)) => Err(DeliveryFailure::repeatable(&failure_kind(&error))),
            Err(_) => Err(DeliveryFailure::repeatable("timeout")),
        }
    }
}

impl SmtpMailer {
    fn message(&self, identifier: &str, letter: &Letter) -> Result<Message, DeliveryFailure> {
        let address: Address = letter
            .address
            .parse()
            .map_err(|_| DeliveryFailure::unsendable("invalid recipient"))?;
        let builder = Message::builder()
            .from(self.sender.clone())
            .raw_header(self.message_id(identifier));
        let builder = match &self.reply_to {
            Some(contact) => builder.reply_to(Mailbox::new(None, contact.clone())),
            None => builder,
        };
        let builder = match &self.confine_to {
            Some(redirect) => {
                builder
                    .to(Mailbox::new(None, redirect.clone()))
                    .raw_header(HeaderValue::new(
                        HeaderName::new_from_ascii_str("X-Original-To"),
                        address.to_string(),
                    ))
            }
            None => builder.to(Mailbox::new(letter.name.clone(), address)),
        };
        builder
            .subject(&letter.subject)
            .multipart(body(letter))
            .map_err(|_| DeliveryFailure::unsendable("invalid message"))
    }

    fn message_id(&self, identifier: &str) -> HeaderValue {
        let id = format!("<{identifier}@{}>", self.sender.email.domain());
        HeaderValue::dangerous_new_pre_encoded(
            HeaderName::new_from_ascii_str("Message-ID"),
            id.clone(),
            id,
        )
    }
}

fn body(letter: &Letter) -> MultiPart {
    let alternative = MultiPart::alternative_plain_html(letter.text.clone(), letter.html.clone());
    match &letter.calendar {
        Some(calendar) => MultiPart::mixed().multipart(alternative).singlepart(
            Attachment::new("gathering.ics".to_owned()).body(
                calendar.clone(),
                ContentType::parse("text/calendar; charset=utf-8")
                    .expect("the content type is valid"),
            ),
        ),
        None => alternative,
    }
}

fn failure_kind(error: &Error) -> String {
    if error.is_client() {
        error.to_string()
    } else if let Some(code) = error.status() {
        rejection(code)
    } else if error.is_tls() || failed_handshake(error) {
        "encryption".to_owned()
    } else if error.is_timeout() {
        "timeout".to_owned()
    } else {
        "connection".to_owned()
    }
}

fn rejection(code: Code) -> String {
    match code.severity {
        Severity::TransientNegativeCompletion => format!("temporary rejection {code}"),
        _ => format!("permanent rejection {code}"),
    }
}

fn failed_handshake(error: &(dyn std::error::Error + 'static)) -> bool {
    std::iter::successors(error.source(), |cause| cause.source()).any(|cause| {
        cause.downcast_ref::<std::io::Error>().is_some_and(|io| {
            io.kind() == std::io::ErrorKind::InvalidData && io.get_ref().is_some()
        })
    })
}

#[cfg(test)]
mod tests {
    use lettre::transport::smtp::response::{Category, Detail};

    use super::*;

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
    fn an_international_domain_stays_readable_in_the_message_id() {
        let mailer = SmtpMailer {
            transport: SmtpTransport::builder_dangerous("localhost").build(),
            sender: "Adunata <adunata@bücher.example>".parse().unwrap(),
            reply_to: None,
            confine_to: None,
            time_limit: TIME_LIMIT,
        };
        let letter = Letter {
            address: "anna@example.org".to_owned(),
            name: None,
            subject: "Subject".to_owned(),
            text: "Text".to_owned(),
            html: "HTML".to_owned(),
            calendar: None,
        };
        let sent = mailer.message("7.42", &letter).unwrap().formatted();
        let sent = String::from_utf8(sent).unwrap();
        assert!(
            sent.contains("Message-ID: <7.42@bücher.example>\r\n"),
            "{sent}"
        );
    }

    #[test]
    fn a_rejection_names_its_reply_code_and_nothing_else() {
        let mailbox_unknown = Code::new(
            Severity::PermanentNegativeCompletion,
            Category::MailSystem,
            Detail::Zero,
        );
        let try_again_later = Code::new(
            Severity::TransientNegativeCompletion,
            Category::MailSystem,
            Detail::One,
        );
        assert_eq!(rejection(mailbox_unknown), "permanent rejection 550");
        assert_eq!(rejection(try_again_later), "temporary rejection 451");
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
}
