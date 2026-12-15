## MODIFIED Requirements

### Requirement: Gathering list
Adunata SHALL show organizers the gathering list in the order "By project" or "By date", as the choice "Order" holds. Without a project the list SHALL stand by date. By date, Adunata SHALL show upcoming gatherings first, ordered by first day, and past gatherings separately. Adunata SHALL group past gatherings by the year of their first day, latest year first and latest gathering first within a year. Each year SHALL show its number of gatherings and SHALL open and close on its own. The client SHALL remember on the device which years of the list by date the organizer opened or closed. A year without a remembered choice SHALL start open only if it is the latest year. "Create project" and "Create gathering" SHALL stand in the head of the page in both orders. A failed load SHALL show an error alert in place of the sections.

#### Scenario: Gathering has ended
- **WHEN** the last day of a gathering has passed
- **THEN** Adunata lists the gathering among past gatherings of the list by date

#### Scenario: Years in order
- **WHEN** an organizer opens the gathering list by date with past gatherings whose first days lie in 2024, 2025 and 2026
- **THEN** Adunata shows the years 2026, 2025 and 2024 in this order as headings below "Past", each with the number of its gatherings

#### Scenario: Only the latest year starts open
- **WHEN** an organizer opens the gathering list by date on a device that remembers no choice, with past gatherings in 2024 and 2025 and none in the current year
- **THEN** Adunata shows the gatherings of 2025 with the latest first and keeps 2024 closed

#### Scenario: Several years open at once
- **WHEN** the year 2025 of the list by date is open and the organizer opens the year 2024
- **THEN** Adunata shows the gatherings of both years

#### Scenario: Close a year
- **WHEN** the organizer closes an open year of the list by date
- **THEN** Adunata hides its gatherings and still shows the year with its number of gatherings

#### Scenario: Remember open years
- **WHEN** an organizer closes 2025 and opens 2024 in the list by date, leaves the gathering list and comes back on the same device
- **THEN** Adunata shows 2025 closed and 2024 open

#### Scenario: New latest year
- **WHEN** the device remembers choices for 2024 and 2025 of the list by date and a gathering in 2026 has ended since
- **THEN** Adunata shows 2026 open and 2024 and 2025 as remembered

#### Scenario: Gathering over New Year
- **WHEN** a past gathering runs from 30 December 2025 to 2 January 2026
- **THEN** the list by date lists it in the year 2025

#### Scenario: Number of gatherings
- **WHEN** a year of the list by date holds one past gathering and another year holds two
- **THEN** Adunata shows "1 gathering" and "2 gatherings", in German "1 Treffen" and "2 Treffen"

#### Scenario: Failure while loading
- **WHEN** the request for the gathering list fails
- **THEN** the page shows an alert of the kind error in place of the sections and shows no choice "Order"

#### Scenario: No past gatherings
- **WHEN** an organizer opens the gathering list by date without past gatherings
- **THEN** Adunata shows no year below "Past" and shows the message it shows for an empty section

#### Scenario: Actions in both orders
- **WHEN** an organizer with one project opens the gathering list by project and then chooses "By date"
- **THEN** the head of the page shows "Create project" and "Create gathering" in both orders, in German "Projekt anlegen" and "Treffen anlegen"

#### Scenario: No project
- **WHEN** an organizer opens the gathering list while no project exists, also on a device that remembers "By date" or "By project"
- **THEN** the page shows no choice "Order" and shows "Upcoming" and "Past" as the list by date

### Requirement: Rows of the gathering list
Each row SHALL show a date block, the title as a link, the location and the state of the responses: for a gathering with invitations that is not cancelled, a tally bar and the counts accepted, tentative, declined and pending as text, and for an upcoming one the note about the deadline. A cancelled gathering SHALL show the label "Cancelled", in German "Abgesagt", and one sentence with the number of members invited, never a tally bar. A row in the group of a project SHALL name the other projects of its gathering below the location, muted in small text, as "also in Passion", in German "auch in Passion", with several names by name ignoring case and joined as places are joined. A row of the list by date or of the section "Without project" SHALL name no project.

#### Scenario: Cancelled gathering in a year
- **WHEN** an open year holds a cancelled past gathering to which 3 members were invited
- **THEN** its row shows the label "Cancelled", in German "Abgesagt", with a dashed edge, no tally bar and "3 invitees were told of the cancellation.", in German "3 Eingeladene haben eine Absage bekommen."

#### Scenario: Row with responses
- **WHEN** an upcoming gathering has 18 accepted, 3 tentative, 6 declined and 4 pending invitations and its last day to answer is 25 February 2027
- **THEN** its row shows a date block, the title as a link, the location, a tally bar, "18 yes, 3 maybe, 6 no, 4 pending", in German "18 Ja, 3 vielleicht, 6 Nein, 4 offen", and "Answers until 02/25/2027", in German "Antworten bis 25.02.2027"

#### Scenario: Deadline passed
- **WHEN** the last day to answer of an upcoming gathering with invitations has passed
- **THEN** its row reads "The deadline has passed.", in German "Die Frist ist abgelaufen.", below the counts

#### Scenario: No deadline or past gathering
- **WHEN** an upcoming gathering with invitations has no deadline, or a gathering with invitations is past
- **THEN** its row shows the counts and no note about the deadline

#### Scenario: No invitations
- **WHEN** a gathering that is not cancelled has no invitations
- **THEN** its row reads "Nobody invited yet.", in German "Noch niemand eingeladen.", and shows no tally bar

#### Scenario: Cancelled with one or no invitee
- **WHEN** a cancelled gathering had one invitation, or none
- **THEN** its row reads "One invited person was told of the cancellation." or "Nobody was invited.", in German "Eine eingeladene Person hat eine Absage bekommen." or "Niemand war eingeladen."

#### Scenario: Also in another project
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion and the organizer looks at its row in the group of Weihnachtsoratorium
- **THEN** the row reads "also in Passion", in German "auch in Passion", below the location

#### Scenario: Also in two other projects
- **WHEN** a gathering lies in the projects Weihnachtsoratorium, passion and Johannes and the organizer looks at its row in the group of Weihnachtsoratorium in English
- **THEN** the row reads "also in Johannes and passion"

#### Scenario: No project named by date
- **WHEN** an organizer opens the gathering list by date with a gathering in the project Passion
- **THEN** the row of the gathering names no project

## ADDED Requirements

### Requirement: Choice of the order of the gathering list
As soon as one project exists, the gathering list SHALL show the choice "Order", in German "Ordnen", below the head of the page and below the notice after a deletion, with "By project", in German "Nach Projekt", and "By date", in German "Nach Datum". The choice SHALL be a radio group of chips like the choice "Show" on the list of members. "By project" SHALL be the default. The device SHALL remember the chosen order and SHALL open the list in it.

#### Scenario: Default order
- **WHEN** an organizer opens the gathering list with a project on a device that remembers no order
- **THEN** the choice "Order" shows "By project" chosen and the page shows the sections "Current projects", "Without project" and "Past projects"

#### Scenario: Remembered order
- **WHEN** an organizer chooses "By date" and reloads the page
- **THEN** the choice shows "By date" chosen and the page shows "Upcoming" and "Past"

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
By project, the section "Current projects", in German "Aktuelle Projekte", SHALL show one group per current project in the order of current projects. A group SHALL show all gatherings of its project by first day, past, cancelled and upcoming together, as rows of the gathering list. A gathering in several projects SHALL stand in the group of each. A section without an entry SHALL show "None yet.", in German "Noch keine.".

#### Scenario: Project without a gathering
- **WHEN** an organizer opens the gathering list by project with one project without a gathering and with gatherings without a project
- **THEN** "Current projects" shows the group of the project with its name as a link to its page and "No gatherings yet", in German "Noch keine Treffen", and no row, every gathering stands under "Without project" and "Past projects" reads "None yet."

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
- **THEN** "Current projects" reads "None yet."

#### Scenario: Saved project in the list
- **WHEN** an organizer opens the gathering list, then saves the new project "Weihnachtsoratorium" and goes back to the gathering list through the entry "Gatherings" of the header
- **THEN** "Current projects" shows the group of Weihnachtsoratorium without reloading the page

#### Scenario: Renamed project in the list
- **WHEN** an organizer opens the gathering list, then renames the project Weihnachtsoratorium to "Weihnachtsoratorium 2027" and goes back to the gathering list through the entry "Gatherings" of the header
- **THEN** the head of its group reads "Weihnachtsoratorium 2027" without reloading the page

### Requirement: Head of the group of a project
The head of a group SHALL be a heading that holds the name of the project as its only link, to the page of the project, in the serif at the weight 650 and 16 px. Next to the name SHALL stand, muted, the span of the project as the page of a project writes it, or "No gatherings yet", in German "Noch keine Treffen". The head SHALL be an `h3` under "Current projects" and an `h4` under "Past projects".

#### Scenario: Span next to the name
- **WHEN** a current project has gatherings from 4 to 20 December 2026
- **THEN** the head of its group is an `h3` with the name as a link to `/projects/<id>` and "Fri, December 4 – Sun, December 20, 2026" muted next to it

#### Scenario: Long name
- **WHEN** a project has a name of 100 characters without spaces
- **THEN** the head of its group shows the whole name over several lines and never cuts it

### Requirement: Gatherings without a project in the gathering list
By project, the section "Without project", in German "Ohne Projekt", SHALL show the upcoming gatherings without a project by first day. Below them an `h3` "Past", in German "Vergangene", SHALL show the past gatherings without a project in collapsible years like the list by date, each year button inside an `h4`. Without past gatherings without a project the `h3` "Past" SHALL be left out. Without upcoming ones the section SHALL read "None yet." above "Past".

#### Scenario: Upcoming and past without a project
- **WHEN** gatherings without a project lie in the next month and in 2025
- **THEN** "Without project" shows the upcoming rows, then "Past" with the year 2025 as a button inside an `h4`

#### Scenario: Only past gatherings without a project
- **WHEN** every gathering without a project has ended
- **THEN** "Without project" reads "None yet." and shows "Past" with its years below

#### Scenario: No past gathering without a project
- **WHEN** no past gathering lies outside a project
- **THEN** "Without project" shows no heading "Past"

### Requirement: Past projects in the gathering list
By project, the section "Past projects", in German "Vergangene Projekte", SHALL show the past projects in collapsible years by the year of their last day, latest year first. The button of a year SHALL sit inside an `h3`, carry `aria-expanded` and name the year and the number, as "2 projects", in German "2 Projekte", or "1 project", in German "1 Projekt". Inside a year each project SHALL stand as a group with the latest last day first.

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

### Requirement: Open years remembered per section
The device SHALL remember the open years of "Without project" and of "Past projects" under keys of their own, apart from each other and apart from the years of the list by date. In each section a year without a remembered choice SHALL start open only if it is the latest year of that section.

#### Scenario: Open years kept apart
- **WHEN** an organizer closes 2025 under "Past projects", reloads the page and then chooses "By date"
- **THEN** 2025 stays closed under "Past projects", while 2025 under "Without project" and under the list by date keep their own state

### Requirement: Projects in the gathering list API
`GET /api/gatherings` SHALL return every project with its span, its number of gatherings and whether it is past, in the order of the projects that `GET /api/projects` uses, next to the upcoming and the past gatherings. Each gathering SHALL name the ids of its projects. Projects and gatherings SHALL come from one snapshot of the database. Only an organizer with a session SHALL read the list.

#### Scenario: Project without a gathering in the list
- **WHEN** an organizer reads `GET /api/gatherings` while a project without a gathering and a project with a gathering exist
- **THEN** the response lists both projects in the order of `GET /api/projects`, and the gathering names the id of its project

#### Scenario: No organizer session
- **WHEN** `GET /api/gatherings` comes without a valid organizer session
- **THEN** Adunata answers with status 401

### Requirement: Narrow gathering list by project
By project, the gathering list SHALL scroll only vertically at 320 px and at 390 px with text at 200 %. In a narrow container the span in the head of a group SHALL break below the name.

#### Scenario: Long name at 390 px
- **WHEN** the gathering list by project shows a project with a name of 100 characters at 390 px with text at 200 %
- **THEN** the whole name is visible, the span stands below it and the page has no horizontal scrollbar
