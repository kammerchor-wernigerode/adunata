## Why

The dialog "Remind the line-up?" closes while the send still runs, and the send goes on. A send that fails after the close shows nothing, so the organizer cannot tell whether anyone was reminded. "Back" reads as a way to stop a send that replaces links and queues mail, neither of which can be undone. The architecture documentation also describes the links and the mails of a project in places that the reminder of a project made wrong.

## What Changes

- While the send runs, the dialog "Remind the line-up?" stays open. Escape, "Back" and a click outside do nothing, and "Back" is disabled like "Send reminders". The disabled buttons are the only sign of the running send.
- A failed send stays visible in the dialog with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", as today. Then "Back" works again.
- A close by the organizer is possible only while no send runs and always returns the focus to "Remind line-up". After a successful send the dialog closes and the notice takes the focus, as today.
- Tests cover the three ways to close during the send, the `aria-disabled` button "Remind line-up" during the send and a failed send after a close attempt. The test of a send that ended behind a closed dialog goes. The test of the equal counts gets a mocked answer that a wrong derivation in the client cannot match.
- `docs/arc42/08-cross-cutting-concepts.md`, section "Personal links", and `docs/arc42/06-runtime-view.md`, section "Inviting members to a project", describe the reminder of a project correctly.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the requirements "Dialog "Remind the line-up?"" and "Closing the dialog "Remind the line-up?" during the send" keep the dialog open during the send.

## Impact

- `client/src/routes/_organizer/projects/-components/RemindLineUp.tsx`
- `client/src/routes/_organizer/projects/projects.integration.test.tsx`
- `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/06-runtime-view.md`
- Server, routes, links, mails and texts stay as they are.
