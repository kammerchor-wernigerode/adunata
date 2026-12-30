# Tasks

## 1. Question dialog and texts

- [x] 1.1 Give `client/src/components/QuestionDialog.tsx` a property for the variant of the confirming button, with the destructive one as the default. Verify that the existing tests of `DestructiveQuestion` and of the settings pass unchanged.
- [x] 1.2 In `server/locales/en.ftl` and `server/locales/de.ftl` replace `invitation-resend` and `overview-resend-name` with labels and accessible names for the invitation and the cancellation, add the label of the reminder and the titles and descriptions of the questions with the texts of the specs, and remove `project-link-resend-hint`. Verify that `git grep -nE "invitation-resend|overview-resend-name|project-link-resend-hint" -- client server` prints nothing once group 2 is done.

## 2. Five buttons that ask

- [x] 2.1 Let the button in a row of the overview (`MailNotice.tsx`) open the question, with the failure inside it and the notice of success with the focus after it. Verify in `overview.integration.test.tsx` that no request goes out before the confirmation or after "Back", that the text names the old link only while it works and never for a cancellation, that a failure stays in the question when the row loses its button and that the main heading then gets the focus.
- [x] 2.2 Let "Send invitation" on the page of one invitation open the question. Verify in `invitation.integration.test.tsx` that no request goes out before the confirmation, and the text for a working link, a revoked link and an invitation that is not notified.
- [x] 2.3 Let "Invite again" and "Send reminder" in `ProjectLinkSection.tsx` open their questions, with the name of the project handed in by the page, and remove the sentence before the buttons. Verify in `member.integration.test.tsx` that no request goes out before the confirmation, the text with and without a working link, that "No invitation went out, …" and "No reminder went out, …" stay in the question after the member was read again, and that the notice of success has the focus.
- [x] 2.4 Let `ProjectLinkSection.tsx` offer "Send invitation" with its question to a member who is not notified, and remove `project-link-notify-hint`. Verify in `member.integration.test.tsx` that no request goes out before the confirmation, the text with and without a working link, that "No invitation went out, …" and a lost answer stay in the question while the member is read again, and that the page offers "Send reminder" after the success.
- [x] 2.5 Close the question of a row before the overview has loaded again. Verify in `overview.integration.test.tsx` that the notice has the focus while the load is held, that the button has it when the load reports the new mail as failed, and that the notice keeps it when the load moves the row to another group.
- [x] 2.6 Update the remaining tests that press "Resend", including the ones for the focus and for the spinners of two actions, to the scenarios of `user-interface`. Verify that `git grep -nE "Resend|Neu senden" -- client/src client/e2e server/locales` finds no label of a button and that the client integration tests pass.

## 3. Existing questions

- [x] 3.1 Let the question before a cancellation name `cancellationMails` with the text `gathering-delete-mails`, use `line-up-cancel-consequence` only while the overview has not loaded, loads again or failed in its last load, and remove `mailNotCertain` and `gathering-cancel-consequence`. Verify in `invitation-actions.integration.test.tsx` the texts for several members, one member, nobody, an overview that has not loaded, one that loads again and one whose reload failed.
- [x] 3.2 Extend the texts of the step "Check" for a project, of the dialogs "Remind members?", "Remind the line-up?" and "Notify the line-up?" and of the dialog about a changed gathering in both catalogs. Verify with the updated tests that quote them, in `client/src` and in `client/e2e/change-mail.e2e.ts`.

- [x] 3.3 Let the dialog "Notify the line-up?" of a project name the mail, and the end of the old link when a recipient has a working one. Verify both texts in `projects.integration.test.tsx`.

## 4. Look and documentation

- [x] 4.1 Extend `client/e2e/destructive-question.e2e.ts` or a neighbour with one question before a mail. Verify that its confirming button has the primary colour and that a name of 100 characters wraps at 320 px without a horizontal scrollbar.
- [x] 4.2 Update the two places in `docs/arc42/08-cross-cutting-concepts.md` that `design.md` names. Verify that `python3 dev/markdown_links.py` prints nothing.
