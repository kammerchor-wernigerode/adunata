# Spec Delta

## ADDED Requirements

### Requirement: Notice after changing a gathering from a project
After the save of a changed gathering whose form was opened from its row on the page of a project, the page of the project SHALL show the notice of `gathering-saved` as "Notice after saving a gathering from a project" describes, with its first sentence alone.

#### Scenario: Return after changing a gathering
- **WHEN** an organizer opens the form of "Probe" on 5 December 2026 with 3 notified members from its row on the page of the project Weihnachtsoratorium, changes the description and saves
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved." and the notice holds no second sentence

## MODIFIED Requirements

### Requirement: Create a gathering from a project
"Create gathering" on the page of a project SHALL open the form of a new gathering with this project ticked. That form SHALL never send a save that leaves out this project, unless the organizer removed its tick, the first list of projects does not hold it or the server refused it as deleted.

#### Scenario: Create from the project
- **WHEN** an organizer chooses "Create gathering" on the page of the project Weihnachtsoratorium
- **THEN** the form of a new gathering opens with Weihnachtsoratorium ticked

#### Scenario: Removed tick
- **WHEN** the organizer removes the tick of Sommer in the form of a new gathering opened from the page of Sommer and presses "Save"
- **THEN** the form stores the gathering in no project and opens the page of the gathering

#### Scenario: Form without a project of origin
- **WHEN** an organizer opens the form of a new gathering from the list of gatherings and presses "Save" while `GET /api/projects` loads again and has not answered or has failed
- **THEN** the form sends `POST /api/gatherings` without waiting and opens the page of the gathering

#### Scenario: Awaited list without the project of origin
- **WHEN** an organizer opens `/gatherings/new?project=7`, the list of projects does not hold the project with the id 7, and the organizer enters the title "Probe" and presses "Save"
- **THEN** the form sends one `POST /api/gatherings` whose `projectIds` are `[]` and opens the page of the stored gathering

### Requirement: Page opened after saving from a project
"Save" in the form of a new gathering SHALL open the page of the project only when the gathering the server stored lies in the project the form was opened from, otherwise the page of the gathering.

#### Scenario: Stored outside the project
- **WHEN** the organizer presses "Save" in the form of a new gathering opened from the page of Sommer with Sommer ticked and the server answers with a stored gathering whose `projectIds` do not hold Sommer
- **THEN** the page of the gathering opens and the page of Sommer does not

### Requirement: Notice after saving a gathering from a project
After the save of a new gathering from the page of a project, the page of the project SHALL show the notice of `gathering-saved`, such as "Probe, Sat, December 5, 2026 saved.", as a success alert with `data-arrival-focus`. When members stand at the gathering, the notice SHALL go on with "3 members of the line-up stand at it, not notified yet.", in German "3 Mitwirkende stehen daran, noch nicht benachrichtigt.", with the number of its invitations.

#### Scenario: Return after saving
- **WHEN** an organizer saves a new gathering with the title "Probe" on 5 December 2026 from the page of the project Weihnachtsoratorium while the line-up is empty
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved." and lists the gathering under "Upcoming"

#### Scenario: Return after saving with a line-up
- **WHEN** an organizer saves a new gathering with the title "Probe" on 5 December 2026 from the page of the project Weihnachtsoratorium while the line-up holds 3 active members
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved. 3 members of the line-up stand at it, not notified yet."

### Requirement: Cancel in the form of a gathering from a project
"Cancel" in the form of a new gathering opened from the page of a project SHALL open the page of the project. Once the server refused the project of origin as deleted or the first list of projects does not hold it, "Cancel" SHALL open the list of gatherings.

#### Scenario: Cancel returns to the project
- **WHEN** an organizer presses "Cancel" in the form of a new gathering opened from the page of a project
- **THEN** the page of the project opens

#### Scenario: Cancel while the list of projects fails
- **WHEN** `GET /api/projects` failed again while the form was open and the organizer presses "Cancel" in the form of a new gathering opened from the page of the project with the id 7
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
