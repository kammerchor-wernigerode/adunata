use access_application::{
    LastOrganizer, Members, RoleRepository, SessionRepository, SignInLinkRepository,
    forget_member_in, stop_sign_in_links_to_old_address_in, take_role_in,
};
use roster_application::{MemberEvent, MemberEvents, Refused};
use sqlx::PgConnection;
use use_case::Failure;

pub const LAST_ORGANIZER: Refused = Refused("last organizer");

pub struct RosterEvents<S, M> {
    store: S,
    members: M,
}

impl<S, M> RosterEvents<S, M> {
    pub fn new(store: S, members: M) -> Self {
        Self { store, members }
    }
}

impl<S, M> MemberEvents<PgConnection> for RosterEvents<S, M>
where
    S: RoleRepository<PgConnection>
        + SignInLinkRepository<PgConnection>
        + SessionRepository<PgConnection>,
    M: Members<PgConnection>,
{
    async fn announce(
        &self,
        connection: &mut PgConnection,
        event: MemberEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        let outcome = match event {
            MemberEvent::AboutToBeDeactivated(id) => {
                take_role_in(&self.store, &self.members, connection, id).await?
            }
            MemberEvent::AboutToBeDeleted(id) => {
                forget_member_in(&self.store, &self.members, connection, id).await?
            }
            MemberEvent::AddressChanged { member, .. } => {
                stop_sign_in_links_to_old_address_in(&self.store, connection, member).await?;
                Ok(())
            }
            MemberEvent::BecameActive(_) | MemberEvent::ContactChanged { .. } => Ok(()),
        };
        Ok(outcome.map_err(|LastOrganizer| LAST_ORGANIZER))
    }
}
