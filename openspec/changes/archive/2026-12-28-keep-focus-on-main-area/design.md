# Design

## Context

See [proposal.md](proposal.md) for the motivation. `focusRestsOn` in `client/src/hooks/useFocusAfterSave.ts` decides whether the end of a request may move the focus. It returns true when the focused element contains the target. That covers the body, the pressed button itself and the content of an open dialog. It also covers the main area, which holds every such button and heading.

- `useFocusAfterSave`, `returnFocus` in `useRetry.ts` and `focusHeading` in `LoadFailed.tsx` call the check.
- `SkipLink.tsx` makes the main area focusable on a press and removes the `tabindex` on its `blur`. So the main area gets the focus from nothing but the skip link, or from a click into it while it is still focusable.
- `useSubmission` runs through `useFocusAfterSave(pending)`, and `useRetry` runs through `useSubmission`. Every control in question therefore passes its busy state to `useFocusAfterSave`.

## Goals / Non-Goals

**Goals:**

- One fix in the shared hook that covers saves, other submissions and retries.

**Non-Goals:**

- The skip link itself, its look and the way it moves the focus.
- The focus after a route change or after a question closes.

## Decisions

### A focused main area counts as moved

`focusRestsOn` returns false when the focused element is the `main` element. Its other answers stay the same, so an open dialog and the body still count as a focus that never moved. The check recognizes the element by its tag, as `LoadFailed` and `focusArrival` do, because a hook does not import from `client/src/app/`.

### The start of a request takes the focus off the main area

When `busy` changes from false to true, `useFocusAfterSave` blurs the main area if it has the focus. The focus is then on the body, and the main area can only have it at the end if the person moved it there during the request. This covers the click in Safari. The `blur` handler of `SkipLink.tsx` removes the `tabindex` as it does after any other move, so "Main area after a press on the skip link" still holds.

Some presses move the focus without a request. The form of a response refuses a missing answer before it is busy, and "Back to the form" in the step "Check the change" is never busy. The function `press` of the hook, which every form calls at the press, therefore blurs the main area too, and "Back to the form" calls it. Without that, a click in Safari would leave the focus on the main area in both cases, where today it moves to the missing answer and to "Save". The blur at the start of a request stays, because `useSubmission` and the save from the step do not call `press`.

The alternative was to remember at the press whether the main area had the focus. Each form, `useSubmission` and the module state of `useRetry` would have to carry that value, also across a notice that mounts anew. It would also be wrong for a person who presses the skip link a second time during the request.

The blur must not run when the hook mounts with `busy` already true. The cancellation of a gathering passes `!gathering.cancelled` and is busy from the start, and a blur there would take the focus from a person who pressed the skip link while the page loaded.

### A refused field leaves the main area alone too

After a refusal with 422 the focus moves to the refused field through the same check. Today it already stays on a control outside the form to which the person moved it. The main area now follows the same rule. Moving the focus only in this case would need a second check and would take the person's place away again. The issue names only unexpected failures, so this is a decision of this change.

## Architecture documentation

No section of arc42 changes. The [user interface section](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface) of the cross-cutting concepts says that the focus returns to the pressed button unless the person has moved it elsewhere in the meantime. The code now does what that sentence says. No decision needs a record, because that section holds the subject and no existing record changes.

## Risks / Trade-offs

- [A retry of a whole page can replace the frame and its main area] → The focus is then lost with the old element, and it returns to "Try again" as it does today.
- [The tests run in jsdom and Chromium, not in Safari] → The tests press the button without moving the focus, which is the state a click in Safari leaves. The pull request names the check in Safari and with a screen reader as open.
