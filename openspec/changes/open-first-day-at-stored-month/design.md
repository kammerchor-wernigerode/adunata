# Design

## Context

`DatePicker` opens its calendar with `defaultMonth={selected ?? first}`, so an empty first day opens at today, its first selectable day. The calendar mounts each time its popover opens, so it reads `defaultMonth` anew on each opening.

`startNext` in `GatheringForm.tsx` receives the stored gathering, empties both days with `form.reset` and keeps the gathering in the state `saved` for the line that names it. `saveOrRefuse` and `focusFirstRefused` clear `saved` at the next save or refusal.

## Goals / Non-Goals

**Goals:**

- The month survives a refused save, so the organizer does not page again while the first day is still empty.

**Non-Goals:**

- No month for the native day field, because it takes none while it is empty.
- No memory beyond the open form. A form opened anew and a reload start at the first selectable day.
- No change to the calendars of the last day and of the last day to answer.

## Decisions

### No day is chosen after the save

The issue decides this. A day that is filled in is easily saved by mistake, so only the month of the calendar changes.

### The date picker takes an optional day whose month it opens at

`DatePicker` gains one optional property with an ISO day. The calendar opens at the chosen day, else at the month of this day, else at the first selectable day. The form passes it only for the first day. The branch for a coarse pointer ignores it.

Raising `firstDay` instead would also move the month, but it would disable valid days before it.

### The form keeps the stored first day in a state of its own

`startNext` stores `dayOf(stored.start)` in a new state, and nothing clears it. Each further save replaces it. Reading the month from `saved` would need no new state, but a refused save clears `saved` and the calendar would fall back to the current month while the first day is still empty.

`startNext` also runs when an organizer left the form during a save and comes back. The form then shows the same empty days, so the calendar opens at the stored month there too. This needs no code of its own.

### No section of arc42 and no decision record

The month at which a calendar opens is behavior of one form, which `openspec/specs/gatherings/spec.md` holds. No section of `docs/arc42/` changes. None of the decisions above concerns the architecture or changes an existing record, so none needs a record.

## Risks / Trade-offs

- [An organizer whose next gathering lies in an earlier month pages back] → The days from today on stay enabled, and gatherings of a season are usually entered in order.
