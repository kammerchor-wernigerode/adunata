# Design

## Context

See [proposal.md](proposal.md) for the motivation. `Overview.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` keeps the chosen grouping in a state that starts at `section`, and shows `status` in its place while no section exists. The shown and the stored value then differ, and only a report of the select can bring them together.

`SelectField.tsx` in `client/src/components/` renders a native select on a coarse pointer and the select of Radix otherwise. Neither reports a pick of the value it already has. Radix compares the picked value with `value` and calls `onValueChange` only when they differ, but it closes the list either way. A native select fires no `change` event.

## Goals / Non-Goals

**Goals:**

- The overview learns of a pick of the shown option wherever the control can tell.

**Non-Goals:**

- A replacement for the native select, or a guess from its focus and blur events. They look the same for a pick and for a dismissed list.
- The behaviour of the other selects of the client. They share the open state that `SelectField` holds, but pass no callback, so nothing changes for the people who use them.

## Decisions

### The select reports a pick of the shown option on request

`SelectField` gets one optional callback for a pick of the option already shown, and only the overview passes it. The overview then stores the grouping it shows. The start value of the state and the fallback to `status` stay as they are.

Calling `onChange` for such a pick was the alternative. It would reach the forms of members and settings, where a change without a new value can clear the message of a refused field, and the language select, whose behaviour the issue does not question.

### A pick is an event on the shown option that closes the list

The item of the shown option notes a release of the pointer, a click or a key on it, and `onOpenChange` reports the pick when the list closes and that note is set. The list clears the note when the same event bubbles up to it, so the note never outlasts its event. `SelectField` holds the open state itself, because Radix then calls `onOpenChange` within the event of the pick. When Radix holds the state, it calls `onOpenChange` only after the next render.

Reporting from the events of the item alone was the alternative. It would repeat rules that Radix keeps: it ignores the release of the press that opened the list and a Space typed while searching, and it picks by touch on the click and not on the release. The closing list proves that Radix accepted the pick, and it reports each pick once. A note that stays until the list opens again was the second alternative. A Space typed while searching or a touch that picks nothing would then turn a later press outside the list into a choice. Reporting every close was the third alternative, but then Escape and a press outside the list would count as a choice.

### The native select stays an exception

The requirement names it, because the device gives the page no signal. An organizer there who picks "Nothing" and then "Status" makes a choice that holds.

## Architecture documentation

No section of `docs/arc42/` changes. The user interface section of the [cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface) already says when a select is native, and that stays true. No decision needs a record, because that section holds the subject of selects and no existing record changes.

## Risks / Trade-offs

- [An organizer on a phone who picks the shown "Status" still gets groups by section once a section appears] → The requirement says so, and one more pick of "Status" then holds.
- [The report relies on Radix closing the list in the same event as the pick] → The regression tests cover mouse and keyboard and fail when an update changes that.
