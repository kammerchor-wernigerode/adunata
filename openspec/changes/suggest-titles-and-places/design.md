# Design

## Context

`GET /api/gatherings` returns every gathering with title and places, and the gathering list already reads it through `useListGatherings`. The form reads only projects, the gathering and its counts.

`PlacesField.tsx` commits typed text on comma, Enter, blur and save. A blur that a pointer causes commits after the pointer is released. `placeEntries.ts` holds the rules for entries. The title is a plain `Input` registered with the form.

The delta of `user-interface` builds on the texts of two changes that are merged but not archived. The archive takes `handle-each-error-class` first, then `step-between-gatherings` and then this change.

## Goals / Non-Goals

**Goals:**
- Title and places share one list and one set of keys.
- Every way to enter a place still passes `commit` in `placeEntries.ts`.

**Non-Goals:**
- No new read and no field of the API.
- No search without regard to accents and no list of titles or places to manage.

## Decisions

### Answers of the author
The list opens with the first letter, shows at most 5 suggestions, lets the match decide before the frequency and leaves out chosen places. The author settled these four points in the comments of the issue.

### Suggestions from the existing list of gatherings
The form calls `useListGatherings` and reads it with `availableData`, as `NeighbourLinks.tsx` does. The loaders of the two routes stay unchanged and `LastState` does not get this query, because the form is complete without it. A read of its own for distinct titles and places was rejected, because the list already holds both and is usually in the cache.

The form becomes an observer of that list, so the awaited `invalidateQueries` for it in `settle()` would now hold each save until the list has loaded again. The form invalidates it without waiting. When the first request for the list still runs, it does so once that request has its answer. TanStack Query would otherwise reuse the request that left before the save, and its answer would count as fresh without the saved gathering. Cancelling the request was rejected, because the loader of a page that the organizer has gone to in the meantime may wait for the same request.

### Search with four classes of matches
A value fits when it holds the characters of the trimmed typed text in their order. It then belongs to one of four classes: it starts with the text, a later word starts with it, a word holds it inside or other characters stand between the typed ones. A word starts at each character that follows no letter and no digit, so "Aula" in "Halle (Aula)" starts one. Values of one class are equally close, so the frequency decides between them. Both sides are lowercased first.

`defaultFilter` of `cmdk`, which `Preselection.tsx` uses, was rejected. It also accepts doubled and swapped letters, and its score depends on the end of the value and on the character before a word, so a rare value would stand above a frequent one that matches as closely. A search for connected characters, as in the list of time zones, was rejected, because the issue asks for a fuzzy search.

A file `suggestions.ts` beside the form holds this as functions without React: one counts the values of all gatherings except the edited one and one returns the at most 5 values for a typed text. Values that differ only in case are one value, because the field of the places treats them as the same place and two spellings are what the issue wants to avoid. The most frequent spelling stands for them, the one with the upper case first when two are equally frequent, because "köln" is more likely a slip than "Köln". The alphabet is the one of the shown language, as in the list of time zones. The edited gathering is left out, because its form would otherwise offer the typo that the organizer is correcting.

### Popover with a listbox of its own
A shared component beside the form shows the list in the shadcn `Popover`, with `PopoverAnchor` around the title or the box of the places. The focus stays in the input, so opening and closing the popover move no focus. The list is a `role="listbox"` with `role="option"` entries, and the input gets `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`. The popover itself does not announce a dialog. The entries take the look of the entries in `TimeZoneList.tsx`, also under forced colours. The listbox takes its name from the label of the field, so no catalog text is new.

The `Command` of shadcn was rejected for the list. It marks the first entry on its own, so Enter would replace a new value by a suggestion. It swallows Enter without a mark, which saves the form in the title, and takes Home and End from the text cursor. It also overwrites the ids that the input has to name. The `combobox` of shadcn was rejected, because it brings Base UI as a second library of primitives beside Radix.

### Only the arrow keys mark
Enter ends a place and saves the form today. A mark that appears on its own or under a resting pointer would change what Enter does without the organizer noticing. The entry under the pointer gets a hover surface and no mark. Keys during the composition of a character go to the input method, as today. A held Enter repeats its key, and the repeats do nothing in both fields. Otherwise the Enter that chose a suggestion would go on to save the form.

### Choosing without losing the focus
A press on a suggestion prevents the default of `mousedown`, so the input keeps the focus and `PlacesField` does not commit the typed part first. Choosing a place sets the typed text to the suggestion and commits it with `commitTyped`, which keeps position, announcement and duplicates in one place. Choosing a title takes the same way into the form as typing one, so a title that was refused before is checked again.

### No stored place with a comma
`commit` splits text at commas and the server refuses such a place, so it is left out of the suggestions.

### Architecture documentation and records
Section 8 of `docs/arc42/`, "State of a source of data", says that secondary data belong to an area or only give a link its target. It gains the third kind, data that only give a field its suggestions, with no failure shown. No decision needs a record, because section 8 holds this subject and the other decisions concern only one form, which the specs hold.

## Risks / Trade-offs

- [The list of gatherings grows with the years] → The form reads what the gathering list reads. The values are counted once per answer and not per key.
- [The input changes its role from textbox to combobox] → Tests that look for `textbox` with the names of both fields need the new role.
- [The keyboard of a phone covers part of the window] → The list has at most 5 entries and scrolls. The popover places itself by the window and may lie partly under the keyboard.
