## Context

`InviteMembers.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` renders the button "invite all" and a collapsed list of check boxes, and `InvitationActions.tsx` places it in the section "Invitations". `invite_members` in `server/src/invitations.rs` already takes `memberIds`, skips invited members and answers 422 for a closed gathering. `GET /api/gatherings`, `GET /api/gatherings/{id}/invitations`, `GET /api/members` and `GET /api/sections` give every list the page needs. `RootLayout` moves the focus only after a change of the path. `client/src/router.ts` declares `HistoryState`, which the member list and the list of sections already use for their alerts.

## Goals / Non-Goals

**Goals:**
- Replace direct inviting on the overview by a page with the steps "Choice" and "Check", as the issue's section Decisions describes in full.
- Keep the server, the API and the database unchanged.

**Non-Goals:**
- Projects and their preselection (#213, #216), "Invite again" (#218), a preselection by section and notifying members without a mail (#212).
- Removing the form of `POST /api/gatherings/{id}/invitations` without `memberIds`.
- Changing how the member list announces its range.

## Decisions

Every point under Decisions in issue #209 is a decision of this change and the builder follows it as written: rules, overview, route and steps, the step "Choice" from top to bottom, preselection, rows, status line, search, continue, bar at the bottom, step "Check", after sending, sizes and tests. The issue is the reference for texts, looks, focus and sizes that the delta specs do not repeat. The following decisions settle its open questions.

1. **Route and step.** The page is the file route `client/src/routes/_organizer/gatherings/$gatheringId/invite/index.tsx`, address `/gatherings/<id>/invite`, in the reading width. Its search parameter `step` takes `check`. Without it the page shows "Choice". Components that only this route uses sit in `invite/-components/`. Alternative: two routes. Rejected, because the issue wants both steps on one route.
2. **State in the history.** Ticks, search and view live in `HistoryState` of `client/src/router.ts` as `invite: { ticked: string[]; search: string; view: 'all' | 'selected' }`. A tick replaces the current entry, a change of the step pushes a new one. Browsers keep `history.state` across a reload, so the Back key and a reload keep both. Alternative: ticks in the search parameters. Rejected, because 60 ids make an unreadable address.
3. **Closed gathering.** The route redirects to the overview with `redirect` in its loader when the gathering is cancelled or has ended, as `AGENTS.md` asks for guards.
4. **Cancelled gatherings among preselections.** They appear when they have at least one invitation and fall into the span, because their invitees are often the people of the replacement date. Intake made this reading.
5. **Invitations of a preselection.** The page loads them with `GET /api/gatherings/{id}/invitations` when the option is chosen. When that fails, it ticks nothing, keeps every tick and shows `error-unexpected` as an error alert in the region above the buttons.
6. **Failure and 422.** Any failure of sending, 422 included, keeps the step "Check" and its ticks and shows "The invitations were not sent. Try again."
7. **Placeholder of `SearchField`.** `SearchField` gets an optional prop `placeholder`, which defaults to `label`. Alternative: a second component. Rejected as duplication.
8. **Delay of 500 ms.** A hook `usePausedValue(value, pause)` in `client/src/hooks/` returns the value once it has not changed for `pause` milliseconds. The status region of the page uses it with 500. The member list keeps its own logic, because it delays only after a change of the search.
9. **After sending.** The page navigates to the overview with `invited: number` in `HistoryState`. `InvitationActions` shows `invitations-sent` from it as an `Alert` of the kind success with `data-arrival-focus` and drops its plain status paragraph.
10. **Component `command`.** Added with `pnpm dlx shadcn@latest add command`. It brings `cmdk`, MIT licensed, which the commit names.

None of these decisions is architecturally significant, because an operator or a running instance notices none of them. The server, the API, the data and the deployment stay as they are. This change drafts no decision record.

## arc42

- `docs/arc42/06-runtime-view.md`, section about inviting: the sequence starts with the organizer choosing members and checking them, and the client sends the chosen `memberIds` instead of inviting all members not invited yet.
- No other section changes. The building blocks, the concepts and the deployment stay as they are.

## Risks / Trade-offs

- [An organizer sends to the wrong people] → The step "Check" names every member and the count before sending, and a preselection never removes a tick.
- [History state is lost when the address is opened in a new tab] → The step "Check" without a tick shows the step "Choice", so nothing sends without a visible choice.
- [`cmdk` brings its own keyboard handling] → Tests cover arrow keys, Enter and Escape and the focus return to the button.
