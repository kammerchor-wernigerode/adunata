## Context

`RemindPending.tsx` and `NotifyMembers.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` hold `open` in `useState` and run their request through `useSubmission` from `client/src/hooks/useSubmission.ts`. Their `onOpenChange` passes every change to `setOpen` and calls `reset`, whatever `pending` says, and their "Back" is a `DialogClose` that is never disabled. `RemindLineUp.tsx` in `client/src/routes/_organizer/projects/-components/` already ignores `next === false` while `pending` is set and gives "Back" `disabled={pending}`. In all three the success path calls `setOpen(false)` directly inside the action and then awaits the reload of the page, so `pending` stays true after the dialog closed. `NotifyMembers.tsx` and `RemindLineUp.tsx` give their trigger `aria-disabled={pending}` and cancel its click while `pending`. `RemindPending.tsx` does not. `useSubmission` has about 20 other callers without a dialog. No other dialog in `client/src` sets `onOpenChange`.

## Goals / Non-Goals

**Goals:**
- One shared hook that holds a dialog open while its send runs, used by the three dialogs.
- Tests for every scenario of the two new requirements in `overview.integration.test.tsx`.

**Non-Goals:**
- Changing `useSubmission` or any of its callers other than the three dialogs.
- A time limit for a request that never ends, the texts of the dialogs, the withdraw periods and the dialogs of a deletion, as the issue says.

## Decisions

### Decisions of the issue
Kept as the issue states them:
- While the send runs, Escape, "Back" and a click outside leave each of the two dialogs open. "Back" is disabled like the button that sends.
- A dialog closes by itself only after a successful send. After a failed send it stays open, shows the alert and closes again on Escape, "Back" and a click outside.
- The three dialogs share one way to hold a dialog open during its send, so that a new dialog gets the rule by using it.
- The requirements of both dialogs state the rule, with one scenario each for Escape, "Back", a click outside and a failed send after a close attempt.
- Tests cover each scenario for both dialogs.

### A hook `useDialogSubmission` that composes `useSubmission`
The issue leaves open whether the shared way is a hook, a component or a part of `useSubmission`. It becomes a hook in `client/src/hooks/useDialogSubmission.ts`. It calls `useSubmission`, holds `open` and returns `open`, `setOpen`, `onOpenChange`, `pending`, `failed` and `submit`. `onOpenChange` ignores `next === false` while `pending` is true and does not call `reset` then. Otherwise it sets `open` and calls `reset`, as the three dialogs do today. Escape, a click outside and `DialogClose` all reach the dialog through `onOpenChange`, so this one guard covers the three ways. The success path keeps calling `setOpen(false)` directly, which bypasses the guard and closes the dialog while `pending` still covers the reload. Each dialog still gives "Back" `disabled={pending}` itself, since the hook renders nothing.

Alternatives: a part of `useSubmission` would put dialog state into a hook that about 20 callers without a dialog use. A wrapper component around `Dialog` would have to pass through the trigger, `onOpenAutoFocus`, `onCloseAutoFocus` and the class names that differ between the three dialogs, which is more code than the guard it shares. Not architecturally significant, because only the client's dialogs behave differently and no operator or running instance notices it.

### "Remind the line-up?" keeps what is its own
`RemindLineUp.tsx` moves to the hook and keeps its ref `sent`, its `onCloseAutoFocus`, its focus on "Back" on opening and its `aria-disabled` trigger. It sets `sent` to false where it needs to, either in its own wrapper around `onOpenChange` or by relying on `onCloseAutoFocus`, which already resets it. Its tests in `projects.integration.test.tsx` stay unchanged and must pass. Not architecturally significant, for the same reason.

### The trigger "Remind 2 members" becomes `aria-disabled` during the send
`pending` of "Remind members?" stays true after a successful send until the overview has reloaded. Without a guard on its trigger an organizer could open the dialog again in that window, and the new rule would then hold it open with disabled buttons until the reload ends. The trigger therefore gets `aria-disabled={pending}` and cancels its click while `pending`, as "Notify 4 members" does, with the same muted classes that `NotifyMembers.tsx` and `RemindLineUp.tsx` use for an outline button. The requirement states it and the scenario "Back" during the send checks it. Not architecturally significant, for the same reason.

### Tests follow the held answer of the line-up reminder
The new tests in `overview.integration.test.tsx` hold the POST open the way `heldReminder` in `projects.integration.test.tsx` does, with a handler that returns a promise the test resolves, and click outside the way `clickOutsideDialog` does. Each scenario of the two requirements gets its own test, under `describe('remind pending members')` and `describe('notify members')`. Not architecturally significant, because it concerns tests only.

### Architecture documentation
`docs/arc42/08-cross-cutting-concepts.md`, section "User interface": the rule table gets a row that a dialog that sends a request uses the hook `useDialogSubmission`, which keeps it open until the request ends, with the reason that the outcome of a send always shows. No other section changes, because no building block, runtime flow or deployment changes.

No decision of this change is architecturally significant, so it drafts no decision record.

## Risks / Trade-offs

- [A request that never ends keeps the dialog open] → The issue puts a time limit out of scope. Reloading the page ends it.
- [The success path closes while `pending` is true] → It calls `setOpen(false)` and not `onOpenChange`, so the guard does not apply. The existing tests of the success path in both describes and in `projects.integration.test.tsx` catch a regression.
