use crate::content::escape_html;
use crate::message::{Letter, NewMessage};
use crate::palette::{BUTTON, BUTTON_LABEL, MUTED, PAGE, SEPARATOR, STRIP_EDGE, SURFACE, TEXT};

const FONTS: &str = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Frame {
    pub ensemble_name: Option<String>,
}

impl Frame {
    #[must_use]
    pub fn letter(&self, message: &NewMessage) -> Letter {
        let ensemble_name = self.ensemble_name.as_deref();
        Letter {
            address: message.recipient.address.clone(),
            name: Some(message.recipient.name.clone()),
            subject: message.subject.clone(),
            text: plain_text(&message.text, ensemble_name),
            html: framed(
                &message.html,
                &message.subject,
                &message.preheader,
                &message.language,
                ensemble_name,
            ),
            calendar: message.calendar.clone(),
        }
    }
}

fn frame_style() -> String {
    let (page_light, page_dark) = PAGE;
    let (surface_dark, separator_dark) = (SURFACE.1, SEPARATOR.1);
    let (text_light, text_dark) = TEXT;
    let separator_light = SEPARATOR.0;
    let (muted_dark, edge_dark) = (MUTED.1, STRIP_EDGE.1);
    let (button_dark, label_dark) = (BUTTON.1, BUTTON_LABEL.1);
    format!(
        "a {{ color: {text_light}; text-decoration: underline; }} hr {{ border: 0; border-top: 1px solid {separator_light}; }} @media (prefers-color-scheme: dark) {{ .letterhead {{ color: {text_dark} !important; }} body, .page {{ background: {page_dark} !important; }} .surface {{ background: {surface_dark} !important; border-color: {separator_dark} !important; }} .content, .content p:not(.muted), a:not(.button) {{ color: {text_dark} !important; }} .content .muted {{ color: {muted_dark} !important; }} .content a.button {{ background: {button_dark} !important; color: {label_dark} !important; }} .content .strip {{ border-color: {edge_dark} !important; }} .content .strip td {{ border-color: {separator_dark} !important; }} hr {{ border-top-color: {separator_dark} !important; }} }} @media (max-width: 480px) {{ .letterhead {{ padding: 16px 20px 0 !important; font-size: 16px !important; line-height: 22px !important; }} .gutter {{ padding: 0 !important; }} .surface {{ border-left: 0 !important; border-right: 0 !important; border-radius: 0 !important; }} }} body {{ margin: 0; background: {page_light}; }}"
    )
}

fn letterhead(ensemble_name: Option<&str>) -> String {
    let color = TEXT.0;
    ensemble_name.map_or_else(String::new, |name| {
        format!(
            "<p class=\"letterhead\" style=\"max-width: 560px; margin: 0 auto 12px; padding: 0 4px; text-align: left; color: {color}; font-family: Georgia, 'Times New Roman', serif; font-size: 18px; line-height: 24px; font-weight: 700;\">{}</p>",
            escape_html(name)
        )
    })
}

fn framed(
    html: &str,
    subject: &str,
    preheader: &str,
    language: &str,
    ensemble_name: Option<&str>,
) -> String {
    let preheader = escape_html(preheader);
    let letterhead = letterhead(ensemble_name);
    let title = escape_html(subject);
    let language = escape_html(language);
    let style = frame_style();
    let (page, surface, text, separator) = (PAGE.0, SURFACE.0, TEXT.0, SEPARATOR.0);
    format!(
        "<!DOCTYPE html><html lang=\"{language}\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"color-scheme\" content=\"light dark\"><meta name=\"supported-color-schemes\" content=\"light dark\"><title>{title}</title><style>{style}</style></head><body style=\"margin: 0; padding: 0; background: {page};\"><div style=\"display:none; mso-hide:all;\">{preheader}</div><table role=\"presentation\" class=\"page\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"background: {page};\"><tr><td class=\"gutter\" align=\"center\" style=\"padding: 24px 16px;\">{letterhead}<table role=\"presentation\" class=\"surface\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width: 560px; background: {surface}; border: 1px solid {separator}; border-radius: 12px;\"><tr><td class=\"content\" style=\"padding: 20px; font-family: {FONTS}; font-size: 16px; line-height: 24px; color: {text}; text-align: left; overflow-wrap: anywhere; word-break: break-word;\">{html}</td></tr></table></td></tr></table></body></html>"
    )
}

fn plain_text(text: &str, ensemble_name: Option<&str>) -> String {
    ensemble_name.map_or_else(|| text.to_owned(), |name| format!("{name}\n\n{text}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frame_states_the_language() {
        assert!(
            framed("<p>Hallo</p>", "Einladung", "Preheader", "de", None)
                .contains("<html lang=\"de\">")
        );
    }

    #[test]
    fn frame_escapes_the_subject_in_its_title() {
        let document = framed("<p>Text</p>", "<b>Rehearsal</b>", "Preheader", "en", None);
        assert!(
            document.contains("<title>&lt;b&gt;Rehearsal&lt;/b&gt;</title>"),
            "{document}"
        );
        assert!(!document.contains("<b>"), "{document}");
    }

    #[test]
    fn frame_marks_its_tables_as_presentation() {
        let document = framed("<p>Text</p>", "Subject", "Preheader", "en", None);
        assert_eq!(document.matches("<table").count(), 2);
        assert_eq!(document.matches("<table role=\"presentation\"").count(), 2);
    }

    #[test]
    fn frame_colours_links_in_each_scheme() {
        let style = frame_style();
        let (light, dark) = style
            .split_once("@media (prefers-color-scheme: dark)")
            .unwrap();
        assert!(
            light.contains(&format!("a {{ color: {};", TEXT.0)),
            "{style}"
        );
        assert!(
            dark.contains(&format!("a:not(.button) {{ color: {} !important;", TEXT.1)),
            "{style}"
        );
    }

    #[test]
    fn rules_of_the_style() {
        let style = frame_style();
        let (light, rest) = style
            .split_once("@media (prefers-color-scheme: dark)")
            .unwrap();
        let (dark, narrow) = rest.split_once("@media (max-width: 480px)").unwrap();
        assert!(
            dark.contains(
                ".content a.button { background: #9cc3d5 !important; color: #0d1b22 !important; }"
            ),
            "{style}"
        );
        assert!(
            dark.contains(".content .muted { color: #a9b6bd !important; }"),
            "{style}"
        );
        assert!(!light.contains("#9cc3d5") && !narrow.contains("#9cc3d5"));
        assert!(!narrow.contains("button"), "{narrow}");
        for rule in style
            .split('}')
            .filter(|rule| rule.contains("color:") && rule.contains("!important"))
        {
            let selectors = rule.split('{').next().unwrap();
            for selector in selectors.split(',').map(str::trim) {
                let reaches_button =
                    selector == "a" || selector == ".content a" || selector.ends_with(" a");
                let reaches_muted = selector == ".content p" || selector == "p";
                assert!(!reaches_button && !reaches_muted, "{rule}");
            }
        }
    }

    #[test]
    fn frame_loads_nothing_from_a_network() {
        let document = framed("", "Subject", "Preheader", "en", None);
        assert!(!document.contains("http"), "{document}");
        assert!(!document.contains("url("), "{document}");
    }

    #[test]
    fn frame_breaks_long_links() {
        assert!(
            framed("", "Subject", "Preheader", "en", None).contains("overflow-wrap: anywhere;")
        );
    }

    #[test]
    fn frame_keeps_the_content() {
        let content =
            "<p>Answer <a href=\"https://adunata.example.org/invitation#1\">here</a>.</p>";
        assert!(framed(content, "Subject", "Preheader", "en", None).contains(content));
    }

    #[test]
    fn frame_shows_the_escaped_name_above_the_surface() {
        let document = framed(
            "<p>Text</p>",
            "Subject",
            "Preheader",
            "en",
            Some("<b>Lindenhall</b> & Friends"),
        );
        let (_, rest) = document.split_once("<td class=\"gutter\"").unwrap();
        let (between, _) = rest.split_once("<table").unwrap();
        assert!(
            between.contains(">&lt;b&gt;Lindenhall&lt;/b&gt; &amp; Friends</p>"),
            "{between}"
        );
        assert!(between.contains("class=\"letterhead\""), "{between}");
        assert!(
            between.contains("font-family: Georgia, 'Times New Roman', serif; font-size: 18px;"),
            "{between}"
        );
        assert!(!document.contains("<b>"), "{document}");
    }

    #[test]
    fn frame_without_a_name_holds_nothing_above_the_surface() {
        let document = framed("<p>Text</p>", "Subject", "Preheader", "en", None);
        assert!(
            document.contains(
                "style=\"padding: 24px 16px;\"><table role=\"presentation\" class=\"surface\""
            ),
            "{document}"
        );
    }

    #[test]
    fn frame_starts_the_body_with_the_hidden_escaped_preheader() {
        let document = framed("<p>Text</p>", "Subject", "Come & <b>see</b>", "en", None);
        let (_, body) = document.split_once("<body").unwrap();
        let (_, body) = body.split_once('>').unwrap();
        assert!(
            body.starts_with(
                "<div style=\"display:none; mso-hide:all;\">Come &amp; &lt;b&gt;see&lt;/b&gt;</div><table role=\"presentation\" class=\"page\""
            ),
            "{body}"
        );
    }

    #[test]
    fn letterhead_in_the_dark_scheme_and_on_narrow_screens() {
        let style = frame_style();
        let (_, rest) = style
            .split_once("@media (prefers-color-scheme: dark)")
            .unwrap();
        let (dark, narrow) = rest.split_once("@media (max-width: 480px)").unwrap();
        assert!(
            dark.contains(&format!(".letterhead {{ color: {} !important; }}", TEXT.1)),
            "{style}"
        );
        assert!(
            narrow.contains(
                ".letterhead { padding: 16px 20px 0 !important; font-size: 16px !important;"
            ),
            "{style}"
        );
    }

    #[test]
    fn plain_text_starts_with_the_name() {
        assert_eq!(
            plain_text("Hello", Some("Vocal Ensemble Lindenhall")),
            "Vocal Ensemble Lindenhall\n\nHello"
        );
        assert_eq!(plain_text("Hello", None), "Hello");
    }
}
