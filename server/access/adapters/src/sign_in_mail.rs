use std::time::SystemTime;

use access_application::{MemberId, Person, SignInMail};
use delivery_application::{
    Frame, MessageRepository, NewMessage, Recipient, Reference, button, escape_html, heading,
    legal_footer, muted, queue_message_in, withdraw_messages_in,
};
use sqlx::PgConnection;
use use_case::Failure;

use crate::Texts;

pub struct SignInMails<S, T> {
    pub messages: S,
    pub texts: T,
    pub sign_in_page: String,
    pub privacy_notice: Option<String>,
    pub imprint: Option<String>,
    pub ensemble_name: Option<String>,
    pub local_mode: bool,
}

fn reference_of(member: MemberId) -> Reference {
    Reference(format!("sign-in/{}", member.0))
}

pub async fn withdraw_sign_in_mail_in<S: MessageRepository<PgConnection>>(
    messages: &S,
    connection: &mut PgConnection,
    member: MemberId,
) -> Result<(), Failure> {
    withdraw_messages_in(messages, connection, &[reference_of(member)]).await
}

impl<S, T> SignInMail<PgConnection> for SignInMails<S, T>
where
    S: MessageRepository<PgConnection>,
    T: Texts,
{
    async fn send(
        &self,
        connection: &mut PgConnection,
        person: &Person,
        secret: &str,
        link_ends_at: SystemTime,
    ) -> Result<(), Failure> {
        let link = format!("{}#{secret}", self.sign_in_page);
        let frame = Frame {
            ensemble_name: self.ensemble_name.clone(),
        };
        let message = self.message(person, &link, link_ends_at);
        queue_message_in(&self.messages, connection, &frame, &message).await?;
        if self.local_mode {
            tracing::info!(link, "sign-in link for local mode");
        }
        Ok(())
    }

    async fn withdraw(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<(), Failure> {
        withdraw_sign_in_mail_in(&self.messages, connection, member).await
    }
}

impl<S, T: Texts> SignInMails<S, T> {
    pub fn message(&self, person: &Person, link: &str, link_ends_at: SystemTime) -> NewMessage {
        let language = person.language.as_str();
        let ensemble = self.ensemble_name.as_deref();
        let values = [
            ("firstName", person.first_name.as_str()),
            ("ensemble", ensemble.unwrap_or_default()),
        ];
        let text = |id: &str| self.texts.text(language, id, &values);
        let named = |id: &str| match ensemble {
            Some(_) => text(&format!("{id}-ensemble")),
            None => text(id),
        };
        let subject = named("sign-in-mail-subject");
        let title = match ensemble {
            Some(_) => named("sign-in-mail-heading"),
            None => subject.clone(),
        };
        let body = named("sign-in-mail-body");
        let label = named("sign-in-mail-button");
        let greeting = text("invitation-mail-greeting");
        let ignore = text("sign-in-mail-ignore");
        let (footer_text, footer_html) = self.footer(language);
        NewMessage {
            recipient: Recipient {
                member: person.id,
                address: person.mail.clone(),
                name: format!("{} {}", person.first_name, person.last_name),
            },
            reference: Some(reference_of(person.id)),
            text: format!("{greeting}\n\n{body}\n\n{link}\n\n{ignore}\n{footer_text}"),
            html: format!(
                "{}<p style=\"margin: 20px 0 12px;\">{}</p><p style=\"margin: 0 0 20px;\">{}</p>{}{}{footer_html}",
                heading(&title),
                escape_html(&greeting),
                escape_html(&body),
                button(link, &label),
                muted(&ignore, "16px 0 0")
            ),
            subject,
            preheader: text("sign-in-mail-preheader"),
            language: person.language.clone(),
            calendar: None,
            expires_at: Some(link_ends_at.into()),
        }
    }

    fn footer(&self, language: &str) -> (String, String) {
        let links: Vec<(String, String)> = [
            ("privacy-notice", &self.privacy_notice),
            ("imprint", &self.imprint),
        ]
        .into_iter()
        .filter_map(|(id, url)| {
            let label = self.texts.text(language, id, &[]);
            url.clone().map(|url| (label, url))
        })
        .collect();
        legal_footer(&links)
    }
}
