# Spec Delta

## ADDED Requirements

### Requirement: Refused language of a member
When the server refuses the language of a member with the code `invalid`, the form SHALL show "This language is not available. Choose another one.", in German "Diese Sprache gibt es hier nicht. Wähle eine andere.", at the field "Language of mail", in German "Sprache der Mails", which gets `aria-invalid="true"` and the focus.

#### Scenario: Language refused
- **WHEN** an organizer saves a member and the server refuses the language with the code `invalid`
- **THEN** the field "Language of mail" has `aria-invalid="true"` and the focus and shows the text, and every value stays

## MODIFIED Requirements

### Requirement: One load on a failed reload of the member list
When "Members", in German "Mitglieder", in the header reloads the open member list and the load fails, Adunata SHALL load the members once and SHALL NOT start a second load after the failure. The repeated attempts the client makes within one load count as part of that load. The page SHALL name the failure with "Adunata did not answer. Try again in a moment.", in German "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal.".

#### Scenario: Reload answered with an error status
- **WHEN** an organizer on `/members` chooses "Members" in the header and the server answers `GET /api/members` with status 500
- **THEN** exactly one more request `GET /api/members` goes out and the page shows "Adunata did not answer. Try again in a moment."

#### Scenario: Reload without an answer
- **WHEN** an organizer on `/members` chooses "Members" in the header and every request `GET /api/members` fails without an answer from the server
- **THEN** Adunata loads the members once, starts no second load after that load failed and the page shows "Adunata did not answer. Try again in a moment."

### Requirement: Focus after a failed save of a member
After a save of the form of a member that fails and shows its text in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer fills in the form of a new member, presses "Save" and the server answers `POST /api/members` with status 500
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Failed save of a change
- **WHEN** an organizer changes the first name in the form of an existing member, presses "Save" and the server answers `PUT /api/members/{id}` with status 500
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new member with 422 for the field "Mail address"
- **THEN** the field "Mail address" has the focus

### Requirement: Failure after the dialog before links stop
When the save fails and no field explains it, the dialog SHALL stay open, show the text that "Text of a failed action" of `user-interface` gives, in a region with `role="alert"` and put the focus on the pressed button. When the server refuses a field, the dialog SHALL close and the form SHALL show the refusal as after every save.

#### Scenario: Server fails
- **WHEN** the organizer presses "Save without sending" and the server answers with status 500
- **THEN** the dialog shows the error and "Save without sending" is enabled and has the focus

#### Scenario: Address taken meanwhile
- **WHEN** another member got the new address while the dialog was open and the organizer presses "Save and send new links"
- **THEN** the dialog closes, the field "Mail address" names the conflict and has the focus
