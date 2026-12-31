# Proposal

## Why

The dialog "Invite asked members again?" keeps a list of one or two members at its full height. When both names wrap over several lines on a small screen, the whole dialog scrolls and an organizer cannot see title, list and buttons together, although a scrolling list would fit. That breaks the requirement "Size of the dialog "Invite asked members again?"", whose scenarios do not cover few members with long names.

## What Changes

- The list of members shrinks and scrolls inside the dialog for any number of members.
- A short list still takes only the height that its rows need.
- The requirement gets one scenario for two members with long names and one for a short list.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: The requirement "Size of the dialog "Invite asked members again?"" names any number of members and the height of a short list, and gets the two scenarios.

## Impact

- `client/src/routes/_organizer/projects/-components/AskedChoice.tsx`, the list in the dialog.
- `client/e2e/invite-again.e2e.ts`, the end-to-end tests of the dialog.
- No change of server, API, texts or dependencies.
