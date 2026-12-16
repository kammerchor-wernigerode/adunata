# Tasks

## 1. Lock of the overview during the period

- [x] 1.1 Keep the id of the gathering whose deletion runs in `GatheringPage`, pass `onCountdown` to `DeleteGathering` and wrap `Overview` and `InvitationActions` in a `fieldset` disabled while locked, as design decision 1 describes, and verify with a client test in `delete-gathering.integration.test.tsx` that "Cancel gathering", the notify and remind buttons, "Resend", "Take back", search, filters, sort and grouping are disabled during the period and while the time stands
- [x] 1.2 Disable the confirming button of an open question of `CancelGathering` while locked through that `fieldset`, and verify with a client test that pressing it during the period sends no request to cancel and that only `DELETE /api/gatherings/{id}` goes out after ten seconds
- [x] 1.3 Verify with client tests that the lock ends after "Withdraw deletion" and after a deletion answered with status 500, and that another gathering opened during the period is not locked
- [x] 1.4 Let `DeleteGathering` report no end of the countdown after unmount, and verify with a client test that a return while the request is under way finds the overview unlocked and that a failed request of the earlier visit leaves the lock of a new period on the same gathering
- [x] 1.5 Mark the `fieldset` with `data-slot="sections"`, and verify with an end-to-end test in `withdraw.e2e.ts` that the band above "Delete gathering" is 0.5rem at 320 px and at 390 px with text at 200 %, and 1rem at 1280 px

## 2. Warning that outlives the rows

- [x] 2.1 Let `DeleteGathering` keep its section during a period when the rows of `useOverview` go, with the last sentence of consequence it knew, and verify with a client test that removes the overview data from the query cache during the period that the warning with that sentence and "Withdraw deletion" stay and that withdrawing sends no request, and with a client test that the warning drops the mails once the gathering is cancelled during the period
- [x] 2.2 Keep the last sentence of consequence `DeleteGathering` knew after the period while the rows are gone, and verify with client tests that remove the overview data during the period that "Withdraw deletion" then shows "Probenwochenende stays." and a new press shows the warning again, and that a deletion answered with status 500 shows the text of `error-unexpected`
- [x] 2.3 Verify with a client test that a 401 on the reload of the gathering during the period removes the page and that no request to delete goes out after 15 seconds

## 3. "Back" after a deletion

- [x] 3.1 Navigate with `replace: true` after the deletion of a gathering in `$gatheringId/index.tsx` and of a project in `ProjectForm.tsx`, and verify with client tests that "Back" from the gathering list opens the page before, without the error page, and that "Back" after deleting a project from its page and form shows the gathering list
- [x] 3.2 Navigate with `replace: true` only after a deletion in `done` of `MemberForm.tsx` and `SectionForm.tsx`, and verify with client tests in `members.integration.test.tsx` and `sections.integration.test.tsx` that "Back" after a deletion skips the form while "Back" after a save still opens it, and adapt the tests of `sections.integration.test.tsx` that count the entries of the history after a deletion

## 4. Long words

- [x] 4.1 Add `wrap-anywhere` to the warning and the withdrawn message of `DeleteGathering`, `DeleteProject`, `DeleteMember` and `DeleteSection` and to the sentence of consequence of `DeleteMember`, and verify with one client test per deletion with a title or name of 100 characters without spaces that each of those elements carries the class
- [x] 4.2 Verify with the end-to-end test of task 1.5 that the page of a gathering with a title of 100 characters scrolls only vertically at 320 px and at 390 px with text at 200 % during the period and after "Withdraw deletion"

## 5. Documentation

- [x] 5.1 Complete the step "Delete" of "Deleting a gathering" in `docs/arc42/06-runtime-view.md` with the place in projects, the stored declines and the record of the mails of projects, replace the list in the retention concept of `docs/arc42/08-cross-cutting-concepts.md` with a link to it, and verify that `python3 dev/markdown_links.py` prints nothing
