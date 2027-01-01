# Design

## Context

See the proposal for the motivation. `MailDialog` lays the dialog out as a flex column when it gets a `list`. `DialogContent` limits the height to the window and scrolls when its content does not fit. `AskedChoice` is the only list it gets. With more than two members the list has `min-h-32` and may shrink. With one or two it has `shrink-0`, so the dialog scrolls instead.

A row of `MemberRow` is at least 2.75 rem high, because its label has `min-h-11`.

A static copy of this layout, measured in Chromium at 320 × 568 px with two last names of 100 characters, showed the fault. The content of the dialog was 646 px high in 534 px of room. With a list that shrinks the dialog did not scroll and the list showed 209 px of its 321 px.

## Goals / Non-Goals

**Goals:**

- The list scrolls for any number of members. One or two members keep whole rows where text and buttons leave no room for the list, and from three members on the list is at least 8 rem high.

**Non-Goals:**

- Changes to `MailDialog`, `DialogContent`, `MemberRow` or other dialogs.
- Changes to the look of the rows or a mark that the list scrolls.

## Decisions

### A short list scrolls wherever it has room

The list may shrink for any number of members. From three members on its least height is 8 rem, as today, so that a long list never pushes the buttons far away.

The requirement lets the whole dialog scroll only where text and buttons leave no room for the list. So a list of one or two members scrolls also where a row is higher than the room. Its names wrap and are not cut, and scrolling shows them as a whole.

A ref callback on the list measures the room that the greatest height of the dialog leaves beside text and buttons. Below 2.75 rem, the height of a row with one line, the list cannot show a checkbox with its focus mark and the name beside it, so this counts as no room. The list then gets `flex-shrink: 0`, keeps the full height of its rows and the whole dialog scrolls, as today. Otherwise it shrinks and scrolls.

A `ResizeObserver` on the dialog and its other children repeats the measurement when the window, the size of the text, the question or the alert changes, as `ActionBar` and `TwoGroups` do. It leaves the list out, because the room does not depend on the list and a change of an observed element inside the callback raises an error event in the browser. The browser rounds the measured heights to whole pixels, so a list at its full height shrinks again only with 2 px to spare. That keeps it from flipping back and forth at the limit.

At 390 × 844 px with text at 200 %, title, question and buttons alone are higher than the dialog. A list that shrinks there shows 88 px of a row of 608 px, or one of two short names.

Alternatives considered:

- A least height of 2.75 rem per member needs no measurement, but a row with a long name or enlarged text is much higher, so the list shows only a part of a row.
- `min-h-32` for every number of members leaves empty room below one or two short names and still cuts a high row.
- Full height where the tallest row does not fit shows each name at once, but then the whole dialog scrolls although there is room for the list, which the requirement does not allow.
- Full height whenever the rows do not all fit means that a short list never scrolls, and the fault of the issue stays.
- A media query for the height of the window cannot tell how much room text and buttons take, because that depends on how their lines wrap.

### Focus and message stay in view when the room changes

With one or two members, each measurement of the room also keeps the place in view that the organizer works at. That covers a list that changes between scrolling and full height and a list that keeps its full height while a message appears. A focused checkbox in the list scrolls back into view if it left it, with room for its focus mark.

The message of a failed sending can take the last room of the list, or appear where the list already has none. Either way it would push the buttons out of view. While such a message is shown and the focus is outside the list, the dialog scrolls to its end, where message and buttons stand.

Without a message the dialog scrolls to its end only when a button has the focus of the keyboard (`:focus-visible`), because Enter would otherwise press a button that nobody sees. The dialog focuses "Back" when it opens. After a click or a tap that is no focus of the keyboard, so turning the phone does not move the question away from its reader.

### The test proves that the dialog itself does not scroll

The dialog puts the focus on "Back" when it opens, which scrolls a dialog that is too tall down to its buttons. A check that the buttons are in view then passes without the fix. The test therefore also checks that the dialog has no content to scroll and that its title is in view. It checks that the list does scroll, so that it cannot pass with names that are too short.

### Records and architecture documentation

The change affects no section of `docs/arc42/`. The height of one list is a detail of one component, and `projects` holds the behaviour. None of the three decisions needs a record. The first two concern the height and the scrolling of one dialog and change no architecture, and the third concerns a test.

## Risks / Trade-offs

- [In a low window the list can be lower than a row with a long name] → The name wraps and is not cut. The organizer scrolls the list to read it, and title and buttons stay in view.
- [Two long names with enlarged text make a dialog that scrolls far] → The names stay readable as a whole, and the dialog did the same before this change.
