## ADDED Requirements

### Requirement: Focus after a failed save of a gathering
After a save of the form of a gathering that ends with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in the alert region below the buttons, the focus SHALL lie on the pressed button, "Save" or "Save & add another", once it is enabled again. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer enters the title "Probe" in the form of a new gathering, presses "Save" and the server answers `POST /api/gatherings` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save" is enabled and has the focus

#### Scenario: Failed save and add another
- **WHEN** an organizer enters the title "Probe" in the form of a new gathering, presses "Save & add another" and the server answers `POST /api/gatherings` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save & add another" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new gathering with 422 for the field "Title"
- **THEN** the field "Title" has the focus

### Requirement: Alert region cleared by each press
Each press of "Save" or "Save & add another" SHALL empty the alert region below the buttons when it starts. A refusal that repeats the text of the one before SHALL then show as a new alert, so a screen reader announces it again.

#### Scenario: Same failure twice
- **WHEN** an organizer presses "Save" in the form of a new gathering, the server answers with status 500, the organizer presses "Save" again and the server answers with status 500 again
- **THEN** the alert region shows "Something went wrong. Try again." after each press, and the alert after the second press is a new element that replaced the first
