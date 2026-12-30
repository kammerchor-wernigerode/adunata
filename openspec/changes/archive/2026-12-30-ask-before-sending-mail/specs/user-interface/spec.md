# Spec Delta

## ADDED Requirements

### Requirement: Question before a mail to somebody else
An action of an organizer that sends a mail to somebody else SHALL ask before it sends. Going back SHALL send nothing. The step "Check" of an invitation SHALL count as the question. An action that already asks for another reason SHALL ask only once and name the mail in that question. A mail that people request for themselves, such as the one with a sign-in link, SHALL need no question.

#### Scenario: Mail to one member
- **WHEN** an organizer presses "Send invitation" on the page of an invitation, "Send invitation" or "Send cancellation" in a row of the overview, or "Invite again", "Send invitation" or "Send reminder" on the page of a member of a project
- **THEN** no request goes out and a question is open each time

#### Scenario: Going back
- **WHEN** an organizer presses "Back", in German "Zurück", in one of these questions
- **THEN** the question closes, no request goes out and the outbox holds no new mail

#### Scenario: Step "Check" of an invitation
- **WHEN** an organizer presses "Send 2 invitations", in German "2 Einladungen senden", in the step "Check"
- **THEN** the invitations go out without a dialog

#### Scenario: Action that asks for another reason
- **WHEN** an organizer confirms the question of "Cancel gathering", which names the mail
- **THEN** the gathering is cancelled without a second question

#### Scenario: Sign-in link
- **WHEN** someone presses "Send sign-in link", in German "Anmeldelink senden"
- **THEN** the request goes out without a question

### Requirement: Content of the question before a mail
The question before a mail SHALL say who gets the mail and what the mail is about. An action for one member SHALL name the member, or the new mail address when the action is about that address. An action for a group SHALL give the number of members, also when the group holds only one. While the number is not known, the question SHALL describe the members in words. The question SHALL name further consequences, such as a link that stops working.

#### Scenario: One member
- **WHEN** the question of "Send invitation" for Clara Grün, whose link works, is open
- **THEN** it names Clara Grün, the invitation and the gathering and says that the old link stops working

#### Scenario: Several members
- **WHEN** the dialog "Remind members?", in German "Mitglieder erinnern?", opens for 2 members
- **THEN** it says that 2 members receive a reminder by mail and that their old link stops working

#### Scenario: Unknown number
- **WHEN** the question of "Cancel gathering" opens before the overview has loaded
- **THEN** it says "Everyone who has a mail about it is informed by mail."

### Requirement: Actions that may ask
Only an action that changes several things at once, a destructive action and an action that cannot be undone, such as one that sends a mail, SHALL be allowed to ask the organizer first. Every other action SHALL happen without a question. An action that changes several things at once MAY leave the question out when it can be undone.

#### Scenario: Action that can be undone
- **WHEN** an organizer presses "Take back {name}" in the list "Taken out" of a gathering
- **THEN** the member stands at the gathering again and no question opens

### Requirement: Look and behavior of the question before a mail to one member
The question of "Send invitation", "Send cancellation", "Invite again" for one member and "Send reminder" SHALL follow the requirements for a question before a destructive action, with two exceptions. Its confirming button SHALL have the primary variant and carry no alert colour. Its description SHALL be the text that the capability of the action names.

#### Scenario: Look
- **WHEN** an organizer opens the question of "Send invitation" in the light and in the dark colour scheme
- **THEN** a dialog with the role `alertdialog` shows "Back" with the variant `outline` and the focus, and "Send invitation" filled with the primary colour

#### Scenario: Escape
- **WHEN** the question is open and the organizer presses Escape
- **THEN** the question closes, no request goes out and the button that opened it has the focus

#### Scenario: Server fails
- **WHEN** an organizer confirms each of these questions and the server answers with status 500
- **THEN** each question stays open, shows "Adunata could not do this. If it happens again, tell the operator the error {id}." inside the dialog and its confirming button is enabled and has the focus

#### Scenario: Refusal
- **WHEN** an organizer confirms the question of "Send invitation" and the server refuses it with the code `ended`
- **THEN** the question stays open with "This gathering has ended and can no longer change." and "Back" has the focus

### Requirement: Focus after a question before a mail whose button is gone
When the page loads new data while the question before a mail to one member is open, the question SHALL stay open, also when the page no longer offers its button. When such a question then closes without a mail, the focus SHALL be on the main heading of the page.

#### Scenario: Button gone behind the question
- **WHEN** the question of "Send cancellation" in a row of the overview shows a failure, the overview loads again with the mail of that row waiting and the organizer presses "Back"
- **THEN** the question stayed open until then, the row shows no "Send cancellation" and the main heading has the focus

## MODIFIED Requirements

### Requirement: Focus after a failed request
Once a request has failed unexpectedly, the pressed button SHALL be enabled again and have the focus. Neither the start nor the end of the request SHALL drop the focus to the body of the page.

In each scenario below the server answers the request with status 500.

#### Scenario: Send of the invitations
- **WHEN** an organizer presses "Send {count} invitations", in German "{count} Einladungen senden", in the step "Check" of the invite page of a gathering, and once more on the invite page of a project, and `POST` of the invitations fails
- **THEN** each step shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", in German "Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", and "Send {count} invitations" is enabled and has the focus

#### Scenario: Save of a line-up
- **WHEN** an organizer ticks a member on the line-up page of a project, and once more on the line-up page of a gathering, presses "Save", in German "Speichern", and the save fails
- **THEN** each page shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", in German "Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", and "Save" is enabled and has the focus

#### Scenario: Sign-in
- **WHEN** someone enters a mail address on the sign-in page and presses "Send sign-in link", in German "Anmeldelink senden", and the request fails, and someone presses "Sign in", in German "Anmelden", on the page of a sign-in link and the confirmation fails
- **THEN** each page shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Step "Check the change"
- **WHEN** an organizer presses "Save and add to the project", in German "Speichern und ins Projekt hängen", in the step "Check the change" and the save fails before the server took it
- **THEN** the step shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled and has the focus

#### Scenario: Controls of a gathering
- **WHEN** an organizer presses "Take back {name}" in the list "Taken out" of the overview, and "Revoke link", in German "Link widerrufen", on the page of an invitation, and each request fails
- **THEN** each control shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Controls of a member of a project
- **WHEN** an organizer presses "Add to the line-up", in German "Von Hand eintragen", on the page of an asked member, and "Revoke link" in the section "Link to the project", and each request fails
- **THEN** each section shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Send in a dialog
- **WHEN** an organizer presses "Notify", in German "Benachrichtigen", in the dialog of the overview of a gathering, "Send reminders", in German "Erinnerungen senden", in the dialog "Remind members?", in German "Mitglieder erinnern?", and "Send reminders" in the dialog "Remind the line-up?", and each send fails
- **THEN** each dialog stays open, shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and its send button is enabled and has the focus

#### Scenario: Retry after a failed load
- **WHEN** a list fails to load, an organizer presses "Try again", in German "Erneut versuchen", in its alert and the load fails again, and a page fails to load, someone presses "Try again" on that page and the load fails again
- **THEN** the alert and the page still stand and the pressed "Try again" is enabled and has the focus

### Requirement: Limits of the focus after a failed request
The rule "Focus after a failed request" SHALL hold unless the person has moved the focus to another control, or to the main area with the skip link, during the request. A main area that already had the focus when the person pressed the button SHALL not count as moved. The requirements "Own focus rule of a control", "Focus after a retry whose page was left" and "Focus after retries of several parts" are exceptions to the rule.

#### Scenario: Focus moved during the request
- **WHEN** an organizer presses "Revoke link", in German "Link widerrufen", on the page of an invitation, moves the focus to another link of the page while the request runs and the request fails
- **THEN** the focus stays on that link

#### Scenario: Skip link during a save that fails
- **WHEN** an organizer presses "Save", in German "Speichern", in the form of a member, presses the skip link while the save runs and the save fails with status 500
- **THEN** the form shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", in German "Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", "Save" is enabled and the main area has the focus

#### Scenario: Skip link during a retry that fails
- **WHEN** the list of members fails to load, an organizer presses "Try again", in German "Erneut versuchen", presses the skip link while the list loads and the load fails again
- **THEN** the alert stands, "Try again" is enabled and the main area has the focus

#### Scenario: Skip link during a retry that shows a new alert
- **WHEN** the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Line-up", in German "Mitwirkende", presses the skip link while they load and only the asked members fail again
- **THEN** the alert stands in the section "Asked", in German "Angefragt", and the main area has the focus

#### Scenario: Main area had the focus before a save that fails
- **WHEN** an organizer presses the skip link on the form of a member, "Save" is then pressed without taking the focus, as a click in Safari does, and the save fails with status 500
- **THEN** "Save" is enabled and has the focus

### Requirement: Reason of a refusal
Every form, dialog and button that sends a request SHALL show the reason that the server names, as a text of the catalog. A reason at a field of the form SHALL show at that field, where a message of the client stands. Any other reason SHALL show as an `Alert` of the kind error in the region with `role="alert"` where the control shows its failures. The same reason SHALL show the same text, unless a form has a more exact text for its field.

#### Scenario: Reminder after the deadline
- **WHEN** an organizer confirms "Send reminders", in German "Erinnerungen senden", for a gathering and the server refuses it with the code `deadlinePassed`
- **THEN** the dialog stays open and shows "The deadline for responses has passed in the meantime.", in German "Die Frist für Antworten ist inzwischen abgelaufen."

#### Scenario: Reminder after the first day began
- **WHEN** an organizer confirms "Send reminders" for a gathering and the server refuses it with the code `begun`
- **THEN** the dialog stays open and shows "This gathering has begun in the meantime.", in German "Dieses Treffen hat inzwischen begonnen."

#### Scenario: Resend for a cancelled gathering
- **WHEN** an organizer confirms "Send invitation", in German "Einladung senden", on the page of an invitation whose gathering was cancelled after the page opened
- **THEN** the question stays open and shows "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt.", and no mail goes out

#### Scenario: Cancellation of a gathering that is not cancelled
- **WHEN** an organizer confirms "Send cancellation", in German "Absage senden", at a failed cancellation mail in the overview and the server refuses it with the code `notCancelled`
- **THEN** the question stays open and shows "This gathering is not cancelled, so no cancellation goes out.", in German "Dieses Treffen ist nicht abgesagt, also geht keine Absage hinaus."

#### Scenario: Taking off an ended gathering
- **WHEN** an organizer confirms "Take off this gathering", in German "Von diesem Treffen nehmen", and the server refuses it with the code `ended`
- **THEN** the question shows "This gathering has ended and can no longer change.", in German "Dieses Treffen ist vorbei und lässt sich nicht mehr ändern."

#### Scenario: Reason at a field and reason without a field
- **WHEN** the server refuses a save of a gathering at the field `title` with `tooLong` and a save of another gathering at `gathering` with `ended`
- **THEN** the first form shows "This is too long." at the field "Title" and the second shows "This gathering has ended and can no longer change." in its alert region

### Requirement: Something that no longer exists
When the server answers an action with status 404 because its subject no longer exists, the control SHALL say what no longer exists and SHALL NOT ask to try again. A control that opens another page or counts a deletion as done after this answer SHALL keep doing so. The download of the calendar file SHALL ask to reload the page instead, because the page then says what became of the link.

#### Scenario: Save of a deleted gathering
- **WHEN** an organizer saves the form of a gathering that another organizer deleted meanwhile
- **THEN** the form keeps every value and its alert region shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr."

#### Scenario: Save of a deleted member and of a deleted section
- **WHEN** an organizer saves the form of a member, and once more the form of a section, and the server answers with status 404
- **THEN** the forms show "This member no longer exists.", in German "Dieses Mitglied gibt es nicht mehr.", and "This section no longer exists.", in German "Dieses Register gibt es nicht mehr."

#### Scenario: Actions of a deleted project
- **WHEN** an organizer sends the invitation to a project, and once more confirms "Send reminders" for its line-up, after another organizer deleted the project
- **THEN** each control shows "This project no longer exists.", in German "Dieses Projekt gibt es nicht mehr."

#### Scenario: Link of a member who left the project
- **WHEN** an organizer presses "Revoke link", in German "Link widerrufen", on the page of the asked member Mia Zander and the server answers with status 404
- **THEN** the section shows "Mia Zander no longer belongs to this project.", in German "Mia Zander gehört nicht mehr zu diesem Projekt."

#### Scenario: Resend to a member taken out
- **WHEN** an organizer confirms "Send invitation", in German "Einladung senden", on the page of an invitation whose member was taken out at the gathering meanwhile
- **THEN** the question stays open and shows "This member no longer stands at this gathering.", in German "Dieses Mitglied steht nicht mehr an diesem Treffen."

#### Scenario: Deletion of something deleted
- **WHEN** an organizer confirms "Delete gathering", in German "Treffen löschen", and the server answers with status 404
- **THEN** the gathering list opens as after a deletion

### Requirement: Focus during a request
The pressed button SHALL keep the focus while its request runs. When the lock disables the control that has the focus, or when no control has it, the focus SHALL move to the pressed button at once. A person SHALL still be able to move the focus elsewhere.

#### Scenario: Press on a button
- **WHEN** someone presses "Try again", "Save", the confirming "Send invitation", an arrow that moves a section or "Send reminders", in German "Erneut versuchen", "Speichern", "Einladung senden" and "Erinnerungen senden", and the server holds the answer
- **THEN** the pressed button has the focus each time

#### Scenario: Enter in a field
- **WHEN** an organizer presses Enter in the field "Last name", in German "Nachname", of the form of a member and the server holds the answer
- **THEN** "Save" has the focus

### Requirement: Spinners of two actions
A spinner of one action SHALL not start the spinner of another action whose answer has arrived. While an answer is held back for a spinner that shows, no further spinner SHALL appear, so the spinner of an action that still runs can appear up to 500 milliseconds later.

#### Scenario: Fast answer beside a spinner
- **WHEN** an organizer presses "Download CSV", presses "Take back {name}" in the list "Taken out" 200 milliseconds later, the server refuses that action 900 milliseconds after its press and the download still runs
- **THEN** the list "Taken out" shows the error at once and "Take back {name}" shows no spinner

### Requirement: Running texts
The running text SHALL name the kind of the action. An action that changes stored data and is named in none of the other scenarios, such as "Revoke link" or "Remove from the line-up", SHALL use the text of a save.

#### Scenario: Save
- **WHEN** a form saves, a section moves, "Take back" runs or another change runs that no other scenario names
- **THEN** the running text is "Saving …", in German "Speichert …"

#### Scenario: Send
- **WHEN** a reminder, a notification, invitations, "Invite again", "Send invitation", "Send cancellation", "Send reminder" or a sign-in link is being sent
- **THEN** the running text is "Sending …", in German "Sendet …"

#### Scenario: Load
- **WHEN** "Try again" or a preselection loads
- **THEN** the running text is "Loading …", in German "Lädt …"

#### Scenario: Cancellation
- **WHEN** the cancellation of a gathering runs
- **THEN** the running text is "Cancelling gathering …", in German "Treffen wird abgesagt …"

#### Scenario: Deletion
- **WHEN** a gathering, a project, a member or a section is being deleted
- **THEN** the running text is "Deleting …", in German "Löscht …"

#### Scenario: Download
- **WHEN** the list of a gathering or the calendar entry is being downloaded
- **THEN** the running text is "Downloading …", in German "Lädt herunter …"

#### Scenario: Sign-in
- **WHEN** the confirmation of a sign-in link runs
- **THEN** the running text is "Signing in …", in German "Anmeldung läuft …"
