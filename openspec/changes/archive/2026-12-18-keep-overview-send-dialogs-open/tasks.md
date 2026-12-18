## 1. Shared hook

- [x] 1.1 Add `client/src/hooks/useDialogSubmission.ts` that composes `useSubmission` with the open state and ignores a close through `onOpenChange` while `pending`, as design.md describes. Verify with `pnpm run lint` and `pnpm run build` in `client/`.

## 2. Dialogs

- [x] 2.1 Move `RemindLineUp.tsx` to the hook and keep its `sent` ref, `onCloseAutoFocus`, focus on "Back" and `aria-disabled` trigger. Verify that the tests under `describe('action "Remind line-up" of a project')` in `projects.integration.test.tsx` pass unchanged.
- [x] 2.2 Move `RemindPending.tsx` to the hook, give "Back" `disabled={pending}` and give the trigger `aria-disabled={pending}` with a cancelled click while `pending`, as `NotifyMembers.tsx` does. Verify with the tests of 3.1.
- [x] 2.3 Move `NotifyMembers.tsx` to the hook and give "Back" `disabled={pending}`. Verify with the tests of 3.2.

## 3. Tests

- [x] 3.1 In `overview.integration.test.tsx` under `describe('remind pending members')`, add one test per scenario of "Closing the dialog "Remind members?" during the send": Escape during the send, "Back" during the send with the disabled buttons and the `aria-disabled` trigger, click outside during the send, and a failed send after a close attempt. Hold the POST to `/api/gatherings/5/reminders` open as `heldReminder` in `projects.integration.test.tsx` does. Verify that each test fails against the current `RemindPending.tsx` and passes after 2.2.
- [x] 3.2 Under `describe('notify members')`, add one test per scenario of "Closing the dialog "Notify members?" during the send", holding the POST to `/api/gatherings/5/notifications` open. Verify that each test fails against the current `NotifyMembers.tsx` and passes after 2.3.

## 4. Documentation

- [x] 4.1 Add a row to the rule table of the section "User interface" in `docs/arc42/08-cross-cutting-concepts.md`: a dialog that sends a request uses the hook `useDialogSubmission`, which keeps it open until the request ends, because the outcome of a send always shows. Verify that `python3 dev/markdown_links.py` prints nothing.
