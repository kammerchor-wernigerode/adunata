#[derive(Clone, Debug)]
pub struct OrganizerProof(());

impl OrganizerProof {
    #[must_use]
    pub fn issued_by_access() -> Self {
        Self(())
    }
}
