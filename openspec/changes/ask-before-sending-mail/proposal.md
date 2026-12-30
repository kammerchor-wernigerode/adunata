# Proposal

## Why

Five buttons send a mail to a member as soon as an organizer presses them. The mail cannot be taken back, and in most cases the old link of the member stops working at the same moment. No requirement says that such an action asks first, so the next one can miss the question again.

## What Changes

- Each of the five buttons opens a question and sends nothing before the organizer confirms. The question names the member and the mail, and says that the old link stops working when there is one.
- The four mails behind "Resend" get a label each. The label also fits a member who never got a mail.

|Place|Label today|New label|New label in German|
|-|-|-|-|
|Row of the overview and page of one invitation, sends the invitation|"Resend"|"Send invitation"|"Einladung senden"|
|Row of the overview of a cancelled gathering, sends the cancellation|"Resend"|"Send cancellation"|"Absage senden"|
|Page of a member of the line-up who is not notified, sends the invitation to the project|"Resend"|"Send invitation"|"Einladung senden"|
|Page of a member of the line-up, sends the reminder of the project|"Resend"|"Send reminder"|"Erinnerung senden"|
|Page of an asked member|"Invite again"|unchanged|"Erneut einladen"|

- The sentences "Resend sends the invitation to the project." and "Resend sends the reminder of the project." go, because the labels say it.
- `user-interface` gains the rule that every action of an organizer that sends a mail to somebody else asks first, what the question says, and which kinds of actions may ask at all.
- Existing questions gain what they leave out:
  - The question before cancelling a gathering names the number of members who get the mail.
  - The step "Check" for a project says that the old link of an asked member stops working.
  - The dialog about a changed gathering says that the mail can replace a link.
  - The dialogs to remind and to notify say that they send a mail.
  - The dialog "Notify the line-up?" of a project says that an old link stops working when a recipient has one.

A period in which a sent mail can be withdrawn is out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: rules for questions before a mail and for the actions that may ask. Scenarios that press "Resend" follow the question and the new labels.
- `responses`: questions and labels of the two buttons of a gathering, texts of the dialogs to remind and to notify. The texts of the question before a cancellation move to `gatherings`.
- `projects`: questions of "Invite again", "Send invitation" and "Send reminder" for one member, the step "Check" and the dialogs "Remind the line-up?" and "Notify the line-up?".
- `gatherings`: number of members in the question before a cancellation.
- `gathering-changes`: sentence about the link in the dialog about the change mail.
- `invitations`: label of the button that resends an invitation.

## Impact

- Client: `QuestionDialog.tsx`, `MailNotice.tsx`, the page of one invitation, `ProjectLinkSection.tsx`, `MailLineUp.tsx`, `ProjectLineUp.tsx`, `CancelGathering.tsx`, `InvitationActions.tsx` and `ChangeMailQuestion.tsx`, with their tests.
- Texts in `server/locales/en.ftl` and `server/locales/de.ftl`.
- `docs/arc42/08-cross-cutting-concepts.md`.
- No change to the API, the server code, the database or a dependency.
