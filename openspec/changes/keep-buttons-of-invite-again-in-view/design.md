# Design

## Context

See the proposal for the motivation. `MailDialog` lays the dialog out as a flex column when it gets a `list`. `DialogContent` limits the height to the window and scrolls when its content does not fit. `AskedChoice` is the only list it gets. With more than two members the list has `min-h-32` and may shrink. With one or two it has `shrink-0`, so the dialog scrolls instead.

A row of `MemberRow` is at least 2.75 rem high, because its label has `min-h-11`.

A static copy of this layout, measured in Chromium at 320 × 568 px with two last names of 100 characters, showed the fault. The content of the dialog was 646 px high in 534 px of room. With the decision below the dialog did not scroll and the list showed 209 px of its 321 px.

## Goals / Non-Goals

**Goals:**

- One rule for the height of the list that holds for any number of members.

**Non-Goals:**

- Changes to `MailDialog`, `DialogContent`, `MemberRow` or other dialogs.
- Changes to the look of the rows or a mark that the list scrolls.

## Decisions

### The least height of the list follows the number of members

The list may always shrink. Its least height is the smaller of 8 rem and 2.75 rem per member, for example `min(8rem, ${members.length * 2.75}rem)` as an inline `minHeight`, as `TallyBar` sets a computed size. The distinction `scrolls` and the class `shrink-0` go.

Each row is at least 2.75 rem high, so this least height never adds room below a short list. From three members on it is 8 rem, as today. One row of 2.75 rem holds a checkbox with the scroll padding of the list, so a focused checkbox and its mark stay visible as a whole. Below the least height the whole dialog scrolls, which the requirement allows.

Alternatives considered:

- `min-h-32` for every number of members is one class, but it leaves empty room below one or two short names.
- No least height lets the list shrink to nothing where text and buttons fill the window, and the members could no longer be reached.

### The test proves that the dialog itself does not scroll

The dialog puts the focus on "Back" when it opens, which scrolls a dialog that is too tall down to its buttons. A check that the buttons are in view then passes without the fix. The test therefore also checks that the dialog has no content to scroll and that its title is in view. It checks that the list does scroll, so that it cannot pass with names that are too short.

### Records and architecture documentation

The change affects no section of `docs/arc42/`. The height of one list is a detail of one component, and `projects` holds the behaviour. Neither decision needs a record, because the first changes no architecture and the second concerns a test.

## Risks / Trade-offs

- [The least height repeats the height of a row from `MemberRow`] → A row that becomes lower would leave a little room below a short list. The test of the short list catches it.
