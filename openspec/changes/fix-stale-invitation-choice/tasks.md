# Tasks

Each test below fails on an assertion without its fix. Integration tests for a gathering are in `client/src/routes/_organizer/gatherings/$gatheringId/invite/invite.integration.test.tsx`, those for a project in `client/src/routes/_organizer/projects/$projectId/invite/invite.integration.test.tsx`.

## 1. View "Selected"

- [ ] 1.1 Filter the rows of the view "Selected" in `client/src/components/invite/ChoiceStep.tsx` by `tickable`. Verify with integration tests for a gathering of the scenarios "Selected member was invited meanwhile" and "One of two selected members was invited meanwhile", and with the existing test that a row keeps its place when it loses its tick.

## 2. Notices

- [ ] 2.1 Return the position of the entry in the history as `entry` from `client/src/components/invite/useChoice.ts` and reset the three notices with `shownSelected` in `ChoiceStep.tsx` when it changes. Verify with integration tests for a gathering of the scenarios "Applied preselection and the Back key", "Alert about a missing tick and the Back key", "Failed preselection and the Back key" and "Preselection applied at the address of the step "Check"", the last one including the focus.
- [ ] 2.2 Return `step` from the location in `useChoice.ts` and use it in both route files, so that the first change at the address of the step "Check" never shows the step "Check". Verify with the test of the scenario "Preselection applied at the address of the step "Check"".
- [ ] 2.3 Drop a preselection in `applyLoaded` when another entry is shown once it has loaded. Verify with an integration test of the scenario "Preselection still loading when the history moves" that holds the answer back until the history has moved.

## 3. Reload without session storage

- [ ] 3.1 Let `storeChoice` in `client/src/components/invite/storedChoices.ts` report whether the session storage took the choice, and let `useChoice` write a refused choice into the state of the current history entry as design.md describes. Verify with integration tests on a browser history from `createBrowserHistory`, with `Storage.prototype.setItem` throwing and the reload simulated by `forgetChoicesInMemory` and a new browser history: "Reload keeps a removed tick without session storage" for a project, and "Reload keeps every change without session storage" and "Ticks while the session storage refuses writes" for a gathering. The tests destroy their history and reset `window.history` afterwards. The existing tests that no change writes to the history still pass.
- [ ] 3.2 Update the description of `invite` in `client/src/router.ts` and of `InvitePage` in both route files, so that they name the fallback. Verify that `python3 dev/comments.py` prints no failure.
- [ ] 3.3 Add the fallback to the rule about unsaved input in `docs/arc42/08-cross-cutting-concepts.md`, as the skill `arc42` describes. Verify that the rule names both places and that `python3 dev/markdown_links.py` prints nothing.
