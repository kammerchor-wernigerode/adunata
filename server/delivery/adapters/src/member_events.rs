use delivery_application::{MessageRepository, correct_recipient_in, remove_messages_of_member_in};
use roster_application::{MemberEvent, MemberEvents, Refused};
use sqlx::PgConnection;
use use_case::Failure;

pub struct RosterEvents<S> {
    store: S,
}

impl<S> RosterEvents<S> {
    pub fn new(store: S) -> Self {
        Self { store }
    }
}

impl<S: MessageRepository<PgConnection>> MemberEvents<PgConnection> for RosterEvents<S> {
    async fn announce(
        &self,
        connection: &mut PgConnection,
        event: MemberEvent,
    ) -> Result<Result<(), Refused>, Failure> {
        match event {
            MemberEvent::AboutToBeDeactivated(_)
            | MemberEvent::BecameActive(_)
            | MemberEvent::BecameInactive(_)
            | MemberEvent::AddressChanged { .. } => {}
            MemberEvent::AboutToBeDeleted(member) => {
                remove_messages_of_member_in(&self.store, connection, member).await?;
            }
            MemberEvent::ContactChanged {
                member,
                mail,
                full_name,
            } => {
                let address = mail.as_str();
                correct_recipient_in(&self.store, connection, member, address, &full_name).await?;
            }
        }
        Ok(Ok(()))
    }
}
