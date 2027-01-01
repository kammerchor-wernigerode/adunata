# Proposal

## Why

Where text and buttons leave no room for a list of one or two members, the whole dialog "Invite asked members again?" scrolls. In that state it can jump away from the checkbox that an organizer just pressed, hide the first lines of an error message and keep scrolling as a whole in a window that has room for a scrolling list.

## What Changes

- After a failed send the dialog scrolls to the message only when the message appears or when the list changes between scrolling and full height. Other changes of size leave the scroll position alone. A focused checkbox and a button with keyboard focus still stay in view.
- Where message and buttons together are higher than the dialog, it scrolls to the start of the message instead of its end.
- The room for the list is measured at one width, with or without a scroll bar.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: adds the scroll position after a failed send and the independence from the scroll bar for the dialog "Invite asked members again?", and limits the scenario "Failed sending" of its size to windows where message and buttons fit together.

## Impact

- `client/src/routes/_organizer/projects/-components/AskedChoice.tsx`
- End-to-end tests of the dialog in `client/e2e/`
- No change to the server, the API, texts, dependencies or other dialogs. The dialog with three or more members stays as it is.
