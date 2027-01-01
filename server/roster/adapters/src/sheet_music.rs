use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

/// The form in which a member uses sheet music.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, ToSchema)]
#[serde(rename_all = "camelCase")]
pub enum SheetMusicForm {
    Paper,
    Digital,
}

impl From<roster_application::SheetMusicForm> for SheetMusicForm {
    fn from(form: roster_application::SheetMusicForm) -> Self {
        match form {
            roster_application::SheetMusicForm::Paper => Self::Paper,
            roster_application::SheetMusicForm::Digital => Self::Digital,
        }
    }
}

impl From<SheetMusicForm> for roster_application::SheetMusicForm {
    fn from(form: SheetMusicForm) -> Self {
        match form {
            SheetMusicForm::Paper => Self::Paper,
            SheetMusicForm::Digital => Self::Digital,
        }
    }
}
