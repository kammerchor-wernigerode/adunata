# Tasks

## 1. Marks in Planning

- [x] 1.1 Add the migration that design.md describes with the statement on the oldest version, and update the test `each_new_migration_decides_which_releases_still_run`. Verify that this test passes
- [x] 1.2 Add both marks to the details, the proposal, the schedule and the store of a gathering, and drop the mark of the places without a place. Verify with unit tests in `server/planning/domain/src/gathering.rs` that a set and a cleared mark each announce a changed schedule, that a cancelled gathering announces none and that a save without a place keeps no mark
- [x] 1.3 Add `daysProbable` and `placesProbable` to `GatheringInput` and `Gathering` of Planning. Verify with an integration test in `server/src/gatherings.rs` that both survive creating, changing and reading, and that absent marks read as false

## 2. Marks in Participation

- [x] 2.1 Carry the marks through `PlannedGathering`, `schedule()`, `as_heard()`, `HeardSchedule`, `changed_parts` and `change_store.rs`. Verify with unit tests that a changed mark names the right part, and with a test in `changes.rs` that a mark set and cleared within the waiting time tells nobody
- [x] 2.2 Add the marks to every type of the API that carries start and end or places: `Gathering`, `InvitedGathering`, `ProjectPageGathering`, `MemberGathering` and `AskedDecline`. Regenerate `client/openapi.json` and the client code as `CONTRIBUTING.md` describes. Verify with `pnpm run check:generated` and the test of the current document
- [x] 2.3 Add the marks to `heard` in the export of member data, to the query in `record_store.rs` and to `server/src/member_export/every_column.sql`. Verify with the tests in `server/src/member_export.rs`
- [x] 2.4 Update section 5 of `docs/arc42/` and the terms in section 12 as design.md says. Verify that `python3 dev/markdown_links.py` prints nothing

## 3. Mails and calendar file

- [x] 3.1 Add the texts of the mark to both catalogs and use them in `short_span`, `full_span`, the place line, the entries of the mails of a project and the sentence and subject of the cancellation mail. Verify with tests for both languages of the subject, the place line and the full date of the invitation, the reminder, the cancellation and a mail of a project, and with a test that the span of a project carries no mark
- [x] 3.2 Show the marks in the change mail: head, subject, "Previously" and the preheader for a new marked place and for a changed mark alone. Verify with tests in `server/src/change_mails.rs` for a cleared mark of the days, a set mark of the places and a new marked place
- [x] 3.3 Give `calendar_with` the language, return the language of the member from the two use cases that serve the file, and write `STATUS` and `LOCATION` as `responses` says. Verify with unit tests for marked days, marked places, both and a cancelled gathering, and with an integration test that the file of the mail and of the response page are equal for a German-speaking member
- [x] 3.4 Update "Calendar file" and the paragraph on mails that wait in section 8 of `docs/arc42/`. Verify that `python3 dev/markdown_links.py` prints nothing

## 4. Form of a gathering

- [x] 4.1 Add both checkboxes with their hints to the form, that of the places inside `PlacesField.tsx`, and send the marks with every save, also from the step "Check the change" and from the dialog about the mail. Verify with integration tests that names and descriptions are right, that stored marks show as ticks and that a save sends them
- [x] 4.2 Disable the checkbox of the places without a place, count typed text as a place and bring the tick back with the next place. Verify with integration tests for an empty field, typed text, a replaced place and the only place opened for changes
- [x] 4.3 Keep the mark of the places and clear that of start and end after "Save & add another". Verify with integration tests that also cover a refused save and a save without a place

## 5. Pages

- [x] 5.1 Show marked days in `useGatheringTimes`, `useGatheringSpan`, `GatheringTimes`, `GatheringSpan` and `shortSpan` and at each of their callers, with the small letter within a line, and in "The whole time" of `ResponseForm.tsx`. Carry the mark in the router state `savedGathering`. Verify with tests in both languages for a gathering with times, without times and of one day, for a notice after a save and for a subtitle
- [x] 5.2 Show marked places in the rows of the gathering list and, with the month first, on the overview, the response page and the card of a project through one shared function in `client/src/l10n/places.ts`. Verify with unit tests of the function for no place, one place and several places in both languages, and with one integration test per page
- [x] 5.3 Extend `client/e2e/change-mail.e2e.ts` with a mark: an organizer clears the mark of the places of a gathering with an invited member, gets the question and saves, and the overview no longer shows "probably". Verify that the test passes and that it fails when the mark does not count as a change
