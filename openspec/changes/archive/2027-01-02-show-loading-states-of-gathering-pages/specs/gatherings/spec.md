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

### Requirement: Gathering list after a change while it loads again
When the gathering list opens after an organizer deleted a project or saved a stored gathering and the client holds an older list, the page SHALL show that list with the change, also before it has loaded again. After the deletion of a project the list SHALL show neither the project nor its name at a gathering. After a save the row SHALL show the saved gathering, also in a project that the older list lacks.

#### Scenario: Project deleted
- **WHEN** the client holds the gathering list, an organizer deletes the project Sommer with one upcoming gathering and the list has no new answer after 1 second
- **THEN** the gathering list shows the notice of the deletion, no project Sommer and the gathering below "Without project", in German "Ohne Projekt"

#### Scenario: Gathering saved
- **WHEN** an organizer opens the form from a row of the gathering list, changes the title, saves and the list has no new answer after 1 second
- **THEN** the gathering list shows the notice with the new title and the row with the new title

#### Scenario: List answered from before the save
- **WHEN** an organizer saves a new title while the first request of the gathering list still runs, and that request then answers with the old title
- **THEN** the gathering list shows the row with the new title, also before it has loaded again

#### Scenario: Gathering moved into an unknown project
- **WHEN** the client holds a gathering list without the project Winter, an organizer moves a gathering from Sommer into Winter and the list in the order "By project", in German "Nach Projekt", has no new answer after 1 second
- **THEN** the gathering list shows the project Winter with the days of the gathering and the gathering below it, and Sommer with "No gatherings yet", in German "Noch keine Treffen"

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
The page of a new gathering SHALL show "Create gathering", in German "Treffen anlegen", at once and the skeleton of the form below it until the list of projects is there. The page to edit a gathering SHALL be a skeleton as a whole until the gathering, its counts and the list of projects are there. Once they are, the title SHALL stand for real above the skeleton of the form until the form appears.

#### Scenario: Gathering is missing
- **WHEN** an organizer opens the form of a stored gathering and the gathering has no answer after 1 second
- **THEN** the main area shows a skeleton of the title and of the form, without a main heading

#### Scenario: Only the projects are missing
- **WHEN** the gathering and its counts then answer and the list of projects does not
- **THEN** the skeleton of the title and of the form stays

#### Scenario: Only the time zone is missing
- **WHEN** an organizer opens the form of a gathering with times and only the time zone of the instance has no answer after 1 second
- **THEN** the title "Edit {title}", in German "{title} bearbeiten", stands above the skeleton of the form

#### Scenario: List of projects fails after the skeleton
- **WHEN** the skeleton of the form of a new gathering stands and the request for the list of projects then fails, also while the client holds an older list
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht", with "Try again", in German "Erneut versuchen", and no form

### Requirement: Skeleton of the form of a gathering
The form of a new and of a stored gathering SHALL share one skeleton, a card with bars for the labels, the fields and the buttons. It SHALL show the group of the projects when the device knows that projects exist. That knowledge is an estimate, and where it is wrong the other fields MAY move.

#### Scenario: Projects known
- **WHEN** the device knows that projects exist and the skeleton of the form shows at 1280 px and at 390 px
- **THEN** the group of the projects stands where the form has it, at the right at 1280 px and above the other fields at 390 px

#### Scenario: Projects unknown
- **WHEN** the device does not know that projects exist and the skeleton of the form shows
- **THEN** it holds no group of the projects, and the label and the field "Title", in German "Titel", have the same top edge once the form of an instance without projects has arrived, within 1 px

### Requirement: Skeleton of the form once the gathering is there
Once the gathering is there, the skeleton of its form SHALL also show the places of the parts that this gathering adds to the form. It SHALL show the group of the projects for a gathering in a project, also when the device does not know that projects exist. It SHALL not show the group for a cancelled gathering in no project.

#### Scenario: Gathering is there
- **WHEN** an organizer opens the form of a gathering with times and a deadline of 7 days, the device knows that projects exist and only the time zone of the instance is missing at 1280 px and at 390 px
- **THEN** the skeleton holds places for the choice of another time zone, the strip of the days and the sentence below the deadline, and every part of the form has the same top edge before and after, within 1 px

#### Scenario: Gathering in a project on a device that knows none
- **WHEN** an organizer opens the form of a gathering with times in a project, the device does not know that projects exist and only the time zone of the instance is missing
- **THEN** the skeleton holds the group of the projects

#### Scenario: Cancelled gathering in no project
- **WHEN** such a gathering is cancelled and lies in no project
- **THEN** the skeleton holds no group of the projects

### Requirement: Time zone as a part of the form of a gathering
The time zone of the instance SHALL be a part of the form of a stored gathering with times, so its fields do not appear later than the others. When it fails, the form SHALL appear without these fields and without a notice at a field, and a save of a gathering with times SHALL be refused with a message and SHALL request it again until it is there. The form of a gathering without times SHALL not wait for it.

#### Scenario: Time zone is missing
- **WHEN** an organizer opens the form of a gathering with times and only the time zone of the instance has no answer after 1 second
- **THEN** the skeleton of the form stands, and the form then appears together with "Start or end in another time zone", in German "Beginn oder Ende in einer anderen Zeitzone"

#### Scenario: Time zone fails
- **WHEN** the request for the time zone fails for such a gathering
- **THEN** the form appears with its times and without that checkbox

#### Scenario: Gathering without times
- **WHEN** an organizer opens the form of a gathering without times and only the time zone has no answer
- **THEN** the form shows without waiting for it
