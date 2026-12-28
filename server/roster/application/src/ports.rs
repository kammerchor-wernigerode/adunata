use roster_domain::{
    Language, MailAddress, Member, MemberDetails, MemberEvent, MemberId, Section, SectionId,
    SectionName,
};
use use_case::Failure;

use crate::{MemberRecord, MemberView, SectionView};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum MemberConflict {
    MailTaken(String),
    UnknownSection,
}

pub trait MemberRepository<C>: Sync {
    fn insert(
        &self,
        connection: &mut C,
        details: &MemberDetails,
        active: bool,
    ) -> impl Future<Output = Result<Result<Member, MemberConflict>, Failure>> + Send;

    fn load_for_change(
        &self,
        connection: &mut C,
        id: MemberId,
    ) -> impl Future<Output = Result<Option<Member>, Failure>> + Send;

    fn load_for_change_by_mail(
        &self,
        connection: &mut C,
        mail: &MailAddress,
    ) -> impl Future<Output = Result<Option<Member>, Failure>> + Send;

    fn load_for_deletion(
        &self,
        connection: &mut C,
        id: MemberId,
    ) -> impl Future<Output = Result<Option<Member>, Failure>> + Send;

    fn store(
        &self,
        connection: &mut C,
        member: &Member,
    ) -> impl Future<Output = Result<Result<(), MemberConflict>, Failure>> + Send;

    fn delete(
        &self,
        connection: &mut C,
        id: MemberId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn assign_section(
        &self,
        connection: &mut C,
        section: SectionId,
        joining: &[MemberId],
        leaving: &[MemberId],
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn lock_in_section(
        &self,
        connection: &mut C,
        section: SectionId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MemberOrder {
    Identifier,
    LastNameFirst,
    FirstNameFirst,
}

pub trait MemberQueries<C>: Sync {
    fn all_members(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<MemberView>, Failure>> + Send;

    fn active_members(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<MemberView>, Failure>> + Send;

    fn members_by_id(
        &self,
        connection: &mut C,
        ids: &[MemberId],
        order: MemberOrder,
    ) -> impl Future<Output = Result<Vec<MemberView>, Failure>> + Send;

    fn hold_members_against_deletion(
        &self,
        connection: &mut C,
        ids: &[MemberId],
    ) -> impl Future<Output = Result<Vec<MemberId>, Failure>> + Send;

    fn hold_member(
        &self,
        connection: &mut C,
        id: MemberId,
    ) -> impl Future<Output = Result<Option<MemberView>, Failure>> + Send;

    fn hold_members(
        &self,
        connection: &mut C,
        ids: &[MemberId],
    ) -> impl Future<Output = Result<Vec<MemberView>, Failure>> + Send;

    fn member_by_mail(
        &self,
        connection: &mut C,
        mail: &str,
    ) -> impl Future<Output = Result<Option<MemberView>, Failure>> + Send;

    fn record_of_member(
        &self,
        connection: &mut C,
        id: MemberId,
    ) -> impl Future<Output = Result<Option<MemberRecord>, Failure>> + Send;
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NameTaken(pub String);

pub trait SectionRepository<C>: Sync {
    fn lock_order(&self, connection: &mut C) -> impl Future<Output = Result<(), Failure>> + Send;

    fn ordered(
        &self,
        connection: &mut C,
    ) -> impl Future<Output = Result<Vec<SectionView>, Failure>> + Send;

    fn swap_positions(
        &self,
        connection: &mut C,
        first: SectionId,
        second: SectionId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;

    fn insert_last(
        &self,
        connection: &mut C,
        name: &SectionName,
    ) -> impl Future<Output = Result<Result<Section, NameTaken>, Failure>> + Send;

    fn rename(
        &self,
        connection: &mut C,
        section: &Section,
    ) -> impl Future<Output = Result<Result<bool, NameTaken>, Failure>> + Send;

    fn lock_for_deletion(
        &self,
        connection: &mut C,
        id: SectionId,
    ) -> impl Future<Output = Result<bool, Failure>> + Send;

    fn delete(
        &self,
        connection: &mut C,
        id: SectionId,
    ) -> impl Future<Output = Result<(), Failure>> + Send;
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Refused(pub &'static str);

pub trait MemberEvents<C>: Sync {
    fn announce(
        &self,
        connection: &mut C,
        event: MemberEvent,
    ) -> impl Future<Output = Result<Result<(), Refused>, Failure>> + Send;
}

pub trait LinksToOldAddress<C>: Sync {
    fn count_of(
        &self,
        connection: &mut C,
        member: MemberId,
    ) -> impl Future<Output = Result<usize, Failure>> + Send;
}

pub trait SupportedLanguages: Sync {
    fn supports(&self, language: &Language) -> bool;
}
