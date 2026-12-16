# Design

## Context

See proposal.md for the problem. The relevant code today:

- `useWithdrawPeriod` in `client/src/hooks/useWithdrawPeriod.ts` reports the start and the end of a period through `onCountdown`. It does not report on unmount, which withdraws the period.
- `DeleteProject`, `DeleteMember` and `DeleteSection` pass `onCountdown` up to their form, which disables its `fieldset` with it. `DeleteGathering` passes an empty function, and the page of a gathering in `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` renders `Overview`, `InvitationActions` and `DeleteGathering` side by side. `DeleteGathering` alone carries `key={data.id}`.
- `DeleteGathering` returns `null` while `useOverview` has no rows, but its hook keeps counting.
- After a deletion the page of a gathering, `ProjectForm`, `MemberForm` (`done`) and `SectionForm` (`done`) call `navigate` without `replace`. `done` also serves the save of each form.
- `TakeOffGathering`, `RemoveFromLineUp` and `AskedLineUp` add `wrap-anywhere` to their warning and withdrawn message. That is the pattern to reuse.

## Goals / Non-Goals

**Goals:** the requirements of the delta specs, with client tests for each.

**Non-Goals:** the server side of the deletion (#268), any new text in `server/locales/`, any change to `useWithdrawPeriod` beyond what the lock needs, and the order in which OpenSpec changes are archived.

## Decisions

### 1. The state of the period lives in the page of the gathering

The page keeps the id of the gathering whose deletion runs, set and cleared through `onCountdown` of `DeleteGathering`. The page is locked when that id equals the id of the shown gathering. Because the id is compared, a period left behind on gathering A never locks gathering B, although the unmount of `DeleteGathering` reports nothing. The page drops the id as soon as it shows another gathering or none, so a return to A finds A unlocked. That holds also while a request to delete A is still under way, because the lock belongs to the open page. When such a request ends after a return, `DeleteGathering` reports nothing from the instance that has unmounted, so it never ends the lock of a new period on A. The guard sits in `DeleteGathering` and not in `useWithdrawPeriod`, because the forms of the other three deletions rely on the report to unlock. Since only the mounted instance reports, the page sets the id on a start and clears it on an end without comparing ids. The page wraps `Overview` and `InvitationActions` in a `fieldset` with the class `contents` that is disabled while locked. This follows the forms of the other three deletions, which disable their `fieldset` through `onCountdown`. A disabled `fieldset` disables every button, field and select inside it, including the open question of `CancelGathering` and controls added later, and leaves links alone. A prop `locked` handed down to each component was rejected, because it misses every control that a later change adds. A context or a store was rejected, because one page is enough.

The lock covers every button, field and select outside the section "Delete gathering", including the confirming button of an open question of `CancelGathering`. Links that leave the page (the names of the rows, "Edit gathering", invite, line-up and download) stay enabled, because leaving withdraws the deletion and a disabled link is no shadcn control. This settles the case of the issue where a cancellation during the period took the cancellation mails away.

Not architecturally significant, because it is the behaviour of one page of the client that no operator notices.

### 2. The warning outlives the rows

`DeleteGathering` keeps rendering while the period runs even when the rows go. Its sentence of consequence follows the rows while they are known, so a cancellation that finishes during the period updates the warning. Before the rows were ever known it renders nothing. Once known, it keeps the last sentence it knew while they are gone, so the warning stays during the period, after the period it still shows a withdrawal or a failure, and a new period starts with that sentence. Freezing the sentence at the start of the period was rejected, because it kept announcing cancellation mails after a cancellation. When the gathering itself goes, `GatheringPage` returns `null`, `DeleteGathering` unmounts and its hook withdraws the period. So no deletion goes out without a visible way to withdraw it. Not architecturally significant, for the same reason as decision 1.

### 3. "Back" after a deletion replaces the page in the history

Each deletion navigates to its list with `replace: true`. For a member and a section `done` takes the option only for the deletion, so a save keeps its entry. The browser cannot drop an entry behind the current one. So after the deletion of a project from its form, opened from the page of the project, "Back" still reaches the page of the deleted project. Its loader `loadProject` already sends a 404 to the gathering list without the error page, and the spec states that outcome instead of "never requested". Going back several entries with `history.go` was rejected, because the client cannot know how many entries the organizer passed. Not architecturally significant, because only the history of one browser tab changes.

### 4. Long words wrap through `wrap-anywhere`

The warning and the withdrawn message of `DeleteGathering`, `DeleteProject`, `DeleteMember` and `DeleteSection` get `wrap-anywhere`, as `TakeOffGathering` does. So does the sentence of consequence of `DeleteMember`, which names the member. jsdom computes no layout, so the client tests assert the class on the element with a name of 100 characters, as the test "wraps a name of 100 characters inside its row" in `projects.integration.test.tsx` does. An end-to-end test in `withdraw.e2e.ts` measures the layout for a gathering, because its page is the one this change rearranges: its `fieldset` carries `data-slot="sections"`, so the band of 0.5rem above "Delete gathering" stays, and a title of 100 characters wraps in the warning and the withdrawn message. Not architecturally significant, because it is styling.

### 5. The runtime view holds the list of what a deletion removes

The step "Delete" of "Deleting a gathering" in `docs/arc42/06-runtime-view.md` names every row the foreign keys remove: invitations, responses, the place in projects, the stored declines of asked members, the record of the mails of projects, the old links of project links and the mail about its invitations. The paragraph of the retention concept in `docs/arc42/08-cross-cutting-concepts.md` drops its copy of that list and links to the runtime view. Not architecturally significant, because only documentation changes.

### arc42 sections

- `06-runtime-view.md`, "Deleting a gathering": the step "Delete" holds the full list (decision 5).
- `08-cross-cutting-concepts.md`, "Retention of personal data": the sentence about deleting a gathering links to the runtime view instead of listing the rows.

No decision is architecturally significant, so the change drafts no record in `docs/decisions/`.

## Risks / Trade-offs

- [The lock misses a control added later to the overview] → the `fieldset` disables any control inside it, and the test of the lock asserts the disabled state of each named control and of every button, field and select outside the section.
- [The last known sentence of consequence may be stale while the rows are gone, for example when the gathering was cancelled meanwhile] → the sentence only informs, and the server decides the mails at the deletion anyway. The sentence follows the gathering again once the rows return.
- [An organizer who leaves while the request to delete is under way and returns finds the overview unlocked, so a cancellation pressed then still sends its mails] → the window lasts only as long as one request. When the request succeeds, the page still opens the gathering list. A store that outlives the page was rejected as more mechanism than this window needs.
- [The page of a deleted project remains in the history] → its loader already redirects without the error page, and a test covers it.
