# Tasks

## 1. Instant in the overview of the API

- [x] 1.1 Let the answer of `GET /api/gatherings/{id}/overview` carry the time of the last change as an instant in UTC with the serialization of the export of member data, and verify with a test of the route that a stored change at 18:04:00 in Europe/Berlin reads `2026-12-16T17:04:00Z` and that a member without a response reads `null`, in place of the check of the length of the old form in `server/src/responses.rs`
- [x] 1.2 Remove `wall_clock` from the port of the clock and from its test double, keep `today` and `now`, and verify that the server builds and that `cargo test` passes
- [x] 1.3 Regenerate the OpenAPI document and the API client and verify that the field has the format `date-time` and that `pnpm run build` finishes without a warning

## 2. Instant on the page of one invitation

- [x] 2.1 Let `formatDateTime` take an instant and a time zone and format with `Intl.DateTimeFormat` and the option `timeZone`, and verify with unit tests that `2026-12-16T17:04:00Z` in Europe/Berlin reads "Dec 16, 2026, 18:04" in English and "16.12.2026, 18:04" in German, and that `2027-07-01T16:30:00Z` reads 18:30. Keep the test of midnight as the instant `2026-12-15T23:05:00Z`, which reads 00:05, and drop the test of the time in the gap of a clock change, because an instant has no gap
- [x] 2.2 Add a hook in `client/src/hooks/` that gives the entry `localization.time-zone` of `GET /api/settings`, fetch the settings in the loader of the page of one invitation and show the time of the last change with that zone. Verify with the integration test of the page, with the instant `2026-12-16T17:04:00Z` in its fixture and the time zone Asia/Kathmandu in the settings, that the text holds 22:49, so that a page that uses the time zone of the browser fails on every machine
- [x] 2.3 Leave out the line of the last change when the settings do not load or the browser does not know the zone, and verify with the integration test of the page that the response and its form still show

## 3. Architecture documentation

- [x] 3.1 Change the sentences about instants in the section "Time" of `docs/arc42/08-cross-cutting-concepts.md` as `design.md` says, and verify that `python3 dev/markdown_links.py` prints nothing
- [x] 3.2 Write the record "Instants as RFC 3339 in the API" from the draft in `design.md` with the next free number, add the sentence about it to the status of ADR 0012, add its row to the list in `docs/arc42/09-architecture-decisions.md` and set the row of ADR 0012 there to "Accepted, partly superseded", and verify that `python3 dev/markdown_links.py` prints nothing

## 4. Checks

- [x] 4.1 Run `factory/checks.sh` in the root of the checkout and verify that it passes
