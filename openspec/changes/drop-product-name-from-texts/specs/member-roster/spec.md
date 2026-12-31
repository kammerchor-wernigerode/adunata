# Spec Delta

## MODIFIED Requirements

### Requirement: One load on a failed reload of the member list
When "Members", in German "Mitglieder", in the header reloads the open member list and the load fails, Adunata SHALL load the members once and SHALL NOT start a second load after the failure. The list SHALL stay with the warning about the last state of `user-interface`.

#### Scenario: Reload answered with an error status
- **WHEN** an organizer on `/members` chooses "Members" in the header and the server answers `GET /api/members` with status 500
- **THEN** exactly one more request `GET /api/members` goes out, the list stays and the page shows "The server did not answer. You see the last state."

#### Scenario: Reload without an answer
- **WHEN** an organizer on `/members` chooses "Members" in the header and every request `GET /api/members` fails without an answer from the server
- **THEN** exactly one more request `GET /api/members` goes out, the list stays and the page shows "The server did not answer. You see the last state."

### Requirement: Focus after a failed save of a member
After a save of the form of a member that fails and shows its text in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer fills in the form of a new member, presses "Save" and the server answers `POST /api/members` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Failed save of a change
- **WHEN** an organizer changes the first name in the form of an existing member, presses "Save" and the server answers `PUT /api/members/{id}` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new member with 422 for the field "Mail address"
- **THEN** the field "Mail address" has the focus

### Requirement: Dialog before links stop
When the answer to "Save" is the number of links, the form SHALL open a modal dialog and nothing SHALL be saved yet. Its title SHALL read "Send new links to {mail}?", in German "Neue Links an {mail} senden?", with the new address. Its description SHALL name the number of links that stop working and say that new links go out only where Adunata can still send a mail and that a sign-in link is not replaced.

#### Scenario: Several links
- **WHEN** an organizer changes the address of Anna Bergmann, who has 3 working mailed links, to `anna@example.net` and presses "Save"
- **THEN** a dialog with the title "Send new links to anna@example.net?" opens and its description reads "3 links that went to the old address stop working. New links go out for gatherings and projects that can still get mail. A sign-in link is not replaced.", in German "3 Links, die an die alte Adresse gingen, funktionieren dann nicht mehr. Neue Links gibt es für Treffen und Projekte, zu denen noch Mails möglich sind. Ein Anmeldelink wird nicht ersetzt."

#### Scenario: One link
- **WHEN** the member has one such link
- **THEN** the description begins with "One link that went to the old address stops working.", in German "Ein Link, der an die alte Adresse ging, funktioniert dann nicht mehr."

#### Scenario: No such link
- **WHEN** an organizer changes the address of a member without a link that stops working and presses "Save"
- **THEN** no dialog opens and the list of members opens as after every save
