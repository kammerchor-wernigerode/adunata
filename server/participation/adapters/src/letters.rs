use delivery_application::{
    Frame, MessageRepository, NewMessage, Recipient, legal_footer, queue_message_in,
};
use participation_application::{
    InvitationMailKind, Mail, MailSubject, Mails, Member, PlannedGathering,
};
use sqlx::PgConnection;
use use_case::Failure;

use crate::calendar_file::calendar_with;
use crate::change_letter::Change;
use crate::messages::reference_to;
use crate::{Contexts, Probable, TextValue, Texts, TimesForm};

pub struct Letters<T> {
    pub texts: T,
    pub time_zone: String,
    pub invitation_page: String,
    pub project_page: String,
    pub privacy_notice: Option<String>,
    pub imprint: Option<String>,
    pub has_contact_mail: bool,
    pub ensemble_name: Option<String>,
}

pub struct Content {
    pub subject: String,
    pub preheader: String,
    pub text: String,
    pub html: String,
}

impl<T: Texts> Letters<T> {
    pub fn short_span(&self, language: &str, planned: &PlannedGathering) -> String {
        let days = (planned.gathering.first_day, planned.gathering.last_day);
        let span = match &planned.times {
            None => self.texts.date_span(language, days.0, days.1),
            Some(times) => {
                self.texts
                    .times(language, TimesForm::Short, days, times, &self.time_zone)
            }
        };
        self.texts
            .marked(language, Probable::Within, planned.days_probable, span)
    }

    pub fn full_span(&self, language: &str, planned: &PlannedGathering, form: Probable) -> String {
        let days = (planned.gathering.first_day, planned.gathering.last_day);
        let span = match &planned.times {
            None => self.texts.full_date(language, days.0, days.1),
            Some(times) => {
                self.texts
                    .times(language, TimesForm::Full, days, times, &self.time_zone)
            }
        };
        self.texts
            .marked(language, form, planned.days_probable, span)
    }

    pub fn message(&self, recipient: &Member, mail: &Mail) -> NewMessage {
        let language = recipient.language.as_str();
        let (about, content, calendar) = match mail {
            Mail::Invitation {
                kind,
                invitation,
                gathering,
                secret,
            } => {
                let link = format!("{}#{secret}", self.invitation_page);
                (
                    Some(MailSubject::Invitation(*invitation)),
                    self.invitation(recipient, gathering, &link, *kind),
                    calendar_with(&self.texts, language, std::slice::from_ref(gathering)),
                )
            }
            Mail::Cancellation {
                invitation,
                gathering,
            } => (
                invitation.map(MailSubject::Invitation),
                self.cancellation(recipient, gathering),
                calendar_with(&self.texts, language, std::slice::from_ref(gathering)),
            ),
            Mail::Change {
                invitation,
                gathering,
                earlier,
                changed,
                answer,
                secret,
            } => {
                let change = Change {
                    planned: gathering.clone(),
                    earlier: earlier.as_ref().clone(),
                    changed: *changed,
                    answer: *answer,
                    link: secret
                        .as_ref()
                        .map(|secret| format!("{}#{secret}", self.invitation_page)),
                };
                (
                    invitation.map(MailSubject::Invitation),
                    self.change(recipient, &change),
                    calendar_with(&self.texts, language, std::slice::from_ref(gathering)),
                )
            }
            Mail::Project {
                kind,
                project,
                name,
                gatherings,
                secret,
            } => {
                let link = format!("{}#{secret}", self.project_page);
                (
                    Some(MailSubject::Project(*project)),
                    self.project(recipient, name, gatherings, &link, *kind),
                    calendar_with(&self.texts, language, gatherings),
                )
            }
        };
        let (footer_text, footer_html) = self.footer(&recipient.language);
        NewMessage {
            recipient: Recipient {
                member: recipient.id,
                address: recipient.mail.clone(),
                name: format!("{} {}", recipient.first_name, recipient.last_name),
            },
            reference: about.map(reference_to),
            subject: content.subject,
            preheader: content.preheader,
            text: format!("{}{footer_text}", content.text),
            html: format!("{}{footer_html}", content.html),
            language: recipient.language.clone(),
            calendar: Some(calendar),
            expires_at: None,
        }
    }

    pub fn reply_variant(&self, id: &str) -> String {
        let suffix = if self.has_contact_mail {
            "-contact"
        } else if self.ensemble_name.is_some() {
            "-ensemble"
        } else {
            ""
        };
        format!("{id}{suffix}")
    }

    pub fn footer(&self, language: &str) -> (String, String) {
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

pub fn subject_of_invitation(kind: InvitationMailKind) -> &'static str {
    match kind {
        InvitationMailKind::Invitation => "invitation-mail-subject",
        InvitationMailKind::Reminder => "reminder-mail-subject",
    }
}

pub fn number(count: usize) -> TextValue {
    TextValue::Number(i64::try_from(count).unwrap_or(i64::MAX))
}

pub fn first_name(member: &Member) -> (&'static str, TextValue) {
    ("firstName", TextValue::from(member.first_name.as_str()))
}

impl<R, P, Z, D, T> Mails<PgConnection> for Contexts<R, P, Z, D, T>
where
    R: Sync,
    P: Sync,
    Z: Sync,
    D: MessageRepository<PgConnection>,
    T: Texts,
{
    async fn queue(
        &self,
        connection: &mut PgConnection,
        recipient: &Member,
        mail: Mail,
    ) -> Result<(), Failure> {
        let frame = Frame {
            ensemble_name: self.letters.ensemble_name.clone(),
        };
        let message = self.letters.message(recipient, &mail);
        queue_message_in(&self.delivery, connection, &frame, &message).await
    }
}
