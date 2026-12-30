# Spec Delta

## ADDED Requirements

### Requirement: Empty gathering list
Without any gathering and any project the gathering list SHALL show, in place of its sections and their headings, a card with the title "No gatherings yet", in German "Noch keine Treffen", the sentence "All gatherings with their responses stand here.", in German "Hier stehen alle Treffen mit ihren Antworten.", and the link "Create gathering", in German "Treffen anlegen", with the variant `primary`. The head of the page SHALL then hold "Create project" alone.

#### Scenario: New ensemble
- **WHEN** an organizer opens the gathering list while no gathering and no project exists
- **THEN** the page shows the card with "No gatherings yet" as `h2`, its sentence and "Create gathering", which opens `/gatherings/new`, and neither "Upcoming" nor "Past" nor the choice "Order", and the page holds "Create gathering" exactly once and "Create project" in its head

#### Scenario: Only a past gathering
- **WHEN** the only gathering has ended and no project exists
- **THEN** the page shows no card, "Upcoming" with "No upcoming gatherings." and "Past" with the year of the gathering, and "Create gathering" stands in the head of the page

#### Scenario: Only a project
- **WHEN** one project and no gathering exists
- **THEN** the page shows no card and shows the choice "Order", and "Create gathering" stands in the head of the page

#### Scenario: Last gathering deleted
- **WHEN** an organizer deletes the only gathering while no project exists
- **THEN** the gathering list shows the notice of the deletion with the focus on it and the card below it

## MODIFIED Requirements

### Requirement: Gathering list
Adunata SHALL show organizers the gathering list in the order "By project" or "By date", as the choice "Order" holds. Without a project the list SHALL stand by date. By date, Adunata SHALL show the current projects as "Current projects in the list by date" describes, then upcoming gatherings, ordered by first day, and then past gatherings separately. Without an upcoming gathering the section "Upcoming", in German "Kommende", SHALL read "No upcoming gatherings.", in German "Keine kommenden Treffen." Without a past one the section "Past", in German "Vergangene", SHALL be left out. "Empty gathering list" describes the list without any gathering and any project.

#### Scenario: Gathering has ended
- **WHEN** the last day of a gathering has passed
- **THEN** Adunata lists the gathering among past gatherings of the list by date

#### Scenario: No past gatherings
- **WHEN** an organizer opens the gathering list by date without past gatherings
- **THEN** the page shows "Upcoming" and no section "Past"

#### Scenario: No project
- **WHEN** an organizer opens the gathering list while no project but an upcoming and a past gathering exist, also on a device that remembers "By date" or "By project"
- **THEN** the page shows no choice "Order" and no section "Current projects" and shows "Upcoming" and "Past" as the list by date

### Requirement: Head actions of the gathering list
"Create project" and "Create gathering" SHALL stand in the head of the page in both orders. "Empty gathering list" names the one exception.

#### Scenario: Actions in both orders
- **WHEN** an organizer with one project opens the gathering list by project and then chooses "By date"
- **THEN** the head of the page shows "Create project" and "Create gathering" in both orders, in German "Projekt anlegen" and "Treffen anlegen"

### Requirement: Page actions of gatherings
The gathering list SHALL offer "Create project", in German "Projekt anlegen", with the variant `outline`, followed by "Create gathering", in German "Treffen anlegen", with the variant `primary`, as the page actions in the page header. Both SHALL stand also without any project, as long as a gathering exists. "Empty gathering list" says where they stand without either. The page of a gathering SHALL offer "Edit gathering" as the page action in the page header.

#### Scenario: Create project opens the form
- **WHEN** an organizer chooses "Create project" on the gathering list
- **THEN** the form of a new project opens at `/projects/new`

#### Scenario: Edit gathering in the header
- **WHEN** an organizer opens a gathering that is neither cancelled nor ended
- **THEN** the link "Edit gathering" is the first control after the main heading outside the heading. Span, location and description follow below the header

### Requirement: Placement of page actions
The page actions SHALL sit at the top right on the line of the main heading, outside the heading. When heading and actions do not fit on one line, the actions SHALL wrap below the heading.

#### Scenario: Create gathering in the header
- **WHEN** an organizer opens the gathering list with a gathering
- **THEN** the link "Create project" is the first control after the main heading outside the heading and the link "Create gathering" follows it. The heading still names the page and the browser tab

#### Scenario: Actions wrap
- **WHEN** the main heading and the page actions do not fit on one line
- **THEN** the page actions wrap below the heading

### Requirement: Choice of the order of the gathering list
As soon as one project exists, the gathering list SHALL show the choice "Order", in German "Ordnen", below the head of the page and below the notice after a deletion, with "By project", in German "Nach Projekt", and "By date", in German "Nach Datum". The choice SHALL be a radio group of chips like the choice "Show" on the list of members. "By project" SHALL be the default. The device SHALL remember the chosen order and SHALL open the list in it.

#### Scenario: Default order
- **WHEN** an organizer opens the gathering list with a current and a past project on a device that remembers no order
- **THEN** the choice "Order" shows "By project" chosen and the page shows the sections "Current projects", "Without project" and "Past projects"

#### Scenario: Remembered order
- **WHEN** an organizer chooses "By date" while a current project and a past gathering exist and reloads the page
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

### Requirement: Current projects in the gathering list
By project, the section "Current projects", in German "Aktuelle Projekte", SHALL show one group per current project in the order of current projects. A group SHALL show all gatherings of its project by first day, past, cancelled and upcoming together, as rows of the gathering list. A gathering in several projects SHALL stand in the group of each. Without a current project the section SHALL read "No current projects.", in German "Keine aktuellen Projekte."

#### Scenario: Project without a gathering
- **WHEN** an organizer opens the gathering list by project with one project without a gathering and with gatherings without a project
- **THEN** "Current projects" shows the group of the project with its name as a link to its page and "No gatherings yet", in German "Noch keine Treffen", and no row, every gathering stands under "Without project" and the page shows no section "Past projects"

#### Scenario: Order of current groups
- **WHEN** project A was created before project B and both have no gathering, project C has its next gathering in two weeks, project D in one week and project E has only a cancelled gathering ahead
- **THEN** "Current projects" shows the groups B, A, D, C and E in this order

#### Scenario: Gatherings of a group
- **WHEN** a current project has a gathering that ended last week, a cancelled gathering next week and a gathering in a month
- **THEN** its group shows the three rows by first day, the ended one first

#### Scenario: Gathering in two projects
- **WHEN** a gathering lies in the current projects Weihnachtsoratorium and Passion
- **THEN** its row stands in both groups

#### Scenario: Gathering in a current and a past project
- **WHEN** a gathering lies in a current project and in a past project
- **THEN** its row stands in the group of the current project and in the group of the past project

#### Scenario: Eight current projects
- **WHEN** an organizer opens the gathering list by project with eight current projects of three or four gatherings each
- **THEN** "Current projects" shows eight groups in the order of current projects, each with all its rows

#### Scenario: No current project
- **WHEN** every project is past
- **THEN** "Current projects" reads "No current projects.", in German "Keine aktuellen Projekte."

#### Scenario: Saved project in the list
- **WHEN** an organizer opens the gathering list, then saves the new project "Weihnachtsoratorium" and goes back to the gathering list through the entry "Gatherings" of the header
- **THEN** "Current projects" shows the group of Weihnachtsoratorium without reloading the page

#### Scenario: Renamed project in the list
- **WHEN** an organizer opens the gathering list, then renames the project Weihnachtsoratorium to "Weihnachtsoratorium 2027" and goes back to the gathering list through the entry "Gatherings" of the header
- **THEN** the head of its group reads "Weihnachtsoratorium 2027" without reloading the page

### Requirement: Gatherings without a project in the gathering list
By project, the section "Without project", in German "Ohne Projekt", SHALL show the upcoming gatherings without a project by first day. Below them an `h3` "Past", in German "Vergangene", SHALL show the past gatherings without a project in collapsible years like the list by date, each year button inside an `h4`. Without past gatherings without a project the `h3` "Past" SHALL be left out. Without upcoming ones the section SHALL read "No upcoming gatherings.", in German "Keine kommenden Treffen.", above "Past" where that stands.

#### Scenario: Upcoming and past without a project
- **WHEN** gatherings without a project lie in the next month and in 2025
- **THEN** "Without project" shows the upcoming rows, then "Past" with the year 2025 as a button inside an `h4`

#### Scenario: Only past gatherings without a project
- **WHEN** every gathering without a project has ended
- **THEN** "Without project" reads "No upcoming gatherings." and shows "Past" with its years below

#### Scenario: No past gathering without a project
- **WHEN** no past gathering lies outside a project
- **THEN** "Without project" shows no heading "Past"

#### Scenario: Every gathering in a project
- **WHEN** every gathering lies in a project
- **THEN** "Without project" reads "No upcoming gatherings." and shows no heading "Past"

### Requirement: Past projects in the gathering list
By project, the section "Past projects", in German "Vergangene Projekte", SHALL show the past projects in collapsible years by the year of their last day, latest year first. The button of a year SHALL sit inside an `h3`, carry `aria-expanded` and name the year and the number, as "2 projects", in German "2 Projekte", or "1 project", in German "1 Projekt". Inside a year each project SHALL stand as a group with the latest last day first. Without a past project the section SHALL be left out.

#### Scenario: Past project over New Year
- **WHEN** a past project spans from 30 December 2025 to 2 January 2026 and a past gathering without a project runs on the same days
- **THEN** "Past projects" lists the project in the year 2026, while "Without project" lists the gathering in the year 2025

#### Scenario: Head of a past project
- **WHEN** an organizer opens a year of "Past projects"
- **THEN** each project in it has an `h4` with its name as a link to its page and no button

#### Scenario: Many past projects
- **WHEN** 22 past projects end in the eight years from 2019 to 2026 and gatherings without a project lie in the same years, on a device that remembers no year
- **THEN** "Past projects" shows eight years from 2026 to 2019 and only 2026 is open

#### Scenario: Number of projects
- **WHEN** one year of "Past projects" holds one project and another year holds two
- **THEN** the buttons read "1 project" and "2 projects", in German "1 Projekt" and "2 Projekte"

### Requirement: Current projects in the list by date
By date, the gathering list SHALL start with the section "Current projects", in German "Aktuelle Projekte", as long as a current project exists. The section SHALL show one row per current project in the order of current projects and no gathering. Without a current project the section SHALL be left out.

#### Scenario: Sections by date
- **WHEN** an organizer opens the gathering list by date with a current project and a past gathering
- **THEN** the page shows the sections "Current projects", "Upcoming" and "Past" in this order

#### Scenario: Rows in the order of current projects
- **WHEN** project A was created before project B and both have no gathering, project C has its next gathering in two weeks and project D in one week, and an organizer opens the gathering list by date
- **THEN** "Current projects" shows the four rows B, A, D and C in this order and no row of a gathering

#### Scenario: Only past projects
- **WHEN** every project is past, a past gathering exists and an organizer opens the gathering list by date
- **THEN** the page shows the choice "Order" and the sections "Upcoming" and "Past", and neither "Current projects" nor the name of a past project as a link

#### Scenario: Current and past projects
- **WHEN** a current project and a past project exist and an organizer opens the gathering list by date
- **THEN** "Current projects" shows only the current project

### Requirement: Failure of the responses of a gathering
When the responses fail, a card with the heading "Responses", in German "Rückmeldungen", SHALL hold the failure in their place. After a retry that works the focus SHALL go to the heading of the summary, or to the main heading of the page when the gathering has no invitation.

#### Scenario: Overview answers with an error
- **WHEN** the server answers the request for the overview with status 500, and once more when the request gets no answer
- **THEN** the head, the invitations and "Delete gathering" stay usable and the card "Responses" shows the failure with "Try again"

#### Scenario: Responses load again
- **WHEN** the organizer presses "Try again" in that card and the overview loads
- **THEN** the responses show and the heading such as "18 of 24 have answered", in German "18 von 24 haben geantwortet", has the focus
