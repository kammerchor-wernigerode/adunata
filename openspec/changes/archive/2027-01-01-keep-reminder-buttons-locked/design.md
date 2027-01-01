# Design

## Context

`useSubmission` keeps the state of an action in the store `client/src/hooks/actionStore.ts`. Without a key it uses the `useId` of the mounted component and forgets the action when the component leaves the page. `useDialogSubmission` accepts an optional key, and `ProjectAsked.tsx` already passes `projects/${projectId}/invite-again`. `MailLineUp.tsx` and `RemindPending.tsx` pass none. `ProjectLineUp.tsx` renders `MailLineUp` twice, once to notify and once to remind.

## Goals / Non-Goals

**Goals:**

- Both reminders use the mechanism that "Invite again" uses.

**Non-Goals:**

- A key for the notification of the line-up, the notification on the page of a gathering or the send from the shortlist.
- A lock that survives a reload or holds in another tab.
- A refusal of a second reminder by the server.

## Decisions

- **A key per project and per gathering.** `RemindPending` passes `gatherings/${gathering.id}/remind`. `MailLineUp` gets an optional prop for the key and hands it to `useDialogSubmission`, and `ProjectLineUp` sets it to `projects/${projectId}/remind` for the reminder only. A key inside `MailLineUp` would be shared by the notification and the reminder, so one would lock the other. A required prop would also change the notification, which is out of scope.
- **The page opened again shows no result.** The notice of success and the error belong to the page that sent the reminders, as with "Invite again". After a return the button only becomes free, and opening the dialog drops an old error, which `useDialogSubmission` already does. A result that follows the organizer would need state of its own.
- **The requirement of the gathering lives in `responses`.** That capability already holds "Closing the dialog "Remind members?" during the send". `invitations` describes what the server does with a reminder.

No section of `docs/arc42/` changes. Section 8, `docs/arc42/08-cross-cutting-concepts.md`, already names the shared store as the home of the state of an action and `useDialogSubmission` as the hook of these dialogs. No decision needs a record, because section 8 holds the subject and no existing record changes.

## Risks / Trade-offs

- [An organizer who comes back sees no error when the send fails] → The button is free again and the organizer can send once more. "Invite again" behaves the same.
