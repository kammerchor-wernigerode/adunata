# Tasks

## 1. Way back of the form

- [x] 1.1 Let the route `/gatherings/$gatheringId/edit` accept `from=list` and `project=<id>`, pass the target to `GatheringForm` and use it in `cancel()` and `settle()` for a stored gathering, with `savedGathering` in the state of the navigation. Verify with integration tests that "Cancel" and "Save" return to the gathering list and to the page of the project, that "Save" returns to the project after its tick was removed, that both lead to the gathering list once the server refused the project as deleted, that the notice of a changed gathering has no second sentence, and that an address without or with an invalid parameter still leads to the page of the gathering
- [x] 1.2 Show `savedGathering` as a success alert in the gathering list and remove the outdated description of the state in `client/src/router.ts`. Verify with an integration test that the notice has the focus after a save and is gone after leaving the list and going back
- [x] 1.3 Verify with one integration test each that a save through the question about the change mail and a save from the step "Check the change" return to the gathering list with the notice

## 2. Action in the rows

- [x] 2.1 Add the edit action to the rows of `GatheringList`, with the id of the project from `ProjectGatherings` and `MoreGatherings`. Verify with integration tests that the rows by date, by project and on the page of a project, there also in "More upcoming gatherings", link to the form with the right parameter, and that cancelled, cancelled upcoming and ended gatherings offer no action while a running one does
- [x] 2.2 Lay out the action as the design describes. Verify in `client/e2e/gathering-list.e2e.ts` its place and size at 320 px and 390 px, its place below the responses at 390 px with text at 150 %, 170 % and 200 %, no horizontal scrolling at these widths, and the shared right edge of the responses at 1280 px with a cancelled and an upcoming gathering in one group
