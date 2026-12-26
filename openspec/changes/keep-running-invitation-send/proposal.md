# Proposal

## Why

An organizer who jumps through the browser history while an invitation is being sent can press "Send" a second time, and for a project the same members then get a second mail. The page also shows the heading of the step "Choice" while the next page loads after the step "Check", which looks as if the send had been reset.

## What Changes

- A send that still runs stays known to the invitation page after a jump to another page and back. "Send {count} invitations" stays disabled in the step "Check" of that gathering or project until the send has ended, and no second request goes out.
- A send that fails shows its alert in the step "Check" with the same ticks, also when the organizer was on another page when the server answered or changed the ticks while the send ran.
- After a successful send to a gathering, its members count as invited at once, before the list of invitations has loaded again.
- The step "Check" stays on display with its heading, its list and its alert while the next page loads, also after a successful send. Its buttons are disabled during that time, so nobody can send or go on from a page that is being left.
- A change of the ticks drops the alert about a failed send on the page of a gathering too, as it does on the page of a project today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: A running or failed send gains requirements of its own, and the requirement about the steps while the history moves to another page now keeps the step "Check" on display. The selection for a project takes these rules over from `invitations`.

## Impact

- Client: both invitation pages, `client/src/components/invite/useChoice.ts` and a new module for the running sends in `client/src/components/invite/`.
- Tests: `client/src/components/invite/jumps.integration.test.tsx` and the integration tests of both pages.
- Documentation: the concepts of the user interface in `docs/arc42/08-cross-cutting-concepts.md`.
- No change to the server, the API, the texts or the dependencies.
