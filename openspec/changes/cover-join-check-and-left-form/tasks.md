# Tasks

## 1. Tests of the step "Check the change"

- [x] 1.1 In `client/src/routes/_organizer/gatherings/join-check.integration.test.tsx` add a test that opens `/gatherings/1/edit`, picks a first day and a last day other than `2027-12-06` and `2027-12-07` with a copy of the helper `pickDay` of `gatherings.integration.test.tsx`, ticks Weihnachtsoratorium and presses "Save". The test fakes `Date` and sets the clock to 1 November 2027 before it picks, because the calendar disables every day before today. It asserts that the body the check of the join sent carries the picked days in `firstDay` and `lastDay`. Verify that the test fails when `openStep` in `GatheringForm.tsx` sends `gathering.firstDay` and `gathering.lastDay` in place of the form values, then restore the code.
- [x] 1.2 In the test "closes the step and names the save when the organizer comes back after the step saved" assert after `router.history.back()` and the release of the list of gatherings that `screen.getByRole('link', { name: 'Adventssingen' })` is in the document. Verify that the test fails when `setSaved(stored)` is removed from `showStoredOnReturn` in `GatheringForm.tsx`, then restore the code.
- [x] 1.3 In the test "opens the step with the new numbers when the outcome changed before the save without the step" set the clock the same way, pick the days 18 and 20 before the join and expect both checks to carry `2027-12-18` and `2027-12-20`. Verify that the test fails when `checkAgain` in `GatheringForm.tsx` sends `gathering.firstDay` and `gathering.lastDay` in place of the form values, then restore the code.

## 2. Left form and the list of projects

- [x] 2.1 In `client/src/routes/_organizer/gatherings/projects-field.integration.test.tsx` add a test of the scenario "List of projects fails while the form is left" of `specs/projects/spec.md`, next to "sends nothing when the organizer leaves while the save waits for the list of projects" and with its helpers. It asserts that no `POST /api/gatherings` went out, that `GET /api/projects` went out only twice before the return, once when the form opened and once for the save, that the form shows no "Something went wrong. Try again." and that the title is still "Probe". Verify with `pnpm exec vitest run projects-field.integration.test` in `client/`.

## 3. Descriptions of status 422

- [x] 3.1 In `server/src/gatherings.rs` change the description of status 422 of `create_gathering` and `change_gathering` so that it names the refusals that carry `ValidationErrors` and says that a body without a required field or with a value of the wrong type gets a plain text answer instead. Keep `body = crate::validation::ValidationErrors`. Run `cargo run -- openapi > ../client/openapi.json` in `server/` and `pnpm run generate` in `client/`. Verify with `cargo test --bins -- api::integration::the_client_holds_the_current_document` in `server/` and `pnpm run check:generated` in `client/`.
