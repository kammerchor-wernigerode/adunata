# Design

## Context

See proposal.md for the motivation. The affected places in the client are:

- `routes/_organizer/gatherings/index.tsx` with `ByDate`, `ByProject` and `GatheringSection`, which renders `gatherings-none`
- `routes/_organizer/settings/sections/index.tsx`, the only titled card today, and `-components/MembersField.tsx`
- `OverviewContent` and `InvitationActions` below `routes/_organizer/gatherings/$gatheringId/-components/`
- both pages `line-up/index.tsx`, below a gathering and below a project, `participation/invite/ChoiceStep.tsx` and `routes/_organizer/members/index.tsx`
- `routes/_public/project/index.tsx`

Six lists render the same block of a sentence and an outline button. Three of them build the sentence for members from `members-empty-search`, `members-empty-filter` and `members-empty-both`, partly in copies of one function. Three keys hold labels of the button: `overview-reset`, `section-members-reset` and `invite-reset-search`.

## Goals / Non-Goals

**Goals:**

- One component per form that several pages share, so that a new page cannot drift.

**Non-Goals:**

- A tour or sample data for a new ensemble.
- The state of an area that still loads or that failed.
- The member list without members and "No active members yet." on the invite pages, which stay as they are apart from the muted colour.

## Decisions

### Card from the shadcn component `empty`

`pnpm exec shadcn add empty` adds `components/ui/empty.tsx`. The copy is aligned left, has no dashed edge and no part for an icon, and its title is an `h2`. It stands inside the shared `Section`, which brings edge, colour and padding of the cards. The list of sections and the gathering list use it. A card built by hand would repeat what shadcn offers.

The section "Nobody invited yet" and its variant in a project stay in `Section` without `empty`. They also hold notices, the list "Taken out" and "Cancel gathering", and their heading takes the focus. They already stand in place of the responses, because `OverviewContent` renders nothing for an open gathering without invitations. Only their sentences become muted.

### One component for a list without a match

A component in `client/src/components/` takes the sentence and the handler and renders the muted sentence and the outline button with the shared label. All six lists use it. The sentence breaks long terms and the button wraps at enlarged text. One function in `client/src/roster/` picks the sentence for members and replaces the copies. The overview keeps its own sentences, which speak of "Nobody".

### One label, because every list has filters or views

The label follows the controls of the list and not the cause. Every list with a search has filters or views today, also the step "Choice" with "All" and "Selected" and both line-up editors. So one key holds "Reset search and filters", and the three old keys go. `user-interface` also states "Reset search" for a list with only a search. No such list exists, so the catalogs hold no key for it until one does. An unused key would be dead text.

The button does what it says. In the step "Choice" and in the line-up editors it also chooses the view "All" and keeps every tick.

### Focus after a reset

The choices with ticks keep the search field as the target, as the specs already require. The overview uses the line with the number of invitations, as the issue asks, and `filterFromStaffing` already focuses that line in the same way. The list of members uses its line with the range, which already takes the focus after a turn of the page. In both cases the state is applied before the focus moves, so that a screen reader reads the new number. The reset writes to the stores that keep search and filters for a return, so it clears the kept state too.

### Closed gathering without invitations

`OverviewContent` returns the sentence `gatherings-cancelled-invitees` with the count 0 for a cancelled or ended gathering without a row. The sentence stands alone on the page, without a heading, because the issue names it as the whole content of the responses. The focus after a retry then falls back to the main heading, as `LoadFailed` does for a missing heading.

`InvitationActions` renders nothing when the gathering is closed, the overview has answered without a row, no notice stands and the question before the cancellation is not open. While the overview loads or after it failed, the section stays as today. A closed gathering with invitations keeps its section, because the issue asks only for the case without them.

### Gathering list

The page decides about the card, because it also decides about the button in its head. The card needs an answer with no upcoming gathering, no past gathering and no project. `GatheringSection` gets the sentence for its empty state, and the callers leave out the sections of the past. While the list loads or after it failed, both buttons stay in the head.

### Page behind a link to a project

The sentence shows only without any gathering, as the issue says. With only past gatherings the page already shows the folded list.

### Line-up of a gathering without a member

The page "Line-up at this gathering" can open with an empty line-up. A sentence about a filter would be wrong there, so it shows "Nobody is in the line-up yet." without a button.

### Architecture documentation

- Section 8, "User interface", gets one row: an empty state has one form per kind, shared components hold the forms, and it appears only after the answer. The capability `user-interface` holds the forms.
- No other section changes. The building block view already describes `components` and `roster`.

No decision needs a record of its own. The forms of empty states belong to the concept "User interface" in section 8, and copying a shadcn component follows ADR 0008.

## Risks / Trade-offs

- [A past section that disappears surprises an organizer who looks for it] → It returns with the first past gathering, and an empty heading says nothing more.
- [While the overview of a closed gathering without invitations loads slowly, the section "Invitations" shows and then goes] → The page waits up to 1 second for the overview, so this happens only on a slow answer.
