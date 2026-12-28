use participation_application::{
    Instance, Suppliers, links_to_old_address_in, member_about_to_be_deleted_in,
    member_became_active_in, stop_links_to_old_address_in,
};
use roster_application::{LinksToOldAddress, MemberEvent, MemberEvents, MemberId, Refused};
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

impl<P, I> LinksToOldAddress<PgConnection> for RosterEvents<P, I>
where
    P: Suppliers<PgConnection>,
    I: Instance,
{
    async fn count_of(
        &self,
        connection: &mut PgConnection,
        member: MemberId,
    ) -> Result<usize, Failure> {
        links_to_old_address_in(&Tables, &self.suppliers, &self.instance, connection, member).await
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
            MemberEvent::AboutToBeDeactivated(_)
            | MemberEvent::BecameInactive(_)
            | MemberEvent::ContactChanged { .. } => {}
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
            MemberEvent::AddressChanged { member, new_links } => {
                stop_links_to_old_address_in(
                    &Tables,
                    &self.suppliers,
                    &self.instance,
                    connection,
                    member,
                    new_links,
                )
                .await?;
            }
        }
        Ok(Ok(()))
    }
}
