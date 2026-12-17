# Proposal

## Why

The form of a gathering checks a join with a project before it saves and guards each of its waits against a form the organizer has left. Two tests of the client pass on regressions they should catch. The requirement "Save without a usable list of projects" does not say what a left form does. The description of status 422 of two endpoints promises `ValidationErrors` for every answer, while a body without a required field gets a plain text answer of the framework.

## What Changes

- A test of the step "Check the change" edits both days in the form and asserts that the check of the join sends the edited days. The test of a save refused as changed edits the days too, so the check that runs again is covered as well.
- The test of the return after the step saved while away asserts after the return that the saved line still names the gathering.
- The requirement "Save without a usable list of projects" of `projects` says that a form left before the list came sends nothing, shows no alert and does not load the list again until the organizer comes back. A scenario and a test cover it.
- The descriptions of status 422 of `POST /api/gatherings` and `PUT /api/gatherings/{id}` say which answers carry `ValidationErrors`. `client/openapi.json` follows.
- The behaviour of the app does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the requirement "Save without a usable list of projects" names the case of a form left before the list came.

## Impact

- `client/src/routes/_organizer/gatherings/join-check.integration.test.tsx`: one new test, one new assertion in the test of the return, and the test of the save refused as changed picks the days and expects them in both checks.
- `client/src/routes/_organizer/gatherings/projects-field.integration.test.tsx`: one new test for a list that fails while the form is left.
- `server/src/gatherings.rs`: two description texts of the OpenAPI document.
- `client/openapi.json`, regenerated. The code Orval generates from it stays the same.
- No production behaviour of server or client changes.
