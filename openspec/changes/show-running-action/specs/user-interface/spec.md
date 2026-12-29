# Spec Delta

## ADDED Requirements

### Requirement: Lock of the pressed button
From the press until its action has ended, a button that sends a request SHALL carry `aria-disabled="true"`, SHALL not carry `disabled` and SHALL keep the colours it had before the press. Every other button and field of the same form, dialog or group of actions SHALL be disabled at once. Where another requirement calls the pressed button disabled while its request runs, it means this lock.

#### Scenario: Colours of the pressed button
- **WHEN** an organizer presses "Save", in German "Speichern", in the form of a member and the server holds the answer
- **THEN** "Save" has `aria-disabled="true"`, no attribute `disabled` and the same fill, text and edge as before the press, and every field and "Cancel", in German "Abbrechen", are disabled

### Requirement: Focus during a request
The pressed button SHALL keep the focus while its request runs. When the lock disables the control that has the focus, or when no control has it, the focus SHALL move to the pressed button at once. A person SHALL still be able to move the focus elsewhere.

#### Scenario: Press on a button
- **WHEN** someone presses "Try again", "Save", "Resend", an arrow that moves a section or "Send reminders", in German "Erneut versuchen", "Speichern", "Neu senden" and "Erinnerungen senden", and the server holds the answer
- **THEN** the pressed button has the focus each time

#### Scenario: Enter in a field
- **WHEN** an organizer presses Enter in the field "Last name", in German "Nachname", of the form of a member and the server holds the answer
- **THEN** "Save" has the focus

### Requirement: Sign of a running request
A request that ends within 1 second of the press SHALL show no sign beyond the lock. From 1 second on the pressed button SHALL show a spinner, except for the delay that "Spinners of two actions" allows. A spinner that has appeared SHALL stay for at least 500 milliseconds, and the result SHALL appear after that. The running text of "Running text under reduced motion" follows the same times.

#### Scenario: Fast answer
- **WHEN** the server answers a save 900 milliseconds after the press
- **THEN** no spinner appears and the result shows at once

#### Scenario: Answer right after the spinner appeared
- **WHEN** the server answers a request 1100 milliseconds after the press, once for a save that fails, once for "Send reminders" and once for "Try again" of a list
- **THEN** the spinner stays until 1500 milliseconds after the press, and only then the error alert shows, the dialog closes or the list replaces its alert

### Requirement: Spinners of two actions
A spinner of one action SHALL not start the spinner of another action whose answer has arrived. While an answer is held back for a spinner that shows, no further spinner SHALL appear, so the spinner of an action that still runs can appear up to 500 milliseconds later.

#### Scenario: Fast answer beside a spinner
- **WHEN** an organizer presses "Download CSV", presses "Resend" in a row 200 milliseconds later, the server refuses the resend 900 milliseconds after its press and the download still runs
- **THEN** the row shows the error at once and "Resend" shows no spinner

### Requirement: Place of the spinner
The spinner SHALL take the place of the icon of the button. In a button without an icon it SHALL stand in the middle in place of the label. The label SHALL stay the accessible name of the button, and the spinner SHALL be hidden from a screen reader.

#### Scenario: Button without an icon
- **WHEN** a save has run for more than 1 second
- **THEN** a spinner stands in the middle of "Save", the label is not visible and the accessible name is still "Save"

#### Scenario: Button with an icon
- **WHEN** the download behind "Download CSV" has run for more than 1 second
- **THEN** the spinner stands where the icon stood and the label is visible

### Requirement: Width of a button that sends a request
A button with a label that sends a request SHALL at all times be as wide as the longer of its label and its running text needs, up to the width of its container. Neither the button nor anything around it SHALL move when the sign appears or goes.

#### Scenario: Short label
- **WHEN** an organizer saves the form of a member, once with and once without reduced motion, and the sign appears
- **THEN** position and size of "Save" and of "Cancel" are the same before the press and while the sign shows

### Requirement: Running text under reduced motion
While the operating system asks for reduced motion, the pressed button SHALL show its running text instead of the spinner. The text SHALL take the place of the label, and of the icon beside the label, and SHALL then be the accessible name. A button that shows only an icon SHALL keep its icon and its name, and the text SHALL stand next to it.

#### Scenario: Save
- **WHEN** the operating system asks for reduced motion and a save has run for more than 1 second
- **THEN** the button reads "Saving …", in German "Speichert …", which is also its accessible name, and shows no spinner

### Requirement: Announcement of a running request
Next to a button that sends a request a region with `role="status"` SHALL exist before the press. It SHALL say the running text from the moment the sign appears until the sign goes, with and without reduced motion. The region of a button in a dialog SHALL stand inside the dialog.

#### Scenario: Send in a dialog
- **WHEN** "Send reminders" in the dialog "Remind members?" has run for more than 1 second
- **THEN** a region with `role="status"` inside the dialog reads "Sending …", in German "Sendet …"

#### Scenario: Fast answer
- **WHEN** the server answers within 1 second
- **THEN** the region stays empty

### Requirement: Running texts
The running text SHALL name the kind of the action. An action that changes stored data and is named in none of the other scenarios, such as "Revoke link" or "Remove from the line-up", SHALL use the text of a save.

#### Scenario: Save
- **WHEN** a form saves, a section moves, "Take back" runs or another change runs that no other scenario names
- **THEN** the running text is "Saving …", in German "Speichert …"

#### Scenario: Send
- **WHEN** a reminder, a notification, invitations, "Invite again", "Resend" or a sign-in link is being sent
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

### Requirement: Cancel while a form saves
"Cancel", in German "Abbrechen", SHALL have the variant `outline` and the same size on every form, and SHALL keep both while the form saves. It SHALL be locked during that time and open nothing.

#### Scenario: Save of the settings and of a line-up
- **WHEN** an organizer saves a form of the settings, the line-up of a project and the line-up at a gathering, the server holds the answer and the organizer presses "Cancel"
- **THEN** each page stays, and "Cancel" has the same position and size as before the save and `aria-disabled="true"` or `disabled`

### Requirement: Sign until the next page
When an action opens another page, the lock and the sign SHALL stay until that page shows.

#### Scenario: Next page still loads
- **WHEN** the server has saved a member, the list of members takes longer than 1 second to load and the form still shows
- **THEN** "Save" shows its spinner until the list of members shows

### Requirement: Sign of an action in a dialog
In a dialog only the pressed button SHALL show the sign. The button on the page that opened the dialog SHALL show none while the dialog is open. When the page still loads the result after the dialog has closed, that button SHALL be locked and SHALL show the sign, counted from the press in the dialog, until the message of success stands.

#### Scenario: Send runs
- **WHEN** "Notify", in German "Benachrichtigen", in the dialog of the overview has run for more than 1 second
- **THEN** only "Notify" shows a spinner, "Back", in German "Zurück", is disabled, and Escape and a press outside leave the dialog open

#### Scenario: Overview loads after the send
- **WHEN** the send has succeeded more than 1 second after the press, the dialog has closed and the overview still loads
- **THEN** the button "Notify {count} members" shows the spinner until the notice of success stands, and a press on it opens nothing

## MODIFIED Requirements

### Requirement: Line styles
A solid line SHALL mean valid. A dashed line SHALL mean cancelled or inactive and nothing else. A hatched fill SHALL mean tentative. A control that is disabled SHALL keep a solid edge. A disabled button SHALL show its text in the soft text colour, a disabled field in the text colour. The pressed button of a running request keeps its colours, as "Lock of the pressed button" says.

#### Scenario: Cancelled gathering
- **WHEN** a page shows the day strip of a cancelled gathering
- **THEN** the strip has a dashed edge and each weekday and number is struck through

#### Scenario: Disabled button
- **WHEN** a button is disabled
- **THEN** its edge is solid and its text has the soft text colour

### Requirement: Form while it saves
A form SHALL lock every field and button while a save runs, the pressed button as "Lock of the pressed button" says. After a save that keeps the form open, the form SHALL show the values the server reports.

#### Scenario: Locked fields
- **WHEN** a save of a gathering or a member runs
- **THEN** every field and every other button of the form is disabled and the pressed button is locked until the save has ended

### Requirement: One request per press
A press while the request of a button runs SHALL start no second request.

#### Scenario: Second press while running
- **WHEN** an organizer presses "Notify" in the dialog of the overview of a gathering and presses it again before the server answers
- **THEN** exactly one `POST` of the notification goes out

### Requirement: Question while its request runs
A press on the confirming button SHALL send the request of the action once. While that request runs, "Back" SHALL be disabled, the confirming button SHALL be locked and keep the focus, and neither Escape nor "Back" SHALL close it. After a success the question SHALL close and the page SHALL do what the action names as its outcome.

#### Scenario: Two quick presses
- **WHEN** an organizer presses the confirming "Delete member" twice before the server answers
- **THEN** exactly one request to delete goes out

#### Scenario: Escape during the request
- **WHEN** the request of the confirmed action runs and the organizer presses Escape
- **THEN** the question stays open, "Back" is disabled and the confirming button has `aria-disabled="true"` and the focus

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
