use access_application::{Applicant, MemberId, Members, NotAdmitted, Person};
use roster_application::{
    MemberEvents, MemberOrder, MemberQueries, MemberRefusal, MemberRepository, MemberView,
    admit_member_in, hold_member_in, member_by_mail_in, member_in, members_in,
};
use sqlx::PgConnection;
use use_case::Failure;

type ToRoster = fn(&Applicant) -> Result<roster_application::Applicant, NotAdmitted>;

pub struct RosterMembers<S, E> {
    store: S,
    events: E,
    to_roster: ToRoster,
}

impl<S, E> RosterMembers<S, E> {
    pub fn new(store: S, events: E, to_roster: ToRoster) -> Self {
        Self {
            store,
            events,
            to_roster,
        }
    }
}

fn person(member: MemberView) -> Person {
    Person {
        id: member.id,
        first_name: member.first_name,
        last_name: member.last_name,
        mail: member.mail,
        language: member.language,
        active: member.active,
    }
}

fn not_admitted(refusal: &MemberRefusal) -> NotAdmitted {
    let reason = match refusal {
        MemberRefusal::NotFound => "the member is gone",
        MemberRefusal::MailTaken(_) => "the mail address is taken",
        MemberRefusal::UnknownSection => "the section is unknown",
        MemberRefusal::UnsupportedLanguage => "the language is not supported",
        MemberRefusal::Refused(refused) => refused.0,
        MemberRefusal::LinksStop(_) => "links to the old address stop",
    };
    NotAdmitted(reason.to_owned())
}

impl<S, E> Members<PgConnection> for RosterMembers<S, E>
where
    S: MemberQueries<PgConnection> + MemberRepository<PgConnection>,
    E: MemberEvents<PgConnection>,
{
    async fn person(
        &self,
        connection: &mut PgConnection,
        id: MemberId,
    ) -> Result<Option<Person>, Failure> {
        Ok(member_in(&self.store, connection, id).await?.map(person))
    }

    async fn hold_person(
        &self,
        connection: &mut PgConnection,
        id: MemberId,
    ) -> Result<Option<Person>, Failure> {
        Ok(hold_member_in(&self.store, connection, id)
            .await?
            .map(person))
    }

    async fn person_by_mail(
        &self,
        connection: &mut PgConnection,
        mail: &str,
    ) -> Result<Option<Person>, Failure> {
        Ok(member_by_mail_in(&self.store, connection, mail)
            .await?
            .map(person))
    }

    async fn active_among(
        &self,
        connection: &mut PgConnection,
        ids: &[MemberId],
    ) -> Result<Vec<MemberId>, Failure> {
        Ok(
            members_in(&self.store, connection, ids, MemberOrder::Identifier)
                .await?
                .into_iter()
                .filter(|member| member.active)
                .map(|member| member.id)
                .collect(),
        )
    }

    async fn admit(
        &self,
        connection: &mut PgConnection,
        applicant: &Applicant,
    ) -> Result<Result<Person, NotAdmitted>, Failure> {
        let applicant = match (self.to_roster)(applicant) {
            Ok(applicant) => applicant,
            Err(refused) => return Ok(Err(refused)),
        };
        Ok(
            admit_member_in(&self.store, &self.events, connection, applicant)
                .await?
                .map(person)
                .map_err(|refusal| not_admitted(&refusal)),
        )
    }
}
