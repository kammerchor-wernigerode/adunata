# Proposal

## Why

A gathering has a first and a last day and no time of day. The calendar entry of an invitation covers whole days, and the start of a rehearsal fits only into free text. A gathering outside the time zone of the instance cannot say in which time zone it starts. Issue #498 asks for an optional start and end with a time and a time zone each.

The work also needs one stated model for time values. Today the documentation knows a day, a wall-clock time without a zone and an instant. It has no kind for a planned time at a place.

## What Changes

- A gathering has either only its days or a start and an end with a time of day in whole minutes. A start time without an end time is refused.
- The start and the end each have a time zone, stored by its IANA name with the time on the wall. An offset is never stored.
- **BREAKING** Every answer of the API that names the days of a gathering carries `start` and `end` in place of `firstDay` and `lastDay`. Each is an object with `date`, or with `dateTime` and `timeZone`. `dateTime` is an RFC 3339 string with the offset. A request may leave the offset out when it names the zone. The export of member data keeps its form.
- The form of a gathering gets a time field beside each day, a checkbox "Start or end in another time zone", in German "Beginn oder Ende in einer anderen Zeitzone", and behind it one field for each time zone, a list with a search.
- Pages and mails show the times wherever they show the days of a gathering today, in three fixed forms. They name a time zone by its city, such as "Helsinki time", in German "Ortszeit Helsinki", and only when it differs from the time zone of the instance or when start and end lie in two different zones.
- In the response form "Only part of the time", in German "Nur zeitweise", starts with the start and the end of a gathering that has times.
- The calendar file of a gathering with times carries the times and their time zones.
- The rules that count in days stay: the deadline for responses, "begun", "ended", the first day that must not lie in the past and the span of a project. A project has no times.
- The architecture documentation names each kind of time value, when it applies and its form in the database and in the API.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: times and time zones of a gathering, their form in the API, the order of gatherings on one day, the fields of the form with their defaults and errors, the times in the list of gatherings, in notices and in the cancellation mail.
- `instance-configuration`: the names that Adunata accepts for the time zone of the instance.
- `responses`: the calendar file with times and time zones, the times on the response page and in the overview, and the times that "Only part of the time" starts with.
- `invitations`: the times in the invitation mail and the reminder mail and in their subjects.
- `projects`: the times of a gathering on the pages and in the mails of a project, and the time zones in the calendar file of such a mail.
- `member-data-export`: arrival and departure in the file are wall-clock times at the place of the gathering, without a time zone.
- `user-interface`: the three forms in which a start and an end with times are written, the name of a time zone in a text, the field for a time zone on every kind of pointer, and the place of the project line below the line of the times.

## Impact

- Database: four columns in `planning.gatherings` and one check constraint.
- Server: the domain and the use cases of gatherings in the context Planning, a port for time zones with an adapter on `jiff`, every answer of the API that names the days of a gathering, the calendar file, the texts of the mails and the catalogs `server/locales/*.ftl`.
- Client: the generated API client, the form of a gathering, a new field for a time zone, the date helpers in `client/src/l10n/dates.ts` and every component that shows the days of a gathering.
- Documentation: the sections "Time", "Calendar file", "Localization" and "User interface" of `docs/arc42/08-cross-cutting-concepts.md`, the glossary, the guides about configuration and personal data, a new decision record and the status of ADR 0012.
- No new dependency. The server uses `jiff`, which it has, and the client uses `Date`, `Intl` and the components `Popover` and `Command`, which it has.
- The prototype of the form, of the field and of the pages lies outside the repository with the other drafts of the redesign.
