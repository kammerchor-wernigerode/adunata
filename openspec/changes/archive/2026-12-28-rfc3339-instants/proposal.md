# Proposal

## Why

The API sends an instant, such as the time of the last change to a response, as the wall-clock time of the instance without an offset. A reader of the API cannot tell which moment that is without the time zone of the instance. The export of member data already writes instants as RFC 3339 in UTC, so the API has two forms for the same kind of value. Issue #664 asks for one form.

## What Changes

- **BREAKING** The overview of a gathering in the API gives the time of the last change to a response as an RFC 3339 string in UTC with `Z`, such as `2026-12-16T17:04:00Z`, instead of `2026-12-16T18:04`.
- The page of one invitation shows that time in the time zone of the instance, which the client reads from the settings. The text on the page stays the same.
- The architecture documentation states that every instant leaves the server as RFC 3339 in UTC and that the client turns it into the time of the instance.
- Days and wall-clock times without a zone, such as the arrival of a member, stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: the form of the time of the last change in the API and the time zone in which the page of one invitation shows it.

## Impact

- Server: the answer of `GET /api/gatherings/{id}/overview` and the use case that fills it, the port of the clock, the OpenAPI document.
- Client: the generated API client, `formatDateTime` in `client/src/l10n/dates.ts` and the page of one invitation.
- Documentation: the section "Time" of `docs/arc42/08-cross-cutting-concepts.md`, a new decision record and the status of ADR 0012.
- No new dependency and no change to the database.
