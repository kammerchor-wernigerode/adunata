# Design

## Context

See [proposal.md](proposal.md) for the motivation. This change touches only the client, the two catalogs and the documentation.

- Seven components run the withdraw period through the hook `useWithdrawPeriod` and the component `WithdrawButtons`: `DeleteMember.tsx`, `DeleteSection.tsx`, `DeleteProject.tsx`, `DeleteGathering.tsx`, `RemoveFromLineUp.tsx`, `AskedLineUp.tsx` and `TakeOffGathering.tsx`. `CancelGathering.tsx` asks inside the page and hides its trigger while it asks.
- The period locks its surroundings. `MemberForm.tsx`, `ProjectForm.tsx` and `SectionForm.tsx` receive `onCountdown`, and the overview of a gathering disables a `fieldset` through `deletingId`.
- The dialogs "Notify members?", "Remind members?" and "Remind the line-up?" use the shadcn component `dialog` and the hook `useDialogSubmission`, which keeps a dialog open while its request runs and resets the failure when the dialog closes.
- `client/src/components/ui/` has no `alert-dialog`, and `button.tsx` has no variant `destructive`. The colour `--destructive` exists in both schemes. The package `radix-ui` holds the alert dialog.
- `AskedLineUp.tsx` reads the member again after a failure, and the page of the member swaps it for `RemoveFromLineUp.tsx` once the member is in the line-up. `TakeOffGathering.tsx` renders nothing once a new load of the line-up no longer holds the member. `DeleteMember.tsx` hands a refusal to the form and treats status 404 as a failure.

## Goals / Non-Goals

**Goals:**

- One component asks for all eight actions, so the rules for focus, closing, the running request and a failure exist once.
- The hook, the component and the texts of the withdraw period leave the code together with the locks they need.

**Non-Goals:**

- No change of the server or of the API.
- No change of the dialogs "Notify members?", "Remind members?" and "Remind the line-up?". They keep the component `dialog` and close on a press outside. Only the look of the layer changes, which both kinds of dialog share.
- No answer to the points of #389.

## Decisions

### One shared component on the shadcn `alert-dialog`

A component `client/src/components/DestructiveQuestion.tsx` renders the trigger, the dialog and its two buttons. A caller gives it the label, the title, the description and the function that sends the request. An optional accessible name of the trigger keeps "Take off this gathering: {name}", which the requirement 'Button "Take off this gathering"' demands, so the key `taken-out-take-off-name` stays. The new file gets the look of `dialog.tsx`: an overlay of black at 50 % without blur, an edge instead of a shadow, text in the base size and footer buttons that wrap. The edge takes the colour of the edge of a control, because the surface of a dialog in the dark scheme reaches only 1.24:1 against the darkened page, while that edge reaches 5.8:1. The footer has no tint of its own, which left a rim of 4 px and looked like a second frame. The shadcn command line tool adds `alert-dialog.tsx`. The overlay of `dialog.tsx` gets the same 50 %, because the 10 % of before can hardly be seen in the dark scheme.

The alert dialog of Radix gives the role `alertdialog`, ignores a press outside and puts the focus on its cancel button when it opens. The component therefore needs no `onOpenAutoFocus`, which the dialog "Notify members?" needs. The installed source of Radix shows this behaviour. It is not checked in a browser yet. The integration test of task 1.4 and the end-to-end test of task 6.3 check it.

Finding 5 of #399 lets a press outside close the dialog. This design does not follow it, as the proposal says.

Alternative: the existing `dialog`, as "Notify members?" uses it. It closes on a press outside and has the role `dialog`, which does not tell a screen reader that an answer is needed. Alternative: one dialog per component. That repeats the rules eight times.

### The confirming button is a plain button

`AlertDialogAction` closes the dialog on the press. The question has to stay open while the request runs and after a failure. The confirming button is therefore a `Button` with the variant `destructive`, and "Back" is `AlertDialogCancel`. The hook `useDialogSubmission` supplies the open state, the pending state and the failure, as it does for the other dialogs. It ignores a close while the request runs and puts the focus on the confirming button after a failure. Both buttons are disabled while the request runs, so the question moves the focus to the dialog itself for that time. With the focus on the body, Tab would reach the page behind the dialog, because Radix hides that page only from assistive technology.

Alternative: `AlertDialogAction` with `preventDefault`. It works, but it hides that the button never closes the dialog by itself.

### The question keeps the text it opened with

The component stores the title and the description in state when it opens and shows that state until it closes. A caller that would render nothing because its data is gone keeps the component mounted while the question is open. `CancelGathering.tsx` already keeps its wording this way.

After a failure of "Stop asking" the page reads the member again, as today. When the member joined the line-up meanwhile, the question closes. The page then shows the view of a member of the line-up without an error and puts the focus on the main heading. The component `MemberLineUp.tsx` chooses between the two views, keeps the view that opened a question until the question closes and owns that focus, because the button that opened the question is gone by then. `TakeOffGathering.tsx` focuses the main heading the same way when its section is gone after "Back", and `InvitationActions.tsx` focuses "Cancelled" when the gathering was cancelled behind the question. All three use the hook `useFocusAfterQuestion`.

Alternative: a description that follows the data. The organizer would confirm a sentence that changed after they read it.

### Variant `destructive` of the button

`button.tsx` gets a variant `destructive` that fills the button with `--destructive`. Its label uses `--primary-foreground`. A calculation gives about 6.7:1 in the light and 5.1:1 in the dark scheme at rest. White would reach only about 3.4:1 in the dark scheme. These numbers are calculated and not measured.

The hover fill is an opaque token `--destructive-hover` in `client/src/index.css` for both schemes. A fill with an alpha value, as `hover:bg-primary/85` of the default variant, would reach only about 4.1:1 in the dark scheme, and the helper of `client/e2e/contrast.e2e.ts` drops the alpha value, so it would not see that. The contrast test gets the pairs of the label against `--destructive` and against `--destructive-hover` and decides.

Only the confirming button uses the variant. The buttons on the pages keep `outline`.

### The locks of the period go without a replacement

`onCountdown` in the three forms and `deletingId` on the overview of a gathering go. An open modal dialog keeps the focus and every press inside, so no other control can start a request while the question is open or its request runs.

### A refusal and status 404 of the deletion of a member

The function that sends the request answers with success, with failure or with the reason of a refusal. `DeleteMember.tsx` answers with that reason, so it shows inside the dialog and no longer in the alert of the form. After a refusal the focus goes to "Back", because a new try cannot succeed, and closing the question clears the reason. Status 404 runs the same path as status 204. The pages of a member and of a section keep the member and the section while the question is open. Otherwise a reload of the list without them sends the organizer to the list without the alert.

### Focus after a cancellation

The trigger "Cancel gathering" leaves the page with the cancellation, so the dialog cannot return the focus to it. The statement "Cancelled" in the head of the overview becomes focusable with `tabindex="-1"` and takes the focus.

### Texts

The catalogs lose these keys: `member-delete-undo`, `asked-stop-undo` and `line-up-member-remove-undo`, the keys that end in `-pending` and `-paused` and start with `member-delete`, `section-delete`, `project-delete`, `gathering-delete`, `line-up-member-remove`, `asked-stop` and `taken-out-take-off`, every key of these seven groups that ends in `-withdrawn`, the four keys `withdraw-pause`, `withdraw-resume`, `withdraw-paused` and `withdraw-resumed`, and `gathering-cancel-confirm`, `line-up-cancel-confirm` and `gathering-cancel-yes`. Other keys that end in `-pending`, such as `status-pending`, stay. They gain one title per action and the two descriptions of the cancellation. "Back" uses the existing key `overview-remind-back`. The confirming button uses the key of the button on the page.

### Documentation and decision records

- `docs/arc42/08-cross-cutting-concepts.md`, table of the rules of the client: the row about the colours for error, warning and success names the confirming button of a question before a destructive action. The row about a dialog that sends a request says that a question before a destructive action uses the alert dialog and does not close on a press outside.
- No other section of `docs/arc42/` changes.
- No decision needs a record. The rules of the client in section 8 hold the subject of each decision above, and no existing record changes.

## Risks / Trade-offs

- [A disabled confirming button loses the focus while the request runs] → the focus waits on the dialog and `useDialogSubmission` puts the focus on the confirming button after a failure. An integration test checks it for each action.
- [The focus returns to a trigger that is disabled or gone] → the deletion of a section with members that fail to load puts the focus on "Try again", and the cancellation puts it on "Cancelled".
- [The contrast of the variant `destructive` is only calculated] → the contrast test decides before any caller uses the variant.
- [Two kinds of dialog exist side by side] → the three dialogs that send mail lose nothing for good, so they keep the lighter kind. The row in section 8 names the difference.
- [A caller unmounts while its question is open] → the callers that read their data again keep the component mounted while it is open. Integration tests cover "Stop asking" and "Take off this gathering" with data that goes.
- [The change removes many tests at once] → each group of tasks replaces the tests of its action before the last group removes the hook.
