# Design

## Context

See the proposal for the motivation. `MailDialog` lays the dialog out as a flex column when it gets a `list`. `DialogContent` limits the height to the window and scrolls when its content does not fit. `AskedChoice` is the only list it gets. With more than two members the list has `min-h-32` and may shrink. With one or two it has `shrink-0`, so the dialog scrolls instead.

A row of `MemberRow` is at least 2.75 rem high, because its label has `min-h-11`.

A static copy of this layout, measured in Chromium at 320 × 568 px with two last names of 100 characters, showed the fault. The content of the dialog was 646 px high in 534 px of room. With a list that shrinks the dialog did not scroll and the list showed 209 px of its 321 px.

## Goals / Non-Goals

**Goals:**

- The list scrolls for any number of members. One or two members keep whole rows where the tallest does not fit, and from three members on the list is at least 8 rem high.

**Non-Goals:**

- Changes to `MailDialog`, `DialogContent`, `MemberRow` or other dialogs.
- Changes to the look of the rows or a mark that the list scrolls.

## Decisions

### A short list scrolls only where its tallest row fits

The list may shrink for any number of members. From three members on its least height is 8 rem, as today, so that a long list never pushes the buttons far away.

The requirement lets the whole dialog scroll only where text and buttons leave no room for the list, and it does not allow a cut name. For one or two members both hold together when room that is lower than the tallest row counts as no room. A list that scrolls there would never show that name as a whole. The rule of the issue stays as it is, and a list with enough room for each row scrolls as the issue asks.

A ref callback on the list measures the room that the greatest height of the dialog leaves beside text and buttons. Where the tallest row does not fit, the list gets `flex-shrink: 0`, keeps the full height of its rows and the whole dialog scrolls, as today. Otherwise it shrinks and scrolls. A `ResizeObserver` on the dialog and its children repeats the measurement when the window, the size of the text, the question or the alert changes, as `ActionBar` and `TwoGroups` do. The browser rounds the measured heights to whole pixels, so a list at its full height shrinks again only with 2 px to spare. That keeps it from flipping back and forth at the limit.

At 390 × 844 px with text at 200 %, title, question and buttons alone are higher than the dialog. A list that shrinks there shows 88 px of a row of 608 px, or one of two short names.

### The dialog stays at its end when the list gets its full height

The message of a failed sending takes room from the list. When the tallest row no longer fits, the list grows to its full height and would push the message and the buttons out of view. The dialog then scrolls to its end, where message and buttons stand. It does not scroll while the focus is in the list, so that the focused checkbox stays where it is.

Alternatives considered:

- A least height of 2.75 rem per member needs no measurement, but a row with a long name or enlarged text is much higher, so the list shows only a part of a row.
- `min-h-32` for every number of members leaves empty room below one or two short names and still cuts a high row.
- A limit of 8 rem for one or two members still cuts a row that is higher than that.
- Full height whenever the rows do not all fit never cuts a row, but then a short list never scrolls and the fault of the issue stays.
- A media query for the height of the window cannot tell how much room text and buttons take, because that depends on how their lines wrap.

### The test proves that the dialog itself does not scroll

The dialog puts the focus on "Back" when it opens, which scrolls a dialog that is too tall down to its buttons. A check that the buttons are in view then passes without the fix. The test therefore also checks that the dialog has no content to scroll and that its title is in view. It checks that the list does scroll, so that it cannot pass with names that are too short.

### Records and architecture documentation

The change affects no section of `docs/arc42/`. The height of one list is a detail of one component, and `projects` holds the behaviour. Neither decision needs a record, because the first changes no architecture and the second concerns a test.

## Risks / Trade-offs

- [Names that make a row higher than the room, such as 100 wide letters on a small screen, let the whole dialog scroll] → The name stays readable as a whole, and "Back" has the focus and is in view.
- [Two long names with enlarged text make a dialog that scrolls far] → The names stay readable as a whole, and the dialog did the same before this change.
