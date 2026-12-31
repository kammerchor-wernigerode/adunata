use std::collections::HashMap;
use std::sync::LazyLock;

use axum::extract::Path;
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use fluent_bundle::concurrent::FluentBundle;
use fluent_bundle::{FluentArgs, FluentResource};
use time::Date;
use unic_langid::LanguageIdentifier;
use utoipa_axum::router::OpenApiRouter;
use utoipa_axum::routes;

use crate::api::AppState;

const FALLBACK: &str = "en";
const CATALOGS: [(&str, &str); 2] = [
    ("en", include_str!("../locales/en.ftl")),
    ("de", include_str!("../locales/de.ftl")),
];

static LOCALIZER: LazyLock<Localizer> = LazyLock::new(Localizer::new);

pub fn localizer() -> &'static Localizer {
    &LOCALIZER
}

pub struct Localizer {
    bundles: HashMap<&'static str, FluentBundle<FluentResource>>,
}

impl Localizer {
    fn new() -> Self {
        Self::from_catalogs(&CATALOGS)
    }

    fn from_catalogs(catalogs: &[(&'static str, &str)]) -> Self {
        let bundles = catalogs
            .iter()
            .map(|(locale, source)| (*locale, bundle(locale, source)))
            .collect();
        Self { bundles }
    }

    pub fn message(&self, locale: &str, id: &str, args: &FluentArgs) -> String {
        [locale, FALLBACK]
            .into_iter()
            .filter_map(|candidate| self.bundles.get(candidate))
            .find_map(|bundle| format(bundle, id, args))
            .unwrap_or_else(|| id.to_owned())
    }

    /// Spells out the days of a gathering, such as 14.–16. März 2027 or 30. April – 2. Mai 2027.
    pub fn date_span(&self, locale: &str, start: Date, end: Date) -> String {
        let month = |date: Date| self.month(locale, date);
        let mut args = FluentArgs::new();
        if start == end {
            args.set("day", start.day());
            args.set("month", month(start));
            args.set("year", start.year());
            return self.message(locale, "date-single-day", &args);
        }
        args.set("startDay", start.day());
        args.set("endDay", end.day());
        args.set("startMonth", month(start));
        args.set("endMonth", month(end));
        args.set("month", month(start));
        args.set("year", start.year());
        args.set("startYear", start.year());
        args.set("endYear", end.year());
        let id = if start.year() != end.year() {
            "date-span-across-years"
        } else if start.month() != end.month() {
            "date-span-same-year"
        } else {
            "date-span-same-month"
        };
        self.message(locale, id, &args)
    }

    /// Spells out the days of a gathering with their weekdays, such as Freitag, 12. bis Sonntag, 14. März 2027.
    pub fn full_date(&self, locale: &str, start: Date, end: Date) -> String {
        let mut args = FluentArgs::new();
        if start == end {
            args.set("weekday", self.weekday(locale, start, "weekday"));
            args.set("day", start.day());
            args.set("month", self.month(locale, start));
            args.set("year", start.year());
            return self.message(locale, "full-date-single-day", &args);
        }
        args.set("startWeekday", self.weekday(locale, start, "weekday"));
        args.set("endWeekday", self.weekday(locale, end, "weekday"));
        args.set("startDay", start.day());
        args.set("endDay", end.day());
        args.set("startMonth", self.month(locale, start));
        args.set("endMonth", self.month(locale, end));
        args.set("month", self.month(locale, start));
        args.set("year", start.year());
        args.set("startYear", start.year());
        args.set("endYear", end.year());
        let id = if start.year() != end.year() {
            "full-date-across-years"
        } else if start.month() != end.month() {
            "full-date-same-year"
        } else {
            "full-date-same-month"
        };
        self.message(locale, id, &args)
    }

    /// The place line of a gathering in mail: its joined places or the text that the place follows, then month and year of its first day, such as Köln und Düsseldorf, März 2027.
    pub fn place(
        &self,
        locale: &str,
        places: &[String],
        first_day: Date,
        probable: bool,
    ) -> String {
        let location = if places.is_empty() {
            self.message(locale, "place-to-follow", &FluentArgs::new())
        } else {
            joined_places(locale, places)
        };
        let mut args = FluentArgs::new();
        let form = if probable {
            let mut marked = FluentArgs::new();
            marked.set("value", location);
            args.set("location", self.message(locale, "probable-within", &marked));
            "mail-place-month-first"
        } else {
            args.set("location", location);
            "mail-place"
        };
        args.set("month", self.month(locale, first_day));
        args.set("year", first_day.year());
        self.message(locale, form, &args)
    }

    pub fn short_weekday(&self, locale: &str, date: Date) -> String {
        self.weekday(locale, date, "weekday-short")
    }

    pub fn weekday(&self, locale: &str, date: Date, prefix: &str) -> String {
        self.message(
            locale,
            &format!("{prefix}-{}", date.weekday().number_from_monday()),
            &FluentArgs::new(),
        )
    }

    pub fn month(&self, locale: &str, date: Date) -> String {
        self.message(
            locale,
            &format!("month-{}", u8::from(date.month())),
            &FluentArgs::new(),
        )
    }
}

pub fn is_supported(language: &str) -> bool {
    CATALOGS.iter().any(|(locale, _)| *locale == language)
}

/// Joins places as a list in the language of the reader, like `Intl.ListFormat` with the type conjunction: Köln, Düsseldorf und Halle or Köln, Düsseldorf, and Halle.
pub fn joined_places(locale: &str, places: &[String]) -> String {
    let Some((last, others)) = places.split_last() else {
        return String::new();
    };
    if others.is_empty() {
        return last.clone();
    }
    let english = locale != "de";
    let separator = if english && others.len() > 1 {
        ", and "
    } else if english {
        " and "
    } else {
        " und "
    };
    format!("{}{separator}{last}", others.join(", "))
}

fn bundle(locale: &str, source: &str) -> FluentBundle<FluentResource> {
    let language: LanguageIdentifier = locale.parse().expect("catalog locale must be valid");
    let resource = FluentResource::try_new(source.to_owned()).expect("catalog must parse");
    let mut bundle = FluentBundle::new_concurrent(vec![language]);
    bundle.set_use_isolating(false);
    bundle
        .add_resource(resource)
        .expect("catalog must not define a message twice");
    bundle
}

fn format(bundle: &FluentBundle<FluentResource>, id: &str, args: &FluentArgs) -> Option<String> {
    let pattern = bundle.get_message(id)?.value()?;
    let mut errors = Vec::new();
    Some(
        bundle
            .format_pattern(pattern, Some(args), &mut errors)
            .into_owned(),
    )
}

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new().routes(routes!(catalog))
}

#[utoipa::path(
    get,
    path = "/api/catalogs/{locale}",
    params(("locale" = String, Path, description = "Language of the catalog, such as de or en")),
    responses(
        (status = 200, description = "Fluent catalog", content_type = "text/plain", body = String),
        (status = 404, description = "No catalog for this language"),
    )
)]
async fn catalog(Path(locale): Path<String>) -> Response {
    CATALOGS
        .iter()
        .find(|(candidate, _)| *candidate == locale)
        .map_or_else(
            || StatusCode::NOT_FOUND.into_response(),
            |(_, source)| {
                (
                    [(header::CONTENT_TYPE, "text/plain; charset=utf-8")],
                    *source,
                )
                    .into_response()
            },
        )
}

#[cfg(test)]
mod tests {
    use time::macros::date;

    use super::*;

    fn beds(localizer: &Localizer, locale: &str, count: u8) -> String {
        let mut args = FluentArgs::new();
        args.set("count", count);
        localizer.message(locale, "overview-beds-need", &args)
    }

    #[test]
    fn plural_forms_in_english() {
        let localizer = Localizer::new();
        assert_eq!(beds(&localizer, "en", 0), "needs 0 beds");
        assert_eq!(beds(&localizer, "en", 1), "needs one bed");
        assert_eq!(beds(&localizer, "en", 2), "needs 2 beds");
    }

    #[test]
    fn plural_forms_in_german() {
        let localizer = Localizer::new();
        assert_eq!(beds(&localizer, "de", 0), "braucht 0 Betten");
        assert_eq!(beds(&localizer, "de", 1), "braucht ein Bett");
        assert_eq!(beds(&localizer, "de", 2), "braucht 2 Betten");
    }

    #[test]
    fn no_text_exclaims() {
        for (locale, catalog) in CATALOGS {
            let exclaiming: Vec<&str> = catalog
                .lines()
                .filter(|line| !line.trim_start().starts_with('#') && line.contains('!'))
                .collect();
            assert!(exclaiming.is_empty(), "{locale}: {exclaiming:?}");
        }
    }

    #[test]
    fn only_the_product_name_names_the_product() {
        for (locale, catalog) in CATALOGS {
            let naming: Vec<&str> = catalog
                .lines()
                .filter(|line| line.contains("Adunata"))
                .collect();
            assert_eq!(naming, ["product-name = Adunata"], "{locale}");
        }
    }

    #[test]
    fn no_german_preposition_or_article_before_a_name() {
        const NAMES: [&str; 7] = [
            "title", "titles", "names", "project", "section", "location", "places",
        ];
        const WORDS_THAT_BEND: &str = "ab an am ans auf aufs aus außer bei beim bis durch durchs für fürs gegen hinter in im ins mit nach neben ohne seit statt trotz über um ums unter von vom vor während wegen zu zum zur zwischen der die das den dem des ein eine einen einem einer eines kein keine keinen keinem keiner keines";
        let (_, german) = CATALOGS[1];
        let bent: Vec<&str> = german
            .lines()
            .filter(|line| {
                line.match_indices("{ $").any(|(start, opening)| {
                    let before = line[..start].split_whitespace().last();
                    let variable = line[start + opening.len()..].split_whitespace().next();
                    variable.is_some_and(|variable| NAMES.contains(&variable))
                        && before.is_some_and(|word| {
                            let word = word.to_lowercase();
                            WORDS_THAT_BEND.split(' ').any(|bending| bending == word)
                        })
                })
            })
            .collect();
        assert!(bent.is_empty(), "{bent:?}");
    }

    #[test]
    fn date_span_per_language() {
        let localizer = Localizer::new();
        let (start, end) = (date!(2027 - 03 - 14), date!(2027 - 03 - 16));
        assert_eq!(localizer.date_span("de", start, end), "14.–16. März 2027");
        assert_eq!(localizer.date_span("en", start, end), "March 14–16, 2027");
    }

    #[test]
    fn date_span_across_months_and_years() {
        let localizer = Localizer::new();
        let (april, may) = (date!(2027 - 04 - 30), date!(2027 - 05 - 02));
        assert_eq!(
            localizer.date_span("de", april, may),
            "30. April – 2. Mai 2027"
        );
        assert_eq!(
            localizer.date_span("en", april, may),
            "April 30 – May 2, 2027"
        );
        let (december, january) = (date!(2026 - 12 - 30), date!(2027 - 01 - 02));
        assert_eq!(
            localizer.date_span("de", december, january),
            "30. Dezember 2026 – 2. Januar 2027"
        );
        assert_eq!(
            localizer.date_span("en", december, january),
            "December 30, 2026 – January 2, 2027"
        );
        assert_eq!(localizer.date_span("de", april, april), "30. April 2027");
        assert_eq!(localizer.date_span("en", april, april), "April 30, 2027");
    }

    #[test]
    fn full_date_per_language() {
        let localizer = Localizer::new();
        for (start, end, german, english) in [
            (
                date!(2027 - 03 - 12),
                date!(2027 - 03 - 12),
                "Freitag, 12. März 2027",
                "Friday, March 12, 2027",
            ),
            (
                date!(2027 - 03 - 12),
                date!(2027 - 03 - 14),
                "Freitag, 12. bis Sonntag, 14. März 2027",
                "Friday, March 12 to Sunday, March 14, 2027",
            ),
            (
                date!(2027 - 04 - 30),
                date!(2027 - 05 - 02),
                "Freitag, 30. April bis Sonntag, 2. Mai 2027",
                "Friday, April 30 to Sunday, May 2, 2027",
            ),
            (
                date!(2027 - 12 - 30),
                date!(2028 - 01 - 02),
                "Donnerstag, 30. Dezember 2027 bis Sonntag, 2. Januar 2028",
                "Thursday, December 30, 2027 to Sunday, January 2, 2028",
            ),
        ] {
            assert_eq!(localizer.full_date("de", start, end), german);
            assert_eq!(localizer.full_date("en", start, end), english);
        }
    }

    #[test]
    fn place_and_short_weekday_per_language() {
        let localizer = Localizer::new();
        let day = date!(2027 - 03 - 12);
        assert_eq!(
            localizer.place("de", &["Drübeck Abbey".to_owned()], day, false),
            "Drübeck Abbey, März 2027"
        );
        assert_eq!(
            localizer.place("en", &["Drübeck Abbey".to_owned()], day, false),
            "Drübeck Abbey, March 2027"
        );
        assert_eq!(
            localizer.place("de", &[], day, false),
            "Ort folgt, März 2027"
        );
        assert_eq!(
            localizer.place("en", &[], day, false),
            "Place to follow, March 2027"
        );
        assert_eq!(localizer.short_weekday("de", day), "Fr");
        assert_eq!(localizer.short_weekday("en", day), "Fri");
    }

    #[test]
    fn marked_places_follow_the_month() {
        let localizer = Localizer::new();
        let day = date!(2027 - 03 - 12);
        let places = ["Hannover".to_owned(), "Celle".to_owned()];
        for (language, one, several) in [
            (
                "en",
                "March 2027, probably Hannover",
                "March 2027, probably Hannover and Celle",
            ),
            (
                "de",
                "März 2027, voraussichtlich Hannover",
                "März 2027, voraussichtlich Hannover und Celle",
            ),
        ] {
            assert_eq!(localizer.place(language, &places[..1], day, true), one);
            assert_eq!(localizer.place(language, &places, day, true), several);
        }
    }

    #[test]
    fn joined_places_per_language() {
        let places =
            |names: &[&str]| -> Vec<String> { names.iter().map(|&name| name.to_owned()).collect() };
        for (names, german, english) in [
            (&["Köln"][..], "Köln", "Köln"),
            (
                &["Köln", "Düsseldorf"][..],
                "Köln und Düsseldorf",
                "Köln and Düsseldorf",
            ),
            (
                &["Köln", "Düsseldorf", "Halle"][..],
                "Köln, Düsseldorf und Halle",
                "Köln, Düsseldorf, and Halle",
            ),
            (
                &["Köln", "Düsseldorf", "Halle", "Bonn"][..],
                "Köln, Düsseldorf, Halle und Bonn",
                "Köln, Düsseldorf, Halle, and Bonn",
            ),
        ] {
            assert_eq!(joined_places("de", &places(names)), german);
            assert_eq!(joined_places("en", &places(names)), english);
        }
    }

    #[test]
    fn missing_translation() {
        let localizer = Localizer::from_catalogs(&[
            ("en", "greeting = Hello\nonly-english = Only in English\n"),
            ("de", "greeting = Hallo\n"),
        ]);
        let args = FluentArgs::new();
        assert_eq!(localizer.message("de", "greeting", &args), "Hallo");
        assert_eq!(
            localizer.message("de", "only-english", &args),
            "Only in English"
        );
    }

    #[test]
    fn unknown_language_falls_back_to_english() {
        assert_eq!(beds(&Localizer::new(), "fr", 2), "needs 2 beds");
    }

    mod integration {
        use super::*;

        #[tokio::test]
        async fn serves_known_catalogs_only() {
            use axum::body::{Body, to_bytes};
            use axum::http::Request;
            use tower::ServiceExt;

            let pool = sqlx::PgPool::connect_lazy("postgres://localhost").unwrap();
            let app: axum::Router = router()
                .split_for_parts()
                .0
                .with_state(crate::api::testing::state(pool));
            let german = app
                .clone()
                .oneshot(
                    Request::get("/api/catalogs/de")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(german.status(), StatusCode::OK);
            let body = to_bytes(german.into_body(), usize::MAX).await.unwrap();
            assert!(String::from_utf8_lossy(&body).contains("Betten angeboten"));
            let french = app
                .oneshot(
                    Request::get("/api/catalogs/fr")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(french.status(), StatusCode::NOT_FOUND);
        }
    }
}
