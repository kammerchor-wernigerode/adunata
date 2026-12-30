# Spec Delta

## MODIFIED Requirements

### Requirement: Return to a form left during a wait
An answer that arrives while the form of a gathering is left SHALL still show in the form and in the step "Check the change". An organizer who comes back before the next page opened SHALL find a stored gathering named as saved and SHALL never store it twice. An answer that stores nothing SHALL leave the form usable without a saved line.

#### Scenario: Back after a save stored while away
- **WHEN** an organizer presses "Save" in the form of a new gathering, chooses "Gatherings" in the header while `POST /api/gatherings` has not answered yet, the server answers 201 and the organizer goes back before the list of gatherings opened
- **THEN** the form names the gathering as saved, its days are empty, "Save" is enabled and exactly one `POST /api/gatherings` went out

#### Scenario: Back after the step saved while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, the save answers 200 and the organizer goes back before the list of gatherings opened
- **THEN** the step is closed, the form names the gathering as saved and "Save" is enabled

#### Scenario: Back after the step failed while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, the save answers 500 and the organizer goes back before the list of gatherings opened
- **THEN** the step shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled

#### Scenario: Back after the step opened while away
- **WHEN** an organizer ticks Weihnachtsoratorium in the form of a gathering with invited members and chooses "Save", chooses "Gatherings" in the header while the check of the join has not answered yet, the check answers with members who enter and the organizer goes back before the list of gatherings opened
- **THEN** the step "Check the change" is open, "Save and add to the project" is enabled and no `PUT /api/gatherings/{id}` went out

#### Scenario: Back after the step was refused as changed while away
- **WHEN** the server refuses the save from the step with `changed` while the organizer chose "Gatherings" in the header, and the organizer goes back before the list of gatherings opened
- **THEN** no further check of the join went out, the step is closed and "Save" of the form is enabled

#### Scenario: Back after the session ended while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, and the save answers 401 before the list of gatherings opened
- **THEN** the sign-in page opens, says that the last change is not saved, and the list of gatherings opens after the next sign-in
