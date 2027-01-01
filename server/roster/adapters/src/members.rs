use roster_application::{
    Applicant, Language, MailAddress, MemberDetails, PersonName, Refusal, SectionId,
    SheetMusicForm, SupportedLanguages,
};
use web::{ErrorCode, FieldError, field_error};

#[must_use]
pub fn refusal_code(refusal: Refusal) -> ErrorCode {
    match refusal {
        Refusal::Required => ErrorCode::Required,
        Refusal::TooLong => ErrorCode::TooLong,
        Refusal::Invalid => ErrorCode::Invalid,
    }
}

pub fn mail_address(input: &str) -> Result<MailAddress, ErrorCode> {
    let input = input.trim();
    if input.is_empty() {
        return Err(ErrorCode::Required);
    }
    if input.chars().count() > MailAddress::MAX_LENGTH {
        return Err(ErrorCode::TooLong);
    }
    if input.parse::<lettre::Address>().is_err() {
        return Err(ErrorCode::Invalid);
    }
    MailAddress::new(input).map_err(refusal_code)
}

pub struct MemberInput {
    pub first_name: String,
    pub last_name: String,
    pub mail: String,
    pub language: String,
}

struct Checked {
    first_name: Option<PersonName>,
    last_name: Option<PersonName>,
    mail: Option<MailAddress>,
    language: Option<Language>,
    errors: Vec<FieldError>,
}

fn keep<T>(errors: &mut Vec<FieldError>, field: &str, result: Result<T, ErrorCode>) -> Option<T> {
    result
        .map_err(|code| errors.push(field_error(field, code)))
        .ok()
}

fn check(input: &MemberInput, languages: &impl SupportedLanguages) -> Checked {
    let mut errors = Vec::new();
    let first_name = keep(
        &mut errors,
        "firstName",
        PersonName::new(&input.first_name).map_err(refusal_code),
    );
    let last_name = keep(
        &mut errors,
        "lastName",
        PersonName::new(&input.last_name).map_err(refusal_code),
    );
    let mail = keep(&mut errors, "mail", mail_address(&input.mail));
    let language = keep(
        &mut errors,
        "language",
        Language::new(&input.language)
            .ok()
            .filter(|language| languages.supports(language))
            .ok_or(ErrorCode::Invalid),
    );
    Checked {
        first_name,
        last_name,
        mail,
        language,
        errors,
    }
}

pub fn member_details(
    input: &MemberInput,
    section: Option<i64>,
    sheet_music_form: Option<SheetMusicForm>,
    languages: &impl SupportedLanguages,
) -> Result<MemberDetails, Vec<FieldError>> {
    match check(input, languages) {
        Checked {
            first_name: Some(first_name),
            last_name: Some(last_name),
            mail: Some(mail),
            language: Some(language),
            ..
        } => Ok(MemberDetails {
            first_name,
            last_name,
            mail,
            language,
            section: section.map(SectionId),
            sheet_music_form,
        }),
        checked => Err(checked.errors),
    }
}

pub fn applicant(
    input: &MemberInput,
    languages: &impl SupportedLanguages,
) -> Result<Applicant, Vec<FieldError>> {
    match check(input, languages) {
        Checked {
            first_name: Some(first_name),
            last_name: Some(last_name),
            mail: Some(mail),
            language: Some(language),
            ..
        } => Ok(Applicant {
            mail,
            first_name,
            last_name,
            language,
        }),
        checked => Err(checked.errors),
    }
}

#[cfg(test)]
mod tests {
    use web::ErrorCode;

    use super::mail_address;

    fn answer_of_the_routes_before(input: &str) -> Result<(), ErrorCode> {
        let input = input.trim();
        if input.is_empty() {
            Err(ErrorCode::Required)
        } else if input.chars().count() > 254 {
            Err(ErrorCode::TooLong)
        } else if input.parse::<lettre::Address>().is_err() {
            Err(ErrorCode::Invalid)
        } else {
            Ok(())
        }
    }

    #[test]
    fn every_address_gets_the_answer_it_got_before() {
        let long = format!("{}@example.org", "a".repeat(250));
        let addresses = [
            "ada@example.org",
            " Ada@Example.org ",
            "ada.lovelace+choir@sub.example.org",
            "ada@[192.168.0.1]",
            "ädä@exämple.org",
            "a@b",
            "",
            "   ",
            "ada",
            "ada@",
            "@example.org",
            "ada@@example.org",
            "ada lovelace@example.org",
            "ada@example org",
            "ada\0@example.org",
            "ada@example.org\n",
            "ada\n@example.org",
            &long,
        ];
        for address in addresses {
            assert_eq!(
                mail_address(address).map(|_| ()),
                answer_of_the_routes_before(address),
                "{address:?}"
            );
        }
    }

    #[test]
    fn an_invisible_character_makes_an_address_invalid_wherever_it_stands() {
        for invisible in [
            "\u{200b}", "\u{ad}", "\u{3164}", "\u{202a}", "\u{202c}", "\u{feff}",
        ] {
            for address in [
                format!("{invisible}ada@example.org"),
                format!("ada{invisible}@example.org"),
                format!("ada@exam{invisible}ple.org"),
                format!("ada@example.org{invisible}"),
            ] {
                assert_eq!(
                    mail_address(&address),
                    Err(ErrorCode::Invalid),
                    "{address:?}"
                );
            }
        }
        assert_eq!(
            mail_address("\"ada lovelace\"@example.org"),
            Err(ErrorCode::Invalid)
        );
    }

    #[test]
    fn a_typographic_sign_before_the_at_sign_makes_an_address_invalid() {
        for address in ["„ada@example.org", "…ada@example.org"] {
            assert_eq!(mail_address(address), Err(ErrorCode::Invalid), "{address}");
        }
    }

    #[test]
    fn letters_outside_ascii_and_white_space_at_both_ends_stay_allowed() {
        for (input, stored) in [
            ("ädä@exämple.org", "ädä@exämple.org"),
            ("\"ädä\"@example.org", "\"ädä\"@example.org"),
            (" ada@example.org\u{a0}", "ada@example.org"),
        ] {
            assert_eq!(mail_address(input).unwrap().as_str(), stored);
        }
    }
}
