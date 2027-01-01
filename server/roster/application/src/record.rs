use time::OffsetDateTime;
use use_case::Failure;

use crate::{MemberId, MemberQueries, OrganizerProof, SectionView, SheetMusicForm};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MemberRecord {
    pub id: MemberId,
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    pub language: String,
    pub active: bool,
    pub section: Option<SectionView>,
    pub sheet_music_form: Option<SheetMusicForm>,
    pub created_at: OffsetDateTime,
}

pub async fn record_of_member_in<C: Send, Q: MemberQueries<C>>(
    queries: &Q,
    connection: &mut C,
    _: &OrganizerProof,
    id: MemberId,
) -> Result<Option<MemberRecord>, Failure> {
    queries.record_of_member(connection, id).await
}
