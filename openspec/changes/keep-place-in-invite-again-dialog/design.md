# Design

## Context

See the proposal for the motivation. In `AskedChoice.tsx` the ref callback `keepRowsWithoutRoom` runs `fit` on mount and on each report of a `ResizeObserver` on the dialog and its children except the list. `fit` measures the room with `roomForList`, sets `flex-shrink` of the list and always calls `keepInView`. That function scrolls to the end of the dialog whenever the alert holds a message or a button has keyboard focus, unless an element of the list has the focus.

The faults follow from the code and have not been reproduced in a browser. The tests reproduce them first.

## Goals / Non-Goals

**Goals:**

- Keep the fix inside `AskedChoice.tsx`, in the existing ref callback.

**Non-Goals:**

- Changes to `MailDialog`, `DialogContent`, other dialogs or the dialog with three or more members.
- A scroll position that is restored when the organizer reopens the dialog.

## Decisions

### Scroll to the message on an event, not on each size change

`fit` already knows whether the list changed between scrolling and full height. The ref callback also remembers whether the alert held a message at the last run, so it knows when one appears. A new attempt empties the alert first, so a second failure counts as a new message. The first rule that applies decides:

1. An element of the list has the focus: scroll it into view with `block: 'nearest'`, as today.
2. The message has just appeared: scroll to the message.
3. A button has keyboard focus (`:focus-visible`): scroll to the end, as today.
4. The list has just changed between scrolling and full height while a message is shown: scroll to the message.
5. Otherwise leave the scroll position alone.

Rule 2 stands before rule 3, because an organizer who sends with Enter keeps the keyboard focus on "Invite again" and would otherwise miss the first lines of a high message. Rule 3 stands before rule 4, because the current requirement keeps a button with keyboard focus in view when the room changes.

Alternative considered: remember whether the organizer has scrolled. That needs a listener that tells their scrolling from that of the code, and the two events make it unnecessary.

### Scroll to the start of the message and let the browser clamp

`scrollIntoView({ block: 'start' })` on the alert covers both cases without a measurement. Where message and buttons fit together, the browser cannot scroll further than the end of the dialog, so both are in view as today. Where they do not fit, the message starts at the top of the dialog.

Alternative considered: compare the heights and choose between start and end. It gives the same result with more code.

### Reserve the width of the scroll bar

The ref callback sets `scrollbar-gutter: stable` on the dialog before the first measurement and removes it in its cleanup. The text then wraps the same way with and without a scroll bar. It runs only for one or two members, so no other dialog changes. Where scroll bars lie over the content, nothing changes. Where they take up width, the dialog keeps a strip of that width free at its right edge.

Alternatives considered:

- Hide the overflow during each measurement. That keeps the full width, but the changed height can move the scroll position, which then has to be restored.
- A class on `DialogContent` or `MailDialog`. That changes other dialogs or adds a property for one caller.

### Records and architecture documentation

No section of `docs/arc42/` changes, because the scrolling of one dialog is a detail of one component and `projects` holds the behaviour. None of the decisions needs a record, because none concerns the architecture or changes an existing record.

## Risks / Trade-offs

- [The list loses its room because the question wraps after a tick was cleared, and the dialog scrolls to the message] → This is the one change where message and buttons would otherwise leave the view unnoticed, and the issue keeps it.
- [The limit for the list has a tolerance of 2 px against flipping, so within these 2 px the result can still depend on the state before] → The tests stay clear of the limit.
- [Chromium focuses a pressed checkbox, so a plain click does not show the first fault] → The test prevents the focus on `mousedown`, which is what Safari does.
