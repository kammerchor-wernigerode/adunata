# Spec Delta

## ADDED Requirements

### Requirement: Reason of a refusal
Every form, dialog and button that sends a request SHALL show the reason that the server names, as a text of the catalog. A reason at a field of the form SHALL show at that field, where a message of the client stands. Any other reason SHALL show as an `Alert` of the kind error in the region with `role="alert"` where the control shows its failures. The same reason SHALL show the same text, unless a form has a more exact text for its field.

#### Scenario: Reminder after the deadline
- **WHEN** an organizer confirms "Send reminders", in German "Erinnerungen senden", for a gathering and the server refuses it with the code `deadlinePassed`
- **THEN** the dialog stays open and shows "The deadline for responses has passed in the meantime.", in German "Die Frist für Antworten ist inzwischen abgelaufen."

#### Scenario: Reminder after the first day began
- **WHEN** an organizer confirms "Send reminders" for a gathering and the server refuses it with the code `begun`
- **THEN** the dialog stays open and shows "This gathering has begun in the meantime.", in German "Dieses Treffen hat inzwischen begonnen."

#### Scenario: Resend for a cancelled gathering
- **WHEN** an organizer presses "Resend", in German "Neu senden", on the page of an invitation whose gathering was cancelled after the page opened
- **THEN** the section shows "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt.", and no mail goes out

#### Scenario: Cancellation of a gathering that is not cancelled
- **WHEN** an organizer presses "Resend" at a failed cancellation mail in the overview and the server refuses it with the code `notCancelled`
- **THEN** the row shows "This gathering is not cancelled, so no cancellation goes out.", in German "Dieses Treffen ist nicht abgesagt, also geht keine Absage hinaus."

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
- **WHEN** an organizer presses "Resend" on the page of an invitation whose member was taken out at the gathering meanwhile
- **THEN** the section shows "This member no longer stands at this gathering.", in German "Dieses Mitglied steht nicht mehr an diesem Treffen."

#### Scenario: Deletion of something deleted
- **WHEN** an organizer confirms "Delete gathering", in German "Treffen löschen", and the server answers with status 404
- **THEN** the gathering list opens as after a deletion

### Requirement: Text of a failed action
When the request of an action fails, the control SHALL show the text of the first of these requirements that fits: "Failure after the session ended", "Reason of a refusal", "Something that no longer exists", "Refusal because of the address", "Error inside Adunata", "Request without a usable answer", "Refusal without a reason". The control SHALL keep the rest of its behaviour, such as its ticks.

#### Scenario: Refused save of the line-up at a gathering
- **WHEN** an organizer unticks a member on the line-up page of a gathering, presses "Save", in German "Speichern", and the server refuses it with the code `cancelled`
- **THEN** the bar shows "This gathering was cancelled in the meantime.", every tick stays and ticking a row hides the alert

### Requirement: Text of a failed load
A list or a page that fails to load SHALL show the text of "Request without a usable answer" for every status.

#### Scenario: List that fails to load
- **WHEN** an organizer opens the member list and the server answers `GET /api/members` with status 500
- **THEN** the page shows "Adunata did not answer. Try again in a moment."

### Requirement: Unexpected failure of an action
Only "Error inside Adunata" and "Request without a usable answer" SHALL count as an unexpected failure of an action. Every other answer SHALL count as a refusal, also one without a known reason.

#### Scenario: Question refused without a known reason
- **WHEN** an organizer confirms "Take off this gathering" and the server refuses it with a code that the open page does not know
- **THEN** the question stays open with "Adunata did not accept this. Reload the page and try again." and "Back" has the focus

### Requirement: Error inside Adunata
An answer with status 500 and an identifier SHALL show "Adunata could not do this. If it happens again, tell the operator the error {id}.", in German "Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", with that identifier. The text SHALL show no other detail of the error.

#### Scenario: Identifier of the log
- **WHEN** an organizer saves a project and the server answers with status 500 and the identifier `k3Jx9QmT2vLp7RaB`
- **THEN** the form shows "Adunata could not do this. If it happens again, tell the operator the error k3Jx9QmT2vLp7RaB." and keeps every value

### Requirement: Request without a usable answer
A request without an answer, with a status from 500 without an identifier or with an answer that the client cannot read SHALL show "Adunata did not answer. Try again in a moment.", in German "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal.", which the catalog holds as `error-unexpected`.

#### Scenario: No answer
- **WHEN** an organizer saves a project while the server does not answer
- **THEN** the form shows "Adunata did not answer. Try again in a moment." and keeps every value

#### Scenario: Answer of a proxy
- **WHEN** an organizer saves a project and a proxy answers with status 502 and an HTML page
- **THEN** the form shows "Adunata did not answer. Try again in a moment."

### Requirement: Refusal without a reason
A refusal without a known reason SHALL show "Adunata did not accept this. Reload the page and try again.", in German "Adunata hat das nicht angenommen. Lade die Seite neu und versuch es noch einmal." A form SHALL show "Adunata did not accept this. Note your entries and reload the page, because it then loses them.", in German "Adunata hat das nicht angenommen. Notiere deine Eingaben und lade die Seite neu, denn dabei gehen sie verloren.", instead.

#### Scenario: Request the server cannot read
- **WHEN** an organizer saves a project, a member, a section, a gathering, the settings or a response and the server answers with status 422 and an empty list of errors
- **THEN** each form shows the text for a form and keeps every value

#### Scenario: Reason the client does not know
- **WHEN** the server refuses "Send reminders" with a code that the open page does not know yet
- **THEN** the dialog shows "Adunata did not accept this. Reload the page and try again."

### Requirement: Refusal because of the address
An answer with status 403 SHALL show "Adunata accepts nothing from the address of this page. Tell the operator.", in German "Adunata nimmt von der Adresse dieser Seite nichts an. Sag dem Betreiber Bescheid." The text SHALL NOT ask to reload the page, because a reload keeps the address.

#### Scenario: Wrong address of the instance
- **WHEN** the server answers an action with status 403, because the page has another address than the one the operator set
- **THEN** the control shows "Adunata accepts nothing from the address of this page. Tell the operator.", in German "Adunata nimmt von der Adresse dieser Seite nichts an. Sag dem Betreiber Bescheid."

### Requirement: Failure after the session ended
When the server answers an action of an organizer with status 401, the control SHALL show "You are signed out. Sign in again.", in German "Du bist abgemeldet. Melde dich neu an.", and Adunata SHALL check the session again, which opens the sign-in page. A form that opens the sign-in page itself SHALL keep doing so without the text. After the check has found the session ended, no page SHALL show this text again after a new sign-in.

#### Scenario: Button after the session ended
- **WHEN** an organizer presses "Take back", in German "Wieder aufnehmen", after the session ended and the check of the session has not answered yet
- **THEN** the section shows "You are signed out. Sign in again." and the sign-in page opens once the check has answered

### Requirement: Focus after a refusal without a field
After a refusal that no field explains, the focus SHALL lie on the pressed button once it is enabled again, under the limits of "Limits of the focus after a failed request". In a question before a destructive action the focus SHALL lie on "Back", in German "Zurück", unless "Failure in the question" applies, because a second confirmation cannot succeed.

#### Scenario: Refused form
- **WHEN** an organizer presses "Save" in the form of a gathering and the server refuses it with the code `ended` at `gathering`
- **THEN** the alert region shows the reason and "Save" has the focus

#### Scenario: Refused question
- **WHEN** an organizer confirms "Take off this gathering" and the server refuses it with the code `cancelled`
- **THEN** the question stays open with the reason and "Back" has the focus

## MODIFIED Requirements

### Requirement: Focus after a failed request
A control that disables its pressed button while a request runs SHALL put the focus back on that button once the request has failed unexpectedly and the button is enabled again. The focus SHALL never stay on the body of the page.

Each scenario below presses the button so that the focus lies on the body while the request runs, lets the server answer the request with status 500 and waits for the focus.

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
- **WHEN** an organizer presses "Resend", in German "Neu senden", next to a failed mail in the overview, "Take back {name}" in the list "Taken out", and "Resend" and "Revoke link", in German "Link widerrufen", on the page of an invitation, and each request fails
- **THEN** each control shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Controls of a member of a project
- **WHEN** an organizer presses "Add to the line-up", in German "Von Hand eintragen", on the page of an asked member, and "Invite again", in German "Erneut einladen", "Resend" and "Revoke link" in the section "Link to the project", and each request fails
- **THEN** each section shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Send in a dialog
- **WHEN** an organizer presses "Notify", in German "Benachrichtigen", in the dialog of the overview of a gathering, "Send reminders", in German "Erinnerungen senden", in the dialog "Remind members?", in German "Mitglieder erinnern?", and "Send reminders" in the dialog "Remind the line-up?", and each send fails
- **THEN** each dialog stays open, shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and its send button is enabled and has the focus

#### Scenario: Retry after a failed load
- **WHEN** a list fails to load, an organizer presses "Try again", in German "Erneut versuchen", in its alert and the load fails again, and a page fails to load, someone presses "Try again" on that page and the load fails again
- **THEN** the alert and the page still stand and the pressed "Try again" is enabled and has the focus

### Requirement: Focus in menus and dialogs after a failed request
For an item of a menu, which closes with the press, the rules "Focus after a failed request" and "Focus after a refusal without a field" SHALL put the focus on the trigger of the menu. In an open dialog the focus SHALL never leave the dialog. The question before a destructive action follows "Failure in the question".

#### Scenario: Sign-out from the menu
- **WHEN** an organizer opens the menu "Account of {name}", in German "Konto von {name}", presses "Sign out", in German "Abmelden", and the server answers with status 500
- **THEN** "Adunata could not do this. If it happens again, tell the operator the error {id}." stands next to the trigger and the trigger has the focus

### Requirement: Failure in the question
After a request that fails unexpectedly the question SHALL stay open, show the text that "Text of a failed action" gives, as an `Alert` of the kind error in a region with `role="alert"` inside the dialog, enable both buttons and put the focus on the confirming button. A new press on the confirming button SHALL send the request again. Closing and opening the question SHALL remove the alert.

#### Scenario: Server fails
- **WHEN** an organizer confirms each of the eight questions and the server answers each request with status 500
- **THEN** each question stays open, shows "Adunata could not do this. If it happens again, tell the operator the error {id}." inside the dialog and its confirming button is enabled and has the focus

#### Scenario: Failure is gone after a new opening
- **WHEN** a question shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", the organizer presses "Back" and opens the question again
- **THEN** the question shows no alert

### Requirement: Limits of the focus after a failed request
The rule "Focus after a failed request" SHALL hold unless the person has moved the focus to another control, or to the main area with the skip link, during the request. A main area that already had the focus when the person pressed the button SHALL not count as moved. The requirements "Own focus rule of a control", "Focus after a retry whose page was left" and "Focus after retries of several parts" are exceptions to the rule.

#### Scenario: Focus moved during the request
- **WHEN** an organizer presses "Resend" on the page of an invitation, moves the focus to another link of the page while the request runs and the request fails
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
