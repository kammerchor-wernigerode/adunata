## ADDED Requirements

### Requirement: Focus after a failed save of a member
After a save of the form of a member that ends with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer fills in the form of a new member, presses "Save" and the server answers `POST /api/members` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save" is enabled and has the focus

#### Scenario: Failed save of a change
- **WHEN** an organizer changes the first name in the form of an existing member, presses "Save" and the server answers `PUT /api/members/{id}` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new member with 422 for the field "Mail address"
- **THEN** the field "Mail address" has the focus
