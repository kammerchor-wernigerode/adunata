# Tasks

Scenario names refer to the specs of this change. Tests hold a request with `heldRequest` from `client/src/testing/heldRequest.ts` and never sleep. Existing tests that expect a redirect, or an alert in place of content that had loaded, change with the task that breaks them.

## 1. Missing record on load

- [x] 1.1 Add the table of missing records, let `NotFound` take an entry of it and stand in the surrounding frame, and add the sentences and links to `server/locales/en.ftl` and `de.ftl`. Verify with tests that an unknown address looks as before and with "First load" of the page for a missing record.
- [x] 1.2 Throw the missing record in `loadGathering`, `loadProject` and the loaders of the member, the section, the invitation and the member of a project in place of their redirects. Verify with a test for each scenario of "Page for a missing record", among them every address below a record, and for "Member gone before the form opens".
- [x] 1.3 Show the page for a missing record when a reload finds the record of a page without input gone, in place of `<Navigate>`. Verify with tests for "Gathering deleted by somebody else", "Member left while the question is open" and "Back to the page of the deleted project", and that the tests of "No failure after deleting a gathering" still pass.
- [x] 1.4 Extend `client/e2e/unknown-address.e2e.ts` by the page for a missing record. Verify "Automatic check".
- [x] 1.5 Update the white box of the client in section 5 of arc42 and the rule about an unknown address in section 8. Verify with `python3 dev/markdown_links.py`.

## 2. Missing record on write

- [x] 2.1 Add the component that shows a message with the link of its record and use it in every alert of a form, a page and a dialog. Verify with tests for "Question about a gathering that no longer exists", "Form of a member" and "Moving a section", and that a page behind a personal link shows no link.
- [x] 2.2 Keep the page open after status 404 in the form of a project, on both line-up pages, in `RemoveFromLineUp` and in `CancelGathering`. Verify with tests for "Save of a deleted project", "Save of the line-up of a deleted project" for both pages, "Removal from the line-up of a deleted project" and "Deleted meanwhile".
- [x] 2.3 Keep the last record on every page with input and show the text above it, and drop the state `asked` of the member and the section. Verify with tests for "Member deleted by somebody else", for each page of "Other pages with input", for "Own deletion" of a member and of a section, and that the text stands only once after a refused save.
- [x] 2.4 Mark the cached record as stale wherever a page learns of status 404. Verify with tests for "Cancel after a refused save", for the same after the dialog about the mail, for "Cancel after the check of a join" and for a reload of the counts.
- [x] 2.5 Load the overview again after a mail from a row that answers 404, and keep the question open with the text. Verify with tests for "Member taken out meanwhile", "Back after the row is gone" and "Gathering deleted meanwhile".
- [x] 2.6 Ask for the record above before a page or a text names an invitation or a member of a project as gone. Verify with tests for "Project deleted a moment after it loaded", "Only a list knows that the record is gone", "Action below a deleted record" and "Project deleted meanwhile".

## 3. Form of a gathering

- [x] 3.1 Make the projects and the counts critical in the loaders of both forms. Verify with tests for every scenario of "Data of the form of a gathering".
- [x] 3.2 Remove from `GatheringForm.tsx` and `ProjectsField.tsx` the notice of a missing list, the open origin, the wait of a save for the list and the refusal without counts. Remove the tests of the requirements that this change removes. Verify with tests for "Form without a project of origin", "Awaited list without the project of origin", "Counts fail to load" and "Counts arrive", and with the existing tests of the step "Check the change".

## 4. Last state after a failed reload

- [x] 4.1 Let `useFailedToLoad` count only a query without data, give `LoadFailed` the kind of the warning and add its text to both catalogs. Show the warning above every page whose data belong to no area, which are the lists, the forms, the line-up pages, the choices of members to invite and the form of a table of settings. Verify with tests for every scenario of "Warning about the last state" and of "Retry from the warning about the last state", for "Reload answered with an error status", "Members fail to load again after ticks", "Back while the members fail" and "List of projects fails after a refused save".
- [x] 4.2 Give `Area` the state out of date with the warning below its heading, and one warning above the page for two or more. Use `Area` for the three sections of the page of a project and the two parts of the settings page. Verify with tests for each scenario of "Place of the warning about the last state", for "Area out of date", "Line-up of a project fails", "Sections fail during the retry of the settings" and "Focus moved during the retry of the settings", and for responses without a heading.
- [x] 4.3 Move the button of `FieldFailed` out of its region with `role="alert"`. Verify with a test that the region holds only the text.
- [x] 4.4 Show the warning on both public pages, above the first section and below the button of an open form, and keep the error of the reload in `reloadAfterSave`. Verify with tests for every scenario of "Last state on the response page" and of "Link that stops while the response page shows", for "Reload fails after a save" and "Warning below an open card" of `projects`, and with the existing tests for "Two saves without a reload".
- [x] 4.5 Check the warning with axe end to end at 1280 px and at 390 px in light and dark, on the page of a gathering and on the response page. Verify that the end-to-end test passes and that the pages scroll only vertically.
- [x] 4.6 Describe data that are out of date and the error classes in section 8 of arc42. Verify with `python3 dev/markdown_links.py`.

## 5. Faults and texts of the client

- [x] 5.1 Mark the errors of requests with a class of their own and show the page about a fault for every other error. Verify with tests for "Exception while a page renders", "Request without an answer" with an answer that cannot be read too, and "Press on the button".
- [x] 5.2 Keep the last catalog in `LocalizationProvider`, set the choice back after a failure and show the text beside the select and above the button of the account menu. Verify with tests for every scenario of "Switch to a language whose texts do not load" and with the existing tests for a switch whose texts still load.
- [x] 5.3 Add both buttons to `CatalogUnavailable`. Verify with tests for both scenarios of "Texts that do not load at the start".

## 6. Whole client

- [x] 6.1 Search `client/src` for loads that fail without a message and compare them with "Failures without a message". Verify with a test for "Preview fails" and that no `<Navigate>` or `redirect` for a missing record is left.
- [x] 6.2 Run the end-to-end tests and change those that still expect a redirect. Verify that all of them pass.
