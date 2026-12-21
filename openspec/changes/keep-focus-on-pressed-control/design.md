## Context

See proposal.md for the problem. Two hooks run requests today:

- `useFocusAfterSave` serves the five forms, which use `isSubmitting` of react-hook-form. A form calls `press(id)` with the id of its pressed button and `focusPressed()` or `focus(id)` after the answer. Once `busy` turns false, the hook focuses the target, but only while the focus is free, meaning it lies on the body or inside the same form.
- `useSubmission` and `useDialogSubmission` drive every other control. They track `pending` and `failed` and move no focus.

`JoinCheckStep.tsx` returns the focus to its save button with an effect of its own. The step "Check" of the invite pages, both line-up pages, the sign-in, the controls of a gathering and of a member, the three mail dialogs, `LoadFailed.tsx`, `RouteError.tsx` and the account menu return nothing.

The controls that use `useSubmission` and set `disabled` on the pressed button during the request:

|Control|File|
|-|-|
|"Send {count} invitations" and "Back to the choice"|`client/src/components/invite/CheckStep.tsx`, used by both invite pages|
|"Save" and "Clear" of the line-up|`routes/_organizer/projects/$projectId/line-up/index.tsx`, `routes/_organizer/gatherings/$gatheringId/line-up/index.tsx`|
|"Send sign-in link", "Sign in"|`routes/sign-in/-components/RequestSignIn.tsx`, `ConfirmSignIn.tsx`|
|"Save and add to the project"|`routes/_organizer/gatherings/-components/JoinCheckStep.tsx`, state in `GatheringForm.tsx`|
|"Cancel gathering" in the question|`routes/_organizer/gatherings/$gatheringId/-components/CancelGathering.tsx`|
|"Resend" next to a failed mail|`.../$gatheringId/-components/MailNotice.tsx`|
|"Take back {name}"|`.../$gatheringId/-components/TakenOutList.tsx`|
|"Resend" and "Revoke link"|`.../$gatheringId/invitations/$invitationId/index.tsx`|
|"Add to the line-up"|`routes/_organizer/projects/$projectId/members/$memberId/-components/AskedLineUp.tsx`|
|"Invite again", "Resend", "Revoke link"|`.../$memberId/-components/ProjectLinkSection.tsx`|
|"Notify", "Send reminders" in a dialog|`.../$gatheringId/-components/NotifyMembers.tsx`, `RemindPending.tsx`, `routes/_organizer/projects/-components/RemindLineUp.tsx`|
|"Try again"|`client/src/components/LoadFailed.tsx`, `client/src/components/RouteError.tsx`|
|"Sign out"|`client/src/components/AccountMenu.tsx`|

`DeleteGathering.tsx`, `DeleteMember.tsx`, `DeleteProject.tsx`, `DeleteSection.tsx`, `RemoveFromLineUp.tsx`, `TakeOffGathering.tsx` and the stop of `AskedLineUp.tsx` disable only the buttons of a withdraw period through `WithdrawButtons.tsx`.

## Goals / Non-Goals

**Goals:**
- One hook returns the focus after a failed request, for the forms and for every control above.
- A control that uses `useSubmission` gets the rule by naming its pressed button, with no focus code of its own.

**Non-Goals:**
- The buttons of a withdraw period, including the delete sections and `RemoveFromLineUp.tsx`. The issue puts them out of scope, and "Withdraw and focus during the period" already rules their focus.
- The texts of the alerts and a time limit for a request that never ends.
- Any change to the focus after a success.

## Decisions

### Keep `disabled` and return the focus after the answer
Decides the first open question of the issue. A pressed button keeps `disabled` while its request runs. Once the request has failed, the shared hook gives it the focus back.
- Why: `disabled` blocks a second press, a click and Enter in a form without extra code. The trigger of `NotifyMembers.tsx` shows the cost of `aria-disabled`. It needs a click guard and its own classes for the look of a disabled button, in every control. With `aria-disabled` the submit button of `RequestSignIn.tsx` would also still submit its form on Enter.
- Alternative: `aria-disabled` in place of `disabled`, so the focus never leaves. Rejected for the cost above in about 20 controls.
- Significance: not architecturally significant, because neither an operator nor the running instance notices how the client keeps a button from a second press.

### `useFocusAfterSave` is the one way, and `useSubmission` uses it
Decides the second open question. `useSubmission` calls `useFocusAfterSave` with `pending` as `busy`. Its `submit` takes the id of the pressed button as a second argument and passes it to `returnTo` after a failed request. `useDialogSubmission` passes the id through. The forms keep calling `useFocusAfterSave` as they do. `JoinCheckStep.tsx` drops its own effect, and `GatheringForm.tsx` calls `focus` with the id of "Save and add to the project" after a failed save from the step, because the step has no pressed id of the form. `RequestSignIn.tsx` always passes the id of "Send sign-in link". After a submit with Enter the focus stays in the mail field, because `returnTo` takes the focus only from the body or from a container of the button.
- Why: the hook already has the rule, the check that the focus is free and the fallback to the pressed button. A control on `useSubmission` then needs only an id from `useId` on its button.
- Ids rather than element refs: `useFocusAfterSave` looks up by id. An id still finds the button after the list of `TakenOutList.tsx` or the page of `RouteError.tsx` renders it anew.
- A call without an id keeps today's behaviour. Each control in the table above passes one.
- Alternative: a focus part of its own inside `useSubmission`. Rejected, because the forms would then keep a second way.
- Significance: not architecturally significant, because the choice of hook is internal to the client.

### When the focus is free
`focusRestsOn` in `useFocusAfterSave` allows the focus when nothing has it or when the element that has it contains the pressed button. This covers the body and the content of a dialog, where the focus trap of the dialog parks the focus while the button is disabled. So the focus never leaves an open dialog, and a control the person moved to during the request keeps the focus. The forms, through `focus` and `focusPressed`, also allow the focus when the same form contains the element that has it. `returnTo`, which `useSubmission` calls, does not, so a person who clicks into the mail field of the sign-in while its request runs keeps the focus there.
- Significance: not architecturally significant, because it is a detail of the client.

### Controls whose request reports no failure
`LoadFailed.tsx` and `RouteError.tsx` return `true` from their action today. `LoadFailed.tsx` returns `false` when a result of `retry` failed to load again, so each `retry` returns its query results, and its type accepts only query results or `false` for a query it skipped. `RouteError.tsx` returns `false` while the router still holds a match with an error. A failed retry can tear down the notice that owns the request and mount a new one. `router.invalidate` turns the failed match pending, and the router may mount the error component several times before the load fails again. `refetch` of a query without data turns it pending too, so `LoadFailed.tsx` unmounts while a retry after a thrown error runs. Both therefore run their retry through the hook `useRetry`. A state of its module marks a retry that runs. Each instance that mounts while it runs focuses its "Try again" when `focusRestsOn` allows it. When the retry fails and no instance is mounted, the state waits for the next instance that mounts, which focuses and clears it. A retry that loads clears it. An instance that stays mounted gets the focus through the id it passes to `submit`. Neither shows the `failed` state of `useSubmission`, so their texts stay as they are.

### Menu item
"Sign out" closes the menu when pressed. `AccountMenu.tsx` passes the id of the trigger of the menu as the pressed button, so the focus lands on the trigger after a failure.

### Line-up of an asked member
The region with `role="alert"` in `AskedLineUp.tsx` gets `max-w-reading`, as in `RemoveFromLineUp.tsx`. After the request it reads the member again and keeps "Add to the line-up" disabled meanwhile, so the focus of `useSubmission` would find the button disabled. `AskedLineUp.tsx` calls `useFocusAfterSave` itself with `busy` covering the request and the read, and focuses the button once the outcome is no success.

## arc42

- `docs/arc42/08-cross-cutting-concepts.md`, section "User interface": the rule about `useFocusAfterSave` covers every control that disables its pressed button during a request, not only a save, and names `useSubmission` as the way the other controls use it.

No decision of this change is architecturally significant, so it drafts no record.

## Risks / Trade-offs

- [A control forgets to pass its id] → Each control in the table gets an integration test that fails without the id.
- [A remount loses the pressed id] → The pressed id lives in a ref of the component that owns the request, so a remount drops it. `RouteError.tsx` is the default error component of the router and may mount anew after `router.invalidate`, and `LoadFailed.tsx` unmounts while a query without data loads again. The scenario "Retry after a failed load" catches that. Both focus "Try again" on mount through `useRetry`, as the section "Controls whose request reports no failure" says.
- [The focus trap of a dialog parks the focus somewhere else than its content] → The test of each dialog asserts the focus on the send button and fails then.
