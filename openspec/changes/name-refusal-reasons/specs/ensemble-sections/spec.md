# Spec Delta

## MODIFIED Requirements

### Requirement: Focus after a failed save of a section
After a save of the form of a section that fails and shows its text in the alert region of its bar, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the field "Name".

#### Scenario: Failed save
- **WHEN** an organizer enters the name "Alto" in the form of a new section, presses "Save" and the server answers `POST /api/sections` with status 500
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Refused name keeps the focus
- **WHEN** the server refuses a save of the form of a new section with 422 for the name
- **THEN** the field "Name" has the focus
