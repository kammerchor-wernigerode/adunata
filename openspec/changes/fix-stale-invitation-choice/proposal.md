# Proposal

## Why

The step "Choice" of an invitation can show rows, notices and ticks that do not belong to the current selection. In one case a reload ticks a member again whom the organizer had removed, and the organizer may invite that member by mistake.

## What Changes

- The view "Selected" lists only members who still have a check box and shows "Nobody is selected yet." when none is left.
- The sentence about an applied preselection, the alert about a failed preselection and the alert after "Continue" without a tick disappear when the history moves to another entry that shows the step "Choice".
- A preselection that is still loading when the history moves to another entry is dropped.
- While the history moves from one invitation to another page, for example to the invitation to another gathering or project, the page still shown offers neither step until the other page has loaded. So "Send" never invites the members chosen for another invitation.
- A reload keeps the changes of the choice, also when the browser refuses to write to the session storage. In that case the page keeps the choice in the state of the history entry and writes there at most 50 changes within 30 seconds. A change beyond that survives a reload only once the page has written a later change or "Continue" has led to the step "Check".
- Without session storage, a reload after a send to a project that could not replace the entries of its steps, for example because it ended on another page, may show the old ticks there. The rows of the members just invited then say "invited again", and the step "Check" counts them as asked already.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: The empty list, the reload and the writes to the browser history of the step "Choice" change, and its notices and the move to another page gain a requirement each. The selection for a project takes these rules over from `invitations`.
- `projects`: The entries of a sent invitation and going back after a send gain the exception for a reload without session storage.

## Impact

- Client: `ChoiceStep.tsx`, `useChoice.ts` and `storedChoices.ts` in `client/src/components/invite/` and the description of `invite` in `client/src/router.ts`. The pages for a gathering and for a project share them, take the step from `useChoice.ts` and mount anew for each gathering or project.
- Documentation: the rule about unsaved input in `docs/arc42/08-cross-cutting-concepts.md` and the data in the browser in `docs/operating/personal-data.md`.
- No change to the server, the API, the texts or the dependencies.
