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
    fn every_control_character_is_refused_also_line_breaks() {
        for text in ["a\0b", "a\u{1b}b", "a\u{7f}b", "a\u{85}b", "a\nb", "a\tb"] {
            assert_eq!(line_of_text(text, 10), Err(Refusal::Invalid), "{text:?}");
        }
    }

    #[test]
    fn format_characters_stay_allowed() {
        assert!(!holds_control_character("a\u{200d}b"));
    }
}
