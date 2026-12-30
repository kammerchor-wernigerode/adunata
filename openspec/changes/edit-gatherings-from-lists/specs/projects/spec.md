# Spec Delta

## MODIFIED Requirements

### Requirement: Page opened after saving from a project
"Save" in the form of a new gathering SHALL open the page of the project only when the gathering the server stored lies in the project the form was opened from, otherwise the page of the gathering.

#### Scenario: Stored outside the project
- **WHEN** the organizer presses "Save" in the form of a new gathering opened from the page of Sommer with Sommer ticked and the server answers with a stored gathering whose `projectIds` do not hold Sommer
- **THEN** the page of the gathering opens and the page of Sommer does not

### Requirement: Notice after saving a gathering from a project
After a save from the page of a project, the page of the project SHALL show the notice of `gathering-saved`, such as "Probe, Sat, December 5, 2026 saved.", as a success alert with `data-arrival-focus`. After the save of a new gathering at which members stand, the notice SHALL go on with "3 members of the line-up stand at it, not notified yet.", in German "3 Mitwirkende stehen daran, noch nicht benachrichtigt.", with the number of its invitations. After the save of a changed gathering it SHALL hold the first sentence alone.

#### Scenario: Return after saving
- **WHEN** an organizer saves a new gathering with the title "Probe" on 5 December 2026 from the page of the project Weihnachtsoratorium while the line-up is empty
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved." and lists the gathering under "Upcoming"

#### Scenario: Return after saving with a line-up
- **WHEN** an organizer saves a new gathering with the title "Probe" on 5 December 2026 from the page of the project Weihnachtsoratorium while the line-up holds 3 active members
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved. 3 members of the line-up stand at it, not notified yet."

#### Scenario: Return after changing a gathering
- **WHEN** an organizer opens the form of "Probe" on 5 December 2026 with 3 notified members from its row on the page of the project Weihnachtsoratorium, changes the description and saves
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved." and the notice holds no second sentence

### Requirement: Cancel in the form of a gathering from a project
"Cancel" in the form of a new gathering opened from the page of a project SHALL open the page of the project, also while the list of projects loads and after it failed to load. Once the server refused the project of origin as deleted or the first list of projects does not hold it, "Cancel" SHALL open the list of gatherings.

#### Scenario: Cancel returns to the project
- **WHEN** an organizer presses "Cancel" in the form of a new gathering opened from the page of a project
- **THEN** the page of the project opens

#### Scenario: Cancel while the list of projects fails
- **WHEN** `GET /api/projects` failed and the organizer presses "Cancel" in the form of a new gathering opened from the page of the project with the id 7
- **THEN** the address `/projects/7` opens

#### Scenario: Cancel after the project of origin was deleted
- **WHEN** an organizer opens the form of a new gathering from the page of the project Sommer, the server answers "Save" that Sommer no longer exists and the organizer presses "Cancel"
- **THEN** the list of gatherings opens

#### Scenario: Cancel when the first list of projects lacks the project of origin
- **WHEN** an organizer opens the form of a new gathering from the page of the project with the id 7, the first list of projects does not hold it and the organizer presses "Cancel"
- **THEN** the list of gatherings opens

### Requirement: Saving from the step
"Save and add to the project" SHALL save the gathering with every change of the form and the join in one transaction with the confirmation of the check. It SHALL then go where "Save" of the form goes and SHALL carry the notice "{title}, {span} saved.", as the catalog holds `gathering-saved`, which the page that opens, the page of the project, the gathering list or the overview of the gathering, shows as its notice. Both buttons SHALL be disabled while the save runs.

#### Scenario: Save from the step
- **WHEN** an organizer chooses "Save and add to the project" in the step of "Adventssingen" from 6 to 7 December 2027, whose form was opened from its overview
- **THEN** the overview of "Adventssingen" opens and shows the notice "Adventssingen, 6–7 December 2027 saved." with the span as the form writes it

#### Scenario: Save from the step of a form opened from the list
- **WHEN** an organizer opens the form of "Adventssingen" from its row in the gathering list and chooses "Save and add to the project" in the step
- **THEN** the gathering list opens and shows the notice that names "Adventssingen" as saved
