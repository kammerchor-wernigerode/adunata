use kernel::MemberId;

use crate::SectionId;
use crate::text::{
    Refusal, holds_character_refused_in_mail_address, holds_control_character, line_of_text,
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PersonName(String);

impl PersonName {
    pub const MAX_LENGTH: usize = 100;

    #[must_use]
    pub fn restored(stored: &str) -> Self {
        Self(stored.to_owned())
    }

    pub fn new(value: &str) -> Result<Self, Refusal> {
        line_of_text(value, Self::MAX_LENGTH).map(Self)
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MailAddress(String);

impl MailAddress {
    pub const MAX_LENGTH: usize = 254;

    #[must_use]
    pub fn restored(stored: &str) -> Self {
        Self(stored.to_owned())
    }

    pub fn new(value: &str) -> Result<Self, Refusal> {
        let value = line_of_text(value, Self::MAX_LENGTH)?;
        let has_basic_shape = value
            .rsplit_once('@')
            .is_some_and(|(local, domain)| !local.is_empty() && !domain.is_empty());
        if has_basic_shape && !holds_character_refused_in_mail_address(&value) {
            Ok(Self(value))
        } else {
            Err(Refusal::Invalid)
        }
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Language(String);

impl Language {
    #[must_use]
    pub fn restored(stored: &str) -> Self {
        Self(stored.to_owned())
    }

    pub fn new(code: &str) -> Result<Self, Refusal> {
        if code.is_empty() || holds_control_character(code) {
            Err(Refusal::Invalid)
        } else {
            Ok(Self(code.to_owned()))
        }
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SheetMusicForm {
    Paper,
    Digital,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MemberDetails {
    pub first_name: PersonName,
    pub last_name: PersonName,
    pub mail: MailAddress,
    pub language: Language,
    pub section: Option<SectionId>,
    pub sheet_music_form: Option<SheetMusicForm>,
}

impl MemberDetails {
    #[must_use]
    pub fn full_name(&self) -> String {
        format!("{} {}", self.first_name.as_str(), self.last_name.as_str())
    }

    fn reaches_like(&self, other: &Self) -> bool {
        self.first_name == other.first_name
            && self.last_name == other.last_name
            && self.mail == other.mail
    }

    fn shares_mailbox_with(&self, other: &Self) -> bool {
        self.mail.0.to_lowercase() == other.mail.0.to_lowercase()
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum MemberEvent {
    AboutToBeDeactivated(MemberId),
    AboutToBeDeleted(MemberId),
    BecameActive(MemberId),
    BecameInactive(MemberId),
    AddressChanged {
        member: MemberId,
        new_links: bool,
    },
    ContactChanged {
        member: MemberId,
        mail: MailAddress,
        full_name: String,
    },
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Member {
    id: MemberId,
    details: MemberDetails,
    active: bool,
}

impl Member {
    #[must_use]
    pub fn new(id: MemberId, details: MemberDetails, active: bool) -> Self {
        Self {
            id,
            details,
            active,
        }
    }

    #[must_use]
    pub fn id(&self) -> MemberId {
        self.id
    }

    #[must_use]
    pub fn details(&self) -> &MemberDetails {
        &self.details
    }

    #[must_use]
    pub fn is_active(&self) -> bool {
        self.active
    }

    pub fn revise(&mut self, details: MemberDetails, new_links: bool) -> Vec<MemberEvent> {
        let before = std::mem::replace(&mut self.details, details);
        let mut events = Vec::new();
        if !self.details.shares_mailbox_with(&before) {
            events.push(MemberEvent::AddressChanged {
                member: self.id,
                new_links,
            });
        }
        if !self.details.reaches_like(&before) {
            events.push(MemberEvent::ContactChanged {
                member: self.id,
                mail: self.details.mail.clone(),
                full_name: self.details.full_name(),
            });
        }
        events
    }

    pub fn deactivate(&mut self) -> Option<MemberEvent> {
        let was_active = std::mem::replace(&mut self.active, false);
        was_active.then_some(MemberEvent::AboutToBeDeactivated(self.id))
    }

    pub fn reactivate(&mut self) -> Option<MemberEvent> {
        let was_active = std::mem::replace(&mut self.active, true);
        (!was_active).then_some(MemberEvent::BecameActive(self.id))
    }

    #[must_use]
    pub fn delete(self) -> MemberEvent {
        MemberEvent::AboutToBeDeleted(self.id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn details() -> MemberDetails {
        MemberDetails {
            first_name: PersonName::new("Anna").unwrap(),
            last_name: PersonName::new("Bergmann").unwrap(),
            mail: MailAddress::new("anna@example.org").unwrap(),
            language: Language::new("de").unwrap(),
            section: None,
            sheet_music_form: None,
        }
    }

    #[test]
    fn a_name_holds_at_most_100_characters_as_today() {
        assert!(PersonName::new(&"a".repeat(100)).is_ok());
        assert_eq!(PersonName::new(&"a".repeat(101)), Err(Refusal::TooLong));
        assert_eq!(PersonName::new(" "), Err(Refusal::Required));
        assert_eq!(PersonName::new("An\u{7}na"), Err(Refusal::Invalid));
    }

    #[test]
    fn a_mail_address_holds_at_most_254_characters_as_today() {
        let longest = format!("{}@example.org", "a".repeat(242));
        assert!(MailAddress::new(&longest).is_ok());
        assert_eq!(
            MailAddress::new(&format!("a{longest}")),
            Err(Refusal::TooLong)
        );
        assert_eq!(MailAddress::new(""), Err(Refusal::Required));
        assert_eq!(
            MailAddress::new("anna\u{0}@example.org"),
            Err(Refusal::Invalid)
        );
    }

    #[test]
    fn a_mail_address_needs_a_part_before_and_after_the_at_sign() {
        for address in ["anna", "@example.org", "anna@", "@"] {
            assert_eq!(
                MailAddress::new(address),
                Err(Refusal::Invalid),
                "{address}"
            );
        }
        assert_eq!(
            MailAddress::new(" anna@example.org ").unwrap().as_str(),
            "anna@example.org"
        );
    }

    #[test]
    fn a_mail_address_holds_no_invisible_character_wherever_it_stands() {
        for address in [
            "\u{200b}anna@example.org",
            "anna\u{200b}@example.org",
            "anna@exam\u{200b}ple.org",
            "anna@example.org\u{200b}",
        ] {
            assert_eq!(
                MailAddress::new(address),
                Err(Refusal::Invalid),
                "{address:?}"
            );
        }
        assert!(MailAddress::new("ännä@exämple.org").is_ok());
    }

    #[test]
    fn a_language_is_a_code_without_control_characters() {
        assert_eq!(Language::new(""), Err(Refusal::Invalid));
        assert_eq!(Language::new("d\ne"), Err(Refusal::Invalid));
        assert_eq!(Language::new("de").unwrap().as_str(), "de");
    }

    #[test]
    fn a_stored_value_that_an_earlier_rule_allowed_loads_unchanged() {
        assert_eq!(PersonName::restored("An\u{7}na").as_str(), "An\u{7}na");
        assert_eq!(MailAddress::restored("anna").as_str(), "anna");
    }

    #[test]
    fn deactivating_an_active_member_announces_it() {
        let mut member = Member::new(MemberId(4), details(), true);
        assert_eq!(
            member.deactivate(),
            Some(MemberEvent::AboutToBeDeactivated(MemberId(4)))
        );
        assert!(!member.is_active());
        assert_eq!(member.deactivate(), None);
    }

    #[test]
    fn reactivating_an_inactive_member_announces_it() {
        let mut member = Member::new(MemberId(4), details(), false);
        assert_eq!(
            member.reactivate(),
            Some(MemberEvent::BecameActive(MemberId(4)))
        );
        assert!(member.is_active());
        assert_eq!(member.reactivate(), None);
    }

    #[test]
    fn a_change_of_name_or_address_announces_the_new_contact() {
        let first_name = MemberDetails {
            first_name: PersonName::new("Anne").unwrap(),
            ..details()
        };
        let last_name = MemberDetails {
            last_name: PersonName::new("Berg").unwrap(),
            ..details()
        };
        let upper_case = MemberDetails {
            mail: MailAddress::new("Anna@example.org").unwrap(),
            ..details()
        };
        for (changed, address, full_name) in [
            (first_name, "anna@example.org", "Anne Bergmann"),
            (last_name, "anna@example.org", "Anna Berg"),
            (upper_case, "Anna@example.org", "Anna Bergmann"),
        ] {
            let mut member = Member::new(MemberId(4), details(), true);
            assert_eq!(
                member.revise(changed, true),
                [MemberEvent::ContactChanged {
                    member: MemberId(4),
                    mail: MailAddress::new(address).unwrap(),
                    full_name: full_name.to_owned(),
                }]
            );
        }
    }

    #[test]
    fn a_new_address_is_announced_with_the_decision_before_the_new_contact() {
        let mail = MailAddress::new("new@example.org").unwrap();
        let changed = MemberDetails {
            mail: mail.clone(),
            ..details()
        };
        for new_links in [true, false] {
            let mut member = Member::new(MemberId(4), details(), true);
            assert_eq!(
                member.revise(changed.clone(), new_links),
                [
                    MemberEvent::AddressChanged {
                        member: MemberId(4),
                        new_links,
                    },
                    MemberEvent::ContactChanged {
                        member: MemberId(4),
                        mail: mail.clone(),
                        full_name: "Anna Bergmann".to_owned(),
                    },
                ]
            );
        }
    }

    #[test]
    fn a_change_of_only_the_language_or_of_nothing_announces_nothing() {
        let mut member = Member::new(MemberId(4), details(), true);
        assert_eq!(member.revise(details(), true), []);
        let language = MemberDetails {
            language: Language::new("en").unwrap(),
            ..details()
        };
        assert_eq!(member.revise(language, true), []);
        assert_eq!(member.details().language.as_str(), "en");
    }

    #[test]
    fn deleting_a_member_announces_it() {
        let member = Member::new(MemberId(4), details(), false);
        assert_eq!(member.delete(), MemberEvent::AboutToBeDeleted(MemberId(4)));
    }
}
