## ADDED Requirements

### Requirement: Shortcut "Line-up of a project"
The combobox "Apply a preselection" SHALL offer the group "Line-up of a project", in German "Mitwirkende eines Projekts", as its first group. It SHALL list every project with at least one active member in its line-up, in the order of projects, current projects first and past projects with the latest last day first, each named "{name} ({count})" with the number of its active members, such as "Passion 2028 (31)".

#### Scenario: Options of the shortcut
- **WHEN** an organizer opens "Choose a preselection" while the current project Passion 2028 has 31 active and 2 inactive members in its line-up, the past project Sommer has 12 active members, the current project Herbst has only inactive members, the project Winter has no line-up and an upcoming gathering has invitations
- **THEN** the first group "Line-up of a project" lists "Passion 2028 (31)" and then "Sommer (12)", without Herbst and Winter, followed by the group "Invitees of a gathering"

#### Scenario: No project with a line-up
- **WHEN** no project has an active member in its line-up
- **THEN** the combobox shows no group "Line-up of a project"

### Requirement: Applying the line-up of a project
Choosing a project SHALL tick each active member of its line-up who is not invited to the gathering, in addition to the ticks already set. It SHALL never remove a tick and never tick a member who is invited to the gathering already. The status line SHALL report the result as for the other options. A failed load of the line-up SHALL show the text of `error-unexpected` as for an earlier gathering and SHALL keep every tick.

#### Scenario: Line-up adds ticks
- **WHEN** an organizer ticks member A by hand and chooses a project whose line-up holds the active members B and C and the inactive member D, while C is invited to this gathering already
- **THEN** A and B are ticked, C stays without a check box, D has no row and the status line starts with "1 applied.", in German "1 übernommen."

#### Scenario: Member ticked already
- **WHEN** an organizer ticked member B by hand and chooses a project whose line-up holds the active members B and E
- **THEN** B and E are ticked and the status line starts with "2 applied, 1 of them were ticked already.", in German "2 übernommen, 1 davon waren schon angehakt."

#### Scenario: Failed load of the line-up
- **WHEN** the server answers the line-up of the chosen project with status 500
- **THEN** the bar shows the text of `error-unexpected` and every tick stays

### Requirement: Search of the preselection
The search field of "Apply a preselection" SHALL read "Search project or gathering", in German "Projekt oder Treffen suchen", and SHALL filter the group "Line-up of a project" as it filters the other groups. A project name of 100 characters SHALL break in the button and in the options and never be cut, and at 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically while the options stand open.

#### Scenario: Search finds a project
- **WHEN** an organizer enters "Passion" in the search field of the combobox
- **THEN** the group "Line-up of a project" shows "Passion 2028 (31)" and no other project

#### Scenario: Long project name
- **WHEN** the combobox stands open at 390 px with text at 200 % and lists a project with a name of 100 characters without spaces
- **THEN** the whole name is visible in its option and the page has no horizontal scrollbar

### Requirement: Choice of a gathering in a project
The address `/gatherings/<id>/invite`, with or without the step "Check", SHALL open the overview of the gathering when the gathering lies in a project, because such a gathering draws its members from the line-up.

#### Scenario: Gathering in a project
- **WHEN** an organizer opens `/gatherings/<id>/invite` for an upcoming gathering that lies in the project Weihnachtsoratorium
- **THEN** the overview of the gathering opens

#### Scenario: Gathering without a project
- **WHEN** an organizer opens `/gatherings/<id>/invite` for an upcoming gathering without a project
- **THEN** the step "Choice" opens
