# Design

## Context

See the proposal for the motivation. `GatheringForm` serves both the new and the stored gathering. Its button "Cancel" reads only `returnTo`, the project the form was opened from, and otherwise opens `/gatherings`. The route `/gatherings/$gatheringId/edit` passes the prop `gathering` and no project, so "Cancel" there always opens the list.

## Goals / Non-Goals

**Goals:**

- One fixed target for "Cancel" on the form of a stored gathering.

**Non-Goals:**

- A question before entered values are discarded.
- "Cancel" on every other page.
- Another target for "Cancel" on the form of a new gathering. "Cancel in the form of a gathering from a project" of the capability `projects` stays as it is.

## Decisions

### The page of the gathering is the target

When the prop `gathering` is set, "Cancel" navigates to `/gatherings/$gatheringId` with the id of that gathering. This check comes before the one for `returnTo`. The page is the level above in the breadcrumbs and the only page that links to the form. "Save" already navigates there with the same route, and "Cancel" on the form of an existing project works the same way.

The alternative is a step back in the history of the browser. It leads out of Adunata or nowhere when someone opens the address of the form directly.

This needs no decision record, because it is behavior of one page that the requirement in the capability `gatherings` holds, and it changes no existing record.

### One regression test covers both scenarios

The test opens `/gatherings/1/edit` directly, changes the title and presses "Cancel". It expects `/gatherings/1` and no request that changes data. The button does not read the history, so a second test that starts on the page of the gathering would prove nothing more. Tests are no architecture and need no record.

### Architecture documentation

No section of `docs/arc42/` changes. The building blocks, the routes and the concept of the breadcrumbs stay as they are, and no section names the target of "Cancel".

## Risks / Trade-offs

None. "Cancel" cannot be pressed while a save runs, because the form disables its controls during a save and is hidden while the step that checks the change is shown.
