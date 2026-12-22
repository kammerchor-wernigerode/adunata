# Spec Delta

## MODIFIED Requirements

### Requirement: Counts in the gathering list API
The response of `GET /api/gatherings` SHALL carry for each gathering in `upcoming` and `past` the gathering and its counts `accepted`, `tentative`, `declined` and `pending`. An invitation without a response SHALL count as pending, as in the totals of the overview. The sum of the four counts SHALL be the number of invitations of the gathering. A gathering in a list and in the answers of reading, creating and changing a single gathering SHALL carry the data of the gathering and the ids and names of its projects, and neither whether members are invited nor how many.

#### Scenario: Counts match the overview
- **WHEN** a gathering has 5 accepted, 2 tentative, 2 declined and 5 invitations without a response
- **THEN** its entry in `GET /api/gatherings` carries the counts 5, 2, 2 and 5, the same as the totals of its overview

#### Scenario: No invitations
- **WHEN** a gathering has no invitations
- **THEN** its entry carries four counts of 0

#### Scenario: Single gathering unchanged
- **WHEN** an organizer reads a gathering with `GET /api/gatherings/{id}`
- **THEN** the response carries no counts

#### Scenario: Gathering with invited members
- **WHEN** an organizer reads a gathering with three invited members with `GET /api/gatherings/{id}` and in `GET /api/gatherings`
- **THEN** the gathering holds neither `invited` nor `invitationCount` in either response

## ADDED Requirements

### Requirement: Counts of one gathering in the API
`GET /api/gatherings/{id}/counts` SHALL return the counts `accepted`, `tentative`, `declined`, `pending` and `notified` of that gathering, with the same values as its entry in `GET /api/gatherings`. Only an organizer with a session SHALL read them. An unknown gathering SHALL answer with status 404.

#### Scenario: Counts of a gathering with invitations
- **WHEN** an organizer reads the counts of a gathering with 5 accepted, 2 tentative, 2 declined and 5 invitations without a response, of which 9 are notified
- **THEN** the response carries the counts 5, 2, 2 and 5 and `notified` 9, the same as the entry of the gathering in `GET /api/gatherings`

#### Scenario: Gathering without invitations
- **WHEN** an organizer reads the counts of a gathering that has no invitation
- **THEN** every count is 0

#### Scenario: Member taken out
- **WHEN** an organizer reads the counts of a gathering where one of three invited members is taken out
- **THEN** the four counts of answers sum to 2

#### Scenario: Unknown gathering
- **WHEN** an organizer reads the counts of a gathering that does not exist
- **THEN** Adunata answers with status 404

#### Scenario: No organizer session
- **WHEN** the request comes without a valid organizer session
- **THEN** Adunata answers with status 401

### Requirement: Form of a gathering reads the counts
The form of a stored gathering SHALL take whether members are invited and how many from the counts of that gathering. While the counts load, Save and "Save & add another", in German "Speichern & Weiter", SHALL wait for them, as they wait for the list of projects. When the counts fail to load, the form SHALL treat the save as a save without a usable list of projects.

#### Scenario: Join of a gathering with invited members
- **WHEN** an organizer ticks a project in the form of a gathering whose counts sum to 3 and presses Save
- **THEN** the step "Check the change" opens, as it does for a gathering with invited members

#### Scenario: Gathering without invitations
- **WHEN** an organizer ticks a project in the form of a gathering whose counts are all 0 and presses Save
- **THEN** the gathering is saved without the step

#### Scenario: Counts fail to load
- **WHEN** the counts of the gathering fail to load and the organizer presses Save
- **THEN** the form saves nothing and shows what it shows for a save without a usable list of projects

### Requirement: Preview below the field of projects while the counts load
The preview below the field of projects of a stored gathering SHALL show no sentence until the counts of the gathering are there. When the counts arrive without an action of the organizer, the preview SHALL show its sentence and its live region SHALL announce nothing. When the counts fail to load, the preview SHALL show no sentence.

#### Scenario: Counts still loading
- **WHEN** an organizer opens the form of a stored gathering and ticks a project before the counts arrived
- **THEN** the preview shows no sentence and announces nothing

#### Scenario: Counts arrive
- **WHEN** the counts arrive while a project is ticked
- **THEN** the preview shows the sentence for that tick and the live region stays silent until the organizer changes a tick

### Requirement: Counts in the notice after a save
After a successful save that returns to the page of a project the form SHALL read the counts of the saved gathering and build the notice of the save from them. When that read fails, the save SHALL count as done and the notice SHALL show only its first sentence. After a save, a cancellation and a change of invitations, the client SHALL read the counts of the gathering again where it shows them.

#### Scenario: New gathering in a project with a line-up
- **WHEN** an organizer creates a gathering from the page of a project whose line-up has three active members
- **THEN** the page of the project shows "3 members of the line-up stand at it, not notified yet." in the notice, in German "3 Mitwirkende stehen daran, noch nicht benachrichtigt."

#### Scenario: Counts fail after the save
- **WHEN** the gathering is saved and the read of its counts fails
- **THEN** the page of the project opens with the notice of `gathering-saved` and without a second sentence
