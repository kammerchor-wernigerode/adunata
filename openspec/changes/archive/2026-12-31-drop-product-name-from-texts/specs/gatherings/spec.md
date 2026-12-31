# Spec Delta

## MODIFIED Requirements

### Requirement: Focus after a failed save of a gathering
After a save of the form of a gathering that fails and shows its text in the alert region below the buttons, the focus SHALL lie on the pressed button, "Save" or "Save & add another", once it is enabled again. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer enters the title "Probe" in the form of a new gathering, presses "Save" and the server answers `POST /api/gatherings` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Failed save and add another
- **WHEN** an organizer enters the title "Probe" in the form of a new gathering, presses "Save & add another" and the server answers `POST /api/gatherings` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save & add another" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new gathering with 422 for the field "Title"
- **THEN** the field "Title" has the focus

### Requirement: Alert region cleared by each press
Each press of "Save" or "Save & add another" SHALL empty the alert region below the buttons when it starts. A refusal that repeats the text of the one before SHALL then show as a new alert, so a screen reader announces it again.

#### Scenario: Same failure twice
- **WHEN** an organizer presses "Save" in the form of a new gathering, the server answers with status 500, the organizer presses "Save" again and the server answers with status 500 again
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." after each press, and the alert after the second press is a new element that replaced the first

### Requirement: Question to delete a gathering
The button "Delete gathering" of the section "Delete gathering" SHALL open the question "Delete {title}?", in German "{title} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence as its description.

#### Scenario: Question
- **WHEN** an organizer presses "Delete gathering" on the overview of an open gathering "Probenwochenende" with 12 notified invitations
- **THEN** no request to delete goes out and the question "Delete Probenwochenende?", in German "Probenwochenende löschen?", shows "12 members get the cancellation mail. All responses are lost." and the buttons "Back", in German "Zurück", and "Delete gathering"

#### Scenario: Delete
- **WHEN** the organizer presses "Delete gathering" in the question
- **THEN** the request `DELETE /api/gatherings/{id}` goes out once and the gathering list opens

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out, the gathering stays and the section shows no message about it

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the question stays open and shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog, and the overview stays behind it

#### Scenario: Gathering deleted meanwhile
- **WHEN** the server answers the deletion with status 404
- **THEN** the gathering list opens as after a deletion

### Requirement: Time zone refused by the server
A time zone that the server refuses SHALL show "This time zone is unknown. Choose another one.", in German "Diese Zeitzone ist unbekannt. Wähle eine andere.", below its own field and not below the other one, and the tick SHALL be set so that the field shows. Choosing another zone SHALL remove the message.

#### Scenario: Refused time zone of the end
- **WHEN** the server refuses the time zone of the end with the error code `unknownTimeZone`
- **THEN** the field "Time zone of the end" shows "This time zone is unknown. Choose another one." and has the focus
