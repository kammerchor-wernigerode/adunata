# Proposal

## Why

An organizer who corrects several gatherings opens the page of each one from a list, chooses "Edit gathering" there and ends on that page again after "Cancel" or "Save". The way back to the list is a detour for every gathering.

## What Changes

- Each row of a gathering that is neither cancelled nor ended offers an icon link that opens its form, in the gathering list by date and by project and on the page of a project.
- "Cancel" and "Save" in that form return to the view whose row opened it. The view names the saved gathering in a notice. The gathering list gains this notice.
- A form opened from the page of the gathering or through its address keeps its targets.
- Changing a gathering inside the list is out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: rows offer an edit action, "Cancel" and "Save" in the form of a stored gathering return to the view that opened it, and the gathering list shows a notice after a save.
- `projects`: the rules for "Save" and "Cancel" of a form opened from a project hold for a new gathering, the notice on the page of a project also covers a changed gathering, and the step "Check the change" can return to the gathering list.

## Impact

Only the client changes: the rows in `client/src/participation/GatheringList.tsx`, the gathering list, the page of a project and the form of a gathering with its route. API, database, texts of the catalog and dependencies stay as they are.
