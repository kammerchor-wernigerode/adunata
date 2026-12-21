## Why

A button that starts a request disables itself until the answer arrives, and the browser then moves the focus to the body of the page. When the request fails, the focus stays there, so a person who uses the keyboard or a screen reader has to find the button again. Only the five forms and the step "Check the change" return the focus today.

## What Changes

- After a request that fails unexpectedly, the focus returns to the button the person pressed. This holds for every control under `client/src` that disables its pressed button during a request, except the buttons of a withdraw period.
- A control that already moves the focus to a notice, a title or a refused field after a failure keeps that rule. After a success each control keeps the focus rule it has.
- In an open dialog the focus never leaves the dialog, and a failed send leaves the focus on the pressed button.
- The forms and the other controls share one way to return the focus, so a new control gets the rule by using it.
- The capability `user-interface` states the rule once for every control.
- The alert region of the section "Line-up" of an asked member keeps to the reading width, as the one of a member in the line-up does.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: a new requirement for the focus after a failed request in every control, and a scenario for the width of the alert regions in the section "Line-up" of a member.

## Impact

- `client/src/hooks/useSubmission.ts`, `client/src/hooks/useDialogSubmission.ts` and `client/src/hooks/useFocusAfterSave.ts`.
- Every component that uses `useSubmission` or `useDialogSubmission`, the step `JoinCheckStep.tsx` and the five forms that use `useFocusAfterSave`.
- `AskedLineUp.tsx` gets `max-w-reading` on its alert region.
- Integration tests of each affected page.
- `docs/arc42/08-cross-cutting-concepts.md`, section "User interface".
- No server, API, data or mail changes.
