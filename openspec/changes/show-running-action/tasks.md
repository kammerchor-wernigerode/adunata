# Tasks

## 1. Shared source and button

- [x] 1.1 Add the store for the state of an action in `client/src/hooks/`, with the timer of the first second and the function that waits for the minimum, and let `useSubmission`, `useDialogSubmission` and `useRetry` read it. Reset it in `client/src/testing/stores.ts`. Verify with a test of the store on the fake clock for both scenarios of "Sign of a running request" and for two starts in the same tick, and with the existing tests
- [x] 1.2 Let the query client hold back an answer during the minimum through its option `persister`. Verify with a test on the fake clock that an answer 1100 ms after the press reaches the cache at 1500 ms and that one without a running action reaches it at once
- [x] 1.3 Add the seven running texts to `server/locales/en.ftl` and `server/locales/de.ftl` with the texts of "Running texts". Verify with the existing checks of the catalogs
- [x] 1.4 Add `spinner` with the command line tool of shadcn unless it exists, the hook for reduced motion and the shared button component. Verify with tests for lock, accessible name, spinner, running text and status region, with and without reduced motion
- [x] 1.5 Name the place for the state of an action in the section "State of the client" of `docs/arc42/08-cross-cutting-concepts.md`, as the design says. Verify by reading it and with `python3 dev/markdown_links.py`, which prints nothing

## 2. Actions, retries and dialogs

- [x] 2.1 Use the shared button for "Try again" in `LoadFailed.tsx` and `RouteError.tsx`. Verify with tests that the pressed button keeps the focus while the load is held, and with the existing tests of the focus after a retry
- [x] 2.2 Use it in `QuestionDialog.tsx` with a required running text, and pass the text from every question. Verify with the scenarios of "Question while its request runs" and a test that the status region stands inside the dialog
- [x] 2.3 Use it in the dialogs `NotifyMembers.tsx`, `RemindPending.tsx`, `RemindLineUp.tsx` and `NewLinksQuestion.tsx` and in the triggers of the first three. Verify with both scenarios of "Sign of an action in a dialog"
- [x] 2.4 Use it for the actions on the page of an invitation, in `ProjectLinkSection.tsx`, `AskedLineUp.tsx` and `TakenOutList.tsx`, and drop the state `reading`. Verify that only the pressed button shows the sign while the others are disabled, and that after the last "Take back" the heading "At this gathering" has the focus
- [x] 2.5 Use it in `MailNotice.tsx` and show the notice after a success, with the new text for a cancellation in both catalogs. Verify with the three scenarios of "Notice after resending from the overview"
- [x] 2.6 Use it on the two sign-in pages. Verify with a held request on each page and the existing tests of the focus
- [x] 2.7 Hold the action "Add to the line-up" and its failure in `MemberLineUp.tsx`, around both views. Verify with the scenarios "Check after the save fails", "Check after the save throws" and "Answer to the save is lost" of `projects`

## 3. Forms

- [x] 3.1 Move the forms for members, projects and sections to `useSubmission`, with the buttons outside the locked `fieldset`. Verify with the scenarios of "Lock of the pressed button" and "Focus during a request", and with the existing tests of each form
- [x] 3.2 Do the same for the form of a gathering with both save buttons and the step "Check the change". Verify that only the pressed one of "Save" and "Save & add another" shows the sign, and with the existing tests, including those of a form that was left
- [x] 3.3 Do the same for the forms of the settings and both pages of a line-up, and keep one element for "Cancel". Verify with the scenario of "Cancel while a form saves"
- [x] 3.4 Do the same for the response form and remove `busy`. Verify with its existing tests and a held save on a page with two cards, where only the saved card locks
- [x] 3.5 Verify that "Save" of a member shows its sign until the list of members shows, with a held load of the list

## 4. Actions that outlive the page or show only an icon

- [x] 4.1 Move `useOverviewDownload.ts` to the shared store and show the sign on "Download CSV". Verify with the scenarios of "Sign of the overview download" and the existing tests of the download, without `forgetDownloads`
- [x] 4.2 Move running and failure of `useInvitationSend.ts` to the shared store, keep its ticks in a Zustand store and use the shared button in `CheckStep.tsx`. Verify with the scenario of "Sign of a running send after a return" and the existing tests of the jumps, without `forgetSends`
- [x] 4.3 Remove the entry about the two hand-built stores from `docs/arc42/11-risks-and-technical-debt.md`. Verify with `python3 dev/markdown_links.py`, which prints nothing
- [x] 4.4 Give `CalendarDownload.tsx` the guard and the sign. Verify with the scenario of "Running download of the calendar file"
- [x] 4.5 Lock the button of the preselection and show the sign on it. Verify with both scenarios of "Running preselection" and the existing tests of a preselection that loads while the history moves
- [x] 4.6 Lock and fade the arrows in the list of sections and show the sign. Verify with the scenarios of "Lock while a section moves" and "Sign of a moving section", and with the existing tests of the focus after a move

## 5. Integration

- [x] 5.1 Add an end-to-end test that holds a save of a member and a move of a section, with and without reduced motion. Verify that position and size of the buttons and of the row stay the same and that spinner or running text shows
- [x] 5.2 Verify by a search that `isSubmitting` and `useSyncExternalStore` for a running request, `forgetSends` and `forgetDownloads` are gone from `client/src/`, and that every button that sends a request uses the shared component or its parts
