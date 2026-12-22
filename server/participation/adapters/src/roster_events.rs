use participation_application::{
    Instance, Suppliers, member_about_to_be_deleted_in, member_became_active_in,
};
use roster_application::{MemberEvent, MemberEvents, Refused};
use sqlx::PgConnection;
use use_case::Failure;

use crate::Tables;

pub struct RosterEvents<P, I> {
    suppliers: P,
    instance: I,
}

impl<P, I> RosterEvents<P, I> {
    pub fn new(suppliers: P, instance: I) -> Self {
        Self {
            suppliers,
            instance,
        }
    }
}

impl<P, I> MemberEvents<PgConnection> for RosterEvents<P, I>
where
    P: Suppliers<PgConnection>,
    I: Instance,
{
    async fn announce(
        &self,
        connection: &mut PgConnection,
        event: MemberEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        match event {
            MemberEvent::AboutToBeDeactivated(_) | MemberEvent::ContactChanged { .. } => {}
            MemberEvent::AboutToBeDeleted(member) => {
                member_about_to_be_deleted_in(&Tables, connection, member).await?;
            }
            MemberEvent::BecameActive(member) => {
                member_became_active_in(
                    &Tables,
                    &self.suppliers,
                    &self.instance,
                    connection,
                    member,
                )
                .await?;
            }
        }
        Ok(Ok(()))
    }
}
