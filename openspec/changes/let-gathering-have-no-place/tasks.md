# Tasks

## 1. Accept an empty list on the server

- [x] 1.1 Add a migration under the next free number that drops `gatherings_at_least_one_place` from `planning.gatherings` and raises the oldest schema version to its own number, as `CONTRIBUTING.md#migrations` describes. Change the pair in `each_new_migration_decides_which_releases_still_run`. Verify that this test passes.
- [x] 1.2 Let `Places::new` accept an empty list and still refuse an entry that is empty after trimming with `Required`. Change `refuses_empty_places` and the test of all refusals in `server/planning/domain/src/gathering.rs`. Verify with unit tests for `[]` and for `["Köln", "  "]`.
- [x] 1.3 Drop the lower limit from the schema of `places` and rename `required_lines` in `server/web/src/lib.rs`, whose only user is this field. Regenerate `client/openapi.json` and the client. Verify that both halves of the contract check pass and that `places` of `GatheringInput` names no `minItems`.
- [x] 1.4 Replace `refuses_empty_list_of_places` in `server/src/gatherings.rs` by an integration test that creates a gathering without a place, reads `places` as `[]`, adds a place with a change and removes it again. Verify that it passes, which also proves the migration.

## 2. Mails and calendar file

- [x] 2.1 Add the key for "Place to follow", in German "Ort folgt", to both catalogs and use it in `Localizer::place` for an empty list. Verify with a unit test for both languages, and with tests that the invitation mail, the reminder and the mail of a project hold "Place to follow, March 2027" in both parts.
- [x] 2.2 Add a message for the sentence of the cancellation mail without a place to both catalogs and choose it in `server/participation/adapters/src/invitation_letter.rs`. Verify with a test of the scenario "Cancelled before the place was known" in both languages.
- [x] 2.3 Leave out `LOCATION` in `server/participation/adapters/src/calendar_file.rs` when the gathering has no place. Verify with a unit test that the file holds no `LOCATION` and that `SUMMARY` is followed by the next line of the event.

## 3. Form of a gathering

- [x] 3.1 Remove the check for missing places from `gatheringProblems.ts`, the entry `places.required` from `gatheringTexts.ts` and the key `error-places-required` from both catalogs. Verify with the unit tests of `gatheringProblems.ts` and with integration tests that a new gathering without a place is sent with `places` `[]`, and that a stored gathering can lose its last place. Replace the tests that expect "Enter at least one place.". The test of the focus on a refusal by the server uses the code `duplicate` instead.
- [x] 3.2 Change `gathering-places` to "Places (optional)", in German "Orte (freiwillig)", and remove `aria-required` from the input in `PlacesField.tsx`. Change the tests that look for the exact name "Places". Verify that they pass and that one of them checks that the input has no `aria-required`.

## 4. Pages

- [x] 4.1 Leave out the paragraph of the places in `client/src/participation/GatheringList.tsx` for a gathering without a place, which covers the gathering list and the page of a project. Verify with an integration test that the row holds no empty paragraph.
- [x] 4.2 Show only month and year in the italic line of the overview in `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` for a gathering without a place. Verify with an integration test that the line reads "March 2027".
- [x] 4.3 Show "Place to follow" in the place line of the response page in `client/src/routes/_public/invitation/index.tsx` and of `client/src/routes/_public/project/-components/ProjectCard.tsx`. Verify with an integration test for each that the line reads "Place to follow, March 2027".

## 5. Whole change

- [x] 5.1 Search client and server for every other use of the places of a gathering and confirm that none shows an empty text or a stray separator. Verify that a search for `error-places-required` and "at least one place" outside `openspec/` finds nothing.
- [x] 5.2 Run `openspec validate let-gathering-have-no-place` and `python3 dev/markdown_links.py`. Verify that the first reports the change as valid and the second prints nothing.
