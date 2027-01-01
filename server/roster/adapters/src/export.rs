use roster_application::MemberRecord;
use serde::Serialize;
use time::OffsetDateTime;
use time::serde::rfc3339;
use utoipa::ToSchema;

use crate::Section;
use crate::sheet_music::SheetMusicForm;

/// The stored record of a member.
#[derive(Clone, Debug, Serialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ExportedMember {
    id: i64,
    first_name: String,
    last_name: String,
    mail: String,
    language: String,
    active: bool,
    section: Option<Section>,
    sheet_music_form: Option<SheetMusicForm>,
    #[serde(with = "rfc3339")]
    created_at: OffsetDateTime,
}

impl From<MemberRecord> for ExportedMember {
    fn from(record: MemberRecord) -> Self {
        Self {
            id: record.id.0,
            first_name: record.first_name,
            last_name: record.last_name,
            mail: record.mail,
            language: record.language,
            active: record.active,
            section: record.section.map(Section::from),
            sheet_music_form: record.sheet_music_form.map(SheetMusicForm::from),
            created_at: record.created_at,
        }
    }
}
