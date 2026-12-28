# Proposal

## Why

A person who presses "Save" or "Try again" and then the skip link while the request runs loses their place. The focus is on the main area, but the end of the request moves it back to the pressed button or to the heading of the loaded part. A focus on any other control outside the form stays where it is.

## What Changes

- A focus that the skip link moved to the main area during a request stays there when the request ends. This holds after a failed request, after a failed retry and after a successful retry of a part.
- A main area that already had the focus when the person pressed the button does not count as moved. Safari can leave the focus there, because it does not focus a button on a click. The focus then moves as it does today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: "Limits of the focus after a failed request" and "Limits of the focus after a retry of a part" name the main area after a press on the skip link.

## Impact

- Client: `client/src/hooks/useFocusAfterSave.ts`, whose check `useRetry` and `LoadFailed` share, "Back to the form" in `GatheringForm.tsx`, and the integration tests of pages in the organizer area.
- Server, API, catalogs, dependencies and architecture documentation do not change.
