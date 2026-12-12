## ADDED Requirements

### Requirement: Line-up of a project
A project SHALL have a line-up of members, "Line-up", in German "Mitwirkende". A member of the line-up takes part in the project. A project without gatherings MAY have a line-up. Only an organizer SHALL add a member to the line-up, and only an active member. Adding members SHALL send no mail. The line-up SHALL hold each member at most once. Deleting a member SHALL remove the member from every line-up.

#### Scenario: Line-up without gatherings
- **WHEN** an organizer adds two active members to the line-up of a project without gatherings
- **THEN** the line-up of the project holds both members and the outbox of mails holds no new mail

#### Scenario: Inactive member is never added
- **WHEN** an organizer saves the line-up of a project with an active and an inactive member ticked
- **THEN** only the active member enters the line-up

#### Scenario: Member already in the line-up
- **WHEN** an organizer adds a member who is in the line-up already
- **THEN** the line-up holds the member once

#### Scenario: No organizer session
- **WHEN** a request to read or add to the line-up of a project comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown project
- **WHEN** an organizer reads or adds to the line-up of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Line-up stands at the gatherings
A member of the line-up SHALL stand at every gathering of the project that is neither past nor cancelled. Standing at a gathering SHALL mean having an invitation there. A member who joins the line-up SHALL get an invitation at each such gathering where the member has none, not notified yet. A past or cancelled gathering SHALL gain nobody. A gathering in two projects SHALL hold every member of both line-ups, with one invitation and one response per member.

#### Scenario: Adding creates invitations at open gatherings only
- **WHEN** a project has an upcoming gathering, a running gathering, a past gathering and a cancelled gathering and an organizer adds a member to its line-up
- **THEN** the member has an invitation, not notified yet, at the upcoming and at the running gathering, none at the past and none at the cancelled gathering, and the outbox of mails holds no new mail

#### Scenario: Member in two line-ups
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion and an organizer adds a member to both line-ups
- **THEN** the member has one invitation at that gathering

#### Scenario: Existing response stays
- **WHEN** a member accepted a gathering of the project Passion and an organizer adds the member to the line-up of Weihnachtsoratorium, in which that gathering lies too
- **THEN** the member keeps the one invitation with the acceptance

### Requirement: Gathering draws from the line-up
When a gathering joins a project, by "Save" in its form or on creation from the page of the project, every active member of the line-up SHALL get an invitation to it at once, not notified yet, and no inactive member SHALL get one. Joining SHALL send no mail.

#### Scenario: New gathering in a project
- **WHEN** an organizer creates a gathering in a project whose line-up holds two active members and one inactive member
- **THEN** the gathering has two invitations, both not notified yet, none for the inactive member, and the outbox of mails holds no new mail

#### Scenario: New gathering in two projects
- **WHEN** an organizer creates a gathering in the projects Weihnachtsoratorium and Passion and a member is in both line-ups
- **THEN** the gathering has one invitation for that member

#### Scenario: Existing gathering joins a project
- **WHEN** an organizer ticks the project Weihnachtsoratorium in the form of a gathering without invited members and saves
- **THEN** every active member of the line-up of Weihnachtsoratorium has an invitation to the gathering, not notified yet

### Requirement: Inactive members of a line-up
A member who is deactivated while in the line-up SHALL stay in it and SHALL stay at the gatherings where the member stands. An inactive member SHALL come to no new gathering of a project and SHALL get no invitation, no notification and no reminder of a gathering of a project through the line-up, "Notify members" or the reminder.

#### Scenario: Deactivated member stays
- **WHEN** an organizer deactivates a member of the line-up who stands at two gatherings of the project
- **THEN** the member stays in the line-up and at both gatherings

#### Scenario: Deactivated member misses a new gathering
- **WHEN** a member of the line-up is inactive and an organizer creates a gathering in the project
- **THEN** the member has no invitation to the new gathering

### Requirement: Member who becomes active again
When a member of a line-up becomes active again, through the form of the member or the command that grants the organizer role, the member SHALL get an invitation, not notified yet, at every gathering of each of the member's projects that is neither past nor cancelled and where the member has none. No mail SHALL go out.

#### Scenario: Activate a member of the line-up
- **WHEN** a member of the line-up of Weihnachtsoratorium was inactive while a gathering of the project was created and an organizer activates the member
- **THEN** the member has an invitation to that gathering, not notified yet, and the outbox of mails holds no new mail

### Requirement: Line-up from existing invitations
On the update to this version, for each gathering that lies in a project and has invited members, every invited member SHALL enter the line-up of each project of that gathering, with every invitation and response kept, also an inactive member.

#### Scenario: Migration of a gathering in two projects
- **WHEN** an instance is updated while a gathering in the projects Weihnachtsoratorium and Passion has an invited member
- **THEN** the member is in both line-ups and keeps one invitation at that gathering

### Requirement: Gatherings of the line-up after the update
On the update to this version, each active member who enters a line-up SHALL get an invitation, not notified yet, at every other gathering of the project that is neither past nor cancelled and where the member has none. An inactive member SHALL get no new invitation.

#### Scenario: Migration of a project with invitations
- **WHEN** an instance is updated while the project Weihnachtsoratorium has a past gathering with an accepted invitation of Clara and a pending invitation of Ben, an upcoming gathering without invitations and a cancelled gathering without invitations
- **THEN** both existing invitations are notified, Clara keeps her acceptance, Clara and Ben are in the line-up of Weihnachtsoratorium, each has an invitation, not notified yet, at the upcoming gathering and none at the cancelled one

#### Scenario: Migration with an inactive member
- **WHEN** an instance is updated while an inactive member is invited to a gathering of a project with a further upcoming gathering
- **THEN** the member is in the line-up of the project and has no invitation at the further gathering

### Requirement: Section "Line-up" on the page of a project
Below the section "Gatherings" the page of a project SHALL show the section "Line-up": the heading `h2` with the count, "Line-up (25)", in German "Mitwirkende (25)", counting inactive members, then, muted and only while the line-up has an inactive member, "one of them inactive", in German "davon eines inaktiv", or "2 of them inactive", in German "davon 2 inaktiv", then "Edit line-up", in German "Mitwirkende bearbeiten", with the variant `outline`, which opens the page "Edit line-up".

#### Scenario: Count with inactive members
- **WHEN** an organizer opens the page of a project whose line-up holds 25 members, 2 of them inactive
- **THEN** the section reads "Line-up (25)" as `h2`, "2 of them inactive" muted below it and offers "Edit line-up"

#### Scenario: One inactive member
- **WHEN** the line-up holds 5 members and one of them is inactive
- **THEN** the line below the heading reads "one of them inactive"

#### Scenario: No inactive member
- **WHEN** every member of the line-up is active
- **THEN** the section shows no line about inactive members

### Requirement: Members in the section "Line-up"
The section SHALL list the members in groups by section, in the order of the sections, with "No section ({count})", in German "Ohne Register ({count})", last. Each group SHALL have an `h3` with name and count, such as "Alto (6)", in German "Alt (6)", followed by the names as a `ul`, alphabetical by last name, as plain text. An inactive member SHALL show "Inactive", in German "Inaktiv", behind the name as text. Without any section in the ensemble the names SHALL stand as one list without groups.

#### Scenario: Groups by section
- **WHEN** the line-up holds 4 members of the section "Soprano", 6 of the section "Alto" and 2 without a section, and "Soprano" comes before "Alto" in the order of the sections
- **THEN** the section shows "Soprano (4)", "Alto (6)" and "No section (2)" as `h3` in this order, each followed by its names sorted by last name

#### Scenario: Inactive member in a group
- **WHEN** the inactive member Ben Adler is in the line-up
- **THEN** his entry reads "Ben Adler" followed by "Inactive"

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the line-up holds 5 members
- **THEN** the section shows the 5 names as one list without `h3`

#### Scenario: Empty line-up
- **WHEN** an organizer opens the page of a project without members in the line-up
- **THEN** the section reads "Line-up (0)", "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", and offers "Edit line-up"

### Requirement: Size of the section "Line-up"
In a wide container the groups SHALL stand side by side in columns of at least 14 rem until the width ends, and in a narrow container below each other. Without sections the list SHALL stand in columns of at least 14 rem in a wide container and in two columns from 9 rem in a narrow one. A name of 100 characters SHALL break and never be cut. At 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Sixty members on a narrow screen
- **WHEN** the page of a project with 60 members in the line-up, one of them with a last name of 100 characters without spaces, is shown at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Groups in a wide container
- **WHEN** the page of a project with three groups is shown at 1280 px
- **THEN** the groups stand side by side

### Requirement: Page "Edit line-up"
The page SHALL live at `/projects/<id>/line-up` in reading width and SHALL only add members. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende von {name}". A deleted or unknown project SHALL redirect to the gathering list, and a failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Edit line-up" on the page of the project Weihnachtsoratorium
- **THEN** the page "Line-up of Weihnachtsoratorium" opens with the browser tab of the same name, the search field, the choice "Show" with "All" chosen and no ticked row

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/line-up` for an id that no project has
- **THEN** the gathering list opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Parts of the page "Edit line-up"
From top the page SHALL show a `fieldset` with the `legend` "Line-up", in German "Mitwirkende", the search field with the accessible name "Search members by name", in German "Mitglieder nach Namen suchen", and the placeholder "Search name", in German "Name suchen", the choice group "Show", in German "Anzeigen", with "All", in German "Alle", and "Line-up", in German "Mitwirkende", the status line, the rows and the bar with "Save" and "Cancel".

#### Scenario: Order of the parts
- **WHEN** an organizer opens the page "Edit line-up"
- **THEN** the `legend` "Line-up", the search field "Search members by name" with the placeholder "Search name", the choice group "Show", the status line, the rows and the bar follow each other in this order

### Requirement: Rows of the page "Edit line-up"
The page SHALL list every active member and every inactive member of the line-up, alphabetical by last name. No row SHALL be ticked when the page opens. A member who is not in the line-up SHALL have a checkbox whose `label` holds the name in the weight 400, muted the section and, to the right and muted, "joins", in German "kommt dazu", once ticked.

#### Scenario: Rows of members in and outside the line-up
- **WHEN** an organizer opens the page of a project whose line-up holds Clara, while Ben is active and outside the line-up and Dora is inactive and outside the line-up
- **THEN** the row of Clara reads "in the line-up" without a checkbox, the row of Ben has an unticked checkbox and Dora has no row

#### Scenario: Ticked row
- **WHEN** an organizer ticks Ben
- **THEN** his row shows "joins"

### Requirement: Rows of the line-up on the page "Edit line-up"
A member in the line-up SHALL have no checkbox. The row SHALL be an `li` with name, section and, to the right and muted, "in the line-up", in German "wirkt mit", and "Inactive" when the member is inactive. The view "Line-up" of the choice "Show" SHALL list the members of the line-up and the members ticked when the view was chosen.

#### Scenario: Inactive member of the line-up
- **WHEN** the inactive member Erik is in the line-up
- **THEN** his row shows "in the line-up" and "Inactive" without a checkbox

#### Scenario: View "Line-up"
- **WHEN** an organizer ticks Ben and chooses "Line-up" under "Show"
- **THEN** the rows show the members of the line-up and Ben

### Requirement: Status line of the page "Edit line-up"
The status line SHALL name the members in the line-up, the members listed and the ticked members, such as "25 of 58 in the line-up, 2 join", in German "25 von 58 wirken mit, 2 kommen dazu", and "one joins", in German "einer kommt dazu", for one. Without a tick the second part SHALL be left out. The visible line SHALL change at once, and a separate region with `role="status"` SHALL speak it once it has not changed for 500 ms.

#### Scenario: Two ticks
- **WHEN** the line-up holds 25 of 58 listed members and an organizer ticks two rows
- **THEN** the status line reads "25 of 58 in the line-up, 2 join"

#### Scenario: One tick
- **WHEN** an organizer ticks one row
- **THEN** the status line ends with "one joins"

#### Scenario: Delayed announcement
- **WHEN** an organizer ticks three rows within 300 ms
- **THEN** the region with `role="status"` speaks only the line with three ticks, 500 ms after the last tick

### Requirement: Search on the page "Edit line-up"
The search SHALL filter the rows by name. A search without a match SHALL show "No member matches the search.", in German "Kein Mitglied passt auf die Suche.", and "Reset search", in German "Suche zurücksetzen". "Reset search" SHALL empty the search and move the focus to the search field.

#### Scenario: Search finds a member
- **WHEN** an organizer enters "Grün" in the search
- **THEN** only the rows whose name contains "Grün" stand

#### Scenario: Search without a match
- **WHEN** an organizer enters a name that no listed member has and then chooses "Reset search"
- **THEN** the page first shows "No member matches the search." with "Reset search", then every row again with the focus on the search field

### Requirement: Bar of the page "Edit line-up"
A bar at the bottom edge SHALL hold "Save", in German "Speichern", as `primary` and "Cancel", in German "Abbrechen", with a region with `role="alert"` above the buttons. The bar SHALL stick to the bottom of the window and SHALL not stick below a card width of 14 rem. It SHALL never cover the focused checkbox, also with an error in it, because the bottom scroll padding of the page follows its height.

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row while the region of the bar shows an error
- **THEN** the checkbox stands fully above the bar

### Requirement: Origin of the page "Edit line-up"
The page SHALL know whether it was opened from the page of the project or from the overview of a gathering of the project, and "Save" and "Cancel" SHALL return there. "Cancel" SHALL change nothing.

#### Scenario: Cancel returns to the page of the project
- **WHEN** an organizer opened the page from the page of the project, ticks a row and chooses "Cancel"
- **THEN** the page of the project opens and the line-up is unchanged

#### Scenario: Cancel returns to the overview
- **WHEN** an organizer opened the page from the overview of a gathering and chooses "Cancel"
- **THEN** the overview of that gathering opens and the line-up is unchanged

### Requirement: Sentence about the whole project
Opened from the overview of a gathering, the page "Edit line-up" SHALL show below the `h1`, muted, "Whoever you add takes part in the whole project and stands at its 3 gatherings.", in German "Wer dazukommt, wirkt im ganzen Projekt mit und steht an seinen 3 Treffen.", counting the gatherings of the project that are neither past nor cancelled. Opened from the page of the project, it SHALL show no such sentence.

#### Scenario: Sentence for several gatherings
- **WHEN** an organizer opens the page from the overview of a gathering of a project with 3 gatherings that are neither past nor cancelled and one past gathering
- **THEN** the page reads "Whoever you add takes part in the whole project and stands at its 3 gatherings." below the `h1`

#### Scenario: Sentence for one gathering
- **WHEN** an organizer opens the page from the overview of the only gathering of a project that is neither past nor cancelled
- **THEN** the page reads "Whoever you add takes part in the whole project and stands at its one gathering.", in German "Wer dazukommt, wirkt im ganzen Projekt mit und steht an seinem einen Treffen."

#### Scenario: No sentence from the page of the project
- **WHEN** an organizer opens the page from the page of the project
- **THEN** the page shows no sentence below the `h1`

### Requirement: Saving the line-up
"Save" without a tick SHALL return without a notice. "Save" with ticks SHALL add every ticked member to the line-up and SHALL return with the success alert "Line-up saved. 2 joined and are not notified yet.", in German "Mitwirkende gespeichert. 2 kommen dazu und sind noch nicht benachrichtigt.", which takes the focus. The count SHALL be the added members who gained an invitation. Without such a member the alert SHALL read "Line-up saved.", in German "Mitwirkende gespeichert.".

#### Scenario: Save from the page of the project
- **WHEN** an organizer opened the page from the page of a project with an upcoming gathering, ticks two members and chooses "Save"
- **THEN** both members are in the line-up and at the gathering, not notified yet, and the page of the project opens with the focus on "Line-up saved. 2 joined and are not notified yet."

#### Scenario: Save from the overview of a gathering
- **WHEN** an organizer opened the page from the overview of a gathering, ticks two members and chooses "Save"
- **THEN** the overview of that gathering opens with the focus on "Line-up saved. 2 joined and are not notified yet.", lists both members with "not notified yet" and offers "Notify 2 members"

#### Scenario: Save without a gathering that gains a member
- **WHEN** an organizer adds a member to the line-up of a project without gatherings
- **THEN** the page of the project opens with the focus on "Line-up saved."

#### Scenario: Save without a tick
- **WHEN** an organizer chooses "Save" without a tick
- **THEN** the page it was opened from opens without an alert about the line-up

### Requirement: Failed save of the line-up
A failed save of the line-up SHALL show the text of `error-unexpected` as an error alert in the region of the bar, SHALL keep every tick and SHALL hide the error at the next change of a tick.

#### Scenario: Failed save
- **WHEN** the server answers "Save" with status 500
- **THEN** the region of the bar shows the text of `error-unexpected`, every tick stays, and ticking another row hides the error

### Requirement: Narrow page "Edit line-up"
A name of 100 characters on the page "Edit line-up" SHALL break and never be cut. At 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the page lists a member with a last name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

## MODIFIED Requirements

### Requirement: Deleting a project
The section "Delete project", in German "Projekt löschen", SHALL show one sentence of consequence below its heading. While the line-up has a member it SHALL start with "This also removes the line-up.", in German "Das entfernt auch die Mitwirkenden.". For a project with several gatherings it SHALL then read "The 4 gatherings stay with everyone who stands at them.", in German "Die 4 Treffen bleiben mit allen, die daran stehen.", with the number of gatherings. For a project with one gathering it SHALL then read "The gathering stays with everyone who stands at it.", in German "Das Treffen bleibt mit allen, die daran stehen.". A project without a gathering and without a member in the line-up SHALL show no sentence. Deleting a project SHALL delete its line-up and keep every invitation. Its button "Delete project" SHALL never ask for a confirmation. It SHALL turn into "Withdraw deletion", in German "Löschen widerrufen", with the seconds left for ten seconds, keep the variant `outline` and keep the focus. The number of seconds SHALL carry `aria-hidden`. While the period runs a region with `role="status"` SHALL read "Weihnachtsoratorium will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.", in German "Weihnachtsoratorium wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.". Pressing the button again SHALL keep the project and read "Weihnachtsoratorium stays.", in German "Weihnachtsoratorium bleibt.". When the period ends Adunata SHALL delete the project and open the gathering list with its notice. A failed deletion SHALL show the text of `error-unexpected` in a region with `role="alert"` of its own, and the project SHALL stay.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and waits ten seconds
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Withdraw
- **WHEN** an organizer presses "Delete project" and then "Withdraw deletion" within ten seconds
- **THEN** the project stays and the status region reads "Weihnachtsoratorium stays."

#### Scenario: Sentence of consequence
- **WHEN** an organizer opens the form of a project with 4 gatherings, then of a project with one gathering and then of a project without a gathering, none of them with a line-up
- **THEN** the section "Delete project" reads "The 4 gatherings stay with everyone who stands at them.", then "The gathering stays with everyone who stands at it." and then no sentence

#### Scenario: Sentence with a line-up
- **WHEN** an organizer opens the form of a project with 4 gatherings and members in the line-up, then of a project without a gathering and with members in the line-up
- **THEN** the section reads "This also removes the line-up. The 4 gatherings stay with everyone who stands at them." and then "This also removes the line-up."

#### Scenario: Deleting keeps the invitations
- **WHEN** an organizer deletes a project whose line-up stands at a gathering
- **THEN** the line-up is gone, every invitation of the gathering stays and the outbox of mails holds no new mail

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected` in its own alert region and the form stays open

### Requirement: Create a gathering from a project
"Create gathering" on the page of a project SHALL open the form of a new gathering with this project ticked. "Save" in that form SHALL open the page of the project with the notice of `gathering-saved`, such as "Probe, Sat, December 5, 2026 saved.", as a success alert with `data-arrival-focus`. While members stand at the new gathering, the notice SHALL go on with "3 members of the line-up stand at it, not notified yet.", in German "3 Mitwirkende stehen daran, noch nicht benachrichtigt.", with the number of its invitations. "Cancel" in that form SHALL open the page of the project.

#### Scenario: Create from the project
- **WHEN** an organizer chooses "Create gathering" on the page of the project Weihnachtsoratorium
- **THEN** the form of a new gathering opens with Weihnachtsoratorium ticked

#### Scenario: Return after saving
- **WHEN** the organizer saves that gathering with the title "Probe" on 5 December 2026 while the line-up is empty
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved." and lists the gathering under "Upcoming"

#### Scenario: Return after saving with a line-up
- **WHEN** the organizer saves that gathering while the line-up holds 3 active members
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved. 3 members of the line-up stand at it, not notified yet."

#### Scenario: Cancel returns to the project
- **WHEN** the organizer presses "Cancel" in that form
- **THEN** the page of the project opens
