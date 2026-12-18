## ADDED Requirements

### Requirement: Focus after a failed save of a project
After a save of the form of a project that ends with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 for a field of the form SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer enters the name "Sommer" in the form of a new project, presses "Save" and the server answers `POST /api/projects` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save" is enabled and has the focus

#### Scenario: Refusal without a field of the form
- **WHEN** an organizer presses "Save" in the form of a new project and the server answers with 422 for a field the form does not hold
- **THEN** the alert region shows "Something went wrong. Try again." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new project with 422 for the field "Name"
- **THEN** the field "Name" has the focus
