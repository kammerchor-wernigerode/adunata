#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refusal {
    Required,
    TooLong,
    Invalid,
}

#[must_use]
pub fn holds_control_character(text: &str) -> bool {
    text.chars().any(char::is_control)
}

#[must_use]
pub fn holds_character_refused_in_mail_address(address: &str) -> bool {
    holds_invisible_character(address)
        || address
            .rsplit_once('@')
            .is_some_and(|(local, _)| local.chars().any(is_sign_outside_ascii))
}

fn is_sign_outside_ascii(character: char) -> bool {
    !character.is_ascii() && !character.is_alphanumeric()
}

fn holds_invisible_character(text: &str) -> bool {
    text.chars().any(is_invisible)
}

fn is_invisible(character: char) -> bool {
    character.is_control()
        || character.is_whitespace()
        || is_format_or_ignorable(character)
        || is_blank_symbol(character)
}

fn is_format_or_ignorable(character: char) -> bool {
    matches!(
        character,
        '\u{ad}'
            | '\u{34f}'
            | '\u{600}'..='\u{605}'
            | '\u{61c}'
            | '\u{6dd}'
            | '\u{70f}'
            | '\u{890}'..='\u{891}'
            | '\u{8e2}'
            | '\u{115f}'..='\u{1160}'
            | '\u{17b4}'..='\u{17b5}'
            | '\u{180b}'..='\u{180f}'
            | '\u{200b}'..='\u{200f}'
            | '\u{202a}'..='\u{202e}'
            | '\u{2060}'..='\u{206f}'
            | '\u{3164}'
            | '\u{fe00}'..='\u{fe0f}'
            | '\u{feff}'
            | '\u{ffa0}'
            | '\u{fff0}'..='\u{fffb}'
            | '\u{110bd}'
            | '\u{110cd}'
            | '\u{13430}'..='\u{1343f}'
            | '\u{1bca0}'..='\u{1bca3}'
            | '\u{1d173}'..='\u{1d17a}'
            | '\u{e0000}'..='\u{e0fff}'
    )
}

fn is_blank_symbol(character: char) -> bool {
    matches!(character, '\u{2800}' | '\u{1d159}')
}

pub fn line_of_text(value: &str, max_length: usize) -> Result<String, Refusal> {
    let value = value.trim();
    let length = value.chars().count();
    if length == 0 {
        Err(Refusal::Required)
    } else if length > max_length {
        Err(Refusal::TooLong)
    } else if holds_control_character(value) {
        Err(Refusal::Invalid)
    } else {
        Ok(value.to_owned())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_line_is_trimmed_before_its_length_counts() {
        assert_eq!(line_of_text("  Anna  ", 4), Ok("Anna".to_owned()));
        assert_eq!(line_of_text("   ", 4), Err(Refusal::Required));
    }

    #[test]
    fn the_length_counts_characters_and_not_bytes() {
        assert_eq!(line_of_text(&"ü".repeat(4), 4), Ok("üüüü".to_owned()));
        assert_eq!(line_of_text(&"ü".repeat(5), 4), Err(Refusal::TooLong));
    }

    #[test]
    fn a_character_outside_the_basic_multilingual_plane_counts_as_one() {
        assert!(line_of_text(&"\u{1d11e}".repeat(4), 4).is_ok());
        assert_eq!(
            line_of_text(&"\u{1d11e}".repeat(5), 4),
            Err(Refusal::TooLong)
        );
    }

    #[test]
    fn every_control_character_is_refused_also_line_breaks() {
        for text in ["a\0b", "a\u{1b}b", "a\u{7f}b", "a\u{85}b", "a\nb", "a\tb"] {
            assert_eq!(line_of_text(text, 10), Err(Refusal::Invalid), "{text:?}");
        }
    }

    #[test]
    fn a_character_of_every_invisible_class_counts_as_invisible() {
        for character in [
            '\u{7}',
            '\u{a0}',
            '\u{ad}',
            '\u{200b}',
            '\u{202a}',
            '\u{202c}',
            '\u{2800}',
            '\u{3164}',
            '\u{fe0f}',
            '\u{feff}',
            '\u{1d159}',
            '\u{e0041}',
        ] {
            assert!(
                holds_invisible_character(&format!("a{character}b")),
                "{character:?}"
            );
        }
    }

    #[test]
    fn visible_characters_outside_ascii_do_not_count_as_invisible() {
        assert!(!holds_invisible_character("äéßя漢"));
    }

    #[test]
    fn a_mail_address_takes_letters_but_no_signs_outside_ascii_before_the_at_sign() {
        for address in ["„ada@example.org", "…ada@example.org", "ada”@example.org"] {
            assert!(
                holds_character_refused_in_mail_address(address),
                "{address}"
            );
        }
        for address in ["ädä@example.org", "नीता@example.org", "ada@☕.example"] {
            assert!(
                !holds_character_refused_in_mail_address(address),
                "{address}"
            );
        }
    }

    #[test]
    fn format_characters_stay_allowed() {
        assert!(!holds_control_character("a\u{200d}b"));
    }
}
