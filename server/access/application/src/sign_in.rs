use access_domain::{LINK_WINDOW, Session, SignInLink, may_get_link};
use use_case::{Failure, Transactions, finish};

use crate::session::active_organizer;
use crate::{
    Clock, Members, Organizer, RoleRepository, Secrets, SessionRepository, SignInLinkRepository,
    SignInMail,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LimitPerAddress {
    Applies,
    Lifted,
}

#[expect(
    clippy::too_many_arguments,
    reason = "the ports of the use case stay visible in its signature"
)]
pub async fn request_sign_in_link<T, S, M, D>(
    transactions: &T,
    store: &S,
    members: &M,
    mails: &D,
    secrets: &impl Secrets,
    clock: &impl Clock,
    limit: LimitPerAddress,
    mail: &str,
) -> Result<(), Failure>
where
    T: Transactions,
    S: RoleRepository<T::Connection> + SignInLinkRepository<T::Connection>,
    M: Members<T::Connection>,
    D: SignInMail<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let Some(found) = members.person_by_mail(connection, mail).await? else {
        return Ok(());
    };
    let Some(person) = members.hold_person(connection, found.id).await? else {
        return Ok(());
    };
    if !person.active || !store.hold_role(connection, person.id).await? {
        return Ok(());
    }
    let now = clock.now();
    if limit == LimitPerAddress::Applies {
        let earlier = store
            .links_created_after(connection, person.id, now - LINK_WINDOW)
            .await?;
        if !may_get_link(&earlier, now) {
            return Ok(());
        }
    }
    let secret = secrets.create()?;
    let link = SignInLink::issued(person.id, secret.hash, now);
    store.insert_link(connection, &link).await?;
    mails
        .send(connection, &person, &secret.text, link.ends_at())
        .await?;
    transactions.commit(transaction).await
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct SignInRefused;

pub struct StartedSession {
    pub organizer: Organizer,
    pub secret: String,
}

pub async fn sign_in<T, S, M>(
    transactions: &T,
    store: &S,
    members: &M,
    secrets: &impl Secrets,
    clock: &impl Clock,
    link_secret: &str,
) -> Result<Result<StartedSession, SignInRefused>, Failure>
where
    T: Transactions,
    S: RoleRepository<T::Connection>
        + SignInLinkRepository<T::Connection>
        + SessionRepository<T::Connection>,
    M: Members<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let started = redeem(
        store,
        members,
        secrets,
        clock,
        &mut *transaction,
        link_secret,
    )
    .await?;
    finish(transactions, transaction, started.ok_or(SignInRefused)).await
}

async fn redeem<C, S, M>(
    store: &S,
    members: &M,
    secrets: &impl Secrets,
    clock: &impl Clock,
    connection: &mut C,
    link_secret: &str,
) -> Result<Option<StartedSession>, Failure>
where
    C: Send,
    S: RoleRepository<C> + SignInLinkRepository<C> + SessionRepository<C>,
    M: Members<C>,
{
    let secret_hash = secrets.hash(link_secret);
    let Some(member) = store.member_of_link(connection, &secret_hash).await? else {
        return Ok(None);
    };
    let person = members.hold_person(connection, member).await?;
    let Some(mut link) = store.load_link_for_change(connection, &secret_hash).await? else {
        return Ok(None);
    };
    let now = clock.now();
    if !link.redeem(now) {
        return Ok(None);
    }
    let Some(organizer) = active_organizer(store, connection, person).await? else {
        return Ok(None);
    };
    store.store_link(connection, &link).await?;
    let secret = secrets.create()?;
    store
        .insert_session(
            connection,
            &Session::started(link.member(), secret.hash, now),
        )
        .await?;
    Ok(Some(StartedSession {
        organizer,
        secret: secret.text,
    }))
}

#[cfg(test)]
mod tests {
    use access_domain::MemberId;
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{HOUR, Ports, address_of};

    fn request(ports: &Ports, limit: LimitPerAddress, member: i64) -> Result<(), Failure> {
        run(request_sign_in_link(
            ports,
            ports,
            ports,
            ports,
            ports,
            ports,
            limit,
            &address_of(member),
        ))
    }

    fn redeemed(ports: &Ports, secret: &str) -> Option<StartedSession> {
        run(sign_in(ports, ports, ports, ports, ports, secret))
            .unwrap()
            .ok()
    }

    #[test]
    fn an_organizer_gets_a_link_by_mail() {
        let ports = Ports::with_organizer(4);
        request(&ports, LimitPerAddress::Applies, 4).unwrap();
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold 4",
                "hold role of 4",
                "insert link of 4",
                "send secret-1 to 4",
                "commit"
            ])
        );
    }

    #[test]
    fn the_mail_is_told_the_end_of_the_stored_link() {
        let ports = Ports::with_organizer(4);
        request(&ports, LimitPerAddress::Applies, 4).unwrap();
        let ends = ports.link_ends();
        assert_eq!(ends.len(), 1);
        assert_eq!(ports.link_ends_in_mails(), ends);
    }

    #[test]
    fn whoever_is_no_active_organizer_gets_no_link_and_no_mail() {
        let ports = Ports::with_organizer(4)
            .with_member(5, true)
            .with_member(6, false)
            .with_role(6);
        for (case, member) in [
            ("unknown address", 99),
            ("without the role", 5),
            ("inactive", 6),
        ] {
            request(&ports, LimitPerAddress::Applies, member).unwrap();
            assert_eq!(ports.links_of(member), 0, "{case}");
            assert!(!ports.journal().holds("commit"), "{case}");
        }
    }

    #[test]
    fn the_fourth_link_within_one_hour_is_sent_only_when_the_limit_is_lifted() {
        let ports = Ports::with_organizer(4);
        for _ in 0..4 {
            request(&ports, LimitPerAddress::Applies, 4).unwrap();
        }
        assert_eq!(ports.links_of(4), 3);
        request(&ports, LimitPerAddress::Lifted, 4).unwrap();
        assert_eq!(ports.links_of(4), 4);
    }

    #[test]
    fn a_mail_that_fails_commits_no_link() {
        let ports = Ports::with_organizer(4).failing_at("send secret-1 to 4");
        assert!(request(&ports, LimitPerAddress::Applies, 4).is_err());
        assert_eq!(
            ports.journal(),
            Journal::of(&["hold 4", "hold role of 4", "insert link of 4"])
        );
    }

    #[test]
    fn a_link_signs_in_once() {
        let ports = Ports::with_organizer(4).with_link(4, "link");
        let started = redeemed(&ports, "link").expect("the link must work");
        assert_eq!(started.organizer.person().id, MemberId(4));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold 4",
                "store used link of 4",
                "insert session of 4",
                "commit"
            ])
        );
        assert!(redeemed(&ports, "link").is_none());
        assert_eq!(ports.sessions_of(4), 1);
    }

    #[test]
    fn an_ended_or_unknown_link_starts_no_session() {
        let ports = Ports::with_organizer(4).with_link(4, "link").later(HOUR);
        assert!(redeemed(&ports, "link").is_none());
        assert!(redeemed(&ports, "other").is_none());
        assert_eq!(ports.journal(), Journal::of(&["hold 4"]));
    }

    #[test]
    fn a_link_of_a_member_who_may_not_organize_stays_unused() {
        let without_role = Ports::default().with_member(4, true).with_link(4, "link");
        let inactive = Ports::default()
            .with_member(4, false)
            .with_role(4)
            .with_link(4, "link");
        for ports in [without_role, inactive] {
            assert!(redeemed(&ports, "link").is_none());
            assert_eq!(ports.journal(), Journal::of(&["hold 4"]));
        }
    }

    #[test]
    fn a_session_that_cannot_be_stored_commits_no_used_link() {
        let ports = Ports::with_organizer(4)
            .with_link(4, "link")
            .failing_at("insert session of 4");
        assert!(run(sign_in(&ports, &ports, &ports, &ports, &ports, "link")).is_err());
        assert_eq!(
            ports.journal(),
            Journal::of(&["hold 4", "store used link of 4"])
        );
    }
}
