# Proposal

## Why

Seven actions start a period of ten seconds in which the same button withdraws them. The period needs a bar, a pause button, a countdown and announcements, and about 40 requirements in six capabilities describe its edge cases. An eighth action, "Cancel gathering", in German "Treffen absagen", asks in the page itself. Each of the eight actions loses something that the page cannot bring back, so one question without a time limit fits all of them and needs far fewer states. Issue #399 holds the findings.

## What Changes

- A press on the button of each of the eight actions sends no request and opens a modal dialog with the role `alertdialog`. The eight actions are: delete a member, delete a section, delete a project, delete a gathering, remove a member from the line-up, stop asking a member, take a member off a gathering and cancel a gathering.
- The title of the dialog is a question that names the person or the thing, such as "Delete Anna Bergmann?", in German "Anna Bergmann löschen?". Its description is the sentence of consequence that the page shows for the action.
- The dialog has the button "Back", in German "Zurück", which has the focus when the dialog opens, and a confirming button with the label of the button that opened it. Escape and "Back" close the dialog and send nothing. A press outside the dialog does not close it. Here the change departs from finding 5 of #399, which lets a press outside close the dialog, because a stray press must not dismiss a question about a loss and because the alert dialog pattern ignores such a press.
- The backdrop of every dialog that locks the page darkens the page behind it with black at 50 % in place of 10 %, which can hardly be seen in the dark colour scheme. Every dialog gets the stronger edge of a control and loses the tint of its footer.
- The confirming button carries the error colour. The button on the page that opens the dialog keeps the variant `outline`.
- While the request runs, the dialog stays open with both buttons disabled. After an unexpected failure it stays open, shows the failure and puts the focus on the confirming button.
- **BREAKING** The withdraw period goes away for all seven actions, with its withdraw button, pause button, bar, countdown, warnings and announcements. The lock of the overview of a gathering during a deletion goes away with it.
- **BREAKING** "Cancel gathering" no longer asks in the page. Its question is split into the title "Cancel {title}?", in German "{title} absagen?", and a description that says who is informed by mail. After the cancellation the focus moves to the statement "Cancelled", in German "Abgesagt".
- A refused deletion of a member shows its reason inside the dialog. The deletion of a member that the server answers with status 404 counts as done, as it does for a section, a project and a gathering.
- The requirement that keeps an alert colour off every button loses that ban. A control whose meaning needs an alert colour gets it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: the requirements of the withdraw period go, requirements for the question before a destructive action come, and "Places of an alert colour" and "Primary colour" allow the error colour on the confirming button.
- `member-roster`: the deletion of a member asks in a dialog, shows a refusal inside it and counts status 404 as done.
- `ensemble-sections`: the deletion of a section asks in a dialog, and the hint about unsaved ticks moves into its description.
- `projects`: the deletion of a project, "Remove from the line-up" and "Stop asking" ask in a dialog.
- `gatherings`: the deletion and the cancellation of a gathering ask in a dialog, and the lock of the overview during a deletion goes.
- `responses`: "Take off this gathering" asks in a dialog, and the second wording of the question before a cancellation becomes the description of the dialog.

## Impact

- Client: `useWithdrawPeriod`, `WithdrawButtons` and their tests go. `DeleteMember.tsx`, `DeleteSection.tsx`, `DeleteProject.tsx`, `DeleteGathering.tsx`, `RemoveFromLineUp.tsx`, `AskedLineUp.tsx`, `TakeOffGathering.tsx` and `CancelGathering.tsx` open the dialog. A new shadcn component `alert-dialog` and a variant `destructive` of the button come.
- Catalogs: the texts of the period go in `server/locales/en.ftl` and `server/locales/de.ftl`, and the titles and the two descriptions of the cancellation come.
- Pages of a member and of a section: they keep the member and the section while the question is open, so the alert about the deletion never gets lost.
- Tests: `client/e2e/withdraw.e2e.ts`, the part of `client/e2e/line-up.e2e.ts` that uses the pause button, `client/e2e/contrast.e2e.ts` and the integration tests of the eight components.
- Server and API: no change.
- Dependencies: none. The package `radix-ui`, which the client already uses, holds the alert dialog.
- Out of scope: a way to bring a deletion back, the pages "Line-up" of a project and "Line-up at this gathering" with their own "Save", the dialogs "Notify members?", "Remind members?" and "Remind the line-up?", and the points of #389.
