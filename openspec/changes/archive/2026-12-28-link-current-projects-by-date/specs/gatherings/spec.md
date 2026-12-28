# Spec Delta

## ADDED Requirements

### Requirement: Current projects in the list by date
By date, the gathering list SHALL start with the section "Current projects", in German "Aktuelle Projekte", as long as a current project exists. The section SHALL show one row per current project in the order of current projects and no gathering. Without a current project the section SHALL be left out.

#### Scenario: Sections by date
- **WHEN** an organizer opens the gathering list by date with a current project
- **THEN** the page shows the sections "Current projects", "Upcoming" and "Past" in this order

#### Scenario: Rows in the order of current projects
- **WHEN** project A was created before project B and both have no gathering, project C has its next gathering in two weeks and project D in one week, and an organizer opens the gathering list by date
- **THEN** "Current projects" shows the four rows B, A, D and C in this order and no row of a gathering

#### Scenario: Only past projects
- **WHEN** every project is past and an organizer opens the gathering list by date
- **THEN** the page shows the choice "Order" and the sections "Upcoming" and "Past", and neither "Current projects" nor the name of a past project as a link

#### Scenario: Current and past projects
- **WHEN** a current project and a past project exist and an organizer opens the gathering list by date
- **THEN** "Current projects" shows only the current project

### Requirement: Row of a current project in the list by date
A row SHALL hold the name of the project as its only link, to the page of the project, and, muted in small text, the span of the project as the head of its group by project writes it, or "No gatherings yet", in German "Noch keine Treffen". A name SHALL wrap and never be cut. In a wide list the spans SHALL stand in one column next to the names. In a narrow one a span that does not fit next to the name SHALL stand below it.

#### Scenario: Row with a span
- **WHEN** a current project has gatherings from 4 to 20 December 2026 and an organizer opens the gathering list by date
- **THEN** its row shows the name as a link to `/projects/<id>` and "Fri, December 4 – Sun, December 20, 2026" muted in small text

#### Scenario: Row of a project without a gathering
- **WHEN** a project has no gathering and an organizer opens the gathering list by date
- **THEN** its row shows the name as a link and "No gatherings yet", in German "Noch keine Treffen"

#### Scenario: Spans on a wide screen
- **WHEN** the list by date shows a project with a short name and a project with a name of 100 characters without spaces at 1280 px
- **THEN** both spans start at the same left edge to the right of the names, and the long name is visible in full over several lines

#### Scenario: Long name on a narrow screen
- **WHEN** the list by date shows a project with a name of 100 characters without spaces at 320 px, at 390 px and at 390 px with text at 200 %
- **THEN** the whole name is visible, the span stands below it and the page has no horizontal scrollbar

## MODIFIED Requirements

### Requirement: Gathering list
Adunata SHALL show organizers the gathering list in the order "By project" or "By date", as the choice "Order" holds. Without a project the list SHALL stand by date. By date, Adunata SHALL show the current projects as "Current projects in the list by date" describes, then upcoming gatherings, ordered by first day, and then past gatherings separately.

#### Scenario: Gathering has ended
- **WHEN** the last day of a gathering has passed
- **THEN** Adunata lists the gathering among past gatherings of the list by date

#### Scenario: No past gatherings
- **WHEN** an organizer opens the gathering list by date without past gatherings
- **THEN** Adunata shows no year below "Past" and shows the message it shows for an empty section

#### Scenario: No project
- **WHEN** an organizer opens the gathering list while no project exists, also on a device that remembers "By date" or "By project"
- **THEN** the page shows no choice "Order" and no section "Current projects" and shows "Upcoming" and "Past" as the list by date

### Requirement: Choice of the order of the gathering list
As soon as one project exists, the gathering list SHALL show the choice "Order", in German "Ordnen", below the head of the page and below the notice after a deletion, with "By project", in German "Nach Projekt", and "By date", in German "Nach Datum". The choice SHALL be a radio group of chips like the choice "Show" on the list of members. "By project" SHALL be the default. The device SHALL remember the chosen order and SHALL open the list in it.

#### Scenario: Default order
- **WHEN** an organizer opens the gathering list with a project on a device that remembers no order
- **THEN** the choice "Order" shows "By project" chosen and the page shows the sections "Current projects", "Without project" and "Past projects"

#### Scenario: Remembered order
- **WHEN** an organizer chooses "By date" while a current project exists and reloads the page
- **THEN** the choice shows "By date" chosen and the page shows "Current projects", "Upcoming" and "Past"

#### Scenario: Back through the header
- **WHEN** an organizer chose "By date", opens the page of a project and chooses the entry "Gatherings" of the header
- **THEN** the gathering list opens by date

#### Scenario: Arrow keys
- **WHEN** the focus is on the chosen chip "By project" and the organizer presses the right arrow key
- **THEN** "By date" is chosen and has the focus, the page shows the list by date and Tab moves the focus past the choice to the next control after it

#### Scenario: Focus stays on the choice
- **WHEN** an organizer chooses "By project" with the pointer while the list stands by date
- **THEN** the focus stays on "By project"

#### Scenario: Notice above the choice
- **WHEN** a project was deleted and the gathering list opens with "Weihnachtsoratorium was deleted." while another project exists
- **THEN** the notice stands above the choice "Order" in either order

#### Scenario: Storage of the device fails
- **WHEN** the storage of the device throws on every read and every write and the organizer opens the gathering list with a project
- **THEN** the list stands by project with only the latest year of each section open, and choosing "By date" still shows the list by date
