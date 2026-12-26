# Tasks

Each test fails on an assertion without its change. The tests decide by the state of the page and hold requests back with a promise, never with a delay.

## 1. Running and failed sends

- [x] 1.1 Add the module for the sends in `client/src/components/invite/` as design.md describes, with its hook and a function that clears it for tests. Clear it after each test in `jumps.integration.test.tsx` and in both files `invite.integration.test.tsx`, and in `reloadInBrowser` of `client/src/testing/browserHistory.ts`. Verify with the tests of 1.2 and 1.3.
- [x] 1.2 Use it in both invitation pages for `pending` and `failed`, and end the send before the lists load again. Verify in `client/src/components/invite/jumps.integration.test.tsx`, for two projects and for two gatherings, with the scenarios "Jump away and back during a send to a project", "Jump away and back during a send to a gathering", "Another invitation during a send" and "Success after a jump away and back". The existing tests about the history after a send to a project still pass.
- [x] 1.3 Show a failure only with the ticks of the failed send and drop it when the organizer changes them, on both pages. Remove the `reset` of the page of a project. Verify in `jumps.integration.test.tsx` with the scenarios "Failure after coming back" and "Failure while another page is open" for a project and for a gathering, and with "Changed ticks after a failure" in the tests of the page of a gathering. The existing test "clears the failure of sending once the selection changes" of the page of a project and the tests about the focus after a failed send still pass.
- [x] 1.4 Add the rule about the state of such a request to the table about the user interface in `docs/arc42/08-cross-cutting-concepts.md`, as the skill `arc42` describes. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Step "Check" while the next page loads

- [x] 2.1 Keep the last own step and choice in `client/src/components/invite/useChoice.ts` and show the step "Check" with both buttons disabled in both pages while they are being left. Adapt the test "offers no step of $pair until the other page has loaded" in `jumps.integration.test.tsx`. From the step "Check" it now expects the member of the page being left and a disabled "Send invitation", and it waits for the other page before it presses anything there. Verify with it and with tests of the scenarios "Leaving the step "Check"" and "Return before the next page has opened" for a gathering and for a project.
- [x] 2.2 Hold the step on the page of a project from the answer until the send ends. Verify with tests of the scenarios "Successful send to a gathering" and "Successful send to a project" in the tests of each page. They hold back the request that the loader of the next page waits for, with its cached query marked stale before, and record every text of the main heading with a `MutationObserver` from the press of "Send" until the next page shows.
- [x] 2.3 Verify that the existing tests "opens the project after a send while "Back" of the browser showed the choice" and "shows the choice without ticks when going back lands after the wait of the send" pass unchanged.

## 3. Members and ticks that change around a send

- [x] 3.1 Keep the list of invitations that the page of a gathering used last while it was not being left, and use it while the page is being left. Verify with a test of the scenario "Leaving the entry of a sent invitation to a gathering" in the tests of that page.
- [x] 3.2 Show a failure also with the ticks that the organizer changed while the send ran. Leave out a selection begun anew. Verify with the scenarios "Changed ticks during a send that fails" and "Selection begun anew during a send that fails" in `jumps.integration.test.tsx`, for a project and for a gathering.
- [x] 3.3 Add the members of a successful send to the cached list of invitations before the send ends. Verify with a test of the scenario "Return after a send while the invitations load again" in the tests of the page of a gathering.
