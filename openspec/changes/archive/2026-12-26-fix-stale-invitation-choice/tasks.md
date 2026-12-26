# Tasks

Each test below fails on an assertion without its fix. Integration tests for a gathering are in `client/src/routes/_organizer/gatherings/$gatheringId/invite/invite.integration.test.tsx`, those for a project in `client/src/routes/_organizer/projects/$projectId/invite/invite.integration.test.tsx`.

## 1. View "Selected"

- [x] 1.1 Filter the rows of the view "Selected" in `client/src/components/invite/ChoiceStep.tsx` by `tickable`. Verify with integration tests for a gathering of the scenarios "Selected member was invited meanwhile" and "One of two selected members was invited meanwhile", and with the existing test that a row keeps its place when it loses its tick.

## 2. Notices

- [x] 2.1 Return the position of the entry in the history as `position` from `client/src/components/invite/useChoice.ts` and reset the three notices with `shownSelected` in `ChoiceStep.tsx` when it changes. Verify with integration tests for a gathering of the scenarios "Applied preselection and the Back key", "Alert about a missing tick and the Back key", "Failed preselection and the Back key" and "Preselection applied at the address of the step "Check"", the last one including the focus.
- [x] 2.2 Return `step` from the location in `useChoice.ts` and use it in both route files, so that the first change at the address of the step "Check" never shows the step "Check". Verify with the test of the scenario "Preselection applied at the address of the step "Check"".
- [x] 2.3 Drop a preselection in `applyLoaded` when the history has moved to another entry since it started, also when it came back. Verify with integration tests of the scenarios "Preselection still loading when the history moves" and "Preselection still loading when the history moves back and forth" that hold the answer back until the history has moved.

## 3. Reload without session storage

- [x] 3.1 Let `storeChoice` in `client/src/components/invite/storedChoices.ts` report whether the session storage took the choice, and let `useChoice` write a refused choice into the state of the current history entry as design.md describes. Verify with integration tests on a browser history from `createBrowserHistory`, with `Storage.prototype.setItem` throwing and the reload simulated by `forgetChoicesInMemory` and a new browser history: "Reload keeps a removed tick without session storage" for a project, and "Reload keeps every change without session storage" and "Ticks while the session storage refuses writes" for a gathering. The tests destroy their history and reset `window.history` afterwards. The existing tests that no change writes to the history still pass.
- [x] 3.2 Update the description of `invite` in `client/src/router.ts` and of `InvitePage` in both route files, so that they name the fallback. Verify that `python3 dev/comments.py` prints no failure.
- [x] 3.3 Add the fallback to the rule about unsaved input in `docs/arc42/08-cross-cutting-concepts.md`, as the skill `arc42` describes. Verify that the rule names both places and that `python3 dev/markdown_links.py` prints nothing.
- [x] 3.4 Bound the writes to the history in `useChoice.ts` to 50 within 30 seconds. Verify with an integration test for a gathering of the scenario "Many changes while the session storage refuses writes" that sets the clock itself.
- [x] 3.5 Verify with an integration test for a project of the scenario "Reload without session storage after a send that ended on another page" that the rows of the members just invited say "invited again", and of the scenario "Step "Check" after a reload without session storage" that the step "Check" counts them as asked already.
- [x] 3.6 Store the choice in the entry of the step "Choice" when "Continue" leads to the step "Check", in both route files and outside of the bound. Verify with an integration test for a gathering of the scenario "Tick removed beyond the limit before "Continue"".
- [x] 3.7 Name the choice of members to invite in the session storage and in the state of the history entries in `docs/operating/personal-data.md`, with how long both stay. Verify that `python3 dev/markdown_links.py` prints nothing.

## 4. Jumps between invitations

- [x] 4.1 Return `isCurrentPage` from `useChoice.ts`, show the steps in both route files only while it holds and set `remountDeps` to the parameters of the route. Verify with `client/src/components/invite/jumps.integration.test.tsx`, which holds the page of the destination back and jumps between two gatherings, a gathering and a project and two projects, back and forward, from and to each step. It also covers the scenarios "Failed send and a jump to another invitation" and "Jump to a sent invitation of another project".
