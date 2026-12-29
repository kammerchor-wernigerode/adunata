# Proposal

## Why

"Cancel", in German "Abbrechen", on the form that changes a gathering opens the gathering list. The organizer came from the page of that gathering and has to find it in the list again. No requirement says where this button leads, so the wrong target went unnoticed.

## What Changes

- "Cancel" on the form that changes a stored gathering opens the page of that gathering. The target is the same when someone opens the address of the form directly.
- "Cancel" on the form of a new gathering keeps its targets. These are the project it was opened from, otherwise the gathering list.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: a new requirement says where "Cancel" leads on the form that changes a stored gathering.

## Impact

- `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx`: the target of the button "Cancel".
- `client/src/routes/_organizer/gatherings/gatherings.integration.test.tsx`: one regression test.
- The server, the API, the texts and the dependencies stay as they are.
