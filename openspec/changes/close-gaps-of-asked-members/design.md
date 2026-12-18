## Context

See proposal.md for the faults. The code today:

- `AskedLineUp.tsx` calls `setReading(true)`, then `await onDone(...)`, then `setReading(false)`. A rejection of `onDone` skips the last call. `finished()` in `client/src/lib/succeeded.ts` runs an action and reports whether it ended without throwing, and `SectionForm.tsx`, `ProjectForm.tsx` and `MemberForm.tsx` already use it.
- `ProjectAsked.tsx` returns nothing in its failed branch only when the line-up has no data or the sections have failed. While the sections still load, it shows its alert. `ProjectLineUp.tsx` shows content only once the line-up and the sections have data.
- The invite page of a project reads `checkFromChoice` through `useRouterState` at render. `send` closes over that value from the moment "Send" was pressed. `clearChoiceBehind` waits for a history event other than `PUSH` or `REPLACE` that may never come, and then replaces the current entry.

## Goals / Non-Goals

**Goals:**
- Fix the three faults and the tests the issue names, with the smallest change in each file the fixes touch.

**Non-Goals:**
- The invite page of a gathering. It never goes back after a send, so it has none of these faults.
- The reminder of the line-up, which #366 builds, and "Revoke link" for an expired link.
- Any change to the server, the API or the texts.

## Decisions

Each decision of issue #418 stands as written:

- "Add to the line-up" and "Stop asking" are usable again on every path, also when the read after the request fails.
- The section "Asked" shows nothing while the sections have no data, as the section "Line-up" does. The page never shows two alerts for one failed load.
- After a successful send the invite page goes back only while the step "Check" is still the current page. It never overwrites an entry outside the invite flow.
- The cleanup of the history never turns a successful send into a failure, and "Send" never stays disabled after it.
- Tests cover each decision above, the folded section under refetch and "Try again" after both loads failed.
- The tests of one alert wait until both failing requests have answered before they count. They read the alert and the trigger after the wait.

Calls this change makes where the issue leaves room:

1. **`finished()` around `onDone` in `AskedLineUp.tsx`.** `add` wraps `onDone` in `finished()` and then calls `setReading(false)`. Neither a `try`/`finally` in the component nor a change of `done` in the page is used, because `finished()` is the helper the codebase already has for this. React Compiler skips a component that holds a `try` with `finally`, as the comment of `orFallback` says.
2. **"Shows nothing while the sections have no data" covers the failed branch of the section "Asked" only.** Its condition turns from "the sections failed" into "the sections have no data". The collapsible with loaded asked members keeps its current condition, so the folded section beside a failed line-up stays as "Section "Asked" while the line-up of the page of a project loads" describes. The fault the issue names lives only in the error branch. Hiding loaded asked members while the sections fail would remove a working view that no finding asks to remove.
3. **The invite page decides from the history when the server answers.** `send` reads the current location of the router after `inviteToProject` answers, not the `checkFromChoice` it closed over. Four cases follow, matching the new requirement "History after sending the invitation to a project":
    - The step "Check" of this invite page is current with `checkFromChoice`: go back, clear the ticks of the step "Choice" and push the page of the project, as today.
    - The step "Check" is current without `checkFromChoice`: replace it with the page of the project, as today.
    - The step "Choice" of this invite page is current: replace its state with the empty choice and push the page of the project, so "Back after sending the invitation to a project" still holds.
    - Any other page is current: push the page of the project with the alert and touch no entry. The organizer still learns that the mails went out. When that other page is the page of the project itself, the router keeps it mounted, so `useArrivalNotice` in `client/src/hooks/useArrivalNotice.ts` takes a notice that a later navigation to the open page carries, instead of keeping only the one it saw on mount. Going back or forward to another entry of the open page without a notice drops the notice, and the page of the project moves the focus to the alert when a notice of invitations arrives, because the router does not move the focus when the path stays.

    Only entries of the sent invitation count as its steps "Choice" and "Check". An entry of another invitation, for example one the organizer began after pressing "Send", counts as another page. A change of the choice and "Continue" keep the key of the entry of the step "Choice" in the state as `inviteFlow`, the id of the invitation. Every replace of an entry draws a new key, so the key alone would not survive a change of the choice after "Continue".

    The entries of the steps "Check" and "Choice" may stay behind the page of the project in the last case and in the cases of decision 4. After the cleanup the page records the id of the sent invitation in a set of its module and renders again. A page that shows an entry of that invitation shows the step "Choice" without ticks and replaces the entry with the empty choice, which starts a new invitation. The set also goes to the session storage of the tab, because a reload keeps the entries of the history and would otherwise forget that they were sent. The session storage ends with the tab, as the entries do.
4. **The cleanup of the history cannot hang or fail the send.** When going back brings no history event, the page still opens the page of the project with the alert. The page goes back and waits for the next history event or for 500 ms, whichever comes first, and then decides from the page current at that moment as decision 3 says. A check of `canGoBack()` alone would not do, because going back can bring no event although an entry lies behind. The cleanup runs inside `finished()`, so any error of it after the `201` leaves the send a success. When the going back lands only after the 500 ms, the page has already replaced the step "Check" with the page of the project, and the late going back shows the step "Choice" with its ticks cleared through the set of decision 3. When it never lands, the step "Choice" behind the page of the project shows no ticks either once the organizer goes back to it. No unrelated entry changes.
5. **Tests go into the existing integration test files.** `member.integration.test.tsx` gets the rejected read, for example through a spy on `queryClient.invalidateQueries` of `renderApp` that rejects once. `invite.integration.test.tsx` gets the history cases, holding the answer of `POST /api/projects/7/invitations` until the test has moved the history, and a spy on `router.history.back` that does nothing for the case without an event. `projects.integration.test.tsx` gets the alert, refetch and "Try again" cases and the repairs of its existing tests.

No decision is architecturally significant as ADR 0001 defines it. An operator or a running instance notices none of them, because each fixes client behaviour that the specs already describe. No arc42 section changes, because the change adds no concept, building block or runtime flow.

## Risks / Trade-offs

- [Reading the router state after an `await` sees a step the organizer reached by "Back" or "Forward" in between] → The decision covers each current page, and the tests drive the history while the request is held.
- [A test that counts alerts passes before the second failing request answers] → The tests wait until both failing requests have answered, for example by counting the requests in the handlers, and read the page only after that.
