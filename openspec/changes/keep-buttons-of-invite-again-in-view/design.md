# Design

## Context

See the proposal for the motivation. `MailDialog` lays the dialog out as a flex column when it gets a `list`. `DialogContent` limits the height to the window and scrolls when its content does not fit. `AskedChoice` is the only list it gets. With more than two members the list has `min-h-32` and may shrink. With one or two it has `shrink-0`, so the dialog scrolls instead.

A row of `MemberRow` is at least 2.75 rem high, because its label has `min-h-11`.

A static copy of this layout, measured in Chromium at 320 × 568 px with two last names of 100 characters, showed the fault. The content of the dialog was 646 px high in 534 px of room. With a list that shrinks the dialog did not scroll and the list showed 209 px of its 321 px.

## Goals / Non-Goals

**Goals:**

- One rule for the height of the list that holds for any number of members.

**Non-Goals:**

- Changes to `MailDialog`, `DialogContent`, `MemberRow` or other dialogs.
- Changes to the look of the rows or a mark that the list scrolls.

## Decisions

### A short list scrolls only where at least 8 rem are left for it

The list may shrink for any number of members. From three members on its least height is 8 rem, as today, so that a long list never pushes the buttons far away.

A list of one or two members has no least height in CSS. A ref callback on the list measures the room that the greatest height of the dialog leaves beside text and buttons. Below 8 rem the list gets `flex-shrink: 0`, keeps the full height of its rows and the whole dialog scrolls, as today. With 8 rem or more it shrinks and scrolls. A `ResizeObserver` on the dialog and its children repeats the measurement when the window, the size of the text, the question or the alert changes, as `ActionBar` and `TwoGroups` do. The room does not depend on the current height of the list, so the result cannot flip back and forth.

At 390 × 844 px with text at 200 %, title, question and buttons alone are higher than the dialog. A list that shrinks there shows 88 px of a row of 608 px, or one of two short names.

Alternatives considered:

- A least height of 2.75 rem per member needs no measurement, but a row with a long name or enlarged text is much higher, so the list shows only a part of a row.
- `min-h-32` for every number of members leaves empty room below one or two short names and still cuts a high row.
- A media query for the height of the window cannot tell how much room text and buttons take, because that depends on how their lines wrap.

### The test proves that the dialog itself does not scroll

The dialog puts the focus on "Back" when it opens, which scrolls a dialog that is too tall down to its buttons. A check that the buttons are in view then passes without the fix. The test therefore also checks that the dialog has no content to scroll and that its title is in view. It checks that the list does scroll, so that it cannot pass with names that are too short.

### Records and architecture documentation

The change affects no section of `docs/arc42/`. The height of one list is a detail of one component, and `projects` holds the behaviour. Neither decision needs a record, because the first changes no architecture and the second concerns a test.

## Risks / Trade-offs

- [Two long names with enlarged text make a dialog that scrolls far] → The names stay readable as a whole, and the dialog did the same before this change.
