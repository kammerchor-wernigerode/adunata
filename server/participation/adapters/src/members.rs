use participation_application::{
    Member, MemberId, MemberOrder, Members, Section, SectionId, SheetMusicForm,
};
use roster_application::{
    MemberQueries, MemberView, SectionRepository, active_members_in,
    hold_members_against_deletion_in, hold_members_in, members_in, sections_in,
};
use sqlx::PgConnection;
use use_case::Failure;

use crate::Contexts;

fn form(form: roster_application::SheetMusicForm) -> SheetMusicForm {
    match form {
        roster_application::SheetMusicForm::Paper => SheetMusicForm::Paper,
        roster_application::SheetMusicForm::Digital => SheetMusicForm::Digital,
    }
}

fn member(view: MemberView) -> Member {
    Member {
        id: view.id,
        first_name: view.first_name,
        last_name: view.last_name,
        mail: view.mail,
        language: view.language,
        section: view.section.map(|section| SectionId(section.0)),
        sheet_music_form: view.sheet_music_form.map(form),
        active: view.active,
    }
}

fn order_of_roster(order: MemberOrder) -> roster_application::MemberOrder {
    match order {
        MemberOrder::Identifier => roster_application::MemberOrder::Identifier,
        MemberOrder::LastNameFirst => roster_application::MemberOrder::LastNameFirst,
        MemberOrder::FirstNameFirst => roster_application::MemberOrder::FirstNameFirst,
    }
}

impl<R, P, Z, D, T> Members<PgConnection> for Contexts<R, P, Z, D, T>
where
    R: MemberQueries<PgConnection> + SectionRepository<PgConnection>,
    P: Sync,
    Z: Sync,
    D: Sync,
    T: Sync,
{
    async fn members(
        &self,
        connection: &mut PgConnection,
        ids: &[MemberId],
        order: MemberOrder,
    ) -> Result<Vec<Member>, Failure> {
        let found = members_in(&self.roster, connection, ids, order_of_roster(order)).await?;
        Ok(found.into_iter().map(member).collect())
    }

    async fn active_members(&self, connection: &mut PgConnection) -> Result<Vec<Member>, Failure> {
        let found = active_members_in(&self.roster, connection).await?;
        Ok(found.into_iter().map(member).collect())
    }

    async fn sections(&self, connection: &mut PgConnection) -> Result<Vec<Section>, Failure> {
        let found = sections_in(&self.roster, connection).await?;
        Ok(found
            .into_iter()
            .map(|section| Section {
                id: SectionId(section.id.0),
                name: section.name,
            })
            .collect())
    }

    async fn hold_members_against_deletion(
        &self,
        connection: &mut PgConnection,
        ids: &[MemberId],
    ) -> Result<Vec<MemberId>, Failure> {
        hold_members_against_deletion_in(&self.roster, connection, ids).await
    }

    async fn address_members(
        &self,
        connection: &mut PgConnection,
        ids: &[MemberId],
    ) -> Result<Vec<Member>, Failure> {
        let held = hold_members_in(&self.roster, connection, ids).await?;
        Ok(held.into_iter().map(member).collect())
    }
}
