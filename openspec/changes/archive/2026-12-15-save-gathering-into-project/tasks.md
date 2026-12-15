## 1. Save into the project of origin

- [x] 1.1 In `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx`, let the submit of a new gathering with a project of origin wait for the list of projects while no list has settled, and send the project of origin in `projectIds` when the list holds it, as design.md describes. Verify with a new test in `client/src/routes/_organizer/gatherings/projects-field.integration.test.tsx` that holds back `GET /api/projects`, presses "Save" and checks that exactly one `POST /api/gatherings` goes out after the list arrived, with the id of the project of origin in `projectIds`, and that the page of the project opens.
- [x] 1.2 Cover "Save & add another" before the list has loaded with a test that checks the sent `projectIds` and that the form stays open with the project ticked.
- [x] 1.3 After a failed load of the list, let "Save" and "Save & add another" send nothing, show `error-unexpected` in the alert region below the buttons and fetch the list again. Verify with a test that lets `GET /api/projects` fail, presses "Save" and checks that no `POST /api/gatherings` goes out, that "Something went wrong. Try again." shows, that the title keeps its value and that the address stays `/gatherings/new`. The same test then lets the list answer with the project of origin, presses "Save" again and checks the sent `projectIds` and the page of the project.
- [x] 1.4 Verify with a test that a form opened without a project of origin sends `POST /api/gatherings` at once while `GET /api/projects` is held back or fails.
- [x] 1.5 Verify with a test that "Save & add another" after a failed load sends nothing, shows "Something went wrong. Try again.", keeps the title and stays at `/gatherings/new`, and with a test that "Save" while the load of the list is paused offline sends nothing and shows the same text.
- [x] 1.6 Verify with a test that a save which waits for the list sends nothing and opens the sign-in page when the list answers 401.

## 2. Target after "Save"

- [x] 2.1 Open the page of the project after "Save" only when the `projectIds` in the answer of the server hold the settled project of origin, otherwise the page of the gathering. Verify with a test that removes the tick of the project of origin, saves and lands on `/gatherings/<id>`, and with a test whose server answers a stored gathering without the project of origin and lands on `/gatherings/<id>`.

## 3. "Cancel" and the existing test

- [x] 3.1 Add a test that opens the form from the project Sommer, lets the server refuse Sommer as deleted on "Save", presses "Cancel" and checks that the address becomes `/gatherings`.
- [x] 3.2 Make the test "names the project it was opened from when a later list no longer holds it" wait with `waitFor` for the form to render the later list before it types and saves, and verify the test passes.
- [x] 3.3 Add a test that opens the form from a project the first list of projects does not hold, presses "Cancel" and checks that the address becomes `/gatherings`.

## 4. Check

- [x] 4.1 Run `pnpm run test:integration` in `client/` and verify every test of `projects-field.integration.test.tsx` and `gatherings.integration.test.tsx` passes.

## Workflow follow-up

- Archive this change after `add-project-line-up` and `extend-project-line-up`, because it modifies requirements whose current text lives in them.
