# Spec Delta

## MODIFIED Requirements

### Requirement: Focus after a failed save of a gathering
After a save of the form of a gathering that fails and shows its text in the alert region below the buttons, the focus SHALL lie on the pressed button, "Save" or "Save & add another", once it is enabled again. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer enters the title "Probe" in the form of a new gathering, presses "Save" and the server answers `POST /api/gatherings` with status 500
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Failed save and add another
- **WHEN** an organizer enters the title "Probe" in the form of a new gathering, presses "Save & add another" and the server answers `POST /api/gatherings` with status 500
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save & add another" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new gathering with 422 for the field "Title"
- **THEN** the field "Title" has the focus

### Requirement: Alert region cleared by each press
Each press of "Save" or "Save & add another" SHALL empty the alert region below the buttons when it starts. A refusal that repeats the text of the one before SHALL then show as a new alert, so a screen reader announces it again.

#### Scenario: Same failure twice
- **WHEN** an organizer presses "Save" in the form of a new gathering, the server answers with status 500, the organizer presses "Save" again and the server answers with status 500 again
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." after each press, and the alert after the second press is a new element that replaced the first

### Requirement: Section and question to delete a gathering
The overview of a gathering SHALL show a section "Delete gathering", in German "Treffen löschen", below the section of invitations, in every state of the gathering, once the overview of the responses has loaded. Its button "Delete gathering" SHALL open the question "Delete {title}?", in German "{title} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the section as its description. It SHALL sit outside the page header.

#### Scenario: Section in every state
- **WHEN** an organizer opens an open gathering, a cancelled one and an ended one
- **THEN** each overview shows the heading "Delete gathering" with the button "Delete gathering", in German "Treffen löschen", with the variant `outline`, and the header of a cancelled or ended gathering still shows no "Edit gathering"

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
- **THEN** the question stays open and shows "Adunata could not do this. If it happens again, tell the operator the error {id}." inside the dialog, and the overview stays behind it

#### Scenario: Gathering deleted meanwhile
- **WHEN** the server answers the deletion with status 404
- **THEN** the gathering list opens as after a deletion

### Requirement: Form of a gathering reads the counts
The form of a stored gathering SHALL take whether members are invited and how many from the counts of that gathering. While the counts load, Save and "Save & add another", in German "Speichern & Weiter", SHALL wait for them, as they wait for the list of projects. When the counts fail to load, the form SHALL treat the save as a save without a usable list of projects. When the counts answer with status 404, the form SHALL show "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", instead.

#### Scenario: Join of a gathering with invited members
- **WHEN** an organizer ticks a project in the form of a gathering whose counts sum to 3 and presses Save
- **THEN** the step "Check the change" opens, as it does for a gathering with invited members

#### Scenario: Gathering without invitations
- **WHEN** an organizer ticks a project in the form of a gathering whose counts are all 0 and presses Save
- **THEN** the gathering is saved without the step

#### Scenario: Counts fail to load
- **WHEN** the counts of the gathering fail to load and the organizer presses Save
- **THEN** the form saves nothing and shows what it shows for a save without a usable list of projects

#### Scenario: Counts of a deleted gathering
- **WHEN** another organizer deleted the gathering, its counts answer with status 404 and the organizer presses Save
- **THEN** the form saves nothing and shows "This gathering no longer exists."
