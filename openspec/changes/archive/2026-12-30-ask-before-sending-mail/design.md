# Design

## Context

See `proposal.md` for the motivation. `MailNotice.tsx`, the page of one invitation and `ProjectLinkSection.tsx` call the sending request straight from the press. `QuestionDialog.tsx` already holds a question with "Back", one confirming button, the lock during the request and the failure inside the dialog. The questions before destructive actions and the one about a shorter retention period use it.

The three places render their button only while the data offers the action, and they load that data again as part of the request. So a question that lives next to its button would vanish with it, together with a failure that nobody has read.

## Goals / Non-Goals

**Goals:**

- One component for every question with one confirming button.
- A question that outlives its button, so a failure stays until the organizer closes it.

**Non-Goals:**

- A shared component for the dialogs that send to several members. They work and only change their texts.
- A check that finds an action that sends without a question. Whether a request sends a mail is not visible in the client code.
- A question before "Revoke link". The rule says which actions may ask, not that each of them has to.

## Decisions

### Decisions of the issue

- Each button that mails one member opens a dialog that names the member, the mail and the end of the old link.
- `user-interface` holds the rule and its limit to three kinds of actions. An action that changes several things at once need not ask when it can be undone.
- The step "Check" counts as the question. An action that already asks names the mail in that question and asks once.
- The mail with a sign-in link needs no question.

### `QuestionDialog` with the primary variant

The five buttons use `QuestionDialog`. It gains a property for the variant of its confirming button, with the destructive one as the default. A mail is no loss of data, and the dialogs that remind and notify already send with the primary variant, so an error colour here would weaken its meaning. A new dialog component was the alternative and would repeat lock, failure and focus.

### The question does not depend on its button

Each place renders one controlled `QuestionDialog`, through the component `MailQuestion`, outside of the condition that shows its button. For a row of the overview that place is the overview itself, because a row moves to another group when its member answers meanwhile and would take the question with it. Title and description are fixed when it opens, as `DestructiveQuestion` does it. The question has no trigger of Radix, so Radix has no button to return the focus to. `MailQuestion` moves it in `onCloseAutoFocus`, after a close without a mail to the button and to the main heading when the button is gone. It moves the focus only when no other element has it. When the session ends during the send, the sign-in page opens and has put the focus on the mail address by then.

After a success the question must be closed before a notice takes the focus, because an open dialog pulls the focus back. This concerns the notice in a row and the notice on the page of a member of a project. `onCloseAutoFocus` runs after the close, so `MailQuestion` gives the focus to the notice there. On the page of one invitation the focus returns to the button, as today. The notice there enters its region while the question still hides the page from screen readers. The dialog spares only elements with `aria-live`, so the region carries `aria-live="polite"` next to `role="status"`.

The notice of a row outlives a change of its group too. `OverviewContent` remembers the sent mails by invitation through `useRowMails`, because the row that opened the question is gone after such a change. It forgets a mail when its row leaves the list or offers the button again.

The page of one invitation starts afresh for each invitation with `remountDeps`. Without it a jump in the history to another invitation would keep the question about the member of the page before.

"Revoke link" keeps its own failure region on both pages. The failures of the five buttons show only in the question.

### Labels that name the mail

"Send invitation", "Send cancellation" and "Send reminder" say what goes out and are true for a first mail as well as for a further one. "Resend invitation" was the alternative. It is wrong for a member who never got a mail, and a label that changes with the data would break "One label per action". The words come from "Send {count} invitations" and "Send reminders". "Invite again" stays, because it stands only for a member who was asked before. The visible label starts the accessible name in a row, so voice control finds the button.

The notices of success keep their texts.

### Texts of the five questions

|Action|Title|Description|
|-|-|-|
|"Send invitation"|"Send invitation to {name}?"|"{name} gets a mail with the invitation to {title}."|
|"Send cancellation"|"Send cancellation to {name}?"|"{name} gets a mail with the cancellation of {title}."|
|"Invite again"|"Invite {name} again?"|"{name} gets a mail with the invitation to the project {project}."|
|"Send invitation" for a project|"Send invitation to {name}?"|"{name} gets a mail with the invitation to the project {project}."|
|"Send reminder"|"Send reminder to {name}?"|"{name} gets a mail with the reminder of the project {project}."|

While a working link exists, "The mail holds a new link. The old link stops working then." follows, except for the cancellation. It is one text of the catalog for four questions. The specs hold the German texts, which put a fixed word before the name of a gathering or a project, as `localization` says.

### Invitation and reminder on the page of a member of a project

A member of the line-up receives either the invitation to the project or its reminder, never both. `ProjectLinkSection` renders one button whose label, request and texts follow the kind. Its id follows the kind too. After "No invitation went out, …" the section can offer the reminder in its place, and the focus then goes to the main heading instead of a button that sends another mail.

### Old link in the dialog "Notify the line-up?"

The notification replaces the link of its member. Most recipients never had one, but a member who was asked before and then joined the line-up by hand can hold a link that works. So the dialog of a project adds a sentence about the link only when a recipient has one, which `linkActive` of the line-up says. The sentence speaks of whoever has a link, because it does not hold for all of them. The dialog on the overview of a gathering needs no such sentence, because its recipients have no link to that gathering yet.

### Reload of the overview after a mail from a row

The question closes as soon as the server has accepted the mail, and the overview loads behind it. Waiting for that load would keep the notice out of reach on a slow connection. The load can report the new mail as failed and swap the notice for the button. The button then takes the focus when the notice had it. The load can also report a new status and move the row to another group. The notice there is a new element and takes the focus in the same way.

### Order of the archive

This change builds on `notify-line-up-of-project`, which introduces the invitation to a project for one member, and its deltas change requirements of that change. So `notify-line-up-of-project` is archived first.

`keep-names-out-of-german-prepositions` is archived before this change too. Both change the dialog of "Notify line-up" on the overview. The delta here holds the fixed word before the name from that change and adds that the invitation goes out by mail.

### Name for one member, number for a group

An action for one chosen member names the member. An action for a group gives the number, also when the group holds one member, because "Remind one member" and the change mail go to whoever fits and not to a chosen person. The dialog about a new mail address names the address, which is what the organizer just typed.

### Number in the question before a cancellation

`cancellationMails` of the overview counts exactly the members a cancellation reaches, because a deletion informs the same members. The question takes the text `gathering-delete-mails` that the deletion uses. This replaces the distinction between gatherings with and without a project, so `mailNotCertain` and the text `gathering-cancel-consequence` go. `line-up-cancel-consequence` stays for an overview that has not loaded, loads again or failed in its last load. The number on the page can be out of date then, for example right after members were notified, and a 0 would hide a mail that goes out. With the number 0 no mail goes out and the question has no description, as for a deletion without a consequence.

### Sentence about the link in the dialog about a change

Which members get a new link is decided when the mail is composed, five minutes later. So the sentence "Whoever gets a new link with the mail can no longer use the old one then." holds for every save and needs no new field in the answer of the server. It stands last, because the sentence about a waiting mail refers to the first one.

### Architecture documentation and records

`docs/arc42/08-cross-cutting-concepts.md` changes in two places:

- "Personal links" names "Resend" as a sender of the invitation to a project and of its reminder. The names become "Send invitation" and "Send reminder".
- The rule in "User interface" about dialogs that send a request says that a question before a mail to one member uses `QuestionDialog` too, and that every action that mails somebody else asks first, with a link to `user-interface`.

No other section is affected. No decision needs a record, because section 8 holds the rule and the component, and labels and texts are behavior that the specs hold.

## Risks / Trade-offs

- [Organizers read one more question] → It stands only where a mail cannot be taken back, and the rule keeps questions away from other actions.
- [Many tests press "Resend" and expect a request] → They confirm the question first. No test loses what it proves, except the one that moves the focus to another control during a send in a row, which the open question makes impossible.
- [The number can be out of date when the organizer confirms] → The question keeps the text it opened with, as every question does.
