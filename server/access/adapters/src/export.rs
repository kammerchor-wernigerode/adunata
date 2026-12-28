use access_application::{AccessRecord, SignInLinkRecord};
use serde::Serialize;
use time::OffsetDateTime;
use time::serde::rfc3339;
use utoipa::ToSchema;

#[expect(
    clippy::struct_field_names,
    reason = "the fields are the keys of the file"
)]
#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedSignInLink {
    #[serde(with = "rfc3339")]
    created_at: OffsetDateTime,
    #[serde(with = "rfc3339")]
    expires_at: OffsetDateTime,
    #[serde(with = "rfc3339::option")]
    used_at: Option<OffsetDateTime>,
}

#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedSession {
    #[serde(with = "rfc3339")]
    expires_at: OffsetDateTime,
}

/// What Adunata stores about the member as an organizer. Links and sessions come without their secrets.
#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedOrganizer {
    role: bool,
    sign_in_links: Vec<ExportedSignInLink>,
    sessions: Vec<ExportedSession>,
}

impl From<SignInLinkRecord> for ExportedSignInLink {
    fn from(link: SignInLinkRecord) -> Self {
        Self {
            created_at: link.created_at.into(),
            expires_at: link.ends_at.into(),
            used_at: link.used_at.map(Into::into),
        }
    }
}

impl From<AccessRecord> for ExportedOrganizer {
    fn from(record: AccessRecord) -> Self {
        Self {
            role: record.holds_role,
            sign_in_links: record.sign_in_links.into_iter().map(Into::into).collect(),
            sessions: record
                .ends_of_sessions
                .into_iter()
                .map(|ends_at| ExportedSession {
                    expires_at: ends_at.into(),
                })
                .collect(),
        }
    }
}
