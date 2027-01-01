# Spec Delta

## ADDED Requirements

### Requirement: Head of the gathering list while the list loads
While the list loads, the head of the page SHALL show "Gatherings", in German "Treffen", "Create project", in German "Projekt anlegen", and "Create gathering", in German "Treffen anlegen". "Create gathering" SHALL leave the head only once the answer says that neither a gathering nor a project exists, as "Empty gathering list" requires.

#### Scenario: List without an answer
- **WHEN** an organizer opens the gathering list and it has no answer after 1 second
- **THEN** both links stand in the head, and "Create gathering" opens `/gatherings/new`

#### Scenario: Nothing exists
- **WHEN** the list then answers without a gathering and without a project
- **THEN** the head holds "Create project" alone and the card "No gatherings yet", in German "Noch keine Treffen", holds "Create gathering"

### Requirement: Skeleton of the gathering list
The skeleton of the gathering list SHALL be one section, a heading and a card with five rows. Each row SHALL have the date block, two lines, the numbers of the responses and the place of the button to edit. The skeleton SHALL show no second section, because not every list has one. The rows are an estimate and MAY move when the list arrives.

#### Scenario: Device that knows no projects
- **WHEN** the device does not know that projects exist and the gathering list has no answer after 1 second at 1280 px and at 390 px
- **THEN** the skeleton shows one heading and one card with five rows, and no place for the choice "Order", in German "Ordnen"

#### Scenario: Parts stay in place
- **WHEN** the list then answers with one upcoming gathering and no project
- **THEN** the heading and the card have the same top edge before and after, within 1 px

### Requirement: Projects in the skeleton of the gathering list
When the device knows that projects exist, the skeleton SHALL show bars for the choice "Order", in German "Ordnen", above the section. When the remembered order is "By project", in German "Nach Projekt", it SHALL also show the line of a project between the heading and the card.

#### Scenario: Order by project
- **WHEN** the device knows that projects exist, remembers "By project" and the gathering list arrives after its skeleton with a current project that has a gathering, at 1280 px and at 390 px
- **THEN** the choice, the heading, the line of the project and the card have the same top edge before and after, within 1 px

#### Scenario: Order by date
- **WHEN** the device knows that projects exist and remembers "By date", in German "Nach Datum", and the skeleton shows
- **THEN** it shows the bars for the choice and no line of a project

### Requirement: Projects remembered by the gathering list
Each answer of the gathering list SHALL set whether the device knows that projects exist, also when none exists any more.

#### Scenario: First project
- **WHEN** the gathering list loads with a project, and the organizer opens it in a new session of the browser and it has no answer after 1 second
- **THEN** the skeleton shows the bars for the choice "Order", in German "Ordnen"

#### Scenario: Last project deleted
- **WHEN** the device knows that projects exist and the gathering list loads without a project
- **THEN** the record of "Remembered shape" of `user-interface` says that no projects exist, and the next skeleton of the list shows no bars for the choice

### Requirement: Form of a gathering while it loads
The page of a new gathering SHALL show "Create gathering", in German "Treffen anlegen", at once and the skeleton of the form below it. The page to edit a gathering SHALL be a skeleton as a whole until the gathering and its counts are there, because its title names the gathering. Once they are, the title SHALL stand for real above the skeleton of the form until the form appears.

#### Scenario: Gathering is missing
- **WHEN** an organizer opens the form of a stored gathering and the gathering has no answer after 1 second
- **THEN** the main area shows a skeleton of the title and of the form, without a main heading

#### Scenario: Only the projects are missing
- **WHEN** the gathering and its counts then answer and the list of projects does not
- **THEN** the title "Edit {title}", in German "{title} bearbeiten", stands above the skeleton of the form

### Requirement: Skeleton of the form of a gathering
The form of a new and of a stored gathering SHALL share one skeleton, a card with bars for the labels, the fields and the buttons. It SHALL show the group of the projects only when the device knows that projects exist. That knowledge is an estimate, and where it is wrong the other fields MAY move.

#### Scenario: Projects known
- **WHEN** the device knows that projects exist and the skeleton of the form shows at 1280 px and at 390 px
- **THEN** the group of the projects stands where the form has it, at the right at 1280 px and above the other fields at 390 px

#### Scenario: Projects unknown
- **WHEN** the device does not know that projects exist and the skeleton of the form shows
- **THEN** it holds no group of the projects, and the label and the field "Title", in German "Titel", have the same top edge once the form of an instance without projects has arrived, within 1 px

### Requirement: Time zone as a part of the form of a gathering
The time zone of the instance SHALL be a part of the form of a stored gathering with times, so its fields do not appear later than the others. When it fails, the form SHALL appear without these fields and without a notice. The form of a gathering without times SHALL not wait for it.

#### Scenario: Time zone is missing
- **WHEN** an organizer opens the form of a gathering with times and only the time zone of the instance has no answer after 1 second
- **THEN** the skeleton of the form stands, and the form then appears together with "Start or end in another time zone", in German "Beginn oder Ende in einer anderen Zeitzone"

#### Scenario: Time zone fails
- **WHEN** the request for the time zone fails for such a gathering
- **THEN** the form appears with its times and without that checkbox

#### Scenario: Gathering without times
- **WHEN** an organizer opens the form of a gathering without times and only the time zone has no answer
- **THEN** the form shows without waiting for it

### Requirement: Project of origin while the list of projects is missing
Until a list of projects has answered since the form opened, the form of a gathering SHALL treat the project from whose page it was opened as existing. A new gathering SHALL then be saved in this project, and "Cancel", in German "Abbrechen", SHALL open its page. An older list whose reload failed SHALL not count as an answer. Once a list answers without this project, its tick SHALL go. The projects of a stored gathering SHALL stay its projects in a save while the list is missing.

#### Scenario: Save without the list
- **WHEN** an organizer opens the form of a new gathering from the page of the project Sommer with the id 7, the list of projects fails and the organizer fills in the form and presses "Save"
- **THEN** the form sends `projectIds` with 7

#### Scenario: Stored gathering
- **WHEN** an organizer opens the form of a gathering in the project Sommer, the list of projects fails and the organizer changes the title and presses "Save"
- **THEN** the gathering still lies in Sommer

#### Scenario: List without the project
- **WHEN** an organizer opens `/gatherings/new?project=7`, the list of projects fails, "Try again", in German "Erneut versuchen", loads a list without a project with the id 7 and the organizer saves
- **THEN** the form sends `projectIds` without 7

### Requirement: Project refused while the list of projects is missing
When the server refuses a deleted project while the field "Projects", in German "Projekte", shows the notice of a failed list, the error SHALL stand below the notice and SHALL have the focus, also once the list has loaded. Where the client does not know the name of the project, the error SHALL read "This project no longer exists.", in German "Dieses Projekt gibt es nicht mehr."

#### Scenario: Unknown name
- **WHEN** an organizer opens `/gatherings/new?project=7`, the list of projects fails, the organizer saves and the server answers that the project no longer exists, and the list fails again
- **THEN** "This project no longer exists." stands below the notice and has the focus, and the next "Save" sends `projectIds` without 7

#### Scenario: Name of a stored gathering
- **WHEN** the same happens in the form of a stored gathering that lies in the project Sommer
- **THEN** the error reads "The project Sommer no longer exists. Its tick is removed. Save again.", in German "Das Projekt Sommer gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal."

## MODIFIED Requirements

### Requirement: Data of the form of a gathering
A stored gathering and its counts SHALL be critical for its form. When one of them fails as the form opens, also while the client holds older data, the notice of "Page that does not load" of `user-interface` SHALL replace the form, and after status 404 the page for a missing record. The list of projects SHALL be secondary. When it fails without an older list, the field "Projects", in German "Projekte", SHALL show the notice of "Failure of a part of a form" in place of its checkboxes.

#### Scenario: List of projects fails
- **WHEN** an organizer opens the form of a new gathering, and once more the form of a stored one, and `GET /api/projects` fails
- **THEN** the form shows with "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", and "Try again", in German "Erneut versuchen", at the field "Projects" before "Title", and every other field and "Save" work

#### Scenario: Counts fail
- **WHEN** an organizer opens the form of a stored gathering and its counts fail to load
- **THEN** the page shows "The page is not loading right now" with "Try again" and no form

#### Scenario: Retry from the page of a project
- **WHEN** an organizer opens the form of a new gathering from the page of the project Sommer, the list of projects fails, the organizer presses "Try again" and the list loads
- **THEN** the field shows its checkboxes with Sommer ticked, and its `legend` "Projects" has the focus

#### Scenario: Retry without a project
- **WHEN** an organizer presses "Try again" at the field and the list loads without a project
- **THEN** the field is gone and the main heading has the focus

#### Scenario: Older list without the project of origin
- **WHEN** the client holds an older list of projects without Sommer, an organizer opens the form of a new gathering from the page of Sommer and the list fails to load again
- **THEN** the form shows the older list with the warning about the last state above the page, and a save stores the gathering in Sommer
