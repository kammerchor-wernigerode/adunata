## 1. Page of an asked member

- [x] 1.1 In `client/src/routes/_organizer/projects/$projectId/members/$memberId/-components/AskedLineUp.tsx`, wrap `onDone` in `add` with `finished()` from `client/src/lib/succeeded.ts` so `setReading(false)` runs on every path. Verify with task 1.2.
- [x] 1.2 Add a test to `member.integration.test.tsx` for the scenario "Buttons usable after a failed read": the read after "Add to the line-up" rejects, and "Add to the line-up" and "Stop asking" are enabled afterwards. Verify that it fails without task 1.1 and passes with it.

## 2. Section "Asked" on the page of a project

- [x] 2.1 In `client/src/routes/_organizer/projects/-components/ProjectAsked.tsx`, let the failed branch return nothing while the line-up or the sections have no data, instead of only when the sections failed. Leave the condition of the collapsible as it is. Verify with tasks 2.2 to 2.5.
- [x] 2.2 Add a test to `projects.integration.test.tsx` for "Nothing while the sections load" and "Sections fail after the asked members": hold the answer of the sections, check that no alert of "Asked" shows, then let the sections fail and check that exactly one alert stands in the section "Line-up".
- [x] 2.3 Add a test for "Folded while a cached empty line-up loads again": seed the query of the line-up with an empty list, hold the next load and answer it with one member, and read `aria-expanded="false"` from the trigger found after each step.
- [x] 2.4 Add a test for ""Try again" after the asked members and the sections failed": both answer with status 500 first, and after "Try again" the section "Line-up" has no alert and the trigger "Asked (1)" is open.
- [x] 2.5 Repair the existing tests in `projects.integration.test.tsx`. The two tests "shows one alert in the section "Line-up" ..." wait until both failing requests have answered, then find the alert and count the alerts, and use no `closest('section')!` inside `waitFor`. The test "keeps the asked members open when the line-up gains a member" finds the trigger again after the refetch before it reads `aria-expanded`. Verify that each test still passes.

## 3. Invite page of a project

- [x] 3.1 In `client/src/routes/_organizer/projects/$projectId/invite/index.tsx`, let `send` decide from the location of the router at the moment the server answers, as decision 3 of design.md lists, instead of the `checkFromChoice` captured when "Send" was pressed. Verify with task 3.3.
- [x] 3.2 In the same file, make the cleanup of the history unable to hang or to fail a successful send, as decision 4 of design.md says. Verify with task 3.3.
- [x] 3.3 Add tests to `invite.integration.test.tsx` for the scenarios "Back of the browser while sending", "Another page while sending" and "Going back brings no change of the history". Hold the answer of `POST /api/projects/7/invitations` while the test moves the history. Make `router.history.back` do nothing for the last scenario. Verify that the existing tests "shows the choice without ticks when going back after a send" and its sibling from "Invite again" still pass.
- [x] 3.4 In `client/src/hooks/useArrivalNotice.ts`, take the notice that a navigation to the open page carries, so the page of the project shows "2 members invited." when the send ends while it is open. Verify with the scenario "Another page while sending" of task 3.3.
- [x] 3.5 In `client/src/routes/_organizer/projects/$projectId/invite/index.tsx`, keep the key of the entry of the step "Choice" in the state of the step "Check", record the keys of both entries after a send and show such an entry again as the step "Choice" without ticks, as decision 3 says. Add tests to `invite.integration.test.tsx` for "Back to the steps after a send that ended on another page" and "Going back lands after the wait", and verify that both fail without the change.
- [x] 3.6 In `client/src/hooks/useArrivalNotice.ts`, drop the notice when going back or forward reaches another entry of the open page without a notice. In `client/src/routes/_organizer/projects/$projectId/index.tsx`, move the focus to the alert when a notice of invitations arrives. Verify both in the test of "Another page while sending".
