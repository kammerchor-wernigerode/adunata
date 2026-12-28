use fluent_bundle::{FluentArgs, FluentValue};
use participation_adapters::TimesForm;
use participation_application::{PlannedTime, PlannedTimes};
use time::Date;

use crate::localization::Localizer;

const LONGEST_SPAN_WITH_DISTINCT_WEEKDAYS: i64 = 7;

struct End {
    day: Date,
    clock: String,
}

fn clock_of(planned: &PlannedTime) -> String {
    format!("{:02}:{:02}", planned.time.hour(), planned.time.minute())
}

impl Localizer {
    pub fn times(
        &self,
        locale: &str,
        form: TimesForm,
        (first_day, last_day): (Date, Date),
        times: &PlannedTimes,
        instance_time_zone: &str,
    ) -> String {
        let two_zones = times.start.zone != times.end.zone;
        let clock = |planned: &PlannedTime| {
            let clock = clock_of(planned);
            if two_zones {
                self.in_zone(locale, "time-in-zone", "time", &clock, &planned.zone)
            } else {
                clock
            }
        };
        let (start, end) = (clock(&times.start), clock(&times.end));
        let text = if first_day == last_day {
            self.on_one_day(locale, form, first_day, (&start, &end), two_zones)
        } else {
            let start = End {
                day: first_day,
                clock: start,
            };
            let end = End {
                day: last_day,
                clock: end,
            };
            self.over_days(locale, form, &start, &end)
        };
        if two_zones || times.start.zone == instance_time_zone {
            text
        } else {
            self.in_zone(locale, "times-in-zone", "times", &text, &times.start.zone)
        }
    }

    fn on_one_day(
        &self,
        locale: &str,
        form: TimesForm,
        day: Date,
        (start, end): (&str, &str),
        two_zones: bool,
    ) -> String {
        let id = if form == TimesForm::Short && !two_zones {
            "times-one-day-span"
        } else {
            "times-one-day"
        };
        let clock = self.joined(locale, id, start, end);
        if form == TimesForm::Compact {
            clock
        } else {
            self.moment(locale, "times-moment-date", form, &End { day, clock })
        }
    }

    fn over_days(&self, locale: &str, form: TimesForm, start: &End, end: &End) -> String {
        let days = (end.day - start.day).whole_days() + 1;
        let (start_id, end_id) = match form {
            TimesForm::Compact if days <= LONGEST_SPAN_WITH_DISTINCT_WEEKDAYS => {
                ("times-moment-weekday", "times-moment-weekday")
            }
            TimesForm::Compact => ("times-moment-day", "times-moment-day"),
            TimesForm::Short | TimesForm::Full if start.day.year() == end.day.year() => {
                ("times-moment-day", "times-moment-date")
            }
            TimesForm::Short | TimesForm::Full => ("times-moment-date", "times-moment-date"),
        };
        let id = if form == TimesForm::Short {
            "times-span"
        } else {
            "times-joined"
        };
        let start = self.moment(locale, start_id, form, start);
        let end = self.moment(locale, end_id, form, end);
        self.joined(locale, id, &start, &end)
    }

    fn joined(&self, locale: &str, id: &str, start: &str, end: &str) -> String {
        self.filled(locale, id, [("start", start.into()), ("end", end.into())])
    }

    fn moment(&self, locale: &str, id: &str, form: TimesForm, end: &End) -> String {
        let weekday = if form == TimesForm::Full {
            self.weekday(locale, end.day, "weekday")
        } else {
            let weekday = self.short_weekday(locale, end.day);
            self.filled(locale, "times-weekday-short", [("weekday", weekday.into())])
        };
        let values = [
            ("weekday", weekday.into()),
            ("day", end.day.day().into()),
            ("month", self.month(locale, end.day).into()),
            ("year", end.day.year().into()),
            ("time", end.clock.as_str().into()),
        ];
        self.filled(locale, id, values)
    }

    fn in_zone(&self, locale: &str, id: &str, name: &str, text: &str, zone: &str) -> String {
        let city = self.city_of(locale, zone);
        self.filled(locale, id, [(name, text.into()), ("zone", city.into())])
    }

    fn city_of(&self, locale: &str, zone: &str) -> String {
        let id = format!("time-zone-city-{}", zone.replace('/', "-"));
        let known = self.message(locale, &id, &FluentArgs::new());
        if known == id {
            let city = zone.rsplit('/').next().unwrap_or(zone);
            city.replace('_', " ")
        } else {
            known
        }
    }

    fn filled<const COUNT: usize>(
        &self,
        locale: &str,
        id: &str,
        values: [(&str, FluentValue<'_>); COUNT],
    ) -> String {
        let mut args = FluentArgs::new();
        for (name, value) in values {
            args.set(name.to_owned(), value);
        }
        self.message(locale, id, &args)
    }
}

#[cfg(test)]
mod tests {
    use serde_json::Value;
    use time::OffsetDateTime;
    use time::format_description::well_known::Rfc3339;

    use super::*;
    use crate::localization::localizer;

    fn read(end: &Value) -> (Date, PlannedTime) {
        let text = |name: &str| end[name].as_str().unwrap();
        let moment = OffsetDateTime::parse(text("dateTime"), &Rfc3339).unwrap();
        let planned = PlannedTime {
            time: moment.time(),
            zone: text("timeZone").to_owned(),
            offset: moment.offset(),
            rules: vec![],
        };
        (moment.date(), planned)
    }

    #[test]
    fn every_example_reads_as_the_client_writes_it() {
        let examples: Vec<Value> =
            serde_json::from_str(include_str!("../locales/time-examples.json")).unwrap();
        for example in &examples {
            let (first_day, start) = read(&example["start"]);
            let (last_day, end) = read(&example["end"]);
            let times = PlannedTimes { start, end };
            for locale in ["en", "de"] {
                for (form, name) in [
                    (TimesForm::Compact, "compact"),
                    (TimesForm::Short, "short"),
                    (TimesForm::Full, "full"),
                ] {
                    let text = localizer().times(
                        locale,
                        form,
                        (first_day, last_day),
                        &times,
                        example["instanceTimeZone"].as_str().unwrap(),
                    );
                    assert_eq!(text, example[locale][name], "{}", example["name"]);
                }
            }
        }
    }

    #[test]
    fn a_city_has_its_german_name_only_where_it_differs() {
        for (zone, german, english) in [
            ("Europe/Prague", "Prag", "Prague"),
            ("Europe/Helsinki", "Helsinki", "Helsinki"),
            ("America/New_York", "New York", "New York"),
            ("UTC", "UTC", "UTC"),
        ] {
            assert_eq!(localizer().city_of("de", zone), german);
            assert_eq!(localizer().city_of("en", zone), english);
        }
    }
}
