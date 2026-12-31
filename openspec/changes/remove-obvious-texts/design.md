# Design

## Context

See `proposal.md` for the motivation and the specs for the behavior. These facts of the code shape the approach:

- Most of the texts are also the accessible description of a control. The control names the element of the text in `aria-describedby`, some together with the element of an error.
- `CheckboxWithHint.tsx` in `client/src/routes/_organizer/gatherings/-components/` requires a hint. Both checkboxes for the marks and "Start or end in another time zone" in `TimeZoneChoice.tsx` use it. The last one keeps its hint.
- `GatheringForm.tsx` builds the sentence below the deadline from `gathering-deadline-ahead` for 1 day and from `gathering-deadline-sentence` otherwise. The page of a gathering uses `gathering-deadline-ahead` too.
- The response page builds the key of a closed gathering from its kind, so a search for `invitation-closed-ended` finds no use in the code.

## Goals / Non-Goals

**Goals:**

- No `aria-describedby` names an element that is gone, and no catalog holds a text that nothing uses.

**Non-Goals:**

- Other hints, such as those of the places, of the other time zone and of the settings.
- The messages of a refused save, such as "The deadline for responses has passed, so you can only decline." They answer an action.
- The sentences for a begun, cancelled or taken out gathering.

## Decisions

### Decisions of the issue

These are settled and the specs carry them: all texts of the table go without a replacement, also for screen readers. The deadline keeps its legend and its question. The staffing block keeps its boxes, their groups of five and its legend. "Active" and "Organizer" still appear only when an organizer edits a member. The list of members of a section keeps its legend, its search and its status line. The page of a gathering keeps "Last day to answer" with its day. Empty states and their calls to action stay.

### A description only while there is one

A control whose only description was the removed text gets no `aria-describedby`. While it has an error, the attribute names the error alone. The number of the deadline keeps its question as description, and the button "Sign in" keeps the heading "Confirm sign-in".

### One checkbox component with an optional hint

`CheckboxWithHint` takes the hint as optional and becomes `LabelledCheckbox`, because its old name would be wrong for two of its three uses. Without a hint it renders neither the description nor the attribute. A second component for a checkbox without a hint was rejected, because it would repeat box and label.

### The key of the sentence stays

`gathering-deadline-sentence` keeps its key, loses its variable and holds the new sentence. The form shows it as before while it has a first day and a number from which it can compute the last day to answer, now only above 1 day. `gathering-deadline-ahead` stays for the page of a gathering.

### Two requirements get a new name

"Hint of the active flag" and "Sentence about the last day to answer in the form" would name what no longer exists. They become "Active and organizer in the form of a member" and "Sentence about late declines in the form". No other requirement refers to the old names.

### Documentation and records

No section of `docs/arc42/` changes, because none names these texts. No decision here concerns the architecture, so none needs a record.

## Risks / Trade-offs

- [In English both checkboxes for the marks have the name "Not fixed yet", and without the hints a screen reader tells them apart only by their place.] → Accepted, because the issue rules out a hidden description. Each stands directly after the fields it belongs to, and the German names differ.
- [Tests find these two checkboxes by their description.] → They find them by their order in the form instead.
- [The skeleton of the staffing block keeps the height of the old line and the page moves once it has loaded.] → The line goes from the skeleton too.
