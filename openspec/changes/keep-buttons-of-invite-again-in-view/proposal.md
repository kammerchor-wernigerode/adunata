# Proposal

## Why

The dialog "Invite asked members again?" keeps a list of one or two members at its full height. When both names wrap over several lines on a small screen, the whole dialog scrolls and an organizer cannot see title, list and buttons together, although a scrolling list would fit. That breaks the requirement "Size of the dialog "Invite asked members again?"", whose scenarios do not cover few members with long names.

## What Changes

- The list of members shrinks and scrolls inside the dialog for any number of members.
- A short list still takes only the height that its rows need.
- Where text and buttons leave no room for the list, a list of one or two members keeps its full height and the whole dialog scrolls, as today.
- When the room for such a list changes, a focused checkbox or button stays in view, and a failed sending keeps its message and the buttons in view.
- The requirement gets scenarios for two members with long names, for a short list, for enlarged text, for a low window, for a window without room for the list, for lost room with and without a focused button and for a failed sending.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: The requirement "Size of the dialog "Invite asked members again?"" names any number of members, the height of a short list with and without room and the focused checkbox or button, and gets nine scenarios.

## Impact

- `client/src/routes/_organizer/projects/-components/AskedChoice.tsx`, the list in the dialog.
- `client/e2e/invite-again.e2e.ts`, the end-to-end tests of the dialog.
- No change of server, API, texts or dependencies.
