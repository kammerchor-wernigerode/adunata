# Design

## Context

See `proposal.md` for the motivation.

The database stores every instant as `timestamptz`. The port of the clock has the function `wall_clock`, which turns an instant into the date and time of the instance. Its only caller outside the clock is the use case that fills `changed_at` in the overview of a gathering. The answer carries that value as a date and time without an offset. `formatDateTime` in `client/src/l10n/dates.ts` appends `Z` and formats in UTC, so that the browser shows the digits unchanged. The page of one invitation is the only page that shows an instant.

The export of member data already writes instants as RFC 3339 in UTC. `GET /api/settings` already gives an organizer the time zone of the instance as the entry `localization.time-zone`. No mail shows an instant.

ADR 0012 says that every instant that goes into the API passes through the conversion function and that the client never converts a time.

## Goals / Non-Goals

**Goals:**

- One form for an instant in every answer of the API and in the export.
- The same text on the page of one invitation as today, in every browser that knows the current rules of the time zone.

**Non-Goals:**

- No change to days, to wall-clock times of arrival and departure or to the start and end of a gathering.
- No change to mails, to the calendar file or to the CSV file of the overview.
- No instant on a page that shows none today.

## Decisions

### An instant leaves the server as RFC 3339 in UTC

The answer of the overview carries the time of the last change as an instant in UTC with `Z`. It uses the same serialization as the export of member data, so that both write the same string for the same instant. That string holds the fraction of a second that the database stores. The page shows minutes, so nothing cuts the fraction. The OpenAPI document names the format `date-time`.

Alternative: keep the wall-clock time and add the time zone of the instance to the answer. A reader then needs a time zone database to find the moment, and the API keeps two forms for an instant.

Alternative: send the instant with the offset of the instance, such as `2026-12-16T18:04:00+01:00`. It is valid RFC 3339, but the export writes UTC, and the offset adds nothing that the time zone of the instance does not say.

### The client shows an instant in the time zone of the instance

`formatDateTime` takes the instant and the time zone of the instance and formats with `Intl.DateTimeFormat` and the option `timeZone`. The page of one invitation reads the time zone from the entry `localization.time-zone` of `GET /api/settings`, which every organizer may read and which only the pages of the settings fetch today. One hook gives that entry to the page. It lives in the shared folder `client/src/hooks/`, because the hook of the settings pages is private to their route. The loader of the page starts the request for the settings beside the overview, so that the line of the last change appears early. It does not wait for the answer, because the form needs no time zone.

Only the line of the last change depends on the settings. When the request for the settings fails or the browser does not know the zone, the page leaves that line out and shows everything else, because the form of the response has nothing to do with that time. The function takes the time zone as an argument and reads nothing itself, so its test needs no browser and no clock.

Alternative: use the time zone of the browser. An organizer on a journey would then read another time than the member meant, and two organizers would read different times for the same change.

### The port of the clock loses `wall_clock`

With the overview on instants, `wall_clock` has no caller outside the clock. The port keeps `today` and `now`, and the adapter keeps the conversion it needs for `today`.

Alternative: keep the function for later use. Nothing needs it, and a function without a caller is code that nobody tests through a use case.

### Affected arc42 sections

- `docs/arc42/08-cross-cutting-concepts.md`, section "Time": the sentences about instants change. An instant stays `timestamptz` in the database, leaves the server as RFC 3339 in UTC, and the client shows it in the time zone of the instance. The server writes an instant in a mail in the time zone of the instance. No mail shows an instant today. The section states this as what it says about instants, whatever the wording of the section is when this change lands, because the change `gathering-times` rewrites the same section.
- `docs/arc42/09-architecture-decisions.md`: the list gains the row of the new record, and the row of ADR 0012 reads "Accepted, partly superseded".

No other section changes.

### Decision records

The decision to send instants as RFC 3339 and to let the client convert them needs a record, because it changes two sentences of ADR 0012. The section "Time" documents the rule itself. The removal of `wall_clock` from the port needs no record, because the section "Time" describes the port.

Draft of the record, with the next free number at the time of writing:

> # ADR NNNN: Instants as RFC 3339 in the API
>
> ## Context
>
> ADR 0012 lets the server turn every instant into the wall-clock time of the instance before it reaches the API. The API then carries a time without an offset. A reader of the API cannot find the moment without the time zone of the instance. The export of member data writes instants as RFC 3339 in UTC, so two forms exist for one kind of value. Browsers format an instant in any time zone with `Intl.DateTimeFormat`. Organizers can read the time zone of the instance from the settings. In the time zone of the browser, an organizer on a journey would read another time than the member meant and two organizers would read different times for the same change.
>
> ## Decision
>
> We will send every instant in the API as an RFC 3339 string in UTC with `Z`. The client will show an instant in the time zone of the instance and never in the time zone of the browser. The server will write an instant in a mail in the time zone of the instance. Days and wall-clock times without a zone stay as ADR 0012 describes them.
>
> ## Status
>
> Accepted. It supersedes the sentence of [ADR 0012](../../../../docs/decisions/0012-wall-clock-times-in-the-instance-time-zone.md) that every instant that goes into the API passes through the conversion function, and the consequence that the client never converts a time.
>
> ## Consequences
>
> The API and the export write an instant the same way. The string names the moment without further knowledge.
>
> The client converts instants. A page that shows an instant needs the time zone of the instance. The browser applies its own time zone rules, so an outdated browser can show another time where a zone changed its rules since.
>
> The server no longer converts an instant for the API. The port of the clock gives the present and the present day.

ADR 0012 keeps the status "Accepted" and gains the sentence that the new record supersedes the sentence about instants that go into the API and the sentence that the client never converts a time.

The change `gathering-times` writes a record of its own that also changes ADR 0012. Whichever change lands second adds its sentence to the status that the first one wrote. It also reuses the hook for the time zone of the instance in `client/src/hooks/` that the first one wrote, and merges its functions into `client/src/l10n/dates.ts`.

## Risks / Trade-offs

- Risk: a page that shows an instant before the settings have loaded has no time zone. Mitigation: the loader of the page starts the request for the settings beside the overview, and the page shows the line of the last change only with a time zone.
- Risk: the browser does not know the name of the time zone that the server accepted, because its time zone database is older. Mitigation: the page leaves out the line of the last change and shows everything else.
- Risk: the browser knows the time zone but holds outdated rules for it, so it shows another time than the server would. Only a zone that changed its rules lately is affected. The change accepts that.
- Trade-off: the answer of the overview changes its form without a version. The client is the only reader of this API and ships with the server in one binary. A tab that stays open across the update holds the old client, which fails on the new form until a reload. Adunata is not stable yet, so the change accepts that.
