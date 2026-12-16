# Tasks

## 1. Guard of a left form

- [x] 1.1 Add a guard to `GatheringForm.tsx` that tells whether the form was left, on unmount or once a navigation to another path starts, and return at once when it is set after the refetch in `ticksToSend`, after `checkJoin` and `changeGathering` in `openStep`, after `changeGathering` in `saveFromStep` and after `checkJoin` in `checkAgain`
- [x] 1.2 Let `settle` run its invalidations for a save the server took and return before `startNext`, `navigate` or any state change when the form was left, and return before navigating or setting state for every other answer
- [x] 1.3 Record the requests of the new tests when `fetch` is called, for example with `server.events.on('request:start')`, assert only after the released answer has settled, and run each new test of a left form and of the focus against the code without the fix first, where it must fail
- [x] 1.4 In `projects-field.integration.test.tsx`, add a test that opens `/gatherings/new?project=7`, types "Probe", presses "Save" while the list is held back, chooses "Gatherings" in the header, releases the list with project 7 while a `QueryObserver` of the list stays subscribed and expects no `POST /api/gatherings` and the address `/gatherings`
- [x] 1.5 In `join-check.integration.test.tsx`, add a test that leaves through "Gatherings" while the check of the join is held back, releases a check that changes nobody and expects no PUT and the address `/gatherings`
- [x] 1.6 In `join-check.integration.test.tsx`, add a test that leaves while the save from the step is held back, releases it with 200 and expects the address `/gatherings`, and one that leaves while the check after a refusal with `changed` is held back and expects no PUT and no further check
- [x] 1.7 Add a test that leaves through "Gatherings" while `POST /api/gatherings` is held back, answers it with 201 and expects the address `/gatherings`
- [x] 1.8 Derive the guard from `router.latestLocation` and the path of the form instead of a flag that `onBeforeNavigate` sets, so a navigation that goes back before the next page opened leaves the form usable, and return at once from a press of "Save", "Save & add another" and "Save and add to the project" while the form is left
- [x] 1.9 In `gatherings.integration.test.tsx`, add a test that leaves through "Gatherings" while the list of gatherings is held back, goes back, presses "Save & add another" and expects the saved line, and one that presses "Save" while the list is held back and expects no `POST /api/gatherings`

## 2. "Cancel" during the wait for the list

- [x] 2.1 Let the disabled `fieldset` wrap only the fields, keep the row of buttons and the alert region after it in the same `FieldGroup`, and keep `disabled={isSubmitting}` on "Save" and "Save & add another"
- [x] 2.2 Track the wait for the list in `ticksToSend` and disable "Cancel" while `isSubmitting` holds and the form does not wait for the list
- [x] 2.3 Add a test that presses "Save" while the list is held back, checks that "Cancel" is enabled and every other button disabled, presses "Cancel", releases the list while a `QueryObserver` of the list stays subscribed and expects `/projects/7` and no `POST /api/gatherings`

## 3. Failure after a 200 from the step

- [x] 3.1 Wrap the call of `settle` after a 200 in `saveFromStep` in `finished`, and on a failure of a mounted form close the step, show "Something went wrong. Try again." and focus "Save"
- [x] 3.2 Add a test in `join-check.integration.test.tsx` that makes a step after the 200 throw, for example with `vi.spyOn(queryClient, 'invalidateQueries').mockRejectedValueOnce(new Error())`, and expects the closed step, the alert, the focus on "Save" and exactly one PUT

- [x] 3.3 Let `JoinCheckStep.tsx` move the focus to "Save and add to the project" when a save ends with an error and the step stays open, and extend the test "names a failed save in the step and keeps it open" to expect that focus

## 4. Focus and alert after a failed save

- [x] 4.1 Give "Save & add another" the id `${id}-save-next`, record the pressed button in `submit`, and route every "Something went wrong. Try again." of the save path through one function that also points `focusAfterSave` at the pressed button
- [x] 4.2 Clear `refusal` in `submit` before `form.handleSubmit` and drop the clear in `save`
- [x] 4.3 In `gatherings.integration.test.tsx`, add tests for "Save" and "Save & add another" answered with 500 that expect the alert and the focus on the pressed button, and one that presses "Save" twice against 500 and expects a new `Alert` element after the second press
- [x] 4.4 In `projects-field.integration.test.tsx`, add a test where the list fails twice in a row and the second press shows a new `Alert` element, and check the focus on the pressed button in the tests of a failed list

## 5. List without the project of origin and existing tests

- [x] 5.1 Add a test that opens `/gatherings/new?project=7`, presses "Save" while the list is held back, releases a list without project 7 and expects `projectIds` `[]` and the address of the stored gathering
- [x] 5.2 Change "saves nothing after the list of projects failed and loads it again", "saves and adds nothing after the list of projects failed" and "saves nothing and says so while the load of the list of projects waits for the network" to check the sent requests only once the pressed button is enabled again, and let the last of them also check the title "Probe" and the address `/gatherings/new`

## 6. Other forms

- [x] 6.1 Confirm that `MemberForm.tsx`, `ProjectForm.tsx` and `SectionForm.tsx` lose the focus after "Something went wrong. Try again." and check any other form that shows it after a save, then open a GitHub issue that names the affected forms and leave them unchanged
