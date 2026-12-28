# Design

## Context

See `proposal.md` for the motivation.

A gathering stores `first_day` and `last_day` as `date`. The domain holds them as the value `Days`. Every rule about the present counts in days of the instance: whether a gathering has begun or ended, the deadline for responses and the span of a project. The API carries `firstDay` and `lastDay` in every answer that names a gathering. The calendar file writes an entry for whole days and no `VTIMEZONE`.

ADR 0012 and the section "Time" of the cross-cutting concepts know three kinds of time values: a day, a wall-clock time without a zone and an instant. ADR 0012 keeps `jiff` inside one conversion function of the clock. The server uses the crate `time` for the types of the database and of the API. The client uses the native `Date` and `Intl` and the library `date-fns`.

## Goals / Non-Goals

**Goals:**

- A gathering can carry a start and an end with a time of day and a time zone each.
- The documentation names each kind of time value, when it applies and its form in the database and in the API.
- A calendar shows the entry at the right moment for a reader in any time zone.

**Non-Goals:**

- No times for the days between the first and the last day.
- No change to the rules that count in days: the deadline for responses, "begun", "ended", the first day that must not lie in the past and the span of a project. A project has no times.
- No change to arrival and departure of a member. They stay wall-clock times without a zone.
- No change to instants in the API. The change `rfc3339-instants` covers them.
- No `Temporal` in the client and no polyfill for it.
- The export of member data keeps `firstDay` and `lastDay` of a gathering and gains no times.

## Decisions

### Kinds of time values

The section "Time" of the architecture documentation gets this model. It is the rule for every later value.

|Kind|Applies to|Database|API|
|-|-|-|-|
|Instant|Something that happened or a technical expiry, such as the last change to a response|`timestamptz`|Described by the section as it is today, until `rfc3339-instants` changes it|
|Day|The days of a gathering, the span of a project|`date`|`2027-03-14`|
|Wall-clock time|Arrival and departure of a member|`timestamp`|`2027-03-14T18:00`|
|Wall-clock time with a zone|A planned start or end at a place|wall-clock time and the IANA name of the zone|RFC 3339 string with offset and the name of the zone beside it|

An offset is never stored. It follows from the wall-clock time and the zone at the moment of reading. A planned time keeps its wall-clock time when a country changes its rules, and only the offset follows.

Alternative: store the start as `timestamptz`. The stored moment would stay and the time on the wall would shift after a change of rules, which is the opposite of what an organizer entered.

### A gathering has days or times, never a mix

The domain value of the days gains an optional pair of times. Each time holds a time of day in whole minutes and the name of a zone. The day of a time is the first or the last day, so the days stay the single home of the dates and every rule that counts in days reads them unchanged. A start time without an end time is refused, because RFC 5545 asks for the same form at `DTSTART` and `DTEND`.

The table `planning.gatherings` keeps `first_day` and `last_day` and gains `start_time time`, `start_zone text`, `end_time time` and `end_zone text`. A check constraint allows all four or none. Existing rows have none.

Alternative: one column `timestamp` for each end in place of the day. Every query and every rule that reads a day would then cut the date out of a timestamp.

### The end lies after the start

With times the end SHALL be a later moment than the start. The comparison needs the offset of each time, because the zones may differ. The last day still must not lie before the first day, also where two zones would make such a pair a valid order of moments, such as a flight across the date line. That case is refused, because every rule and every page counts the days from the first to the last.

### Time zones behind a port

A use case that saves or reads a gathering with times needs three answers: whether a name is a known zone, which offset a wall-clock time has in a zone and which rule of the zone holds at that time. A port of the application gives them, and one adapter answers with `jiff` and its bundled time zone database. The adapter stands beside the adapter of the clock. The domain receives offsets as values and never a zone object.

Only Planning has this port. Its read model of a gathering carries, for each time, the offset and the rule of the zone that holds at that time, as plain values. Participation reads gatherings through its supplier of the schedule, which hands these values on. The calendar file, the mails and the answers behind a link therefore need no port of their own, and the function that writes the calendar file stays free of I/O.

Alternative: a second port in Participation with the same adapter. The port and its test double would exist twice.

Alternative: resolve offsets in the binary when it serializes an answer. Knowledge of the model would then live outside every context.

The adapter stores the name of a zone as the time zone database spells it, so that `europe/berlin` and `Europe/Berlin` are one zone. The settings show the zone of the instance in the same spelling, because the client compares both names.

The adapter knows only names in the form `Area/City` and `UTC`. A text names a zone by its city, and a name such as `Etc/GMT+2`, `CET` or `US/Central` has none. `Etc/UTC` becomes `UTC`, because the client compares names. `Etc/GMT+2` would even name the reverse of its offset. The setting for the time zone of the instance follows the same rule, because its zone is the default of every time.

A wall-clock time that does not exist in its zone, such as 02:30 on the night when clocks go forward, stays as entered. The adapter gives it the offset before the gap, as RFC 5545 reads such a time. A time that exists twice gets the earlier offset.

Alternative: refuse a time in the gap. The client has no native way to find the gap before it sends, so the form could not check what the server refuses.

### Form of start and end in the API

Every answer of the API that carries the days of a gathering today carries `start` and `end` in their place. Each is an object with either `date` or `dateTime` and `timeZone`, as the API of Google Calendar has it:

```json
{ "start": { "date": "2027-03-12" }, "end": { "date": "2027-03-14" } }
```

```json
{
  "start": { "dateTime": "2027-03-12T18:00:00+01:00", "timeZone": "Europe/Berlin" },
  "end": { "dateTime": "2027-03-14T15:00:00+01:00", "timeZone": "Europe/Berlin" }
}
```

`date` of `end` is the last day itself and not the day after it. `dateTime` is an RFC 3339 string. An answer always carries the offset. A request may leave the offset out when it names `timeZone`, because `Date` and `Intl` cannot compute it. The server refuses an offset that does not fit the zone at that time, a seconds part other than `00`, an unknown zone, a `dateTime` without `timeZone`, an object that mixes `date` with the other two fields and a pair where one end has `date` and the other `dateTime`. The client of Adunata never sends an offset, so it cannot disagree with the server about one.

The first and the last day of a project stay days.

The client reads the day and the time on the wall from the local part of the string and never converts it. It reads the offset from the same string. A helper gives the day of a `start` or `end` to every place that needs only the day.

Alternative: keep `firstDay` and `lastDay` and add an object with time, zone and offset beside each. Nothing would be renamed, the checks of the offset and of the seconds would go, and the work would fit one pull request. The moment would then be spread over a day, a time and an offset in three fields of a form that Adunata invents. Issue #498 asks for one value per moment in a standard format, so that a reader of the API parses it with what every platform has. The rename is the price, and the tasks split the work for it.

Alternative: keep `firstDay` and `lastDay` in the answers beside `start` and `end`. That saves the change at every place of the client that reads a day. The answer would then name each day twice.

Alternative: one string after RFC 9557 with the zone in brackets. `Date` does not read it.

### Order of gatherings on one day

The queries that order gatherings by `first_day, id` order by `first_day, start_time NULLS FIRST, id`. A rehearsal in the morning then stands above a concert in the evening. The order reads the time on the wall and ignores the zone, which is right whenever both gatherings share a zone.

Alternative: order by the moment. That is exact across zones, but it needs the offsets before the database pages the rows.

### Time zone of the instance in the client

A page of the organizer area reads the time zone of the instance from the entry `localization.time-zone` of `GET /api/settings`, through one hook in the shared folder `client/src/hooks/`. The answers behind a personal link and behind a link to a project gain the field `instanceTimeZone`, because their readers have no session and may not read the settings. The client needs the name to preset the form and to decide whether a page names a zone. The hook keeps a loaded answer and asks again only after a failure, so a later failure does not take the zone away. A text that depends on the zone waits for the answer.

### Texts with times come from patterns of the catalogs

The server writes mails and the client writes pages, and both must write the same characters for the same gathering. The three forms of `user-interface` are therefore patterns in the catalogs `server/locales/*.ftl`, filled with the weekdays and months that the catalogs already hold. The client does not use `Intl.DateTimeFormat.formatRange` for these texts, because its characters depend on the browser. Both sides read the day and the time from the local part of the RFC 3339 string. One file of examples, `server/locales/time-examples.json`, holds gatherings and their expected texts in both languages. The test of the server compiles it in and the test of the client imports it, so both stay unit tests without I/O.

The city of a time zone is the last part of its name with underscores as spaces. The German catalog holds the names of about 20 cities whose German name differs, such as Prag, Wien, Rom and Warschau. Both catalogs hold a name for the few zones whose last part misleads, such as `America/North_Dakota/Center`. Server and client look up the catalog first and fall back to the name of the zone.

Alternative: name a zone by its abbreviation or its offset. Abbreviations differ between languages, and an offset can change during a gathering.

### The client finds the offset of a time with `Intl`

The form compares start and end as moments before it sends, and the field of a time zone shows the offset of its day. Both need the offset of a time on the wall in a named zone, which `Date` does not give. One helper finds it with `Intl.DateTimeFormat` and the option `timeZone`, which gives the offset of a zone at a moment. The helper takes the offset of the zone one day before the time and one day after it. Each offset gives a candidate moment, and a candidate holds when the zone shows the entered time on the wall at that moment. With two candidates that hold, the helper takes the earlier moment, which is the case of a time that exists twice. With none, it takes the offset of the day before, which is the case of a time in the gap. That is the reading of the server and of RFC 5545 on both sides of UTC. The helper needs no time zone database of its own.

A guess that is corrected twice does not do this. West of UTC it gives the offset after the gap, and east of UTC it gives the later offset of a repeated time.

When the browser does not know a zone, `Intl.DateTimeFormat` throws. The helper then gives no offset. The field shows the city without an offset, and the form skips its check of the order and lets the server decide.

Alternative: ask the server. The form could then not check the order before it sends, and every change of a field would need a request.

Alternative: `Temporal.ZonedDateTime`, which gives the offset directly. Firefox and Chrome have it, and Safari has had it only since the end of 2026, so many phones of members and organizers lack it. A polyfill would be a new dependency for the work of one helper. The helper is the only place that needs replacing once `Temporal` is common.

### The times are checked with the form schema

The form checks its values with a schema that takes title, places, description and deadline from the generated schema of the request. The fields for days, times and zones differ from the request, which has one object for each end, so the schema of the form names them itself and adds the checks of the times. The check runs with the time zone of the instance that is known at that moment. If the settings arrive only during the save and change the zone, the order is checked once more before the request.

Alternative: check the times after the schema in the submit handler. A save would then name a missing title first and a missing end only on the next press.

### Field for a time zone

The field is a button that opens a `Popover` with a `Command` list, as the client already has it for the choice of members. It lists the zones of `Intl.supportedValuesOf('timeZone')` in the form `Area/City` and adds the zone of the instance and the zones of both fields, because browsers leave out names such as `UTC` and keep old names such as `Europe/Kiev`. It is the same control for every pointer. The capability `user-interface` states that as a requirement of its own, beside the rule that a select is native on a coarse pointer, because a native select has no search and about 400 entries.

The list opens in a `Popover` on every device, as the prototype shows it. If the keyboard of a phone covers the list, the same content opens in a `Dialog` instead. An emulator with Android 16 and Chrome showed that the keyboard does not cover it: the search field and the first entries stay visible above the keyboard, for a field at the lower edge and for one in the middle of the window. The `Popover` therefore stays. An iPhone was not checked.

### Period of presence starts with the times of the gathering

The response form takes the start and the end of a gathering with times as the first values of "Only part of the time", rounded outward to steps of 30 minutes. It takes the digits and converts nothing, because arrival and departure stay wall-clock times without a zone.

### Calendar file with times

For a gathering with times the entry writes `DTSTART;TZID=<zone>:<local time>` and `DTEND;TZID=<zone>:<local time>`. Before the first `VEVENT` the file holds one `VTIMEZONE` for each distinct zone that its entries name, also when a mail of a project puts several gatherings into one file. A `VTIMEZONE` holds one `STANDARD` or `DAYLIGHT` part for each rule of the zone that holds at a time of an entry and one for the rule that follows it, ordered by its start, with the start of that rule, the offset before it and the offset from it on. It holds no recurrence rule, because the entry needs only the rules at its own times. A zone that never changed its offset gets one part that starts on 1 January 1970. A time in the gap of a clock change counts for the rule before and the rule after it, because a calendar reads it with the offset before the gap.

The rule that follows is there for the calendar of Apple. Without it that calendar showed the end of an entry across the change to summer time at 14:00 instead of 15:00. The import of sample files gave these results:

|Calendar|Rules at the times only|With the rule that follows|Yearly recurrence rules|No `VTIMEZONE`|UTC|
|-|-|-|-|-|-|
|Apple on macOS|Wrong across the change of the clocks|Right|Right|Right|Right|

The chosen form was also right in that calendar for a gathering in winter, for one in summer and for one from Europe/Berlin to Europe/Lisbon.

Only the calendar of Apple was checked by an import. The others were checked without an account:

- Thunderbird: its parser `ical.js` reads all four files right. The libraries `icalendar` and `dateutil` also give the right moments from the rules in the file alone, without a time zone database.
- Microsoft: the documents MS-STANOICAL and MS-OXCICAL say that Outlook reduces a `VTIMEZONE` to one yearly change in each direction and derives it from the start of each part when a recurrence rule is missing. The chosen form always gives a part for the rule at a time and one for the rule after it, so both changes around the entry are known. A file with gatherings in several years holds several parts for one direction, and the documents do not say which one Outlook takes. An entry within days of a change of the clocks could then be an hour off.
- Google: no document of Google says how an import reads a `VTIMEZONE`. Secondary sources say that it takes the zone from an IANA name, which the file uses.

Alternative: recurrence rules for each year. They need a translation of the rules of the time zone database, and some zones have no yearly rule.

A gathering without times keeps the entry for whole days and no `VTIMEZONE`.

Alternative: write both times in UTC with `Z`. The file needs no `VTIMEZONE` then and every calendar reads it. The entry loses the zone, so a calendar cannot show "18:00 in Lisbon" to a reader in Berlin.

Alternative: write `TZID` without `VTIMEZONE`. Many calendars know the IANA names, but RFC 5545 requires the block.

### Affected arc42 sections

- `docs/arc42/08-cross-cutting-concepts.md`, section "Time": the model of the kinds of time values with the table above, the rule that an offset is never stored, the port for time zones and the way a time in a gap is read.
- `docs/arc42/08-cross-cutting-concepts.md`, section "Calendar file": the sentence that an entry carries its time zones when the gathering has times.
- `docs/arc42/08-cross-cutting-concepts.md`, section "Localization": the sentence that the client formats dates with the date formatting of the browser gains the exception that texts with times come from patterns of the catalogs, so that page and mail read the same.
- `docs/arc42/08-cross-cutting-concepts.md`, section "User interface": the rule for native controls on a coarse pointer gains the field for a time zone as a control that is the same on every pointer.
- `docs/arc42/12-glossary.md`: arrival and departure are wall-clock times at the place of the gathering without a zone, no longer times of the instance.
- `docs/arc42/09-architecture-decisions.md`: the list gains the row of the new record, and the row of ADR 0012 reads "Accepted, partly superseded".

No other section changes. The building block view names no single port.

### Decision records

The kinds of time values and the stored form of a time with a zone need a record, because they change ADR 0012: the API now carries an offset for one kind of value, and `jiff` leaves the single conversion function. The section "Time" documents the model itself. The other decisions need no record:

- A gathering has days or times: the capability `gatherings` and the section "Time" hold it.
- The end lies after the start: a rule of the domain in the capability `gatherings`.
- Time zones behind a port: the section "Time" describes the port, as it describes the port of the clock.
- Form of start and end in the API: the section "Time" names the form of each kind.
- Order of gatherings on one day: a rule in the capability `gatherings`.
- Time zone of the instance in the client: the section "Time".
- Texts from patterns of the catalogs: the section "Localization".
- The offset helper of the client: the section "Time".
- Field for a time zone: the section "User interface".
- Period of presence starts with the times: a rule in the capability `responses`.
- Calendar file with times: the section "Calendar file" and the capability `responses`.

Draft of the record, with the next free number at the time of writing:

> # ADR NNNN: Planned times carry the name of their time zone
>
> ## Context
>
> ADR 0012 knows a day, a wall-clock time without a zone and an instant, and one time zone for the whole instance. A gathering can take place outside that zone, and a journey can start in one zone and end in another. A calendar entry needs to know the zone of its times to be right for every reader. A planned time is an agreement about the clock on the wall at a place. The rules of a zone can change between the day of planning and the day of the gathering.
>
> RFC 3339 writes a time with an offset. The native `Date` of a browser reads it. It reads no zone name inside the string, and it cannot compute the offset of a wall-clock time in a named zone.
>
> ## Decision
>
> We will store a planned time with a zone as its wall-clock time and the IANA name of the zone. We will never store an offset. We will compute the offset when we read the value.
>
> We will send such a time in the API as an RFC 3339 string with the offset and the name of the zone in a field beside it. A request may leave the offset out when it names the zone.
>
> We will keep `jiff` in adapters. A port gives the use cases what they need to know about a zone.
>
> ## Status
>
> Accepted. It supersedes the sentence of ADR 0012 that the API exchanges every time as a string without an offset and the sentence that `jiff` stays inside the conversion function.
>
> ## Consequences
>
> A gathering keeps the time on the wall when a country changes its rules.
>
> The API carries an offset for one kind of value. A reader finds the moment without a time zone database.
>
> The server computes an offset at every read of a time with a zone.
>
> A second place in the adapters uses `jiff`, beside the clock.
>
> The client still converts no planned time. It reads the time on the wall from the string.

ADR 0012 keeps the status "Accepted" and gains the sentence that the new record supersedes the sentence that the API exchanges every time without an offset and the sentence that `jiff` stays inside the conversion function.

The change `rfc3339-instants` writes a record of its own that also changes ADR 0012. Whichever change lands second adds its sentence to the status that the first one wrote. It also reuses the hook for the time zone of the instance in `client/src/hooks/` that the first one wrote, and keeps what the first one wrote about instants in the section "Time".

## Risks / Trade-offs

- Risk: a calendar reads the `VTIMEZONE` without a recurrence rule wrongly or ignores the entry. Mitigation: sample files are imported into the calendar of Apple and checked for Google, Microsoft and Thunderbird with parsers and the documents of the vendors before the code of the calendar file is written, and the result goes into the decision "Calendar file with times". If one fails, the design changes to times in UTC. Only the calendar file and the rule of a zone in the port depend on the result.
- Risk: the browser and the server know different sets of zone names, because their time zone databases differ in age. Mitigation: the server decides. The form shows the refusal of the server at the field of the zone. A zone that only the server knows shows without an offset, and the form leaves the check of the order to the server.
- Risk: a stored zone is missing in the time zone database, because an operator returned to an older release or changed a row by hand. Every read of that gathering then fails, also in lists. The change accepts that, because Adunata never stores a zone that it does not know and showing the gathering without its times would hide the fault.
- Risk: an operator changes the time zone of the instance while a tab is open. The tab keeps the old zone until it is loaded again or opens the settings, and stores new times in it. The change accepts that, because the setting changes only with a restart and the form names the zone it uses.
- Risk: the change touches every place of the client that reads a day of a gathering and may pass 100 files. Mitigation: the groups 2 and 3 of the tasks, which bring the times into domain and API and rename the fields at every reader, can go as a first pull request, and the groups 4 to 8 as a second one. Each passes the checks.
- Risk: arrival and departure were documented as times of the instance. For a gathering in another zone they are times at the place. Mitigation: the capabilities `responses` and `member-data-export`, the glossary and the guide about personal data say so.
- Trade-off: "today" stays the day of the instance. A gathering far east or west of the instance begins or ends some hours early or late for the rules that count in days.

## Migration Plan

One migration adds the four columns and the check constraint. No stored row changes. A rollback drops the columns.
