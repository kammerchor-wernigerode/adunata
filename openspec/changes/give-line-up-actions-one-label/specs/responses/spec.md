## RENAMED Requirements

- FROM: `### Requirement: Add member in two projects`
- TO: `### Requirement: Set line-up in two projects`

- FROM: `### Requirement: Action "Edit the line-up at this gathering"`
- TO: `### Requirement: Action "Set the line-up at this gathering"`

## MODIFIED Requirements

### Requirement: Section "At this gathering"
For a gathering in a project the section "Invitations" SHALL be named "At this gathering", in German "An diesem Treffen", SHALL offer no action to invite and SHALL keep "Cancel gathering". While the gathering is neither cancelled nor ended it SHALL offer "Set line-up", in German "Mitwirkende festlegen", with the variant `outline`, as its first action above "Cancel gathering", as a link in the look of a button that opens the page "Set line-up" of the project with the overview as its origin.

#### Scenario: Gathering in one project
- **WHEN** an organizer opens the overview of an open gathering in the project Weihnachtsoratorium with members at it
- **THEN** the section reads "At this gathering", shows no link to invite, shows "Set line-up" above "Cancel gathering", and "Set line-up" opens "Line-up of Weihnachtsoratorium" with the sentence about the whole project

#### Scenario: Closed gathering
- **WHEN** an organizer opens the overview of a cancelled or ended gathering in a project
- **THEN** the section shows no "Set line-up"

#### Scenario: Gathering without a project
- **WHEN** an organizer opens the overview of an open gathering in no project with invitations
- **THEN** the section reads "Invitations" and offers the link to invite as before

### Requirement: Set line-up in two projects
For a gathering in two projects the section SHALL show one link per project in place of "Set line-up", each reading "Set line-up of {name}", in German "Mitwirkende im Projekt {name} festlegen", and opening the page "Set line-up" of that project. In a wide container the links SHALL stand side by side, in a narrow one below each other. A name of 100 characters SHALL break inside its link.

#### Scenario: Two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion
- **THEN** the section shows "Set line-up of Weihnachtsoratorium" and "Set line-up of Passion", and each opens the page "Set line-up" of its project

#### Scenario: Long name at enlarged text
- **WHEN** one of the projects has a name of 100 characters without spaces and the overview is shown at 390 px with text at 200 %
- **THEN** the whole link text is visible inside the page and the page scrolls only vertically

### Requirement: Gathering in a project without members
An open gathering in a project without invitations SHALL show, in place of the summary and the list, the section "Nobody at this gathering yet", in German "Noch niemand an diesem Treffen", with "Whoever is in the line-up of {name} stands here.", in German "Wer in {name} mitwirkt, steht hier.", the link "To the project", in German "Zum Projekt", in the look of a `primary` button, and "Set line-up" with the variant `outline`, side by side in a wide container and below each other in a narrow one.

#### Scenario: One project
- **WHEN** an organizer opens the overview of an open gathering in the project Weihnachtsoratorium without invitations
- **THEN** the page shows "Nobody at this gathering yet", "Whoever is in the line-up of Weihnachtsoratorium stands here.", "To the project", which opens the page of the project, and "Set line-up", and no summary

### Requirement: Gathering in two projects without members
For an open gathering in two projects without any invitation `{name}` in the sentence of "Nobody at this gathering yet" SHALL join both names as places are joined, each project SHALL get a link of its own in place of "To the project" that reads its name, and "Set line-up" SHALL split into one link per project, as in "Set line-up in two projects".

#### Scenario: Two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion without invitations
- **THEN** the page reads "Whoever is in the line-up of Weihnachtsoratorium and Passion stands here." and shows the links "Weihnachtsoratorium", "Passion", "Set line-up of Weihnachtsoratorium" and "Set line-up of Passion"

### Requirement: Action "Set the line-up at this gathering"
While a gathering in a project is neither cancelled nor ended, its section "At this gathering" SHALL offer "Set the line-up at this gathering", in German "Mitwirkende an diesem Treffen festlegen", with the variant `outline`, next to "Set line-up" as a link in the look of a button that opens the page "Line-up at this gathering".

#### Scenario: Open gathering in a project
- **WHEN** an organizer opens the overview of an upcoming gathering in a project
- **THEN** the section "At this gathering" offers "Set the line-up at this gathering", which opens `/gatherings/<id>/line-up`

#### Scenario: Closed gathering
- **WHEN** an organizer opens the overview of a cancelled or ended gathering in a project
- **THEN** the section offers no "Set the line-up at this gathering"

### Requirement: Everyone taken out
When every member at an open gathering in a project is taken out, the overview SHALL show the section "Nobody at this gathering yet" as for a gathering without members, and that section SHALL also offer "Set the line-up at this gathering" and the list "Taken out".

#### Scenario: All taken out
- **WHEN** an organizer takes every member of the line-up off an upcoming gathering
- **THEN** the overview shows "Nobody at this gathering yet" without a summary, with "Set the line-up at this gathering" and "Taken out" listing every member

### Requirement: Page "Line-up at this gathering"
The page SHALL live at `/gatherings/<id>/line-up` in the whole frame. Its heading `h1` and its browser tab SHALL read "Line-up at {title}", in German "Mitwirkende an {title}", with the days of the gathering muted below. A gathering in no project, a cancelled one and an ended one SHALL redirect to its overview. A failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Set the line-up at this gathering" on the overview of "Stimmprobe"
- **THEN** the page "Line-up at Stimmprobe" opens with the browser tab of the same name and the days of the gathering below the heading

#### Scenario: Gathering in no project
- **WHEN** an organizer opens `/gatherings/<id>/line-up` for a gathering in no project, a cancelled one or an ended one
- **THEN** the overview of that gathering opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Saving the line-up at a gathering
"Save" and "Cancel" SHALL stand in the bar of the page "Set line-up" with its region with `role="alert"`. "Save" SHALL take off every member whose tick was cleared and take back every member who was ticked, in one step, and open the overview with "{count} members of the line-up taken out.", in German "{count} Mitwirkende herausgenommen.", as an `Alert` of the kind success with `data-arrival-focus`. "Save" without a change and "Cancel" SHALL open the overview without a notice and change nothing.

#### Scenario: Sectional rehearsal of 18 out of 25
- **WHEN** an organizer clears all ticks, ticks the seven sopranos and chooses "Save"
- **THEN** 18 members are taken out at the gathering, their responses are deleted, no mail is queued and the overview opens with the focus on "18 members of the line-up taken out." and lists 7 rows

#### Scenario: One member
- **WHEN** an organizer clears one tick and chooses "Save"
- **THEN** the overview opens with "One member of the line-up taken out.", in German "Ein Mitwirkender herausgenommen."

#### Scenario: Members taken back
- **WHEN** an organizer clears two ticks, ticks two members who are taken out and chooses "Save"
- **THEN** the overview opens with "2 members of the line-up taken out. 2 are back at this gathering, not notified yet.", in German "2 Mitwirkende herausgenommen. 2 stehen wieder an diesem Treffen, noch nicht benachrichtigt."

#### Scenario: Only taken back
- **WHEN** an organizer ticks one member who is taken out and chooses "Save"
- **THEN** the overview opens with "One is back at this gathering, not notified yet.", in German "Einer steht wieder an diesem Treffen, noch nicht benachrichtigt."

#### Scenario: Save without a change
- **WHEN** an organizer chooses "Save" without a change of a tick
- **THEN** the overview opens without an alert about the line-up

#### Scenario: Cancel
- **WHEN** an organizer clears ticks and chooses "Cancel"
- **THEN** the overview opens and nobody is taken out
