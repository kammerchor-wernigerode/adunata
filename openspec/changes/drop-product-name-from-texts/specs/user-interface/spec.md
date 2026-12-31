# Spec Delta

## MODIFIED Requirements

### Requirement: Page that does not load
A page whose data does not load SHALL show the heading "The page is not loading right now", in German "Die Seite lädt gerade nicht", the text "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", and the button "Try again", in German "Erneut versuchen", which loads the page again. Other failures SHALL keep their own texts.

#### Scenario: Server unreachable
- **WHEN** someone opens a page while the server does not answer
- **THEN** the page shows the heading, the text and the button "Try again", in German "Erneut versuchen", and a screen reader announces the text

#### Scenario: Retry succeeds
- **WHEN** the server answers again and someone presses "Try again", in German "Erneut versuchen"
- **THEN** the page that failed shows its content

#### Scenario: English
- **WHEN** a page fails to load in the English interface
- **THEN** the heading, the text and the button are English

### Requirement: Focus after a failed request
Once a request has failed unexpectedly, the pressed button SHALL be enabled again and have the focus. Neither the start nor the end of the request SHALL drop the focus to the body of the page.

In each scenario below the server answers the request with status 500.

#### Scenario: Send of the invitations
- **WHEN** an organizer presses "Send {count} invitations", in German "{count} Einladungen senden", in the step "Check" of the invite page of a gathering, and once more on the invite page of a project, and `POST` of the invitations fails
- **THEN** each step shows "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", and "Send {count} invitations" is enabled and has the focus

#### Scenario: Save of a line-up
- **WHEN** an organizer ticks a member on the line-up page of a project, and once more on the line-up page of a gathering, presses "Save", in German "Speichern", and the save fails
- **THEN** each page shows "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", and "Save" is enabled and has the focus

#### Scenario: Sign-in
- **WHEN** someone enters a mail address on the sign-in page and presses "Send sign-in link", in German "Anmeldelink senden", and the request fails, and someone presses "Sign in", in German "Anmelden", on the page of a sign-in link and the confirmation fails
- **THEN** each page shows "This did not work. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Step "Check the change"
- **WHEN** an organizer presses "Save and add to the project", in German "Speichern und ins Projekt hängen", in the step "Check the change" and the save fails before the server took it
- **THEN** the step shows "This did not work. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled and has the focus

#### Scenario: Controls of a gathering
- **WHEN** an organizer presses "Take back {name}" in the list "Taken out" of the overview, and "Revoke link", in German "Link widerrufen", on the page of an invitation, and each request fails
- **THEN** each control shows "This did not work. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Controls of a member of a project
- **WHEN** an organizer presses "Add to the line-up", in German "Von Hand eintragen", on the page of an asked member, and "Revoke link" in the section "Link to the project", and each request fails
- **THEN** each section shows "This did not work. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Send in a dialog
- **WHEN** an organizer presses "Notify", in German "Benachrichtigen", in the dialog of the overview of a gathering, "Send reminders", in German "Erinnerungen senden", in the dialog "Remind members?", in German "Mitglieder erinnern?", and "Send reminders" in the dialog "Remind the line-up?", and each send fails
- **THEN** each dialog stays open, shows "This did not work. If it happens again, tell the operator the error {id}." and its send button is enabled and has the focus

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
- **THEN** the form shows "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", "Save" is enabled and the main area has the focus

#### Scenario: Skip link during a retry that fails
- **WHEN** the list of members fails to load, an organizer presses "Try again", in German "Erneut versuchen", presses the skip link while the list loads and the load fails again
- **THEN** the alert stands, "Try again" is enabled and the main area has the focus

#### Scenario: Skip link during a retry that shows a new alert
- **WHEN** the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Line-up", in German "Mitwirkende", presses the skip link while they load and only the asked members fail again
- **THEN** the alert stands in the section "Asked", in German "Angefragt", and the main area has the focus

#### Scenario: Main area had the focus before a save that fails
- **WHEN** an organizer presses the skip link on the form of a member, "Save" is then pressed without taking the focus, as a click in Safari does, and the save fails with status 500
- **THEN** "Save" is enabled and has the focus

### Requirement: Focus in menus and dialogs after a failed request
For an item of a menu, which closes with the press, the rules "Focus after a failed request" and "Focus after a refusal without a field" SHALL put the focus on the trigger of the menu. In an open dialog the focus SHALL never leave the dialog. The question before a destructive action follows "Failure in the question".

#### Scenario: Sign-out from the menu
- **WHEN** an organizer opens the menu "Account of {name}", in German "Konto von {name}", presses "Sign out", in German "Abmelden", and the server answers with status 500
- **THEN** "This did not work. If it happens again, tell the operator the error {id}." stands next to the trigger and the trigger has the focus

### Requirement: Failure in the question
After a request that fails unexpectedly the question SHALL stay open, show the text that "Text of a failed action" gives, as an `Alert` of the kind error in a region with `role="alert"` inside the dialog, enable both buttons and put the focus on the confirming button. A new press on the confirming button SHALL send the request again. Closing and opening the question SHALL remove the alert.

#### Scenario: Server fails
- **WHEN** an organizer confirms each of the eight questions and the server answers each request with status 500
- **THEN** each question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and its confirming button is enabled and has the focus

#### Scenario: Failure is gone after a new opening
- **WHEN** a question shows "This did not work. If it happens again, tell the operator the error {id}.", the organizer presses "Back" and opens the question again
- **THEN** the question shows no alert

### Requirement: Text of a failed load
A list or a page that fails to load SHALL show the text of "Request without a usable answer" for every status. A record that does not exist is no failed load. "Page for a missing record" describes it.

#### Scenario: List that fails to load
- **WHEN** an organizer opens the member list and the server answers `GET /api/members` with status 500
- **THEN** the page shows "The server did not answer. Try again in a moment."

### Requirement: Unexpected failure of an action
Only "Error inside Adunata" and "Request without a usable answer" SHALL count as an unexpected failure of an action. Every other answer SHALL count as a refusal, also one without a known reason.

#### Scenario: Question refused without a known reason
- **WHEN** an organizer confirms "Take off this gathering" and the server refuses it with a code that the open page does not know
- **THEN** the question stays open with "This was not accepted. Reload the page and try again." and "Back" has the focus

### Requirement: Error inside Adunata
An answer with status 500 and an identifier SHALL show "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", with that identifier. The text SHALL show no other detail of the error.

#### Scenario: Identifier of the log
- **WHEN** an organizer saves a project and the server answers with status 500 and the identifier `k3Jx9QmT2vLp7RaB`
- **THEN** the form shows "This did not work. If it happens again, tell the operator the error k3Jx9QmT2vLp7RaB." and keeps every value

### Requirement: Request without a usable answer
A request without an answer, with a status from 500 without an identifier or with an answer that the client cannot read SHALL show "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", which the catalog holds as `error-unexpected`.

#### Scenario: No answer
- **WHEN** an organizer saves a project while the server does not answer
- **THEN** the form shows "The server did not answer. Try again in a moment." and keeps every value

#### Scenario: Answer of a proxy
- **WHEN** an organizer saves a project and a proxy answers with status 502 and an HTML page
- **THEN** the form shows "The server did not answer. Try again in a moment."

### Requirement: Refusal without a reason
A refusal without a known reason SHALL show "This was not accepted. Reload the page and try again.", in German "Das wurde nicht angenommen. Lade die Seite neu und versuch es noch einmal." A form SHALL show "This was not accepted. Note your entries and reload the page, because it then loses them.", in German "Das wurde nicht angenommen. Notiere deine Eingaben und lade die Seite neu, denn dabei gehen sie verloren.", instead.

#### Scenario: Request the server cannot read
- **WHEN** an organizer saves a project, a member, a section, a gathering, the settings or a response and the server answers with status 422 and an empty list of errors
- **THEN** each form shows the text for a form and keeps every value

#### Scenario: Reason the client does not know
- **WHEN** the server refuses "Send reminders" with a code that the open page does not know yet
- **THEN** the dialog shows "This was not accepted. Reload the page and try again."

### Requirement: Refusal because of the address
An answer with status 403 SHALL show "Nothing is accepted from the address of this page. Tell the operator.", in German "Von der Adresse dieser Seite wird nichts angenommen. Sag dem Betreiber Bescheid." The text SHALL NOT ask to reload the page, because a reload keeps the address.

#### Scenario: Wrong address of the instance
- **WHEN** the server answers an action with status 403, because the page has another address than the one the operator set
- **THEN** the control shows "Nothing is accepted from the address of this page. Tell the operator.", in German "Von der Adresse dieser Seite wird nichts angenommen. Sag dem Betreiber Bescheid."

### Requirement: Content stays after a failed reload
When data that already show load again and that load ends without an answer or with a status other than 200, 401 and 404, a page or an area that uses them SHALL keep its content and show the warning of "Warning about the last state". An alert in place of a list SHALL show only while the list has never loaded or while "Alert in place of old data" asks for it, and SHALL stay while "Try again" runs.

#### Scenario: Responses fail to load again
- **WHEN** the page of a gathering shows its responses, they load again and the server answers with status 500
- **THEN** the page still shows the responses, with the warning about the last state below their heading

#### Scenario: Address that shows is opened again
- **WHEN** the step "Check the invitation" shows, a navigation leads to the same address and the gathering or the project fails to load again
- **THEN** the step stays with the warning about the last state above the page and no error page shows

#### Scenario: List with an alert
- **WHEN** an organizer opens the list of members for the first time and the server answers with status 500
- **THEN** the alert "The server did not answer. Try again in a moment." stands in place of the list

#### Scenario: Retry of a list
- **WHEN** the organizer presses "Try again" in that alert and the request has no answer yet
- **THEN** the alert stays and its button is locked

### Requirement: Failure of an area
A failed area SHALL show in its place the text "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", with "Try again", in German "Erneut versuchen", which loads only this area. The failure SHALL stay while the retry runs, and no skeleton SHALL come back. The focus after the retry follows "Focus after a successful retry of a part" and "Focus after a retry that fails again".

#### Scenario: Retry runs
- **WHEN** an organizer presses "Try again" in a failed area and the request has no answer after 1 second
- **THEN** the failure still stands, "Try again" is locked and no skeleton shows

#### Scenario: Retry works
- **WHEN** that request then succeeds
- **THEN** the content stands in place of the failure and the heading of the area has the focus

#### Scenario: Retry fails
- **WHEN** that request then fails
- **THEN** the failure stands and "Try again" is enabled and has the focus

#### Scenario: Two failed areas
- **WHEN** two areas of a page failed and an organizer presses "Try again" in one of them
- **THEN** only the requests of that area go out and the failure of the other area stays

### Requirement: Failure of an area for a screen reader
The failure of an area SHALL appear in a region with `role="alert"` that stood on the page before the text. The name of the area SHALL precede the text for a screen reader only. The region SHALL hold neither the button nor the skeleton.

#### Scenario: Name before the text
- **WHEN** the responses of a gathering fail
- **THEN** the region with `role="alert"` reads "Responses: The server did not answer. Try again in a moment.", in German "Rückmeldungen: Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", and the visible text has no name in front

#### Scenario: Section that needs its own data
- **WHEN** the gatherings fail on the page of a member in a project
- **THEN** the region with `role="alert"` reads "Link to the project: The server did not answer. Try again in a moment."

#### Scenario: Area failed before the page appeared
- **WHEN** the responses fail 0.2 seconds after the press and the gathering answers after 0.5 seconds
- **THEN** the region with `role="alert"` is empty when the page appears and receives the text afterwards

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
- **THEN** each question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and its confirming button is enabled and has the focus

#### Scenario: Refusal
- **WHEN** an organizer confirms the question of "Send invitation" and the server refuses it with the code `ended`
- **THEN** the question stays open with "This gathering has ended and can no longer change." and "Back" has the focus

### Requirement: Warning about the last state
When data that a page shows fail to load again, a warning SHALL say "The server did not answer. You see the last state.", in German "Der Server hat nicht geantwortet. Du siehst den letzten Stand." It SHALL hold "Try again", in German "Erneut versuchen". The content and every input SHALL stay and the focus SHALL not move. The warning SHALL go once the data have loaded, also when that load started on its own. While data load again on their own, nothing SHALL show it.

#### Scenario: Reload fails
- **WHEN** the list of members shows, it loads again and the server answers with status 500
- **THEN** the list stays, an `Alert` of the kind warning shows the text with "Try again" and the focus stays where it was

#### Scenario: Later load works on its own
- **WHEN** that warning stands and a load that nobody pressed for succeeds
- **THEN** the warning is gone and the focus stays where it was

#### Scenario: Load in the background
- **WHEN** data of an open page load again and have no answer after 1 second
- **THEN** the page shows no sign of it

#### Scenario: Form with input
- **WHEN** an organizer has changed a field in a form, the data of the form load again and the server does not answer
- **THEN** the changed field stays and the warning stands above the page

### Requirement: Warning about the last state for a screen reader
The text of the warning SHALL appear in a region with `role="alert"` that stood on the page before it. For a warning in an area the name of the area SHALL precede the text for a screen reader only. The region SHALL hold neither the button nor the status of its load.

#### Scenario: Area out of date
- **WHEN** only the responses of a gathering fail to load again
- **THEN** the region with `role="alert"` reads "Responses: The server did not answer. You see the last state." and holds no button and no element with `role="status"`

### Requirement: Fault in the client
When the client itself fails while it shows a page, the page SHALL show the main heading "This page cannot be shown", in German "Diese Seite lässt sich nicht anzeigen", and the text "An error occurred. If it happens again, tell the operator.", in German "Ein Fehler ist aufgetreten. Passiert es wieder, sag dem Betreiber Bescheid." A page whose request failed SHALL keep the texts of "Page that does not load".

#### Scenario: Exception while a page renders
- **WHEN** the code of a page throws an exception that no request caused
- **THEN** the page shows this heading and this text in the frame it had, a screen reader announces the text, and "The server did not answer" shows nowhere

#### Scenario: Request without an answer
- **WHEN** the request for the data of a page fails without an answer, and once more with an answer that the client cannot read
- **THEN** the page shows "The page is not loading right now" and "Try again"
