use access_domain::MemberId;
use use_case::Failure;

use crate::{Clock, SignInLinkRepository};

pub async fn sign_in_links_to_old_address_in<C: Send, S: SignInLinkRepository<C>>(
    store: &S,
    clock: &impl Clock,
    connection: &mut C,
    member: MemberId,
) -> Result<usize, Failure> {
    let now = clock.now();
    store.lock_ended_links_of(connection, member, now).await?;
    store.count_unused_links_of(connection, member, now).await
}

pub async fn stop_sign_in_links_to_old_address_in<C: Send, S: SignInLinkRepository<C>>(
    store: &S,
    connection: &mut C,
    member: MemberId,
) -> Result<(), Failure> {
    store.delete_unused_links_of(connection, member).await
}
