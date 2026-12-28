# ADR 0036: Instants as RFC 3339 in the API

## Context

ADR 0012 lets the server turn every instant into the wall-clock time of the instance before it reaches the API. The API then carries a time without an offset. A reader of the API cannot find the moment without the time zone of the instance. The export of member data writes instants as RFC 3339 in UTC, so two forms exist for one kind of value. Browsers format an instant in any time zone with `Intl.DateTimeFormat`. Organizers can read the time zone of the instance from the settings. In the time zone of the browser, an organizer on a journey would read another time than the member meant and two organizers would read different times for the same change.

## Decision

We will send every instant in the API as an RFC 3339 string in UTC with `Z`. The client will show an instant in the time zone of the instance and never in the time zone of the browser. The server will write an instant in a mail in the time zone of the instance. Days and wall-clock times without a zone stay as ADR 0012 describes them.

## Status

Accepted. It supersedes the sentence of [ADR 0012](0012-wall-clock-times-in-the-instance-time-zone.md) that every instant that goes into the API passes through the conversion function, and the consequence that the client never converts a time.

## Consequences

The API and the export write an instant the same way. The string names the moment without further knowledge.

The client converts instants. A page that shows an instant needs the time zone of the instance. The browser applies its own time zone rules, so an outdated browser can show another time where a zone changed its rules since.

The server no longer converts an instant for the API. The port of the clock gives the present and the present day.
