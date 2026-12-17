# Design

## Context

`GatheringForm.tsx` in `client/src/routes/_organizer/gatherings/-components/` sends the check of the join from `openStep` and `checkAgain`, each with the days of the form values. `ticksToSend` waits for the list of projects of a new gathering from a project and returns before it looks at a failed list when `wasLeft()` holds. `showStoredOnReturn` puts the stored gathering into the saved line when an answer arrives while the form is left.

`create_gathering` and `change_gathering` in `server/src/gatherings.rs` take the body through the plain `Json<GatheringInput>` extractor. A body without a required field or with a value of the wrong type gets status 422 with a plain text answer of the framework. Each handler answers a value it refuses itself with status 422 and `ValidationErrors`.

## Goals / Non-Goals

**Goals:**
- Tests that fail on the two regressions the issue names.
- A requirement that states what `ticksToSend` does for a left form today.
- Descriptions of status 422 that match the answers of the server.

**Non-Goals:**
- Any change of behaviour of server or client.
- The server tests of the join, which issue #345 holds.
- A guard for a navigation that keeps the path. `wasLeft()` compares the path only, and no route of the form does that today.
- The description of status 422 of `POST /api/gatherings/{id}/join-check`. The issue names only the two endpoints of the save.

## Decisions

The issue settles these, and they stay as written:

1. A test edits both days in the form and asserts that the body of the check carries the edited days.
2. The test of the return asserts after the return that the link "Adventssingen" is still in the document.
3. The requirement "Save without a usable list of projects" says what a left form does, with a scenario.
4. The descriptions of status 422 say which answers carry `ValidationErrors`, and `client/openapi.json` follows.
5. The behaviour of the app does not change.

The remaining calls:

6. **The new day test covers the first check of the join, sent by `openStep`. The existing test of a save refused as changed edits the days too and covers the check `checkAgain` sends.** `checkAgain` builds its body from the same values, so a regression there would otherwise stay green. Editing the days in the existing test covers it without a further test.
7. **The day test picks days with the helper `pickDay` that `gatherings.integration.test.tsx` and `places.integration.test.tsx` each hold.** A copy in `join-check.integration.test.tsx` follows how those two files do it. Moving it to `client/src/testing/` would touch two more files for no behaviour. The days are 18 and 20 of the month the calendar shows, because days 18 to 20 never appear twice in one month view, as the helper notes in `gatherings.integration.test.tsx`, and both differ from the stored `2027-12-06` and `2027-12-07`. The last day is 20 and not 19, because picking the first day 18 already moves the last day to 19, so a pick of 19 would edit nothing.
8. **The scenario of the left form goes back to the form before the list of gatherings opened.** The test checks that the form holds no alert and still holds its title once the list failed and before the return, and again after the return. Going back runs the loader again, and once the list loads the form clears any alert, so only the check before the return sees an alert set while the form was left. The test counts `GET /api/projects` only up to the return, because going back runs the loader again. A new test sits next to "sends nothing when the organizer leaves while the save waits for the list of projects" in `projects-field.integration.test.tsx` and reuses its helpers.
9. **Only the text of the description of status 422 changes, and `body = crate::validation::ValidationErrors` stays.** A second content type would change the types Orval generates, which the form reads as `result.data.errors`. The text names the plain text answer for a body that lacks a required field or holds a value of the wrong type. It does not claim more, because the framework answers malformed JSON with 400 and a missing content type with 415.
10. **The requirement text names "Form of a gathering left during a wait" instead of repeating it.** Each fact has one home, and that requirement already defines leaving and says that a left form sends nothing. The requirement names the failed list as the exception to "Return to a form left during a wait", so the two requirements do not contradict each other.

None of these decisions is architecturally significant. Tests, a spec text and description texts of the OpenAPI document change nothing an operator or a running instance notices, so the change drafts no decision record.

## arc42

No section changes. "Validation and error handling" in `docs/arc42/08-cross-cutting-concepts.md` describes the answers of a handler, and the plain text answer of the framework is a detail of the API document, not a concept.

## Risks / Trade-offs

- [The calendar disables every day before today, so a pick of 18 December 2027 fails from 19 December 2027 on] → Each test that picks days renders the form through a helper that first fakes `Date` and sets the clock to 1 November 2027, as `gatherings.integration.test.tsx` fakes it. The form takes today once when it mounts, so the helper sets the clock before the render. The calendar opens on the month of the stored first day, December 2027.
- [Going back runs the loader of the form, which loads the list again] → The scenario counts `GET /api/projects` only up to the return, so the load of the loader does not count as a reload of the form.
