# Tasks

## 1. Check the form of the calendar file

- [x] 1.1 Write three sample calendar files by hand as `design.md` describes them, one with both times in Europe/Berlin, one across the change of the clocks and one with Europe/Berlin and Europe/Lisbon, and verify each line against the scenarios of "Times in the calendar file" and "Parts of a time zone in the calendar file"
- [x] 1.2 Have a person import the files into the calendar of Apple, check the form for Google, Microsoft and Thunderbird with independent parsers and the documents of the vendors, and verify that each shows or reads the right times in its own time zone. Write the result for each calendar into the decision "Calendar file with times" of `design.md`. If one calendar fails, change that decision and the requirements of `responses`. The groups 2 to 7 may go on meanwhile, and task 8.1 starts only after the result

## 2. Times and time zones in the domain

- [x] 2.1 Add the migration with `start_time`, `start_zone`, `end_time`, `end_zone` and the check constraint that allows all four or none, and verify that `dev/next_schema.py` accepts it and that the migration test passes
- [x] 2.2 Add the port for time zones to the application of Planning and its adapter on `jiff` beside the adapter of the clock, and verify with tests of the adapter the offset in winter and in summer, a time in the gap and a time that exists twice in a zone east and in a zone west of UTC, the rule that holds at a time, an unknown name and that `europe/berlin` comes back as `Europe/Berlin`
- [x] 2.3 Extend the value of the days of a gathering by the optional pair of times and the refusals `timeRequired`, `unknownTimeZone`, `notAfterStart` and `offsetMismatch`, and verify with unit tests of the domain every scenario of "Times of a gathering" and "End of a gathering after its start"
- [x] 2.4 Store and read the times in the store of gatherings and verify with a test against the database that a gathering with two time zones comes back unchanged, that the read model carries offset and rule of each time, that two gatherings on one day come in the order of "Order of gatherings on one day" and that the rules "begun", "ended" and the deadline give the same answers with and without times
- [x] 2.5 Hand offset and rule of each time on to Participation through its supplier of the schedule, and verify with a test of that supplier that a planned gathering carries them
- [x] 2.6 Rewrite the section "Time" of `docs/arc42/08-cross-cutting-concepts.md` with the kinds of time values, the rule that an offset is never stored, the port for time zones and the reading of a time in a gap, and verify that `python3 dev/markdown_links.py` prints nothing
- [x] 2.7 Write the record "Planned times carry the name of their time zone" from the draft in `design.md` with the next free number, add the sentence about it to the status of ADR 0012, add its row to the list in `docs/arc42/09-architecture-decisions.md` and set the row of ADR 0012 there to "Accepted, partly superseded", and verify that `python3 dev/markdown_links.py` prints nothing

## 3. Start and end in the API

- [x] 3.1 Let the requests and answers of `/api/gatherings` carry `start` and `end` as objects with `date`, or `dateTime` and `timeZone`, with the rules of "Offset of a time in the API", and verify with tests of the routes every scenario of that requirement, of "Refused forms of start and end in the API" and of "Time that the clock skips or repeats"
- [x] 3.2 Replace `firstDay` and `lastDay` by `start` and `end` in every other answer that names the days of a gathering, keep them in the export of member data and in the days of a project, add `instanceTimeZone` to the answers of `GET /api/invitation` and `GET /api/project`, and verify with a test of each route
- [x] 3.3 Regenerate the OpenAPI document and the API client, add the helper that gives the day of a `start` or `end`, use it at every place of the client that reads a day of a gathering, and verify that `pnpm run build`, `pnpm run lint` and the tests of the client pass with no change to any page

## 4. Texts with times

- [x] 4.1 Add the patterns of the compact, the short and the full form, the texts for a named time zone , the German names of cities and the names of zones whose last part misleads to `server/locales/en.ftl` and `server/locales/de.ftl`, and write the file of examples `server/locales/time-examples.json` with a gathering of 1, 3, 7 and 14 days, across two years and with each case of "Time zone named in a text"
- [x] 4.2 Write the function of the server that gives each form and verify with a unit test that it gives the expected text of every example in both languages
- [x] 4.3 Add the exception for texts with times to the section "Localization" of `docs/arc42/08-cross-cutting-concepts.md` and verify that `python3 dev/markdown_links.py` prints nothing
- [x] 4.4 Write the function of the client that gives each form in `client/src/l10n/dates.ts` and verify with a unit test against the same file of examples, and that no line break can fall between a weekday and its time

## 5. Form of a gathering

- [x] 5.1 Write the helper that finds the offset of a time on the wall in a named zone with `Intl`, as `design.md` describes it with two candidates, and verify with unit tests winter, summer, a time in the gap and a time that exists twice, each in Europe/Berlin and in America/New_York, and a zone that the browser does not know
- [x] 5.2 Build the field for a time zone from `Popover` and `Command` as the capability `user-interface` requires it, and verify with an integration test the closed text, the first entry, the three ways of the search, the sentence without a match, the keyboard, a zone that the browser does not know and that the zone of the instance and a stored zone are always listed. Add the field to the row about native controls in the section "User interface" of `docs/arc42/08-cross-cutting-concepts.md`
- [x] 5.3 Add the time fields, the hint, the checkbox and the two fields for the time zones to the form of a gathering with the defaults of `gatherings`, read the time zone of the instance from the settings, and verify with integration tests every scenario of "Time fields in the form of a gathering", "Checkbox for other time zones", "Fields for the time zones behind the checkbox" and "Defaults of the time zones in the form"
- [x] 5.4 Add the checks on saving and the messages, and verify with integration tests every scenario of "Times checked on saving", "Half-typed time checked on saving", both requirements about the order of start and end, "Messages of the time fields", "Time zone refused by the server", "Time zone that the browser does not know in the form" and "Times kept by Save & add another", except the scenarios that need a layout or a half-typed native field
- [x] 5.5 Verify with an end-to-end test that an organizer saves a gathering with times in two time zones and finds them again in the form, that the accessibility check of the form passes with the list open, that the page does not scroll sideways at 390 px with text at 200 %, and the scenarios that the integration tests cannot run without a layout: "Message below the row", "Only the hours", "Narrow window with enlarged text" of the form and of the list of time zones
- [x] 5.6 Check the field for a time zone on a phone or in an emulator with the keyboard open, switch to a `Dialog` if the list is covered, write the result into the decision "Field for a time zone" of `design.md`, and name in the pull request what only a person can check: the time field and the list on an iPhone, screen readers and the contrast theme of Windows

## 6. Times on pages

- [x] 6.1 Show the line with the compact form in a row of the gathering list and the short form in the notice after a save, and verify with integration tests the scenarios of "Times in a row of the gathering list" and "Times in the notice after a save"
- [x] 6.2 Show the line with the compact form below the day strip on the response page and in the overview, and verify with integration tests every scenario of "Times of a gathering below its day strip", also at 390 px
- [x] 6.3 Let the second line of "The whole time" and the first values of "Only part of the time" follow the times of the gathering, and verify with integration tests every scenario of "The whole time of a gathering with times", "Period starts with the times of the gathering" and "Times of the gathering between the steps of a period"
- [x] 6.4 Show the times on the pages of a project and verify with integration tests every scenario of "Times of a gathering on the pages of a project"
- [x] 6.5 Walk every caller of `formatSpan` and of the span of days in the catalogs, among them the actions of an invitation and the page of the line-up, give each the short form for a gathering with times, and verify with a search that no caller writes a span of days for a gathering with times
- [x] 6.6 Say in `docs/arc42/12-glossary.md`, in `docs/operating/personal-data.md` and in the row of `time-zone` in `docs/operating/configuration.md` that arrival and departure are times at the place of the gathering and that the time zone of the instance is the default of every time and decides whether a page names a zone, and verify that `python3 dev/markdown_links.py` prints nothing

## 7. Times in mails

- [x] 7.1 Name the times in subject, head and text part of the invitation mail and the reminder mail and verify with tests of the mails every scenario of "Times in the invitation mail and the reminder mail" in both languages
- [x] 7.2 Name the times in the cancellation mail and in the mails of a project and verify with tests of the mails every scenario of "Times in the cancellation mail" and "Times of a gathering in the mails of a project"

## 8. Calendar file

- [x] 8.1 Write `DTSTART` and `DTEND` with `TZID` and the `VTIMEZONE` blocks for a gathering with times, keep the entry for whole days otherwise, and verify with unit tests of the file every scenario of "Times in the calendar file", "Time zones in the calendar file", "Parts of a time zone in the calendar file", "Calendar file of the mail of a project" and the changed requirements of `responses`
- [x] 8.2 Add the sentence about time zones to the section "Calendar file" of `docs/arc42/08-cross-cutting-concepts.md` and verify that `python3 dev/markdown_links.py` prints nothing

## 9. Checks

- [x] 9.1 Run `factory/checks.sh` in the root of the checkout and verify that it passes

## Workflow follow-up

- The groups 2 and 3 can go as a first pull request and the groups 4 to 8 as a second one, if the work passes 100 files.
