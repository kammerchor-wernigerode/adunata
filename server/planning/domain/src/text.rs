#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Refusal {
    Required,
    TooLong,
    Invalid,
}

fn is_line_break_or_tab(character: char) -> bool {
    matches!(character, '\n' | '\r' | '\t')
}

pub fn holds_control_character(line: &str) -> bool {
    line.chars().any(char::is_control)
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

pub fn optional_lines_of_text(value: &str, max_length: usize) -> Result<Option<String>, Refusal> {
    let value = value.trim();
    if value.chars().count() > max_length {
        Err(Refusal::TooLong)
    } else if value
        .chars()
        .any(|character| character.is_control() && !is_line_break_or_tab(character))
    {
        Err(Refusal::Invalid)
    } else {
        Ok((!value.is_empty()).then(|| value.to_owned()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_line_is_trimmed_before_its_length_counts() {
        assert_eq!(line_of_text("  Köln\n", 4), Ok("Köln".to_owned()));
        assert_eq!(line_of_text("Kölns", 4), Err(Refusal::TooLong));
        assert_eq!(line_of_text(" \n ", 4), Err(Refusal::Required));
    }

    #[test]
    fn a_line_refuses_every_control_character() {
        for text in ["a\0b", "a\u{1b}b", "a\u{7f}b", "a\u{85}b", "a\nb", "a\tb"] {
            assert_eq!(line_of_text(text, 10), Err(Refusal::Invalid), "{text:?}");
        }
        assert!(line_of_text("a\u{200d}b", 10).is_ok());
    }

    #[test]
    fn several_lines_allow_line_breaks_and_tabs_only() {
        assert_eq!(
            optional_lines_of_text("a\r\n\tb", 10),
            Ok(Some("a\r\n\tb".to_owned()))
        );
        for text in ["a\0b", "a\u{7}b", "a\u{1b}b"] {
            assert_eq!(
                optional_lines_of_text(text, 10),
                Err(Refusal::Invalid),
                "{text:?}"
            );
        }
    }

    #[test]
    fn a_character_outside_the_basic_multilingual_plane_counts_as_one() {
        assert!(line_of_text(&"\u{1d11e}".repeat(4), 4).is_ok());
        assert_eq!(
            line_of_text(&"\u{1d11e}".repeat(5), 4),
            Err(Refusal::TooLong)
        );
        assert!(optional_lines_of_text(&"\u{1d11e}".repeat(4), 4).is_ok());
        assert_eq!(
            optional_lines_of_text(&"\u{1d11e}".repeat(5), 4),
            Err(Refusal::TooLong)
        );
    }

    #[test]
    fn blank_lines_are_no_text() {
        assert_eq!(optional_lines_of_text(" \n ", 1), Ok(None));
        assert_eq!(optional_lines_of_text("ab", 1), Err(Refusal::TooLong));
    }
}
