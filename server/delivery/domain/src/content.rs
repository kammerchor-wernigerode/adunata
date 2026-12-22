use std::fmt::Write;

use crate::palette::{BUTTON, BUTTON_LABEL, MUTED};

#[must_use]
pub fn escape_html(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

#[must_use]
pub fn button(link: &str, label: &str) -> String {
    let (background, color) = (BUTTON.0, BUTTON_LABEL.0);
    format!(
        "<a class=\"button\" href=\"{}\" style=\"display: inline-block; background: {background}; color: {color}; font-weight: 600; text-decoration: none; padding: 13px 28px; border-radius: 8px;\">{}</a>",
        escape_html(link),
        escape_html(label)
    )
}

#[must_use]
pub fn heading(text: &str) -> String {
    format!(
        "<h1 style=\"margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 26px; line-height: 1.2; font-weight: 700;\">{}</h1>",
        escape_html(text)
    )
}

#[must_use]
pub fn muted(text: &str, margin: &str) -> String {
    let color = MUTED.0;
    format!(
        "<p class=\"muted\" style=\"margin: {margin}; color: {color}; font-size: 14px; line-height: 20px;\">{}</p>",
        escape_html(text)
    )
}

#[must_use]
pub fn legal_footer(links: &[(String, String)]) -> (String, String) {
    if links.is_empty() {
        return (String::new(), String::new());
    }
    let mut text = String::from("\n--\n");
    let mut html = String::from("<hr>");
    for (label, url) in links {
        writeln!(text, "{label}: {url}").expect("writing to a string cannot fail");
        write!(
            html,
            "<p><a href=\"{}\">{}</a></p>",
            escape_html(url),
            escape_html(label)
        )
        .expect("writing to a string cannot fail");
    }
    (text, html)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn escape_every_character_with_meaning_in_html() {
        assert_eq!(
            escape_html(r#"<a href="x" title='y'>&</a>"#),
            "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;"
        );
    }

    #[test]
    fn button_carries_the_light_scheme_inline() {
        let button = button(
            "https://adunata.example.org/invitation#1",
            "Jetzt antworten",
        );
        assert!(
            button.starts_with(
                "<a class=\"button\" href=\"https://adunata.example.org/invitation#1\""
            )
        );
        assert!(button.contains(
            "background: #2f4a5a; color: #ffffff; font-weight: 600; text-decoration: none;"
        ));
        assert!(button.contains("border-radius: 8px;"));
        assert!(button.ends_with(">Jetzt antworten</a>"));
    }
}
