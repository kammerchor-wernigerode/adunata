use participation_domain::{
    Asked, Decline, GatheringId, LineUp, LinkStatus, MemberId, ProjectId, ResponseCounts, Standing,
    lapsing_acceptances,
};
use time::Date;
use use_case::{Failure, Transactions, finish};

use crate::answers::{active_among, own_standing};
use crate::placing::{
    about_invitations, distinct, line_up_of, own_links, placement, projects_of, store_placement,
    told_current_state, withdraw_replaced, without,
};
use crate::{
    Clock, Instance, Mail, MailState, MailSubject, Member, MemberOrder, OrganizerProof,
    PlannedGathering, PlannedProject, ProjectMailKind, Store, Suppliers,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LineUpRefusal {
    NotFound,
    NoOpenGathering,
}

type Outcome<T> = Result<Result<T, LineUpRefusal>, Failure>;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LineUpChange {
    pub joining: Vec<MemberId>,
    pub leaving: Vec<MemberId>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ShortlistChange {
    pub adding: Vec<MemberId>,
    pub removing: Vec<MemberId>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ShortlistedMember {
    pub member: Member,
    pub taken_off_everywhere: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct LineUpSaved {
    pub not_notified: usize,
    pub removed: usize,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AskedMember {
    pub member: Member,
    pub decline_count: usize,
    pub mail: Option<MailState>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LineUpMember {
    pub member: Member,
    pub counts: ResponseCounts,
    pub lapsing_acceptances: i64,
    pub notifiable: bool,
    pub remindable: bool,
    pub link_active: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ProjectLinkState {
    pub status: LinkStatus,
    pub mail: Option<MailState>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MemberGathering {
    pub gathering: PlannedGathering,
    pub standing: Standing,
    pub kept_by: Vec<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AskedDecline {
    pub gathering: PlannedGathering,
    pub comment: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct LineUpEntry {
    pub member: Member,
    pub asked: bool,
    pub link: Option<ProjectLinkState>,
    pub gatherings: Vec<MemberGathering>,
    pub declines: Vec<AskedDecline>,
    pub notifiable: bool,
    pub remindable: bool,
}

pub struct LineUpMail {
    planned: PlannedProject,
    line_up: LineUp,
    letters: Vec<Letter>,
}

struct Letter {
    kind: ProjectMailKind,
    member: Member,
    gatherings: Vec<PlannedGathering>,
    with_dropped: Option<Vec<PlannedGathering>>,
    secret: String,
}

async fn held_project<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    project: ProjectId,
    today: Date,
) -> Result<Option<(PlannedProject, Vec<PlannedGathering>)>, Failure> {
    if !suppliers.hold_project(connection, project).await? {
        return Ok(None);
    }
    let Some(planned) = suppliers.project(connection, project, today).await? else {
        return Ok(None);
    };
    let held = suppliers
        .hold_unended_gatherings(connection, &[project], today)
        .await?;
    let gatherings = suppliers
        .gatherings_by_first_day(connection, &held, today)
        .await?;
    Ok(Some((planned, gatherings)))
}

pub async fn send_to_line_up<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    LineUpMail {
        planned: project,
        mut line_up,
        mut letters,
    }: LineUpMail,
) -> Result<usize, Failure> {
    if letters.is_empty() {
        return Ok(0);
    }
    store.store_line_up(connection, &line_up).await?;
    let gatherings = distinct(letters.iter().flat_map(|letter| {
        let nameable = letter.with_dropped.as_ref().unwrap_or(&letter.gatherings);
        nameable.iter().map(PlannedGathering::id)
    }));
    let members: Vec<MemberId> = letters.iter().map(|letter| letter.member.id).collect();
    let mut invitations = store
        .load_for_change_at(connection, &gatherings, &members)
        .await?;
    if letters.iter().any(|letter| letter.with_dropped.is_some()) {
        let unsent = members_with_unsent_mail(suppliers, connection, project.id, &members).await?;
        if repeat_dropped(&mut line_up, &mut letters, &unsent) {
            store.store_line_up(connection, &line_up).await?;
        }
    }
    let named = |gathering: GatheringId, member: MemberId| {
        letters.iter().any(|letter| {
            letter.member.id == member
                && letter
                    .gatherings
                    .iter()
                    .any(|planned| planned.id() == gathering)
        })
    };
    invitations.retain(|invitation| {
        invitation.awaits_notification() && named(invitation.gathering(), invitation.member())
    });
    for invitation in &mut invitations {
        invitation.notified_by_project(instance.create()?.hash);
    }
    if !invitations.is_empty() {
        store.store_invitations(connection, &invitations).await?;
    }
    let replaced = members
        .iter()
        .map(|member| (*member, MailSubject::Project(project.id)))
        .collect();
    withdraw_replaced(suppliers, connection, replaced).await?;
    let told = letters
        .iter()
        .flat_map(|letter| {
            let gatherings = letter.gatherings.iter();
            gatherings.map(|planned| (planned.id(), letter.member.id))
        })
        .collect();
    told_current_state(store, connection, told).await?;
    let count = letters.len();
    for letter in letters {
        let mail = Mail::Project {
            kind: letter.kind,
            project: project.id,
            name: project.name.clone(),
            gatherings: letter.gatherings,
            secret: letter.secret,
        };
        suppliers.queue(connection, &letter.member, mail).await?;
    }
    Ok(count)
}

async fn members_with_unsent_mail<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    project: ProjectId,
    members: &[MemberId],
) -> Result<Vec<MemberId>, Failure> {
    for member in distinct(members.iter().copied()) {
        suppliers.hold_waiting(connection, member).await?;
    }
    let newest = suppliers
        .newest(connection, &[MailSubject::Project(project)])
        .await?;
    Ok(newest
        .into_iter()
        .filter(|mail| mail.state != MailState::Sent)
        .map(|mail| mail.member)
        .collect())
}

fn repeat_dropped(line_up: &mut LineUp, letters: &mut [Letter], unsent: &[MemberId]) -> bool {
    let mut repeated = false;
    for letter in letters {
        if !unsent.contains(&letter.member.id) {
            continue;
        }
        let Some(gatherings) = letter.with_dropped.take() else {
            continue;
        };
        let ids: Vec<GatheringId> = gatherings.iter().map(PlannedGathering::id).collect();
        line_up.repeat_in_newest_mail(letter.member.id, &ids);
        letter.kind = ProjectMailKind::Notification;
        letter.gatherings = gatherings;
        repeated = true;
    }
    repeated
}

pub async fn ask_members<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    project: ProjectId,
    chosen: &[MemberId],
) -> Outcome<usize>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let asked = ask(store, suppliers, instance, connection, project, chosen).await?;
    finish(transactions, transaction, asked).await
}

pub async fn ask_shortlisted_members<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    project: ProjectId,
    chosen: &[MemberId],
) -> Outcome<usize>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let shortlisted = |line_up: &LineUp, member| line_up.shortlisted().contains(&member);
    let asked = ask_those(
        store,
        suppliers,
        instance,
        connection,
        project,
        chosen,
        shortlisted,
    )
    .await?;
    finish(transactions, transaction, asked).await
}

pub async fn ask<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    project: ProjectId,
    chosen: &[MemberId],
) -> Outcome<usize> {
    let anybody = |_: &LineUp, _| true;
    ask_those(
        store, suppliers, instance, connection, project, chosen, anybody,
    )
    .await
}

async fn ask_those<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    project: ProjectId,
    chosen: &[MemberId],
    may_be_asked: fn(&LineUp, MemberId) -> bool,
) -> Outcome<usize> {
    let mut candidates = suppliers.address_members(connection, chosen).await?;
    let Some((planned, mut open)) =
        held_project(suppliers, connection, project, instance.today()).await?
    else {
        return Ok(Err(LineUpRefusal::NotFound));
    };
    open.retain(|known| known.gathering.takes_members());
    if !open.iter().any(|known| known.gathering.takes_responses()) {
        return Ok(Err(LineUpRefusal::NoOpenGathering));
    }
    let mut line_up = line_up_of(store, connection, project).await?;
    candidates.retain(|member| {
        member.active && !line_up.holds(member.id) && may_be_asked(&line_up, member.id)
    });
    let open_ids: Vec<GatheringId> = open.iter().map(PlannedGathering::id).collect();
    let standings = store.standings_at(connection, &open_ids).await?;
    let mut letters = Vec::new();
    for member in candidates {
        let gatherings = gatherings_named_to(member.id, &open, &standings);
        if gatherings.is_empty() {
            continue;
        }
        let named: Vec<GatheringId> = gatherings.iter().map(PlannedGathering::id).collect();
        let secret = instance.create()?;
        let kind = match line_up.ask(member.id, secret.hash, &named) {
            Some(Asked::First) => ProjectMailKind::First,
            Some(Asked::Again) => ProjectMailKind::Again,
            None => continue,
        };
        letters.push(Letter {
            kind,
            member,
            gatherings,
            with_dropped: None,
            secret: secret.text,
        });
    }
    let mail = LineUpMail {
        planned,
        line_up,
        letters,
    };
    send_to_line_up(store, suppliers, instance, connection, mail)
        .await
        .map(Ok)
}

fn gatherings_named_to(
    member: MemberId,
    open: &[PlannedGathering],
    standings: &[Standing],
) -> Vec<PlannedGathering> {
    let taken_off = |planned: &&PlannedGathering| {
        own_standing(standings, planned.id(), member).is_some_and(Standing::is_taken_off)
    };
    open.iter()
        .filter(|planned| !taken_off(planned))
        .cloned()
        .collect()
}

pub async fn notify_line_up<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    project: ProjectId,
    chosen: Option<&[MemberId]>,
) -> Outcome<usize>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let kinds = [ProjectMailKind::Notification];
    let notified = mail_line_up(
        store, suppliers, instance, connection, project, &kinds, chosen,
    )
    .await?;
    finish(transactions, transaction, notified).await
}

pub async fn remind_line_up<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    project: ProjectId,
    chosen: Option<&[MemberId]>,
) -> Outcome<usize>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let kinds = [ProjectMailKind::Reminder];
    let reminded = mail_line_up(
        store, suppliers, instance, connection, project, &kinds, chosen,
    )
    .await?;
    finish(transactions, transaction, reminded).await
}

async fn mail_line_up<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    project: ProjectId,
    kinds: &[ProjectMailKind],
    chosen: Option<&[MemberId]>,
) -> Outcome<usize> {
    let written = write_to_line_up(
        store, suppliers, instance, connection, project, kinds, chosen,
    )
    .await?;
    match written {
        Ok(mail) => send_to_line_up(store, suppliers, instance, connection, mail)
            .await
            .map(Ok),
        Err(refusal) => Ok(Err(refusal)),
    }
}

pub async fn write_to_line_up<C: Send, S: Store<C>, P: Suppliers<C>, I: Instance>(
    store: &S,
    suppliers: &P,
    instance: &I,
    connection: &mut C,
    project: ProjectId,
    kinds: &[ProjectMailKind],
    chosen: Option<&[MemberId]>,
) -> Outcome<LineUpMail> {
    let addressed: Vec<MemberId> = if let Some(chosen) = chosen {
        chosen.to_vec()
    } else {
        let line_up = line_up_of(store, connection, project).await?;
        line_up.members().iter().copied().collect()
    };
    let members = suppliers.address_members(connection, &addressed).await?;
    let today = instance.today();
    let Some((planned, held)) = held_project(suppliers, connection, project, today).await? else {
        return Ok(Err(LineUpRefusal::NotFound));
    };
    let mut line_up = line_up_of(store, connection, project).await?;
    let gatherings = suppliers
        .gatherings_of_project_by_first_day(connection, project, today)
        .await?;
    let ids: Vec<GatheringId> = gatherings.iter().map(PlannedGathering::id).collect();
    let standings = store.standings_at(connection, &ids).await?;
    let mut letters = Vec::new();
    let recipients = recipients(&line_up, &gatherings, &standings, &members);
    for recipient in recipients
        .into_iter()
        .filter(|recipient| kinds.contains(&recipient.kind))
    {
        let mut known = members.iter();
        let Some(member) = known.find(|known| known.id == recipient.member) else {
            continue;
        };
        let named = |planned: &PlannedGathering| recipient.named.contains(&planned.id());
        let dropped = |planned: &PlannedGathering| {
            let gathering = planned.id();
            !named(planned)
                && planned.gathering.takes_members()
                && line_up.newest_mail_named(gathering, member.id)
                && own_standing(&standings, gathering, member.id).is_some_and(Standing::stands)
        };
        let with_dropped = held.iter().any(dropped).then(|| {
            let kept = held.iter().filter(|known| named(known) || dropped(known));
            kept.cloned().collect()
        });
        let secret = instance.create()?;
        line_up.remind(member.id, secret.hash, &recipient.named);
        letters.push(Letter {
            kind: recipient.kind,
            member: member.clone(),
            gatherings: held
                .iter()
                .filter(|planned| named(planned))
                .cloned()
                .collect(),
            with_dropped,
            secret: secret.text,
        });
    }
    Ok(Ok(LineUpMail {
        planned,
        line_up,
        letters,
    }))
}

struct Recipient {
    kind: ProjectMailKind,
    member: MemberId,
    named: Vec<GatheringId>,
}

fn recipients(
    line_up: &LineUp,
    gatherings: &[PlannedGathering],
    standings: &[Standing],
    members: &[Member],
) -> Vec<Recipient> {
    let gatherings: Vec<_> = gatherings
        .iter()
        .map(|planned| planned.gathering.clone())
        .collect();
    let active: Vec<MemberId> = members
        .iter()
        .filter(|member| member.active)
        .map(|member| member.id)
        .collect();
    let of_kind = |kind: ProjectMailKind, listed: Vec<(MemberId, Vec<GatheringId>)>| {
        listed.into_iter().map(move |(member, named)| Recipient {
            kind,
            member,
            named,
        })
    };
    let to_notify = line_up.to_notify(&gatherings, standings, &active);
    let to_remind = line_up.to_remind(&gatherings, standings, &active);
    of_kind(ProjectMailKind::Notification, to_notify)
        .chain(of_kind(ProjectMailKind::Reminder, to_remind))
        .collect()
}

fn receives(recipients: &[Recipient], kind: ProjectMailKind, member: MemberId) -> bool {
    recipients
        .iter()
        .any(|recipient| recipient.kind == kind && recipient.member == member)
}

pub async fn revoke_project_link<T, S, P>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    _: &OrganizerProof,
    project: ProjectId,
    member: MemberId,
) -> Outcome<()>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
{
    let revoke = |line_up: &mut LineUp| line_up.revoke_link(member);
    change_link(transactions, store, suppliers, project, member, revoke).await
}

pub async fn stop_asking<T, S, P>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    _: &OrganizerProof,
    project: ProjectId,
    member: MemberId,
) -> Outcome<()>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
{
    let stop = |line_up: &mut LineUp| line_up.stop_asking(member);
    change_link(transactions, store, suppliers, project, member, stop).await
}

async fn change_link<T, S, P>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    project: ProjectId,
    member: MemberId,
    change: impl FnOnce(&mut LineUp) -> bool + Send,
) -> Outcome<()>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    if !suppliers.hold_project(connection, project).await? {
        return Ok(Err(LineUpRefusal::NotFound));
    }
    suppliers
        .hold_members_against_deletion(connection, &[member])
        .await?;
    let mut line_up = line_up_of(store, connection, project).await?;
    if !change(&mut line_up) {
        return Ok(Err(LineUpRefusal::NotFound));
    }
    store.store_line_up(connection, &line_up).await?;
    transactions.commit(transaction).await?;
    Ok(Ok(()))
}

pub async fn change_line_up<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    instance: &I,
    _: &OrganizerProof,
    project: ProjectId,
    change: &LineUpChange,
) -> Outcome<LineUpSaved>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Instance,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let today = instance.today();
    if !suppliers.hold_project(connection, project).await? {
        return Ok(Err(LineUpRefusal::NotFound));
    }
    let held = suppliers
        .hold_unended_gatherings(connection, &[project], today)
        .await?;
    let joining = without(&change.joining, &change.leaving);
    let leaving = without(&change.leaving, &change.joining);
    let concerned = distinct(joining.iter().chain(&leaving).copied());
    let mut place = placement(
        store,
        suppliers,
        connection,
        (&[project], &held),
        &concerned,
        today,
    )
    .await?;
    let removal = place.placement.remove(project, &leaving);
    let active = active_among(suppliers, connection, &joining).await?;
    let not_notified = place
        .placement
        .join(project, &active, &active, &mut own_links(instance))?;
    store_placement(store, connection, &place.placement).await?;
    if !removal.outdated.is_empty() {
        suppliers
            .withdraw(connection, &about_invitations(&removal.outdated))
            .await?;
    }
    transactions.commit(transaction).await?;
    Ok(Ok(LineUpSaved {
        not_notified: not_notified.len(),
        removed: removal.members.len(),
    }))
}

pub async fn change_shortlist<T, S, P>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    _: &OrganizerProof,
    project: ProjectId,
    change: &ShortlistChange,
) -> Outcome<()>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    if !suppliers.hold_project(connection, project).await? {
        return Ok(Err(LineUpRefusal::NotFound));
    }
    let named = change.adding.iter().chain(&change.removing).copied();
    suppliers
        .hold_members_against_deletion(connection, &distinct(named))
        .await?;
    let mut line_up = line_up_of(store, connection, project).await?;
    let active = active_among(suppliers, connection, &change.adding).await?;
    line_up.shortlist(&change.adding, &change.removing, &active);
    store.store_line_up(connection, &line_up).await?;
    transactions.commit(transaction).await?;
    Ok(Ok(()))
}

pub async fn shortlisted_members<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    project: ProjectId,
) -> Result<Option<Vec<ShortlistedMember>>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let Some(view) = view_of(store, suppliers, connection, project, clock.today()).await? else {
        return Ok(None);
    };
    let mut open = view.gatherings;
    open.retain(|known| known.gathering.takes_members());
    let ids: Vec<MemberId> = view.line_up.shortlisted().iter().copied().collect();
    let order = MemberOrder::LastNameFirst;
    let listed = suppliers.members(connection, &ids, order).await?;
    let shortlisted = listed.into_iter().map(|member| ShortlistedMember {
        taken_off_everywhere: !open.is_empty()
            && gatherings_named_to(member.id, &open, &view.standings).is_empty(),
        member,
    });
    Ok(Some(shortlisted.collect()))
}

struct ProjectView {
    line_up: LineUp,
    past: bool,
    gatherings: Vec<PlannedGathering>,
    standings: Vec<Standing>,
}

async fn view_of<C: Send, S: Store<C>, P: Suppliers<C>>(
    store: &S,
    suppliers: &P,
    connection: &mut C,
    project: ProjectId,
    today: Date,
) -> Result<Option<ProjectView>, Failure> {
    let Some(planned) = suppliers.project(connection, project, today).await? else {
        return Ok(None);
    };
    let gatherings = suppliers
        .gatherings_of_project_by_first_day(connection, project, today)
        .await?;
    let ids: Vec<GatheringId> = gatherings.iter().map(PlannedGathering::id).collect();
    Ok(Some(ProjectView {
        line_up: line_up_of(store, connection, project).await?,
        past: planned.past,
        standings: store.standings_at(connection, &ids).await?,
        gatherings,
    }))
}

async fn newest_mails<C: Send, P: Suppliers<C>>(
    suppliers: &P,
    connection: &mut C,
    project: ProjectId,
) -> Result<impl Fn(MemberId) -> Option<MailState> + use<C, P>, Failure> {
    let newest = suppliers
        .newest(connection, &[MailSubject::Project(project)])
        .await?;
    Ok(move |member: MemberId| {
        let mail = newest.iter().find(|mail| mail.member == member)?;
        Some(mail.state)
    })
}

fn declines_in<'a>(
    declines: &'a [Decline],
    gatherings: &'a [PlannedGathering],
) -> impl Iterator<Item = (&'a PlannedGathering, &'a Decline)> {
    gatherings.iter().filter_map(|planned| {
        let decline = declines
            .iter()
            .find(|decline| decline.gathering == planned.id())?;
        Some((planned, decline))
    })
}

pub async fn asked_members<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    project: ProjectId,
) -> Result<Option<Vec<AskedMember>>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let today = clock.today();
    let Some(view) = view_of(store, suppliers, connection, project, today).await? else {
        return Ok(None);
    };
    let members = suppliers
        .members(
            connection,
            &view.line_up.asked(),
            MemberOrder::LastNameFirst,
        )
        .await?;
    let mail_to = newest_mails(suppliers, connection, project).await?;
    transactions.commit(transaction).await?;
    let asked = members.into_iter().map(|member| AskedMember {
        decline_count: declines_in(view.line_up.declines(member.id), &view.gatherings).count(),
        mail: mail_to(member.id),
        member,
    });
    Ok(Some(asked.collect()))
}

pub async fn line_up_of_project<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    project: ProjectId,
) -> Result<Option<Vec<LineUpMember>>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let today = clock.today();
    let Some(view) = view_of(store, suppliers, connection, project, today).await? else {
        return Ok(None);
    };
    let around = projects_of(&view.gatherings);
    let line_ups = store.line_ups(connection, &around).await?;
    let ids: Vec<MemberId> = view.line_up.members().iter().copied().collect();
    let members = suppliers
        .members(connection, &ids, MemberOrder::LastNameFirst)
        .await?;
    transactions.commit(transaction).await?;
    let mailed = recipients(&view.line_up, &view.gatherings, &view.standings, &members);
    let gatherings: Vec<_> = view
        .gatherings
        .iter()
        .map(|planned| planned.gathering.clone())
        .collect();
    let open: Vec<Standing> = view
        .standings
        .iter()
        .filter(|standing| {
            gatherings
                .iter()
                .any(|gathering| gathering.id == standing.gathering && gathering.takes_members())
        })
        .cloned()
        .collect();
    let listed = members.into_iter().map(|member| LineUpMember {
        counts: ResponseCounts::of(
            open.iter()
                .filter(|standing| standing.member == member.id)
                .cloned(),
        ),
        lapsing_acceptances: lapsing_acceptances(project, member.id, &line_ups, &gatherings, &open),
        notifiable: receives(&mailed, ProjectMailKind::Notification, member.id),
        remindable: receives(&mailed, ProjectMailKind::Reminder, member.id),
        link_active: view.line_up.link_status(member.id, view.past) == Some(LinkStatus::Active),
        member,
    });
    Ok(Some(listed.collect()))
}

pub async fn member_of_project<T, S, P, I>(
    transactions: &T,
    store: &S,
    suppliers: &P,
    clock: &I,
    _: &OrganizerProof,
    project: ProjectId,
    id: MemberId,
) -> Result<Option<LineUpEntry>, Failure>
where
    T: Transactions,
    S: Store<T::Connection>,
    P: Suppliers<T::Connection>,
    I: Clock,
{
    let mut transaction = transactions.begin().await?;
    let connection = &mut *transaction;
    let today = clock.today();
    let Some(view) = view_of(store, suppliers, connection, project, today).await? else {
        return Ok(None);
    };
    let asked = view.line_up.asks(id);
    if !asked && !view.line_up.holds(id) {
        return Ok(None);
    }
    let members = suppliers
        .members(connection, &[id], MemberOrder::LastNameFirst)
        .await?;
    let around = projects_of(&view.gatherings);
    let line_ups = store.line_ups(connection, &around).await?;
    let mail_to = newest_mails(suppliers, connection, project).await?;
    transactions.commit(transaction).await?;
    let mailed = recipients(&view.line_up, &view.gatherings, &view.standings, &members);
    let link = view
        .line_up
        .link_status(id, view.past)
        .map(|status| ProjectLinkState {
            status,
            mail: mail_to(id),
        });
    let gatherings = if asked {
        Vec::new()
    } else {
        gatherings_of_member(&view, &line_ups, id)
    };
    let declines = if asked {
        declines_in(view.line_up.declines(id), &view.gatherings)
            .map(|(gathering, decline)| AskedDecline {
                gathering: gathering.clone(),
                comment: decline.comment.clone(),
            })
            .collect()
    } else {
        Vec::new()
    };
    Ok(members.into_iter().next().map(|member| LineUpEntry {
        member,
        asked,
        link,
        gatherings,
        declines,
        notifiable: receives(&mailed, ProjectMailKind::Notification, id),
        remindable: receives(&mailed, ProjectMailKind::Reminder, id),
    }))
}

fn gatherings_of_member(
    view: &ProjectView,
    line_ups: &[LineUp],
    member: MemberId,
) -> Vec<MemberGathering> {
    let project = view.line_up.project();
    view.gatherings
        .iter()
        .filter_map(|planned| {
            let standing = own_standing(&view.standings, planned.id(), member)?;
            let keeps = |other: ProjectId| {
                line_ups
                    .iter()
                    .filter(|line_up| line_up.project() == other)
                    .any(|line_up| line_up.holds(member))
            };
            let kept_by = planned
                .projects_by_name
                .iter()
                .filter(|other| other.id != project && keeps(other.id))
                .map(|other| other.name.clone())
                .collect();
            Some(MemberGathering {
                gathering: planned.clone(),
                standing: standing.clone(),
                kept_by,
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use participation_domain::{Phase, TakenOut};
    use use_case::testing::{Journal, run};

    use super::*;
    use crate::testing::{Ports, accepted, cancelled, gathering, in_phase, members, proof};

    const PASSION: ProjectId = ProjectId(7);
    const ANNA: MemberId = MemberId(4);

    fn asks(ports: &Ports, chosen: &[MemberId]) -> Outcome<usize> {
        run(ask_members(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            PASSION,
            chosen,
        ))
    }

    fn notifies(ports: &Ports, chosen: Option<&[MemberId]>) -> Outcome<usize> {
        run(notify_line_up(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            PASSION,
            chosen,
        ))
    }

    fn reminds(ports: &Ports, chosen: Option<&[MemberId]>) -> Outcome<usize> {
        run(remind_line_up(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            PASSION,
            chosen,
        ))
    }

    fn saves(ports: &Ports, joining: &[i64], leaving: &[i64]) -> Outcome<LineUpSaved> {
        let change = LineUpChange {
            joining: members(joining),
            leaving: members(leaving),
        };
        run(change_line_up(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            PASSION,
            &change,
        ))
    }

    fn entry(ports: &Ports, member: i64) -> Option<LineUpEntry> {
        run(member_of_project(
            ports,
            ports,
            ports,
            ports,
            &proof(),
            PASSION,
            MemberId(member),
        ))
        .unwrap()
    }

    #[test]
    fn asking_holds_members_project_and_gatherings_before_it_writes_and_mails_last() {
        let ports = Ports::with_members(&[4, 5, 6])
            .with_member(8, false)
            .with_gathering(gathering(1, &[7]))
            .with_gathering(cancelled(gathering(2, &[7])))
            .with_project(7, &[5])
            .with_asked(7, 6, &[])
            .with_placed(1, 4);
        assert_eq!(asks(&ports, &members(&[4, 5, 8])).unwrap(), Ok(1));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "address members 4,5,8",
                "hold project 7",
                "hold gatherings of 7",
                "store line-up 7 with 4",
                "lock invitations of 4 at 1",
                "store invitations 4@1",
                "withdraw mails about project 7 for 4",
                "queue first mail of project 7 naming 1 with secret-1 for 4",
                "commit",
            ])
        );
        let named = ports.invitation(1, 4).unwrap();
        assert!(named.is_notified() && named.link().is_some());
    }

    #[test]
    fn a_chosen_asked_member_gets_the_second_mail_and_a_member_of_the_line_up_none() {
        let ports = Ports::with_members(&[4, 5])
            .with_member(8, false)
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[5])
            .with_asked(7, 4, &[]);
        assert_eq!(asks(&ports, &members(&[4, 5, 8])).unwrap(), Ok(1));
        assert!(
            ports
                .journal()
                .holds("queue second mail of project 7 naming 1 with secret-1 for 4")
        );
    }

    #[test]
    fn a_mail_skips_gatherings_the_member_was_taken_off_by_hand() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7]))
            .with_gathering(gathering(2, &[7]))
            .with_project(7, &[])
            .with_taken_out(1, 4, TakenOut::ByHand)
            .with_taken_out(2, 4, TakenOut::ByHand)
            .with_taken_out(1, 5, TakenOut::ByHand)
            .with_taken_out(2, 5, TakenOut::WithLineUp);
        assert_eq!(asks(&ports, &members(&[4, 5])).unwrap(), Ok(1));
        assert!(
            ports
                .journal()
                .holds("queue first mail of project 7 naming 2 with secret-1 for 5")
        );
    }

    #[test]
    fn a_project_without_an_open_gathering_or_an_unknown_one_asks_nobody() {
        let ports = Ports::with_members(&[4])
            .with_gathering(in_phase(Phase::DeadlinePassed, gathering(1, &[7])))
            .with_project(7, &[]);
        assert_eq!(
            asks(&ports, &members(&[4])).unwrap(),
            Err(LineUpRefusal::NoOpenGathering)
        );
        assert!(!ports.journal().holds("commit"));
        let unknown = Ports::with_members(&[4]);
        assert_eq!(
            asks(&unknown, &members(&[4])).unwrap(),
            Err(LineUpRefusal::NotFound)
        );
        assert_eq!(
            unknown.journal(),
            Journal::of(&["address members 4", "hold project 7"])
        );
    }

    #[test]
    fn a_reminder_renews_the_link_and_names_only_unanswered_gatherings() {
        let ports = Ports::with_members(&[4, 5])
            .with_member(8, false)
            .with_gathering(gathering(1, &[7]))
            .with_gathering(gathering(2, &[7]))
            .with_project(7, &[4, 5, 8])
            .with_answer(1, 4, accepted())
            .with_placed(2, 4)
            .with_answer(1, 5, accepted())
            .with_placed(1, 8);
        assert_eq!(reminds(&ports, None).unwrap(), Ok(1));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "address members 4,5,8",
                "hold project 7",
                "hold gatherings of 7",
                "store line-up 7 with 4",
                "lock invitations of 4 at 2",
                "store invitations 4@2",
                "withdraw mails about project 7 for 4",
                "queue reminder of project 7 naming 2 with secret-1 for 4",
                "commit",
            ])
        );
        assert_eq!(ports.line_up(7).asked(), []);
    }

    #[test]
    fn a_notification_gives_one_link_notifies_every_named_gathering_and_goes_out_once() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7]))
            .with_gathering(in_phase(Phase::Begun, gathering(2, &[7])))
            .with_project(7, &[4, 5])
            .with_placed(1, 4)
            .with_placed(2, 4)
            .with_notified(1, 5);
        assert_eq!(notifies(&ports, None).unwrap(), Ok(1));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "address members 4,5",
                "hold project 7",
                "hold gatherings of 7",
                "store line-up 7 with 4",
                "lock invitations of 4 at 1,2",
                "store invitations 4@1,4@2",
                "withdraw mails about project 7 for 4",
                "queue notification of project 7 naming 1,2 with secret-1 for 4",
                "commit",
            ])
        );
        assert_eq!(ports.line_up(7).asked(), []);
        assert!(ports.invitation(2, 4).unwrap().is_notified());
        assert_eq!(notifies(&ports, None).unwrap(), Ok(0));
    }

    #[test]
    fn a_member_notified_only_at_an_ended_gathering_is_reminded_and_not_notified() {
        let ports = Ports::with_members(&[4])
            .with_gathering(in_phase(Phase::Ended, gathering(1, &[7])))
            .with_gathering(gathering(2, &[7]))
            .with_project(7, &[4])
            .with_notified(1, 4)
            .with_placed(2, 4);
        let anna = entry(&ports, 4).unwrap();
        assert!(!anna.notifiable && anna.remindable);
        assert_eq!(notifies(&ports, None).unwrap(), Ok(0));
        assert_eq!(reminds(&ports, None).unwrap(), Ok(1));
        assert!(
            ports
                .journal()
                .holds("queue reminder of project 7 naming 2 with secret-1 for 4")
        );
    }

    fn mailed_about(planned: PlannedGathering) -> Ports {
        Ports::with_members(&[4])
            .with_gathering(planned)
            .with_gathering(gathering(2, &[7]))
            .with_project(7, &[4])
            .with_link_naming(7, 4, &[1, 2])
            .with_notified(2, 4)
    }

    fn mailed_about_begun_and_open(state: MailState) -> Ports {
        mailed_about(in_phase(Phase::Begun, gathering(1, &[7])))
            .with_notified(1, 4)
            .with_mail(MailSubject::Project(PASSION), 4, state)
    }

    const REPEATED: &str = "queue notification of project 7 naming 1,2";
    const REMINDED: &str = "queue reminder of project 7 naming 2";

    fn assert_reminder(ports: &Ports, number: usize, mail: &str) {
        assert_eq!(reminds(ports, None).unwrap(), Ok(1));
        let step = format!("{mail} with secret-{number} for 4");
        assert!(ports.journal().holds(&step), "{step}");
    }

    #[test]
    fn a_reminder_repeats_what_the_newest_mail_named_unless_it_was_sent() {
        assert_reminder(
            &mailed_about_begun_and_open(MailState::Waiting),
            1,
            REPEATED,
        );
        assert_reminder(&mailed_about_begun_and_open(MailState::Failed), 1, REPEATED);
        assert_reminder(&mailed_about_begun_and_open(MailState::Sent), 1, REMINDED);
    }

    #[test]
    fn a_second_reminder_repeats_what_the_first_repeated() {
        let ports = mailed_about_begun_and_open(MailState::Waiting);
        assert_reminder(&ports, 1, REPEATED);
        assert_reminder(&ports, 2, REPEATED);
    }

    #[test]
    fn a_reminder_repeats_nothing_that_only_an_older_sent_mail_named() {
        let ports = mailed_about_begun_and_open(MailState::Sent);
        assert_reminder(&ports, 1, REMINDED);
        let ports = ports.with_mail(MailSubject::Project(PASSION), 4, MailState::Waiting);
        assert_reminder(&ports, 2, REMINDED);
    }

    #[test]
    fn a_reminder_repeats_no_gathering_that_was_cancelled_or_left_the_project_or_lost_the_member() {
        let begun = in_phase(Phase::Begun, gathering(1, &[7]));
        let since = [
            mailed_about(cancelled(begun.clone())).with_notified(1, 4),
            mailed_about(begun).with_taken_out(1, 4, TakenOut::ByHand),
            mailed_about(in_phase(Phase::Begun, gathering(1, &[8]))).with_notified(1, 4),
        ];
        for ports in since {
            let ports = ports.with_mail(MailSubject::Project(PASSION), 4, MailState::Waiting);
            assert_reminder(&ports, 1, REMINDED);
        }
    }

    #[test]
    fn a_reminder_holds_waiting_mails_of_every_recipient_before_it_decides_what_to_repeat() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(in_phase(Phase::Begun, gathering(1, &[7])))
            .with_gathering(gathering(2, &[7]))
            .with_project(7, &[4, 5])
            .with_link_naming(7, 4, &[1, 2])
            .with_notified(1, 4)
            .with_notified(2, 4)
            .with_notified(2, 5)
            .with_mail(MailSubject::Project(PASSION), 4, MailState::Waiting);
        assert_eq!(reminds(&ports, None).unwrap(), Ok(2));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "address members 4,5",
                "hold project 7",
                "hold gatherings of 7",
                "store line-up 7 with 4,5",
                "lock invitations of 4,5 at 1,2",
                "hold waiting mails of 4",
                "hold waiting mails of 5",
                "store line-up 7 with 4,5",
                "withdraw mails about project 7 for 4",
                "withdraw mails about project 7 for 5",
                "queue notification of project 7 naming 1,2 with secret-1 for 4",
                "queue reminder of project 7 naming 2 with secret-2 for 5",
                "commit",
            ])
        );
    }

    #[test]
    fn a_reminder_of_others_than_the_recipients_queues_nothing() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4])
            .with_notified(1, 4);
        assert_eq!(reminds(&ports, Some(&members(&[5]))).unwrap(), Ok(0));
        assert_eq!(ports.line_up(7).links().len(), 0);
    }

    #[test]
    fn a_mail_of_a_project_that_cannot_be_queued_commits_nothing() {
        let ports = Ports::with_members(&[4])
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[])
            .failing_at("queue first mail of project 7 naming 1 with secret-1 for 4");
        assert!(asks(&ports, &members(&[4])).is_err());
        assert!(!ports.journal().holds("commit"));
    }

    #[test]
    fn a_link_is_revoked_and_the_asking_stopped_under_the_lock_of_the_project() {
        let ports = Ports::with_members(&[4])
            .with_project(7, &[])
            .with_asked(7, 4, &[]);
        let revoked = || {
            run(revoke_project_link(
                &ports,
                &ports,
                &ports,
                &proof(),
                PASSION,
                ANNA,
            ))
            .unwrap()
        };
        let stopped = || run(stop_asking(&ports, &ports, &ports, &proof(), PASSION, ANNA)).unwrap();
        let steps = [
            "hold project 7",
            "hold members 4",
            "store line-up 7 with 4",
            "commit",
        ];
        assert_eq!(revoked(), Ok(()));
        assert_eq!(ports.journal(), Journal::of(&steps));
        assert_eq!(stopped(), Ok(()));
        assert_eq!(ports.line_up(7).asked(), []);
        assert_eq!(stopped(), Err(LineUpRefusal::NotFound));
        assert_eq!(revoked(), Err(LineUpRefusal::NotFound));
    }

    #[test]
    fn a_saved_line_up_counts_who_gained_a_silent_invitation_and_withdraws_mails_last() {
        let ports = Ports::with_members(&[4, 5, 6, 9])
            .with_member(8, false)
            .with_gathering(gathering(1, &[7]))
            .with_project(7, &[4])
            .with_asked(7, 6, &[1])
            .with_notified(1, 4);
        assert_eq!(
            saves(&ports, &[5, 6, 8, 9], &[4, 9]).unwrap(),
            Ok(LineUpSaved {
                not_notified: 1,
                removed: 1
            })
        );
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold project 7",
                "hold gatherings of 7",
                "hold members 4,5,6,8",
                "lock invitations of 4,5,6,8 at 1",
                "store line-up 7 with 4,5,6",
                "store invitations 4@1,5@1,6@1",
                "withdraw mails about invitation 104",
                "commit",
            ])
        );
        let line_up = ports.line_up(7);
        assert_eq!(
            line_up.members().iter().copied().collect::<Vec<_>>(),
            members(&[5, 6])
        );
    }

    #[test]
    fn a_change_reads_the_line_up_only_after_it_holds_the_members() {
        let ports = Ports::with_members(&[5])
            .with_project(7, &[4])
            .with_deletion_while_members_are_held(4);
        assert_eq!(
            saves(&ports, &[5], &[4]).unwrap(),
            Ok(LineUpSaved {
                not_notified: 0,
                removed: 0
            })
        );
        assert!(ports.journal().holds("store line-up 7 with 5"));
    }

    fn shortlists(ports: &Ports, adding: &[i64], removing: &[i64]) -> Outcome<()> {
        let change = ShortlistChange {
            adding: members(adding),
            removing: members(removing),
        };
        run(change_shortlist(
            ports,
            ports,
            ports,
            &proof(),
            PASSION,
            &change,
        ))
    }

    #[test]
    fn a_shortlist_changes_under_the_lock_of_project_and_members_without_a_mail() {
        let ports = Ports::with_members(&[4, 5])
            .with_member(8, false)
            .with_project(7, &[])
            .with_shortlisted(7, &[4]);
        assert_eq!(shortlists(&ports, &[5, 8, 99], &[4]).unwrap(), Ok(()));
        assert_eq!(
            ports.journal(),
            Journal::of(&[
                "hold project 7",
                "hold members 4,5,8,99",
                "store line-up 7 with 4,5",
                "commit",
            ])
        );
        assert!(ports.line_up(7).shortlisted().iter().eq(&members(&[5])));
    }

    #[test]
    fn a_shortlist_is_read_only_after_its_members_are_held() {
        let ports = Ports::with_members(&[5])
            .with_project(7, &[])
            .with_shortlisted(7, &[4])
            .with_deletion_while_members_are_held(4);
        assert_eq!(shortlists(&ports, &[5], &[4]).unwrap(), Ok(()));
        assert!(ports.journal().holds("store line-up 7 with 5"));
    }

    #[test]
    fn an_unknown_project_has_no_shortlist_to_change_or_read() {
        let ports = Ports::with_members(&[4]);
        assert_eq!(
            shortlists(&ports, &[4], &[]).unwrap(),
            Err(LineUpRefusal::NotFound)
        );
        assert_eq!(ports.journal(), Journal::of(&["hold project 7"]));
        let proof = proof();
        let listed = shortlisted_members(&ports, &ports, &ports, &ports, &proof, PASSION);
        assert_eq!(run(listed).unwrap(), None);
    }

    #[test]
    fn a_line_up_of_a_project_without_a_gathering_is_saved() {
        let ports = Ports::with_members(&[4]).with_project(7, &[]);
        assert_eq!(
            saves(&ports, &[4], &[]).unwrap(),
            Ok(LineUpSaved {
                not_notified: 0,
                removed: 0
            })
        );
        assert!(ports.line_up(7).holds(ANNA));
    }

    #[test]
    fn the_line_up_names_counts_lapses_and_links_with_one_call_for_members() {
        let ports = Ports::with_members(&[4, 5])
            .with_gathering(gathering(1, &[7]))
            .with_gathering(gathering(2, &[7, 8]))
            .with_gathering(cancelled(gathering(3, &[7])))
            .with_project(7, &[4, 5])
            .with_project(8, &[4])
            .with_link(7, 4)
            .with_answer(1, 4, accepted())
            .with_answer(2, 4, accepted())
            .with_answer(3, 4, accepted())
            .with_placed(1, 5);
        let listed = run(line_up_of_project(
            &ports,
            &ports,
            &ports,
            &ports,
            &proof(),
            PASSION,
        ))
        .unwrap()
        .unwrap();
        assert_eq!(
            ports.calls(),
            ["project", "gatherings of project", "members by last name"]
        );
        let [ben, anna] = listed.as_slice() else {
            panic!("the line-up must keep the order of the port");
        };
        assert_eq!(anna.member.id, ANNA);
        assert_eq!((anna.counts.accepted, anna.lapsing_acceptances), (2, 1));
        assert!(anna.link_active && !anna.notifiable && !anna.remindable);
        assert_eq!((ben.counts.pending, ben.lapsing_acceptances), (1, 0));
        assert!(!ben.link_active && ben.notifiable && !ben.remindable);
    }

    #[test]
    fn asked_members_count_only_declines_at_gatherings_of_the_project() {
        let ports = Ports::with_members(&[4, 5])
            .with_member(8, false)
            .with_gathering(gathering(1, &[7]))
            .with_gathering(gathering(2, &[8]))
            .with_project(7, &[5])
            .with_asked(7, 4, &[])
            .with_asked(7, 8, &[])
            .with_decline(7, 4, 1)
            .with_decline(7, 4, 2)
            .with_mail(MailSubject::Project(PASSION), 4, MailState::Failed);
        let asked = run(asked_members(
            &ports,
            &ports,
            &ports,
            &ports,
            &proof(),
            PASSION,
        ))
        .unwrap()
        .unwrap();
        let rows: Vec<_> = asked
            .iter()
            .map(|asked| (asked.member.id.0, asked.decline_count, asked.mail))
            .collect();
        assert_eq!(rows, [(8, 0, None), (4, 1, Some(MailState::Failed))]);
    }

    #[test]
    fn one_member_shows_gatherings_in_the_line_up_and_declines_while_asked() {
        let ports = Ports::with_members(&[4, 5, 6])
            .with_gathering(gathering(1, &[7, 8]))
            .with_gathering(gathering(2, &[7]))
            .with_project(7, &[4])
            .with_project(8, &[4])
            .with_asked(7, 5, &[])
            .with_decline(7, 5, 2)
            .with_placed(1, 4)
            .with_taken_out(2, 4, TakenOut::ByHand);
        let anna = entry(&ports, 4).unwrap();
        assert!(!anna.asked && anna.link.is_none() && anna.remindable && !anna.notifiable);
        let kept: Vec<_> = anna
            .gatherings
            .iter()
            .map(|known| (known.gathering.id().0, known.kept_by.clone()))
            .collect();
        assert_eq!(kept, [(1, vec!["Project 8".to_owned()]), (2, vec![])]);
        let ben = entry(&ports, 5).unwrap();
        assert!(ben.asked && !ben.notifiable && !ben.remindable && ben.gatherings.is_empty());
        assert_eq!(ben.declines[0].gathering.id(), GatheringId(2));
        assert_eq!(ben.link.unwrap().status, LinkStatus::Active);
        assert_eq!(entry(&ports, 6), None);
    }
}
