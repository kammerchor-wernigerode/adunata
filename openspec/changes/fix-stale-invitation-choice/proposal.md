# Proposal

## Why

The step "Choice" of an invitation can show rows, notices and ticks that do not belong to the current selection. In one case a reload ticks a member again whom the organizer had removed, and the organizer may invite that member by mistake.

## What Changes

- The view "Selected" lists only members who still have a check box and shows "Nobody is selected yet." when none is left.
- The sentence about an applied preselection, the alert about a failed preselection and the alert after "Continue" without a tick disappear when the history moves to another entry that shows the step "Choice".
- A preselection that is still loading when the history moves to another entry is dropped.
- A reload keeps every change of the choice, also when the browser refuses to write to the session storage. In that case the page keeps the choice in the state of the history entry.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: The empty list, the reload and the writes to the browser history of the step "Choice" change, and its notices gain a requirement. The selection for a project takes these rules over from `invitations`, so `projects` needs no delta.

## Impact

- Client: `ChoiceStep.tsx`, `useChoice.ts` and `storedChoices.ts` in `client/src/components/invite/` and the description of `invite` in `client/src/router.ts`. The pages for a gathering and for a project share them and take the step from `useChoice.ts`.
- Documentation: the rule about unsaved input in `docs/arc42/08-cross-cutting-concepts.md`.
- No change to the server, the API, the texts or the dependencies.
