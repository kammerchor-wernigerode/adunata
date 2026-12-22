use time::Date;

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum TextValue {
    Text(String),
    Number(i64),
}

impl From<&str> for TextValue {
    fn from(text: &str) -> Self {
        Self::Text(text.to_owned())
    }
}

pub trait Texts: Clone + Sync {
    fn text(&self, language: &str, id: &str, values: &[(&str, TextValue)]) -> String;

    fn date_span(&self, language: &str, first_day: Date, last_day: Date) -> String;

    fn full_date(&self, language: &str, first_day: Date, last_day: Date) -> String;

    fn short_weekday(&self, language: &str, day: Date) -> String;

    fn place(&self, language: &str, places: &[String], first_day: Date) -> String;

    fn enumeration(&self, language: &str, names: &[String]) -> String;
}
