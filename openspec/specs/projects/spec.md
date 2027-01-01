# projects Specification

## Purpose
Keeps the projects of an ensemble, collections of gatherings with a name and a description, their span and order, and the pages where organizers create, read, change and delete them.

## Requirements

### Requirement: Project data
A project SHALL have a name and an optional description and no other data of its own. The name SHALL have 1 to 100 characters after trimming and SHALL be unique among projects, ignoring case. The description SHALL have at most 2000 characters. Only an organizer with a session SHALL create, change or delete a project, and only an organizer with a session or a member through a valid link to the project SHALL read it. Creating, changing or deleting a project SHALL send no mail.

#### Scenario: Create a project
- **WHEN** an organizer creates the project "Weihnachtsoratorium" with a description
- **THEN** Adunata stores the project with the trimmed name and the description and answers with its id

#### Scenario: Name of 100 characters with spaces around it
- **WHEN** an organizer saves a project whose name has 100 characters after trimming and spaces before and after it
- **THEN** Adunata stores the project with the trimmed name

#### Scenario: Empty name
- **WHEN** an organizer saves a project whose name holds only spaces
- **THEN** Adunata refuses it with the code `required` at the field `name`

#### Scenario: Name too long
- **WHEN** an organizer saves a project whose name has 101 characters after trimming
- **THEN** Adunata refuses it with the code `tooLong` at the field `name`

#### Scenario: Name taken
- **WHEN** an organizer saves a project named "weihnachtsoratorium" while a project "Weihnachtsoratorium" exists
- **THEN** Adunata refuses it with the code `taken` at the field `name` and names "Weihnachtsoratorium" as `conflict`

#### Scenario: Description too long
- **WHEN** an organizer saves a project whose description has 2001 characters
- **THEN** Adunata refuses it with the code `tooLong` at the field `description`

#### Scenario: No organizer session
- **WHEN** a request to any route of the projects for organizers comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Deleting sends no mail
- **WHEN** an organizer creates, changes and deletes a project
- **THEN** the outbox of mails holds no new mail

#### Scenario: Deleting keeps the gatherings
- **WHEN** an organizer deletes a project with a gathering to which members are invited and some responded
- **THEN** the gathering stays with every invitation and response, lies in no project any more and the outbox of mails holds no new mail

### Requirement: Span and order of projects
A project SHALL begin with the first day of its first gathering and SHALL end with the last day of its last gathering, counting cancelled gatherings. Projects MAY overlap. A project SHALL be past once the last day of its last gathering has passed in the time zone of the instance, and current otherwise. A project without a gathering SHALL be current.

#### Scenario: Span with a cancelled gathering at either end
- **WHEN** a project has a cancelled gathering from 1 to 2 March, a gathering from 10 to 12 March and a cancelled gathering from 20 to 21 March
- **THEN** the project spans from 1 to 21 March and its next gathering is the one from 10 to 12 March

#### Scenario: Past project
- **WHEN** the last day of the last gathering of a project was yesterday
- **THEN** the project is past

#### Scenario: Project without a gathering
- **WHEN** a project has no gathering
- **THEN** it is current, has no span and stands before every project with a gathering, after newer projects without a gathering

### Requirement: Next gathering of a project
The next gathering of a project SHALL be its first gathering by first day that is neither cancelled nor ended.

#### Scenario: Next gathering skips a cancelled gathering
- **WHEN** a project has a cancelled gathering from 1 to 2 March and a gathering from 10 to 12 March
- **THEN** its next gathering is the one from 10 to 12 March

### Requirement: Order of current and past projects
Current projects SHALL have one order wherever Adunata lists them: projects without a gathering first, the newest first, then projects with a next gathering by the first day of that gathering, then current projects whose gatherings that have not ended are all cancelled, by their last day. The API SHALL list the current projects in this order, followed by the past projects with the latest last day first.

#### Scenario: Order of current projects
- **WHEN** project A has its next gathering in two weeks, project B in one week and project C has only a cancelled gathering next week
- **THEN** the order is B, A, C

### Requirement: Form of a project
From top it SHALL show the heading "Create project", in German "Projekt anlegen", or "Edit Weihnachtsoratorium" for the project Weihnachtsoratorium, in German "Weihnachtsoratorium bearbeiten", then a region with `role="alert"` that exists before any failure, then the field "Name", in German "Name", and the field "Description (optional)", in German "Beschreibung (freiwillig)", as a text area of six rows, neither with a hint, then "Save", in German "Speichern", and "Cancel", in German "Abbrechen".

#### Scenario: New project
- **WHEN** an organizer opens `/projects/new`
- **THEN** the page shows the heading "Create project", the fields "Name" and "Description (optional)", "Save" and "Cancel" and no section "Delete project"

### Requirement: Address of the form of a project
The form SHALL live at `/projects/new` for a new project and at `/projects/<id>/edit` for an existing one, in the narrow column. The address of a deleted or unknown project SHALL show the page for a missing record, as `user-interface` describes it. When the project is deleted while its form is open, the form SHALL stay with its input.

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/edit` for an id that no project has
- **THEN** the page reads "Perhaps the project was deleted." and the address stays

#### Scenario: Saved after a deletion elsewhere
- **WHEN** another organizer deletes the project Weihnachtsoratorium while its form is open and the organizer presses "Save"
- **THEN** the form keeps every value and shows "This project no longer exists." with the link "To the gatherings"

### Requirement: Delete section in the form of a project
The form of an existing project SHALL end with the section "Delete project", in German "Projekt löschen".

#### Scenario: Existing project ends with the delete section
- **WHEN** an organizer opens `/projects/<id>/edit` for the project Weihnachtsoratorium
- **THEN** the form ends with the section "Delete project"

### Requirement: Saving and cancelling in the form of a project
While a save runs every field and button SHALL be disabled. "Cancel" SHALL open the gathering list from a new project and the page of the project from an existing one.

#### Scenario: Cancel a new project
- **WHEN** an organizer presses "Cancel" in the form of a new project
- **THEN** the gathering list opens and no project was stored

#### Scenario: Cancel an existing project
- **WHEN** an organizer presses "Cancel" in the form of the project Weihnachtsoratorium
- **THEN** the page of the project Weihnachtsoratorium opens

#### Scenario: Locked while saving
- **WHEN** an organizer presses "Save" and the server has not answered yet
- **THEN** the fields "Name" and "Description (optional)" and the buttons "Save" and "Cancel" are disabled

### Requirement: Errors in the form of a project
An empty name SHALL show "Fill in this field.", in German "Fülle dieses Feld aus.", at the field. A name longer than 100 characters SHALL show "This is too long.", in German "Das ist zu lang.". A taken name SHALL show "A project named Weihnachtsoratorium already exists. Choose another name.", in German "Ein Projekt mit dem Namen Weihnachtsoratorium gibt es schon. Wähle einen anderen Namen.", where Weihnachtsoratorium is the stored name.

#### Scenario: Empty name
- **WHEN** an organizer saves a new project with an empty name
- **THEN** the field "Name" has `aria-invalid="true"`, has the focus and shows "Fill in this field."

#### Scenario: Taken name
- **WHEN** an organizer saves a new project "weihnachtsoratorium" while a project "Weihnachtsoratorium" exists
- **THEN** the field "Name" has the focus and shows "A project named Weihnachtsoratorium already exists. Choose another name."

### Requirement: Error for a description that is too long
A description that is too long SHALL show "The description has 2010 characters. At most 2,000 are allowed.", in German "Die Beschreibung hat 2010 Zeichen. Erlaubt sind höchstens 2000.", for 2010 characters.

#### Scenario: Description too long
- **WHEN** an organizer saves a project with a description of 2010 characters
- **THEN** the field "Description (optional)" has the focus and shows "The description has 2010 characters. At most 2,000 are allowed."

### Requirement: Marking of a field with an error
A field with an error SHALL carry `aria-invalid="true"` and an `aria-describedby` that points to its error text, and the focus SHALL move to the first field with an error once the save has ended.

#### Scenario: Field with an error is marked
- **WHEN** an organizer saves a new project with an empty name
- **THEN** the field "Name" has `aria-invalid="true"`, an `aria-describedby` that points to its error text and the focus

### Requirement: Unexpected failure of saving a project
A save that fails for a reason that no field explains SHALL show the text that "Text of a failed action" of `user-interface` gives, as an error alert in the alert region, and every value SHALL stay.

#### Scenario: Unexpected failure
- **WHEN** the server answers a save with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and both fields keep their values

### Requirement: Alert after saving a project
"Save" SHALL open the page of the project with a success alert "Weihnachtsoratorium was saved.", in German "Weihnachtsoratorium ist gespeichert.", that carries `data-arrival-focus` and so gets the focus. The name SHALL travel in the state of the navigation, never in the address of the page. Opening the page of a project any other way SHALL show no such alert.

#### Scenario: Save a new project
- **WHEN** an organizer saves the new project "Weihnachtsoratorium"
- **THEN** the page of the project opens with the focus on "Weihnachtsoratorium was saved."

#### Scenario: Open by address
- **WHEN** an organizer opens `/projects/<id>` by its address
- **THEN** the page shows no alert about a saved project

#### Scenario: Back to the page after saving
- **WHEN** an organizer saves a project, opens "Edit project" and goes back with the Back button of the browser
- **THEN** the page of the project shows no alert about a saved project

### Requirement: Deleting a project
Deleting a project SHALL delete its shortlist, its line-up, its asked members with their stored declines, every link to it and every mail of the project, and keep every invitation. It SHALL delete all of them and the project in one action or nothing at all. After the confirmation of the question Adunata SHALL delete the project and open the gathering list with its notice.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and confirms the question
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Deleting keeps the invitations
- **WHEN** an organizer deletes a project whose line-up stands at a gathering
- **THEN** the line-up is gone, every invitation of the gathering stays and the outbox of mails holds no new mail

#### Scenario: Deleting removes asked members and links
- **WHEN** an organizer deletes a project with an asked member who declined one of its gatherings
- **THEN** the asked member, the stored decline and the link to the project are gone and the outbox of mails holds no new mail

#### Scenario: Deleting removes the shortlist
- **WHEN** an organizer deletes a project that shortlists two members
- **THEN** the project and its shortlist are gone and both members stay

#### Scenario: Deleting removes the mails of the project
- **WHEN** an organizer deletes a project with a sent mail and a waiting mail of the project
- **THEN** both mails are gone and the gatherings of the project stay

#### Scenario: Database fails in the middle of a deletion
- **WHEN** an organizer deletes a project and the database fails after the line-up is removed
- **THEN** Adunata answers with status 500, and the project, its shortlist, its line-up, its asked members, its links and its mails are all still there

### Requirement: Failed deletion of a project
A failed deletion of a project SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, and the project SHALL stay.

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the question stays open and shows "This did not work. If it happens again, tell the operator the error {id}.", and the form stays behind it

### Requirement: Sentence of consequence of deleting a project
The section "Delete project", in German "Projekt löschen", SHALL show one sentence of consequence below its heading. It SHALL start with "This also removes the shortlist, the line-up, the asked members and the links to the project.", in German "Das entfernt auch Vorgemerkte, Mitwirkende, Angefragte und die Links zum Projekt.".

#### Scenario: Sentence without a gathering
- **WHEN** an organizer opens the form of a project without a gathering
- **THEN** the section "Delete project" reads "This also removes the shortlist, the line-up, the asked members and the links to the project."

### Requirement: Gatherings in the sentence of consequence
For a project with several gatherings the sentence of consequence SHALL then read "The 4 gatherings stay with everyone who stands at them.", in German "Die 4 Treffen bleiben mit allen, die daran stehen.", with the number of gatherings. For a project with one gathering the sentence of consequence SHALL then read "The gathering stays with everyone who stands at it.", in German "Das Treffen bleibt mit allen, die daran stehen.".

#### Scenario: Sentence of consequence
- **WHEN** an organizer opens the form of a project with 4 gatherings, then of a project with one gathering and then of a project without a gathering
- **THEN** the section "Delete project" reads "This also removes the shortlist, the line-up, the asked members and the links to the project. The 4 gatherings stay with everyone who stands at them.", then "This also removes the shortlist, the line-up, the asked members and the links to the project. The gathering stays with everyone who stands at it." and then "This also removes the shortlist, the line-up, the asked members and the links to the project."

### Requirement: Page of a project
The page SHALL live at `/projects/<id>` in the whole frame, beyond which only its two groups reach, and SHALL have no tiles and no key figures. Its head SHALL show the name as `h1` and directly below it, muted, the span and the number of gatherings as one block with the name, such as "Fri, December 4 – Sun, December 20, 2026, 4 gatherings", in German "Fr., 4. – So., 20. Dezember 2026, 4 Treffen", with the span as `gathering-saved` writes it and the number as `gatherings-count` writes it.

#### Scenario: Span and number in the head
- **WHEN** an organizer opens the page of a project with 4 gatherings from 4 to 20 December 2026
- **THEN** the line below the name reads "Fri, December 4 – Sun, December 20, 2026, 4 gatherings"

### Requirement: Head of a project without a gathering
Without a gathering the head SHALL show no line below the name, because the section "Gatherings" says that the project has none.

#### Scenario: Head without a gathering
- **WHEN** an organizer opens the page of a project without a gathering
- **THEN** the head shows the name and no line below it

### Requirement: Edit action on the page of a project
To the right SHALL stand "Edit project", in German "Projekt bearbeiten", with the variant `outline`, which opens the form of the project. In a narrow container the action SHALL break below the block and never between name and line.

#### Scenario: Edit project opens the form
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium
- **THEN** "Edit project" with the variant `outline` stands to the right of the head and opens the form of the project

### Requirement: Notice on the page of a project
Below the head SHALL stand the notice after an action.

#### Scenario: Notice below the head
- **WHEN** the page of a project shows the notice after an action
- **THEN** the notice stands below the head and above the description

### Requirement: Long description on the page of a project
After the notice SHALL follow the description in reading width with its line breaks. A description over 600 characters SHALL show eight lines and the button "Read more", in German "Weiterlesen", which looks like a link and shows the rest. Without a description that part SHALL be left out.

#### Scenario: Project without a description
- **WHEN** an organizer opens the page of a project without a description and without a gathering
- **THEN** the page shows the name as `h1`, "Edit project" and no part for a description, and the text "No gatherings yet" stands on the page exactly once, at the start of "No gatherings yet. Create one or tick this project in the form of an existing gathering." in the section "Gatherings"

#### Scenario: Long description
- **WHEN** an organizer opens the page of a project with a description of 2000 characters
- **THEN** the description shows eight lines and the button "Read more", and pressing it shows the whole description with its line breaks

#### Scenario: Description changed elsewhere
- **WHEN** the page of a project shows a short description and a refetch brings a description of 2000 characters
- **THEN** the description shows eight lines and the button "Read more"

### Requirement: Title of the page of a project
The browser tab SHALL show the name of the project.

#### Scenario: Browser tab
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium
- **THEN** the title of the document names Weihnachtsoratorium

### Requirement: Unknown project and failed load of the page of a project
A deleted or unknown project SHALL show the page for a missing record, as `user-interface` describes it. A failed load of the page SHALL show the error of the route.

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>` for an id that no project has
- **THEN** the page reads "Perhaps the project was deleted." and the address stays

### Requirement: Gatherings on the page of a project
Below the description the page SHALL show the section "Gatherings", in German "Treffen", as `h2` with "Create gathering", in German "Treffen anlegen", to the right of the heading with the variant `outline`.

#### Scenario: Head of the section
- **WHEN** an organizer opens the page of a project
- **THEN** the section "Gatherings" stands below the description, with "Create gathering" to the right of its heading

### Requirement: Upcoming gatherings on the page of a project
Below the heading of the section "Gatherings" SHALL stand "Upcoming", in German "Kommende", as `h3` in the sans serif with the weight 600, followed by the gatherings that are neither cancelled nor ended, by first day, as rows of the gathering list with date block, title as link to the overview, places if it has any, tally bar and counts.

#### Scenario: One gathering
- **WHEN** an organizer opens the page of a project with one upcoming gathering
- **THEN** "Upcoming" shows its row with the title as a link to its overview and there is no collapsed area

#### Scenario: Gathering without a place
- **WHEN** an organizer opens the page of a project with a gathering without a place
- **THEN** its row shows no line for the places and no text in their stead

### Requirement: Heading Upcoming on the page of a project
Without a gathering that is neither cancelled nor ended the heading "Upcoming" SHALL be left out.

#### Scenario: Only past gatherings
- **WHEN** every gathering of a project has ended
- **THEN** the section shows no heading "Upcoming" and only the collapsed area "Past and cancelled"

### Requirement: Other projects of a gathering on the page of a project
A gathering that lies in other projects too SHALL name them in its row below the places, muted in small text, as "also in Passion", in German "auch im Projekt Passion", with several names, in German after "auch in den Projekten", joined as places are joined.

#### Scenario: Gathering in two projects
- **WHEN** a gathering of the project Weihnachtsoratorium lies in the project Passion too
- **THEN** its row on the page of Weihnachtsoratorium reads "also in Passion" below the places

### Requirement: Open and collapsed upcoming gatherings
With up to four upcoming gatherings all of them SHALL stand open. With five or more the next three SHALL stand open and the others SHALL stand in a collapsed area "More upcoming gatherings (2)", in German "Weitere kommende Treffen (2)".

#### Scenario: Four upcoming gatherings
- **WHEN** an organizer opens the page of a project with four upcoming gatherings
- **THEN** all four rows stand open and there is no area "More upcoming gatherings"

#### Scenario: Five upcoming gatherings
- **WHEN** an organizer opens the page of a project with five upcoming gatherings
- **THEN** three rows stand open and the collapsed area reads "More upcoming gatherings (2)"

#### Scenario: Twenty gatherings
- **WHEN** a project has 14 upcoming gatherings and 6 past ones
- **THEN** three rows stand open, "More upcoming gatherings (11)" and "Past and cancelled (6)" are collapsed

### Requirement: Past and cancelled gatherings on the page of a project
Past and cancelled gatherings SHALL stand in a collapsed area "Past and cancelled (3)", in German "Vergangen und abgesagt (3)", with the latest first day first. Both collapsed areas SHALL look like a year of past gatherings on the gathering list, with a chevron and a trigger that carries `aria-expanded`.

#### Scenario: Eight gatherings
- **WHEN** a project has five upcoming gatherings, two past gatherings and one cancelled gathering
- **THEN** three rows stand open, "More upcoming gatherings (2)" and "Past and cancelled (3)" are collapsed, and expanding the second shows the three rows

### Requirement: Page of a project without a gathering
Without a gathering the section SHALL show "No gatherings yet. Create one or tick this project in the form of an existing gathering.", in German "Noch keine Treffen. Lege eines an oder hake dieses Projekt im Formular eines vorhandenen Treffens an.", and "Create gathering" SHALL have the variant `outline`, because "Shortlist members" is the primary button of the page.

#### Scenario: No gathering
- **WHEN** an organizer opens the page of a project without a gathering
- **THEN** the section "Gatherings" shows "No gatherings yet. Create one or tick this project in the form of an existing gathering." and "Create gathering" with the variant `outline`

### Requirement: Failed load of the gatherings of a project
A failed load of the gatherings SHALL show the failure of a load with a way to try again.

#### Scenario: Failed load of the gatherings
- **WHEN** the server answers the gatherings of the project with status 500
- **THEN** the page shows the head and the failure of the load with a button to try again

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

### Requirement: Narrow page of a project
A name of 100 characters and a description of 2000 characters SHALL wrap and never be cut. A title or a project name in a row of the section "Gatherings" SHALL wrap anywhere, and a button with a long text SHALL grow in height instead of overflowing. At 320 px and at 390 px with text at 200 % the page of a project and its form SHALL scroll only vertically.

#### Scenario: Long name on a narrow screen
- **WHEN** the page of a project with a name of 100 characters without spaces is shown at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

### Requirement: Line-up of a project
A project SHALL have a line-up of members, "Line-up", in German "Mitwirkende". A member of the line-up takes part in the project. A project without gatherings MAY have a line-up. The line-up SHALL hold each member at most once.

#### Scenario: Line-up without gatherings
- **WHEN** an organizer adds two active members to the line-up of a project without gatherings
- **THEN** the line-up of the project holds both members and the outbox of mails holds no new mail

#### Scenario: Member already in the line-up
- **WHEN** an organizer adds a member who is in the line-up already
- **THEN** the line-up holds the member once

#### Scenario: No organizer session
- **WHEN** a request to read or add to the line-up of a project comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown project
- **WHEN** an organizer reads or adds to the line-up of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Adding to and taking out of the line-up
An organizer SHALL add only active members to the line-up, and an asked member SHALL join it through the first Yes or Maybe through the link to the project. Only an organizer SHALL take a member out of the line-up, and no response of a member of the line-up SHALL take the member out. Adding, joining and taking out SHALL send no mail.

#### Scenario: Inactive member is never added
- **WHEN** an organizer saves the line-up of a project with an active and an inactive member ticked
- **THEN** only the active member enters the line-up

#### Scenario: Asked member joins by answering
- **WHEN** an asked member answers Maybe at a gathering of the project through the link to it
- **THEN** the line-up of the project holds the member and the outbox of mails holds no new mail

#### Scenario: Asked member who left the line-up joins again
- **WHEN** Clara was taken out of the line-up of Weihnachtsoratorium, is asked for it and answers Yes through the link to the project
- **THEN** Clara stands again, not notified yet, at every upcoming gathering of the project where she was taken out by leaving the line-up, and stays taken out where an organizer took her off by hand

#### Scenario: Decline keeps the line-up
- **WHEN** a member of the line-up declines a gathering of the project through the personal link
- **THEN** the member stays in the line-up

### Requirement: Deleting a member and the line-up
Deleting a member SHALL remove the member from every line-up.

#### Scenario: Deleted member leaves the line-up
- **WHEN** an organizer deletes a member who is in the line-up of a project
- **THEN** the line-up of the project no longer holds the member

### Requirement: Line-up stands at the gatherings
A member of the line-up SHALL stand at every gathering of the project that is neither past nor cancelled, unless the member is taken out there. Standing at a gathering SHALL mean having an invitation there that is not taken out. A past or cancelled gathering SHALL gain nobody. A gathering in two projects SHALL hold every member of both line-ups, with one invitation and one response per member.

#### Scenario: Member in two line-ups
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion and an organizer adds a member to both line-ups
- **THEN** the member has one invitation at that gathering

#### Scenario: Existing response stays
- **WHEN** a member accepted a gathering of the project Passion and an organizer adds the member to the line-up of Weihnachtsoratorium, in which that gathering lies too
- **THEN** the member keeps the one invitation with the acceptance

### Requirement: Invitations for a member who joins the line-up
A member who joins the line-up SHALL get an invitation at each gathering of the project that is neither past nor cancelled where the member has none, not notified yet unless a mail of a project to the member named the gathering. A member who joins again SHALL stand again, not notified yet, at each gathering of the project that is neither past nor cancelled where the member was taken out by leaving the line-up, unless a mail of a project to the member named the gathering.

#### Scenario: Adding creates invitations at open gatherings only
- **WHEN** a project has an upcoming gathering, a running gathering, a past gathering and a cancelled gathering and an organizer adds a member to its line-up
- **THEN** the member has an invitation, not notified yet, at the upcoming and at the running gathering, none at the past and none at the cancelled gathering, and the outbox of mails holds no new mail

#### Scenario: Joining again
- **WHEN** an organizer took Clara out of the line-up of Weihnachtsoratorium and later adds her again, and no mail of the project ever went to her
- **THEN** Clara stands again at every upcoming gathering of the project, not notified yet, without a response and without a link

#### Scenario: Taken off by hand stays taken out
- **WHEN** an organizer took Clara off the gathering "Stimmprobe", then took her out of the line-up and later adds her again
- **THEN** Clara stands at the other upcoming gatherings of the project and stays taken out at "Stimmprobe"

### Requirement: Gathering draws from the line-up
When a gathering joins a project, by "Save" in its form or on creation from the page of the project, every active member of the line-up SHALL get an invitation to it at once, not notified yet unless a mail of a project to the member named the gathering, as "A mail of the project notifies" states, and no inactive member SHALL get one. Joining SHALL send no mail.

#### Scenario: New gathering in a project
- **WHEN** an organizer creates a gathering in a project whose line-up holds two active members and one inactive member
- **THEN** the gathering has two invitations, both not notified yet, none for the inactive member, and the outbox of mails holds no new mail

#### Scenario: New gathering in two projects
- **WHEN** an organizer creates a gathering in the projects Weihnachtsoratorium and Passion and a member is in both line-ups
- **THEN** the gathering has one invitation for that member

#### Scenario: Existing gathering joins a project
- **WHEN** an organizer ticks the project Weihnachtsoratorium in the form of a gathering without invited members and saves, and no mail of a project named the gathering to a member of its line-up
- **THEN** every active member of the line-up of Weihnachtsoratorium has an invitation to the gathering, not notified yet

#### Scenario: Gathering joins a project after a mail of another project
- **WHEN** a mail of Weihnachtsoratorium named "Konzert" to Mia, who is in the line-up of Passion, and an organizer then ticks Passion in the form of "Konzert" and saves
- **THEN** Mia's invitation at "Konzert" is notified and has an active link

### Requirement: Inactive members of a line-up
A member who is deactivated while in the line-up SHALL stay in it and SHALL stay at the gatherings where the member stands. An inactive member SHALL come to no new gathering of a project and SHALL get no invitation, no notification and no reminder of a gathering of a project through the line-up, "Notify line-up" or the reminder.

#### Scenario: Deactivated member stays
- **WHEN** an organizer deactivates a member of the line-up who stands at two gatherings of the project
- **THEN** the member stays in the line-up and at both gatherings

#### Scenario: Deactivated member misses a new gathering
- **WHEN** a member of the line-up is inactive and an organizer creates a gathering in the project
- **THEN** the member has no invitation to the new gathering

### Requirement: Member who becomes active again
When a member of a line-up becomes active again, through the form of the member or the command that grants the organizer role, the member SHALL get an invitation at every gathering of each of the member's projects that is neither past nor cancelled and where the member has none. The invitation SHALL be notified where a mail of a project named the gathering to the member and "not notified yet" elsewhere. No mail SHALL go out.

#### Scenario: Activate a member of the line-up
- **WHEN** a member of the line-up of Weihnachtsoratorium was inactive while a gathering of the project was created and an organizer activates the member
- **THEN** the member has an invitation to that gathering, not notified yet, and the outbox of mails holds no new mail

#### Scenario: Activate a member after a mail of the project
- **WHEN** a mail of Weihnachtsoratorium named two gatherings to an asked member, who turned inactive and joined the line-up by answering Yes to the first, so the member has no invitation at the second, and an organizer then activates the member
- **THEN** the member has an invitation to the second gathering that is notified, and the outbox of mails holds no new mail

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
Below the section "Shortlisted" the page of a project SHALL show the section "Line-up". Its heading SHALL be an `h2` with the count, "Line-up (25)", in German "Mitwirkende (25)", counting inactive members. Below the heading, muted and only while the line-up has an inactive member, the section SHALL read "one of them inactive", in German "davon eines inaktiv", or "2 of them inactive", in German "davon 2 inaktiv".

#### Scenario: Count with inactive members
- **WHEN** an organizer opens the page of a project whose line-up holds 25 members, 2 of them inactive
- **THEN** the section reads "Line-up (25)" as `h2`, "2 of them inactive" muted below it and offers "Set line-up"

#### Scenario: One inactive member
- **WHEN** the line-up holds 5 members and one of them is inactive
- **THEN** the line below the heading reads "one of them inactive"

#### Scenario: No inactive member
- **WHEN** every member of the line-up is active
- **THEN** the section shows no line about inactive members

### Requirement: Actions of the section "Line-up"
After its heading, the line about inactive members and the line about sheet music the section "Line-up" SHALL show its actions. Last SHALL stand "Set line-up", in German "Mitwirkende festlegen", with the variant `outline`, which opens the page "Set line-up". The section SHALL offer no action that invites members, because the section "Shortlisted" does.

#### Scenario: Order of the actions
- **WHEN** an organizer opens the page of a project without a recipient of the notification or of the reminder
- **THEN** the section "Line-up" offers only "Set line-up", which opens the page "Set line-up", with the variant `outline`

#### Scenario: No gathering takes responses
- **WHEN** an organizer opens the page of a project without a gathering and with nobody shortlisted
- **THEN** the page shows neither "Invite members" nor "Create an upcoming gathering first."

### Requirement: Place of "Remind line-up" among the actions of the section "Line-up"
While the project has a recipient of the reminder, "Remind line-up ({count})" SHALL stand before "Set line-up" with the variant `outline`, as "Action "Remind line-up" in the section "Line-up"" describes.

#### Scenario: Order with a recipient of the reminder
- **WHEN** an organizer opens the page of a project with 3 recipients of the reminder
- **THEN** the section "Line-up" offers "Remind line-up (3)" and then "Set line-up"

### Requirement: Members in the section "Line-up"
The section SHALL list the members in groups by section, in the order of the sections, with "No section ({count})", in German "Ohne Register ({count})", last. Each group SHALL have an `h3` with name and count, such as "Alto (6)", in German "Alt (6)", followed by the names as a `ul`, alphabetical by last name. Without any section in the ensemble the names SHALL stand as one list without groups.

#### Scenario: Groups by section
- **WHEN** the line-up holds 4 members of the section "Soprano", 6 of the section "Alto" and 2 without a section, and "Soprano" comes before "Alto" in the order of the sections
- **THEN** the section shows "Soprano (4)", "Alto (6)" and "No section (2)" as `h3` in this order, each followed by its names sorted by last name

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the line-up holds 5 members
- **THEN** the section shows the 5 names as one list without `h3`

#### Scenario: Empty line-up
- **WHEN** an organizer opens the page of a project without members in the line-up
- **THEN** the section reads "Line-up (0)", "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", and offers "Set line-up"

### Requirement: Names in the groups of the section "Line-up"
Each name SHALL be a link to the page of that member in the project. Each name SHALL be followed by its counts as "Counts behind each name" describes. An inactive member SHALL show "Inactive", in German "Inaktiv", after the name and its counts as text.

#### Scenario: Name opens the page of the member
- **WHEN** an organizer chooses the name "Clara Grün" in the section "Line-up" of the project Weihnachtsoratorium
- **THEN** the page "Clara Grün in Weihnachtsoratorium" opens

#### Scenario: Inactive member in a group
- **WHEN** the inactive member Ben Adler is in the line-up and stands at no gathering that is neither cancelled nor ended
- **THEN** his entry reads "Ben Adler" as a link followed by "Inactive" as text

#### Scenario: Inactive member with counts
- **WHEN** the inactive member Ben Adler is in the line-up and counts 1 yes and 2 pending
- **THEN** his entry reads "Ben Adler" as a link, then "1 yes, 2 pending" and then "Inactive"

### Requirement: Folded groups in the section "Line-up" in a narrow container
In a narrow container the groups SHALL fold as "Folded groups of the section "Line-up"" describes.

#### Scenario: Groups fold in a narrow container
- **WHEN** an organizer opens the section "Line-up" in a narrow container
- **THEN** the groups fold as "Folded groups of the section "Line-up"" describes

### Requirement: Size of the section "Line-up"
In a wide container the groups SHALL stand side by side in columns of at least 14 rem until the width ends, and in a narrow container below each other. Without sections the list SHALL stand in columns of at least 14 rem in a wide container and in two columns from 9 rem in a narrow one. A name of 100 characters SHALL break and never be cut. At 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Sixty members on a narrow screen
- **WHEN** the page of a project with 60 members in the line-up, one of them with a last name of 100 characters without spaces, is shown at 390 px with text at 200 % and an organizer opens the group of that member
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Groups in a wide container
- **WHEN** the page of a project with three groups is shown at 1280 px
- **THEN** the groups stand side by side

### Requirement: Page "Set line-up"
The page SHALL live at `/projects/<id>/line-up` in the whole frame. It SHALL add members to the line-up and take members out of it. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende im Projekt {name}". A deleted or unknown project SHALL show the page for a missing record, as `user-interface` describes it, and a failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Set line-up" on the page of the project Weihnachtsoratorium
- **THEN** the page "Line-up of Weihnachtsoratorium" opens with the browser tab of the same name, the search field, the choice "Show" with "All" chosen, every member of the line-up ticked and no other row ticked

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page "Set line-up" on a screen 1920 px wide
- **THEN** the content uses the whole frame of the organizer area

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/line-up` for an id that no project has
- **THEN** the page reads "Perhaps the project was deleted." and the address stays

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Parts of the page "Set line-up"
From top the page SHALL show a `fieldset` with the `legend` "Line-up", in German "Mitwirkende", the search field with the accessible name "Search members by name", in German "Mitglieder nach Namen suchen", and the placeholder "Search name", in German "Name suchen", the choice group "Show", in German "Anzeigen", with "All", in German "Alle", and "Line-up", in German "Mitwirkende", the status line, the rows and the bar with "Save" and "Cancel".

#### Scenario: Order of the parts
- **WHEN** an organizer opens the page "Set line-up"
- **THEN** the `legend` "Line-up", the search field "Search members by name" with the placeholder "Search name", the choice group "Show", the status line, the rows and the bar follow each other in this order

### Requirement: Rows of the page "Set line-up"
The page SHALL list every active member and every inactive member of the line-up, alphabetical by last name. Every row SHALL have a checkbox whose `label` holds the name in the weight 500 and, muted, the section. A member of the line-up SHALL be ticked when the page opens, and every other member SHALL not. A member who is not in the line-up SHALL show, to the right and muted, "joins", in German "kommt dazu", once ticked.

#### Scenario: Rows of members in and outside the line-up
- **WHEN** an organizer opens the page of a project whose line-up holds Clara, while Ben is active and outside the line-up and Dora is inactive and outside the line-up
- **THEN** the row of Clara has a ticked checkbox and reads "in the line-up", the row of Ben has an unticked checkbox and Dora has no row

#### Scenario: Ticked row
- **WHEN** an organizer ticks Ben
- **THEN** his row shows "joins"

#### Scenario: Weight of the names
- **WHEN** an organizer opens the page "Set line-up"
- **THEN** the name in each row has the weight 500

### Requirement: Rows of the line-up on the page "Set line-up"
The row of a member in the line-up SHALL show, to the right and muted, "in the line-up", in German "wirkt mit", and "Inactive" when the member is inactive, while its checkbox is ticked. Once its tick is cleared, it SHALL show "is removed", in German "wird herausgenommen", or with acceptances that lapse "is removed, 3 acceptances lapse", in German "wird herausgenommen, 3 Zusagen verfallen", or "is removed, one acceptance lapses", in German "wird herausgenommen, eine Zusage verfällt".

#### Scenario: Inactive member of the line-up
- **WHEN** the inactive member Erik is in the line-up
- **THEN** his row has a ticked checkbox and shows "in the line-up" and "Inactive"

#### Scenario: Cleared tick without acceptances
- **WHEN** an organizer clears the tick of Erik, who has no accepted or tentative response at a gathering of the project that is neither cancelled nor ended
- **THEN** his row shows "is removed"

### Requirement: Count of lapsing acceptances on the page "Set line-up"
The acceptances SHALL count as on the page of one member in a project.

#### Scenario: Cleared tick with acceptances
- **WHEN** Clara accepted three gatherings of the project that are neither cancelled nor ended and an organizer clears her tick
- **THEN** her row shows "is removed, 3 acceptances lapse"

### Requirement: View "Line-up" on the page "Set line-up"
The view "Line-up" of the choice "Show" SHALL list the members of the line-up and the members ticked when the view was chosen.

#### Scenario: View "Line-up"
- **WHEN** an organizer ticks Ben and chooses "Line-up" under "Show"
- **THEN** the rows show the members of the line-up and Ben

### Requirement: Status line of the page "Set line-up"
The status line SHALL name the members in the line-up, the members listed, the members ticked to join and the members whose tick was cleared, such as "25 of 58 in the line-up, 2 join, one is removed", in German "25 von 58 wirken mit, 2 kommen dazu, einer wird herausgenommen", with "one joins", in German "einer kommt dazu", and "3 are removed", in German "3 werden herausgenommen". A part with 0 SHALL be left out.

#### Scenario: Two ticks
- **WHEN** the line-up holds 25 of 58 listed members and an organizer ticks two rows
- **THEN** the status line reads "25 of 58 in the line-up, 2 join"

#### Scenario: One tick
- **WHEN** an organizer ticks one row
- **THEN** the status line ends with "one joins"

#### Scenario: Joins and removals
- **WHEN** the line-up holds 25 of 58 listed members and an organizer ticks two rows and clears the tick of one member without acceptances
- **THEN** the status line reads "25 of 58 in the line-up, 2 join, one is removed"

### Requirement: Lapsing acceptances in the status line of the page "Set line-up"
While a removal makes acceptances lapse, the status line SHALL go on with "3 acceptances lapse", in German "3 Zusagen verfallen", or "one acceptance lapses", in German "eine Zusage verfällt".

#### Scenario: Removals with acceptances
- **WHEN** an organizer clears the ticks of three members of the line-up who hold 4 acceptances at gatherings of the project that are neither cancelled nor ended
- **THEN** the status line reads "25 of 58 in the line-up, 3 are removed, 4 acceptances lapse"

### Requirement: Announcement of the status line of the page "Set line-up"
The visible line SHALL change at once, and a separate region with `role="status"` SHALL speak it once it has not changed for 500 ms.

#### Scenario: Delayed announcement
- **WHEN** an organizer ticks three rows within 300 ms
- **THEN** the region with `role="status"` speaks only the line with three ticks, 500 ms after the last tick

### Requirement: Search on the page "Set line-up"
The search SHALL filter the rows by name. When search and view leave no row, the page SHALL name the cause and quote the search term, as "Empty list after filter or search" of `user-interface` asks, and offer "Reset search and filters", in German "Suche und Filter zurücksetzen". The button SHALL empty the search, choose the view "All" and move the focus to the search field.

#### Scenario: Search finds a member
- **WHEN** an organizer enters "Grün" in the search
- **THEN** only the rows whose name contains "Grün" stand

#### Scenario: Search without a match
- **WHEN** an organizer enters "xyz", which no listed member has, and then chooses "Reset search and filters"
- **THEN** the page first shows "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“.", with "Reset search and filters", then every row again with the focus on the search field

#### Scenario: View without a member
- **WHEN** the line-up of the project is empty, no member is ticked and an organizer chooses the view "Line-up", in German "Mitwirkende"
- **THEN** the place of the rows shows "No member matches the filter.", in German "Kein Mitglied passt auf den Filter.", and "Reset search and filters", which chooses the view "All", shows every row and moves the focus to the search field

#### Scenario: Search and view without a match
- **WHEN** an organizer chooses the view "Line-up" and enters "xyz", which no row of it matches
- **THEN** the page shows "No member matches the search “xyz” and the filter.", in German "Kein Mitglied passt auf die Suche „xyz“ und den Filter."

### Requirement: Bar of the page "Set line-up"
A bar at the bottom edge SHALL hold "Save", in German "Speichern", as `primary` and "Cancel", in German "Abbrechen", with a region with `role="alert"` above the buttons. The bar SHALL stick to the bottom of the window and SHALL not stick below a card width of 14 rem or in a window lower than 30rem. It SHALL never cover the focused checkbox, also with an error in it, because the bottom scroll padding of the page follows its height.

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row while the region of the bar shows an error
- **THEN** the checkbox stands fully above the bar

### Requirement: Origin of the page "Set line-up"
The page SHALL know whether it was opened from the page of the project or from the overview of a gathering of the project, and "Save" and "Cancel" SHALL return there. "Cancel" SHALL change nothing.

#### Scenario: Cancel returns to the page of the project
- **WHEN** an organizer opened the page from the page of the project, ticks a row and chooses "Cancel"
- **THEN** the page of the project opens and the line-up is unchanged

#### Scenario: Cancel returns to the overview
- **WHEN** an organizer opened the page from the overview of a gathering and chooses "Cancel"
- **THEN** the overview of that gathering opens and the line-up is unchanged

### Requirement: Sentence about the whole project
Opened from the overview of a gathering, the page "Set line-up" SHALL show below the `h1`, muted, "Whoever you add takes part in the whole project and stands at its 3 gatherings.", in German "Wer dazukommt, wirkt im ganzen Projekt mit und steht an seinen 3 Treffen.", counting the gatherings of the project that are neither past nor cancelled. Opened from the page of the project, it SHALL show no such sentence.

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
"Save" without a change SHALL return without a notice. "Save" with a change SHALL add every ticked member outside the line-up and take out every member of the line-up whose tick was cleared, in one step, and SHALL return with a success alert that takes the focus.

#### Scenario: Save from the overview of a gathering
- **WHEN** an organizer opened the page from the overview of a gathering, ticks two members and chooses "Save"
- **THEN** the overview of that gathering opens with the focus on "Line-up saved. 2 joined and are not notified yet.", lists both members with "not notified yet" and offers "Notify line-up (2)"

#### Scenario: Save without a change
- **WHEN** an organizer chooses "Save" without a change of a tick, or after ticking a row and clearing it again
- **THEN** the page it was opened from opens without an alert about the line-up

### Requirement: Alert after saving the line-up
The alert SHALL read "Line-up saved. 2 joined and are not notified yet.", in German "Mitwirkende gespeichert. 2 kommen dazu und sind noch nicht benachrichtigt.", where the count is the added members who gained an invitation that is not notified, at one gathering or more, or "Line-up saved.", in German "Mitwirkende gespeichert.", without such a member. A member whose new invitations a mail of a project all notified SHALL not count.

#### Scenario: Save from the page of the project
- **WHEN** an organizer opened the page from the page of a project with an upcoming gathering, ticks two members and chooses "Save"
- **THEN** both members are in the line-up and at the gathering, not notified yet, and the page of the project opens with the focus on "Line-up saved. 2 joined and are not notified yet."

#### Scenario: Save without a gathering that gains a member
- **WHEN** an organizer adds a member to the line-up of a project without gatherings
- **THEN** the page of the project opens with the focus on "Line-up saved."

#### Scenario: Save of members whom a mail notified everywhere
- **WHEN** a mail of Weihnachtsoratorium named its gatherings "Probe" and "Konzert" to Mia and Ben, who are not in the line-up, and an organizer ticks both on the page "Set line-up" opened from the page of the project and chooses "Save"
- **THEN** both are notified at "Probe" and "Konzert", the answer of `POST /api/projects/{id}/line-up` holds the count 0 and the page of the project opens with the focus on "Line-up saved."

#### Scenario: Save of a member whom a mail notified at only some gatherings
- **WHEN** a mail of Weihnachtsoratorium named "Probe" to Mia, "Generalprobe" then joined the project, and an organizer adds Mia and Ben to the line-up
- **THEN** Mia is notified at "Probe" and not notified at "Generalprobe", and the page opens with the focus on "Line-up saved. 2 joined and are not notified yet."

### Requirement: Alert after removing members in the line-up
With removals the alert after saving the line-up SHALL go on with "3 were removed.", in German "3 sind herausgenommen.", or "One was removed.", in German "Einer ist herausgenommen.".

#### Scenario: Save with removals
- **WHEN** an organizer ticks two members, clears the ticks of three members of the line-up and chooses "Save"
- **THEN** the three members are out of the line-up and taken out at every gathering of the project that has not ended, and the page it was opened from opens with the focus on "Line-up saved. 2 joined and are not notified yet. 3 were removed."

#### Scenario: Save with only a removal
- **WHEN** an organizer clears the tick of one member of the line-up and chooses "Save"
- **THEN** the page it was opened from opens with the focus on "Line-up saved. One was removed."

### Requirement: Failed save of the line-up
A failed save of the line-up SHALL show the text that "Text of a failed action" of `user-interface` gives as an error alert in the region of the bar, SHALL keep every tick and SHALL hide the error at the next change of a tick.

#### Scenario: Failed save
- **WHEN** the server answers "Save" with status 500
- **THEN** the region of the bar shows "This did not work. If it happens again, tell the operator the error {id}.", every tick stays, and ticking another row hides the error

### Requirement: Narrow page "Set line-up"
A name of 100 characters on the page "Set line-up" SHALL break and never be cut. At 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the page lists a member with a last name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

### Requirement: Asked members of a project
An asked member SHALL be a member who was asked for a project and is not in its line-up. Adunata SHALL store an asked member per project together with the link of the member to that project. A member in the line-up of a project SHALL never be asked for it.

#### Scenario: Member of the line-up is not asked
- **WHEN** a member of the line-up of a project gets a link to that project
- **THEN** the member stays in the line-up and is not asked

### Requirement: Asking a member of a project
The first mail of the project to a member outside its line-up SHALL make the member asked and give the member a link to the project. Asking a member SHALL create no invitation, so an asked member stands at a gathering of the project only through another project.

#### Scenario: Asked member stands nowhere
- **WHEN** an organizer invites a member who stands at no gathering to a project with two upcoming gatherings
- **THEN** the member is asked, has no invitation at either gathering, is not in the line-up of the project and the outbox of mails holds one mail of the project to the member

### Requirement: Ending the asking and listing asked members
A member SHALL stop being asked by joining the line-up, through "Stop asking" and when an organizer takes the member out of the line-up. The page "Shortlist members", the section "Asked" of the page of the project and the page of one member in the project SHALL show asked members.

#### Scenario: Asked members listed
- **WHEN** an organizer reads `GET /api/projects/{id}/asked` after Mia Zander was invited to the project and declined one gathering
- **THEN** the list holds one entry for Mia with her id, her first and last name, that she is active, the count 1 of her declines and the state of her mail of the project

### Requirement: Link to a project
A link to a project SHALL identify one member in one project through a random secret of 256 bits and have the form `/project#<secret>`. Adunata SHALL store only a hash of the secret. The client SHALL send the secret only in the header `Authorization: Bearer`. A new link for the same member and project SHALL replace the old one, which then stops working.

#### Scenario: Only the hash is stored
- **WHEN** a member is asked for a project and the link is created
- **THEN** the secret has 64 hexadecimal characters and the database holds its SHA-256 hash and not the secret

#### Scenario: Newer link replaces the older
- **WHEN** a second link is created for the same member and project
- **THEN** the first link opens the page of an invalid link and the second opens the project

### Requirement: Gatherings opened by a link to a project
A link to a project SHALL open the page of that project for its member and nothing else. For an asked member it SHALL open every gathering of the project. For a member of the line-up it SHALL open the gatherings of the project at which the member stands.

#### Scenario: Asked member sees every gathering
- **WHEN** an asked member opens the link to a project with three gatherings
- **THEN** the page and the data the server sends hold all three gatherings

#### Scenario: Member of the line-up sees own gatherings
- **WHEN** a member of the line-up stands at two of the three gatherings of a project and opens the link to it
- **THEN** the page and the data the server sends hold only those two gatherings

### Requirement: Secrets of links to a project and to a gathering
A secret of a link to a project SHALL answer 404 on every route of a link to a gathering, and a secret of a link to a gathering SHALL answer 404 on every route of a link to a project, except the old link that "Old link to a gathering in a project" describes, which answers on the routes of a link to a project.

#### Scenario: Secret of a project on the routes of a gathering
- **WHEN** a request to `GET /api/invitation`, `PUT /api/invitation/response` or `GET /api/invitation/calendar` carries the secret of a link to a project
- **THEN** Adunata answers with status 404

#### Scenario: Secret of a gathering on the routes of a project
- **WHEN** a request to a route of a link to a project carries the secret of a link to a gathering at which its member stands
- **THEN** Adunata answers with status 404

#### Scenario: Old link on the routes of a project
- **WHEN** a request to `GET /api/project` carries the old secret of a link to a gathering whose member became asked through a join
- **THEN** Adunata answers with status 200 and the page of that member in the project

### Requirement: Expiry of a link to a project
A link to a project SHALL work until the last day of the last gathering of the project, counting cancelled gatherings, has passed in the time zone of the instance. A gathering that joins the project later SHALL move that day. After it the link SHALL show the page of an invalid link. A link to a project without a gathering SHALL work.

#### Scenario: After the last day
- **WHEN** a member opens the link to a project the day after the last day of its last gathering
- **THEN** the page of an invalid link opens and the routes of the link answer with status 404

#### Scenario: Gathering added later
- **WHEN** a gathering that ends next month joins a project whose last gathering ended yesterday and the member opens the link
- **THEN** the page of the project opens

### Requirement: Invalid links to a project
A revoked link, a link replaced by a newer one, a link to a deleted project and the link of a member who is neither asked nor in the line-up SHALL not work. Revoking a link SHALL send no mail. Each case SHALL keep every link to a gathering working.

#### Scenario: Revoked link
- **WHEN** the link of an asked member is revoked and the member opens it
- **THEN** the page of an invalid link opens and the outbox of mails holds no new mail

#### Scenario: Deleted project
- **WHEN** an organizer deletes a project and a member of its line-up opens the link to it
- **THEN** the page of an invalid link opens and the link of that member to a gathering of the project still opens its response page

#### Scenario: Member neither asked nor in the line-up
- **WHEN** the member of a link to a project is neither asked for it nor in its line-up
- **THEN** the routes of the link answer with status 404

### Requirement: Link to a project of a member who changes
Deactivating a member SHALL keep the link to a project working. An asked member whom an organizer adds to the line-up SHALL keep the link, and the page SHALL then show the view of a member of the line-up. The stored declines of such a member SHALL become the response No at their gatherings that are neither past nor cancelled.

#### Scenario: Deactivated member
- **WHEN** an organizer deactivates an asked member and the member opens the link
- **THEN** the page of the project opens

#### Scenario: Added by hand
- **WHEN** an asked member declined one gathering and an organizer adds the member to the line-up
- **THEN** the link opens the view of a member of the line-up, the member stands at every open gathering of the project and the declined gathering shows "Your response: No", in German "Deine Antwort: Nein"

### Requirement: Links to a project stay out of logs and referrers
Adunata SHALL keep the secret of a link to a project out of its logs. The page behind the link SHALL not send the link to other sites as a referrer.

#### Scenario: Open and answer
- **WHEN** a member opens the link to a project and saves a response through it
- **THEN** no line that Adunata writes to its log contains the secret

### Requirement: Reading a project through its link
The routes of a link to a project SHALL answer without an organizer session. They SHALL send the name and the description of the project, the first name of the member, whether the member is in the line-up and, per gathering the link opens, its title, places, days, last day to answer, state, the other projects it lies in, the own response and whether the calendar file is offered.

#### Scenario: Without a session
- **WHEN** a request with the secret of a valid link to a project and without a session cookie reads the project
- **THEN** Adunata answers with status 200

### Requirement: Declines of an asked member
An asked member SHALL be able to decline single gatherings through the link, with a comment, and SHALL stay asked. Adunata SHALL store the decline and SHALL show it again on the page. A decline SHALL create no invitation, so the member still stands at no gathering of the project except through another project. At a gathering where the member already stands through another project, the answer SHALL be the response of that invitation.

#### Scenario: Decline keeps the member asked
- **WHEN** an asked member answers No with the comment "Bin im Urlaub" at one gathering
- **THEN** the member is still asked, has no invitation at any gathering of the project and the card shows "Your response: No"

#### Scenario: Gathering in two projects
- **WHEN** a member stands at a gathering through the line-up of Passion, is asked for Weihnachtsoratorium, in which the gathering lies too, and declines it through the link to Weihnachtsoratorium
- **THEN** the invitation at the gathering holds the decline and the overview of the gathering shows it

### Requirement: Closed gatherings for an asked member
An asked member SHALL not answer a gathering whose deadline has passed, which has begun, ended or was cancelled. The server SHALL refuse such an answer with status 422 and the code `deadlinePassed`, `begun`, `ended` or `cancelled` at the field `gathering`, also for a decline.

#### Scenario: Decline after the deadline
- **WHEN** an asked member sends a decline for a gathering whose deadline has passed
- **THEN** Adunata answers with status 422 and the code `deadlinePassed` and stores nothing

### Requirement: Joining the line-up by answering
The first Yes or Maybe of an asked member at a gathering of the project SHALL put the member in the line-up. The member SHALL no longer be asked. Joining SHALL send no mail.

#### Scenario: Two cards at once
- **WHEN** an asked member saves Yes on two cards at the same moment
- **THEN** the member is in the line-up once and both gatherings hold Yes

#### Scenario: Yes at a gathering of two projects
- **WHEN** a member stands at a gathering through the line-up of Passion, is asked for Weihnachtsoratorium, in which the gathering lies too, and answers Yes to it through the link to Weihnachtsoratorium
- **THEN** the invitation at the gathering holds Yes and the member is in the line-up of Weihnachtsoratorium and no longer asked for it

#### Scenario: Inactive asked member
- **WHEN** an inactive asked member declined one gathering and answers Maybe at another
- **THEN** the member is in the line-up and stands only at those two gatherings

### Requirement: Standing of a member who joins by answering
An asked member who joins the line-up by answering SHALL then stand at every gathering as the line-up places members, with the answer at that gathering, each stored decline as No at its gathering that is neither past nor cancelled, notified at each other gathering that a mail of a project to this member named and that is neither cancelled nor ended, as "A mail of the project notifies" states, and "not notified yet" at the others.

#### Scenario: Decline first, then Yes
- **WHEN** an asked member to whom no mail of the project named a gathering declined the first of three upcoming gatherings and then answers Yes at the second
- **THEN** the member is in the line-up, the first gathering holds No, the second Yes, the third an invitation without a response marked "not notified yet", and the outbox of mails holds no new mail

#### Scenario: Decline first, then Yes after a mail
- **WHEN** a mail of the project named three upcoming gatherings to an asked member, who declined the first and then answers Yes at the second
- **THEN** the first gathering holds No, the second Yes and the third an invitation without a response that is notified

### Requirement: Answers of a member of the line-up through the link
A response through a link to a project SHALL be the same response as through the link to that gathering. The overview, the CSV file and the response page SHALL show it alike. A member of the line-up SHALL be able to change and decline answers through the link. Declining every gathering SHALL keep the member in the line-up. After the deadline the member SHALL only decline.

#### Scenario: Same response everywhere
- **WHEN** a member of the line-up answers Yes without a car through the link to a project
- **THEN** the overview of the gathering, its CSV file and the response page of the member's link to the gathering show that response

#### Scenario: Declining everything
- **WHEN** a member of the line-up declines every gathering through the link
- **THEN** the member stays in the line-up

#### Scenario: Yes after the deadline
- **WHEN** a member of the line-up sends Yes for a gathering whose deadline has passed
- **THEN** Adunata answers with status 422 and the code `deadlinePassed`

### Requirement: Answer through the link notifies
An invitation that its member answers through a link to a project SHALL count as notified. The overview SHALL show its response without "not notified yet" and, unless an organizer revoked its link before, without "link revoked". Cancelling the gathering SHALL mail the member, also when the cancellation happens while the answer is saved.

#### Scenario: Overview after the first Yes
- **WHEN** an asked member answers Yes at a gathering through the link and an organizer opens the overview of that gathering
- **THEN** the row of the member shows Yes without "not notified yet" and without "link revoked"

#### Scenario: Cancellation reaches the member
- **WHEN** an organizer cancels a gathering that a member accepted through the link to a project
- **THEN** the outbox of mails holds a cancellation for that member

### Requirement: What a member sees of others through the link
An asked member SHALL never see the names of other members, how many answered, how many come or who is in the line-up, and the data the server sends for the link SHALL hold none of these. A member of the line-up SHALL see per gathering who comes as the response page shows it and never another member's period, beds, car, ride or comment.

#### Scenario: Data for an asked member
- **WHEN** an asked member opens the link to a project whose gatherings have accepted members
- **THEN** the data the server sends holds no name other than the member's first name and no count of responses

#### Scenario: Data for a member of the line-up
- **WHEN** a member of the line-up opens the link while another member accepted with a car, 4 free seats and a comment
- **THEN** the data holds the name and status of that member and neither the car, the free seats nor the comment

### Requirement: "Who is coming" on a card
For a member of the line-up a card SHALL show who comes as the folded "Who is coming", in German "Wer kommt", in every state in which the response page shows who comes, also while the member answers. The trigger SHALL look like a link with an arrow.

#### Scenario: Member of the line-up answers
- **WHEN** a member of the line-up without a response opens the link and chooses "Yes" on the card of an open gathering
- **THEN** the card shows the form and the folded "Who is coming", whose trigger looks like a link with an arrow

### Requirement: Page behind a link to a project
The page SHALL live at `/project` in the narrow frame. Its header SHALL show the name of the ensemble and the choice of language and no navigation. With a session it SHALL also show the link of "Link to the gatherings outside the organizer area" of `user-interface`. The browser tab SHALL name the project. The page SHALL say "Maybe" and "take part" and never "tentative".

#### Scenario: Open the link
- **WHEN** an asked member opens the link to the project Weihnachtsoratorium
- **THEN** the page stands in the narrow frame, its header has no navigation and the browser tab starts with "Weihnachtsoratorium"

#### Scenario: Open the link with a session
- **WHEN** a signed-in organizer opens a link to the project Weihnachtsoratorium
- **THEN** the header shows the name of the ensemble, "To the gatherings", in German "Zu den Treffen", and the choice of language, and no navigation

### Requirement: Head of the page of a project
The first section SHALL show the name of the project as `h1`, below it muted "{span}, {count} gatherings", in German "{span}, {count} Treffen", for the gatherings the page shows, a live region for notices, the paragraph of the member, the description and the status line. Without a gathering the muted line SHALL be missing. The live region for notices SHALL hold the notice of "Arrival through the old link" when the page was opened through such a link.

#### Scenario: Four gatherings
- **WHEN** a member opens the link to a project whose four gatherings span 12 March to 20 December 2027
- **THEN** below the `h1` the page reads the span from 12 March to 20 December 2027, written as the page of a project for organizers writes it, followed by ", 4 gatherings"

#### Scenario: Notice in the live region
- **WHEN** Clara opens her old link to "Adventssingen" after it joined Weihnachtsoratorium
- **THEN** "Adventssingen now belongs to Weihnachtsoratorium." stands inside the live region below the muted line

### Requirement: Paragraph of the member
For an asked member the paragraph SHALL read "Hello {firstName}, if you answer Yes or Maybe for a gathering, you join the line-up of the project. If you do not take part, there is nothing to do.", in German "Hallo {firstName}, sagst du ein Treffen mit Ja oder Vielleicht zu, wirkst du im Projekt mit. Wirkst du nicht mit, musst du nichts tun." It SHALL ask for no consent and have no checkbox.

#### Scenario: Asked member
- **WHEN** the asked member Clara opens the link
- **THEN** the paragraph reads "Hello Clara, if you answer Yes or Maybe for a gathering, you join the line-up of the project. If you do not take part, there is nothing to do."

### Requirement: Paragraph of a member of the line-up
For a member of the line-up the paragraph SHALL read "Hello {firstName}, you are in the line-up of this project. If you cannot take part after all, decline the gatherings and speak with the people who plan the project.", in German "Hallo {firstName}, du wirkst im Projekt mit. Kannst du doch nicht, sag die Treffen ab und sprich mit den Leuten, die das Projekt planen." When the operator set a contact mail address, `invitation-invalid-contact` SHALL follow with the address as a `mailto:` link.

#### Scenario: Member of the line-up with a contact address
- **WHEN** the operator set the contact mail address `orga@example.org` and the member of the line-up Ben opens the link
- **THEN** the paragraph reads "Hello Ben, you are in the line-up of this project. If you cannot take part after all, decline the gatherings and speak with the people who plan the project." followed by "You can also write to orga@example.org."

### Requirement: Description on the page of a project
The description of the project SHALL stand with its line breaks. Without one it SHALL be missing. Over 600 characters it SHALL show eight lines and the button "Read more", in German "Weiterlesen", which looks like a link and shows the rest.

#### Scenario: Long description
- **WHEN** a member opens the link to a project with a description of 2000 characters and presses "Read more"
- **THEN** the page first shows eight lines of it and then the whole description

### Requirement: Status line of the page of a project
A status line in `role="status"` SHALL end the first section with "{n} of {m} gatherings answered", in German "{n} von {m} Treffen beantwortet". `{m}` SHALL count the cards of gatherings that have not ended and are not cancelled, `{n}` those of them with an answer. With one such card or none the line SHALL be missing.

#### Scenario: Two of four answered
- **WHEN** a member answered two of four open gatherings
- **THEN** the status line reads "2 of 4 gatherings answered"

#### Scenario: One gathering
- **WHEN** the page shows one open gathering
- **THEN** the page has no status line

### Requirement: Cards of the page of a project
The page SHALL show one card per gathering that has not ended, ordered by first day, with a cancelled one in its place. A card SHALL be a `section` with `aria-labelledby` on its title and show the place line in italics with the month, the title as `h2`, the day strip and `response-last-day` when the gathering has a deadline.

#### Scenario: Card with a deadline
- **WHEN** a member opens the link to a project with a gathering in Drübeck in March 2027 whose deadline is 1 March 2027
- **THEN** its card is a region named by its title and reads "Drübeck, March 2027", the title, the day strip and "Please answer by the end of {day}." with 1 March 2027 as the day, written as the response page writes it

#### Scenario: Card without a place
- **WHEN** a member opens the link to a project with a gathering without a place in March 2027
- **THEN** its card shows the place line "Place to follow, March 2027", in German "Ort folgt, März 2027", as "Place that follows" of `gatherings` says

### Requirement: Gathering in another project on a card
A gathering that also lies in another project SHALL show "also in {names}", in German "auch im Projekt {names}" for one project and "auch in den Projekten {names}" for several, in muted text below the day strip.

#### Scenario: Gathering in two projects
- **WHEN** a gathering of Weihnachtsoratorium also lies in Passion
- **THEN** its card on the page of Weihnachtsoratorium reads "also in Passion"

### Requirement: Open card without a response
An open card without a response SHALL show the choice "Yes", "Maybe", "No" as a `radiogroup` named "Are you coming to {title}?", in German "Kommst du zum Treffen {title}?". A choice SHALL reveal the rest of the response form: for Yes and Maybe the period with "The whole time" chosen, beds, car with its three choices and comment, for No only the comment. `response-visibility` and "Save response" SHALL follow.

#### Scenario: Choose Yes
- **WHEN** a member chooses "Yes" on the card of "Probe"
- **THEN** the card reveals the period with "The whole time" chosen, beds, car, comment, "Other invited members see your name and whether you come." and "Save response"

#### Scenario: Choose No
- **WHEN** a member chooses "No" on a card
- **THEN** the card reveals only the comment, the sentence of visibility and "Save response"

### Requirement: Saved card
A card with a response SHALL show "Your response: {answer}" with the short answer, such as "Your response: Yes, without a car", then "Change response" and, for Yes and Maybe, "Add to calendar". A member of the line-up SHALL also see "Who is coming", in German "Wer kommt", as a folded section with "Coming" and "Maybe" of that gathering.

#### Scenario: Member of the line-up saved Yes
- **WHEN** a member of the line-up saves Yes without a car on a card
- **THEN** the card reads "Your response: Yes, without a car" and offers "Change response", "Add to calendar" and the folded "Who is coming"

#### Scenario: Asked member saved No
- **WHEN** an asked member saves No on a card
- **THEN** the card reads "Your response: No" and offers "Change response" and neither "Add to calendar" nor "Who is coming"

### Requirement: Card after joining the line-up
After the first Yes or Maybe of an asked member, the card where the member saved SHALL read "Your response: {answer}. With it you are now in the line-up.", in German "Deine Antwort: {answer}. Damit wirkst du jetzt mit." The paragraph at the top SHALL switch to the text for a member of the line-up.

#### Scenario: First Yes
- **WHEN** an asked member saves Yes without a car on the third card
- **THEN** the third card reads "Your response: Yes, without a car. With it you are now in the line-up." and the paragraph at the top reads the text for a member of the line-up

### Requirement: Closed cards
After the deadline a card SHALL show an asked member `response-deadline-passed-title` and `response-deadline-passed` without a form, and a member of the line-up `response-deadline-passed` and the form that only declines. A begun gathering SHALL show `invitation-closed-begun-title` and `invitation-closed-begun`, with `response-yours` when a response is stored. A cancelled gathering SHALL be a flat card with `invitation-state-cancelled` and no form.

#### Scenario: Deadline passed for an asked member
- **WHEN** an asked member opens the link while the deadline of a gathering has passed
- **THEN** its card reads "The deadline has passed" and "Responses were possible until the end of {day}." and offers no choice

#### Scenario: Deadline passed for a member of the line-up
- **WHEN** a member of the line-up opens the link while the deadline of a gathering has passed
- **THEN** its card reads "The deadline has passed" and "Responses were possible until the end of {day}." without a further sentence in that paragraph, and offers only "I decline"

#### Scenario: Begun
- **WHEN** a member who accepted without a car opens the link after the first day of a gathering has begun
- **THEN** its card reads "The gathering has begun", "Your response can no longer change here. Speak with the people who plan the gathering." and "Your response: Yes, without a car" without a form

#### Scenario: Cancelled
- **WHEN** a gathering of the project is cancelled
- **THEN** its card stays in its place, reads "This gathering is cancelled." and offers no choice

### Requirement: Failed save on a card
A failed save that no field explains SHALL show the text that "Text of a failed action" of `user-interface` gives in a region of the card with `role="alert"` that exists before the alert, and every entered value SHALL stay.

#### Scenario: Server fails
- **WHEN** the server answers the save of a card with status 500
- **THEN** the card shows "This did not work. If it happens again, tell the operator the error {id}." in its alert region and keeps every entered value

### Requirement: Cards save on their own
Each card SHALL save on its own with its own "Save response". Several cards SHALL be open at once. A card SHALL keep its entries when another card saves.

#### Scenario: Two open cards
- **WHEN** a member chooses Yes and enters a comment on the first card and then saves No on the second
- **THEN** the first card still shows Yes and the comment and nothing of it is saved

#### Scenario: Reload fails after a save
- **WHEN** a member enters a comment on the first card, saves the second and the page then fails to load again
- **THEN** every card stays with the comment on the first card and a warning above the first section says "The server did not answer. You see the last state." with "Try again"

#### Scenario: Warning below an open card
- **WHEN** that warning stands and the form of the first card is open
- **THEN** the same text stands below "Save response" of that card as an `Alert` of the kind warning without a button and without a live role

### Requirement: Calendar file of a card
"Add to calendar" on a card SHALL offer the calendar file of that one gathering through the secret of the link to the project, as the response page offers it. A card SHALL offer it whenever the server offers the file, also while the member changes the response, after the deadline, once the gathering has begun and when it is cancelled.

#### Scenario: Download
- **WHEN** a member who accepted a gathering presses "Add to calendar" on its card
- **THEN** the browser saves the calendar file of that gathering

#### Scenario: Closed cards
- **WHEN** a member accepted three gatherings through the link and the first is past its deadline, the second has begun and the third is cancelled
- **THEN** each of the three cards offers "Add to calendar" besides its closed state

### Requirement: Focus on the page of a project
After saving, the focus SHALL move to the summary of the card, which has `tabIndex={-1}`. "Change response" SHALL put the focus on the chosen option. Opening a choice SHALL not move the focus.

#### Scenario: Focus after the first Yes
- **WHEN** an asked member saves Yes on a card
- **THEN** the focus rests on the summary that reads "With it you are now in the line-up."

#### Scenario: Change response
- **WHEN** a member presses "Change response" on a card with the response No
- **THEN** the form opens with "No" chosen and the focus on "No"

### Requirement: Past gatherings on the page of a project
Below the cards a folded section "Past ({count})", in German "Vorbei ({count})", SHALL list each past gathering the link opens with its days and the own answer as `response-yours`, or "No response", in German "Keine Antwort", and no form. Without a past gathering it SHALL be missing.

#### Scenario: Past gatherings
- **WHEN** a member opens the link to a project with two past gatherings, one of them declined
- **THEN** the page offers the folded "Past (2)", which lists one gathering with "Your response: No" and one with "No response"

### Requirement: Size of the page of a project
At 320 px, at 390 px with text at 200 % and in a wide container the page SHALL scroll only vertically. Names of 100 characters and titles SHALL break and never be cut. Below about 19 rem of card width "Yes", "Maybe" and "No" SHALL stand one below the other. In forced colours the cards SHALL keep a border in `CanvasText`.

#### Scenario: Narrow screen with enlarged text
- **WHEN** the page of a project with a name of 100 characters and 12 gatherings of 1, 3, 7 and 14 days is shown at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Forced colours
- **WHEN** the page is shown in forced colours
- **THEN** every card has a visible border

### Requirement: Page of a project that does not load
A failed load of the page behind a link to a project SHALL show the error of the route, as the response page does.

#### Scenario: Server fails
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows "The page is not loading right now"

### Requirement: Page of an invalid link to a project
A link to a project without a secret, with an unknown, revoked, replaced or expired secret, to a deleted project or of a member who is neither asked nor in the line-up SHALL show one and the same page. It SHALL not tell which case holds and SHALL name no project or member.

#### Scenario: Expired and revoked links look alike
- **WHEN** a member opens an expired link to a project and then a revoked one
- **THEN** both pages show the same heading and the same text

### Requirement: Text of an invalid link to a project
The page of an invalid link to a project SHALL read `invitation-invalid-title`, then "You did nothing wrong. The link may have been replaced by a newer one. Look for the newest mail about this project. If you find none, ask the people who plan the project for a new link.", then `invitation-invalid-contact` when the operator set a contact mail address.

#### Scenario: Text in both languages
- **WHEN** a member opens an invalid link to a project in the English and then in the German interface
- **THEN** the text reads "You did nothing wrong. The link may have been replaced by a newer one. Look for the newest mail about this project. If you find none, ask the people who plan the project for a new link.", in German "Du hast nichts falsch gemacht. Vielleicht wurde der Link durch einen neueren ersetzt. Sieh nach der neuesten Mail zu diesem Projekt. Findest du keine, bitte die Leute, die das Projekt planen, um einen neuen Link."

#### Scenario: Unknown secret
- **WHEN** someone opens `/project#` with a secret that matches no link and the operator set the contact mail address `orga@example.org`
- **THEN** the page reads "This link is not valid", the text about this project and "You can also write to orga@example.org." and names no project or member

### Requirement: Standing of a member of the line-up
Adunata SHALL count for each member of the line-up the answers at the gatherings of the project that are neither cancelled nor ended and where the member has an invitation, by "yes", "maybe", "no" and "pending". An invitation without a response, also a not notified one, SHALL count as pending. The line-up API SHALL deliver the counts only with a valid organizer session.

#### Scenario: Past and cancelled gatherings are skipped
- **WHEN** a member of the line-up accepted an upcoming gathering, declined a running gathering, accepted a past gathering and accepted a cancelled gathering of the project
- **THEN** the entry of the member in the answer of `GET /api/projects/{id}/line-up` counts 1 accepted, 1 declined, 0 tentative and 0 pending

#### Scenario: Not notified invitation counts as pending
- **WHEN** a member of the line-up stands at two upcoming gatherings of the project, not notified yet
- **THEN** the entry of the member in the answer of `GET /api/projects/{id}/line-up` counts 2 pending and 0 of every other status

#### Scenario: Gathering of another project
- **WHEN** a member of the line-up of Weihnachtsoratorium declined an upcoming gathering that lies only in the project Passion
- **THEN** the entry of the member in the answer of `GET /api/projects/{id}/line-up` for Weihnachtsoratorium counts 0 of every status

#### Scenario: No organizer session
- **WHEN** a request to read the line-up of a project comes without a valid organizer session
- **THEN** Adunata answers with status 401 and reveals no counts

### Requirement: Counts behind each name
Behind each name in the section "Line-up" SHALL stand, muted and as text in the same `li`, the counts of the member in the words of the counts of the gathering list and in the order yes, maybe, no, pending, such as "3 yes, 1 no", in German "3 Ja, 1 Nein". A part with 0 SHALL be left out. A member without such a gathering SHALL show nothing behind the name.

#### Scenario: Parts with 0 are left out
- **WHEN** a member of the line-up counts 3 yes, 0 maybe, 1 no and 0 pending
- **THEN** the entry of the member reads the name followed by "3 yes, 1 no"

#### Scenario: Every part
- **WHEN** a member counts 1 yes, 2 maybe, 1 no and 4 pending
- **THEN** the entry reads the name followed by "1 yes, 2 maybe, 1 no, 4 pending", in German "1 Ja, 2 vielleicht, 1 Nein, 4 offen"

#### Scenario: Member at no such gathering
- **WHEN** a member of the line-up of a project without gatherings is listed
- **THEN** the entry of the member holds only the name

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and a member of the line-up counts 2 yes
- **THEN** the entry of the member in the list without groups reads the name followed by "2 yes"

### Requirement: Folded groups of the section "Line-up"
In a narrow container each group of the section "Line-up" SHALL fold behind a trigger once the line-up has 24 members or more, folded at first. A container SHALL be narrow while the groups stand below each other. Below 24 members, in a wide container and without sections the groups SHALL not fold and SHALL show no trigger. The heading `h2` SHALL name the count in every case. The fold SHALL follow the width of the container while the page is open.

#### Scenario: Narrow container from 24 members on
- **WHEN** the page of a project whose line-up holds 24 members in the sections "Soprano" and "Alto" is shown at 390 px without a remembered choice
- **THEN** the section reads "Line-up (24)" and each group shows only its trigger, folded, without names

#### Scenario: Below 24 members
- **WHEN** the page of a project whose line-up holds 23 members in two sections is shown at 390 px
- **THEN** every group shows its `h3` with name and count and its names, without a trigger

#### Scenario: Wide container
- **WHEN** the page of a project whose line-up holds 60 members in three sections is shown at 1280 px
- **THEN** the groups stand side by side with their names and without a trigger

#### Scenario: Width changes while the page is open
- **WHEN** the page of a project with 60 members in the line-up is shown at 1280 px and the window narrows to 390 px
- **THEN** the groups fold behind their triggers without a reload

#### Scenario: Group without a section
- **WHEN** the line-up holds 30 members, 2 of them without a section, and is shown at 390 px
- **THEN** the group without a section folds like the other groups

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the line-up holds 60 members shown at 390 px
- **THEN** the names stand as one list without a trigger

### Requirement: Trigger of a folded group
The trigger SHALL be a button inside the `h3` of the group with `aria-expanded`. Its text SHALL name section and count, such as "Alto, 6 in the line-up", in German "Alt, 6 Mitwirkende", and "No section, 2 in the line-up", in German "Ohne Register, 2 Mitwirkende", for the group without a section. Pressing it SHALL open or fold the names of its group only.

#### Scenario: Open one group
- **WHEN** an organizer presses the trigger "Alto, 6 in the line-up" in a folded section
- **THEN** the trigger reports `aria-expanded` true, the 6 names of the group show and every other group stays folded

### Requirement: Remembered fold of a group
The device SHALL remember the choice of each group by its section across projects, and only a press on a trigger SHALL store a choice. A remembered choice SHALL win over the rule of 24 members in a narrow container. A blocked or unreadable storage SHALL leave every group folded at first.

#### Scenario: Remembered choice after a reload
- **WHEN** an organizer opens the group "Alto" in a narrow container and reloads the page
- **THEN** "Alto" stands open and every other group stays folded

#### Scenario: Choice in another project
- **WHEN** an organizer opened the group "Alto" on the page of one project and opens the page of another project with 30 members in the line-up in a narrow container
- **THEN** "Alto" stands open there

#### Scenario: Remembered choice in a wide container
- **WHEN** an organizer folded the group "Alto" in a narrow container and the container turns wide
- **THEN** every group shows its names without a trigger

#### Scenario: Blocked storage
- **WHEN** the browser blocks the storage of the device and an organizer opens a group in a narrow container
- **THEN** the group opens and the page shows no error

### Requirement: Remembered fold of a group while storage fails
A storage that refuses to store a choice SHALL leave the choice in force until the page reloads or another tab stores a choice, also on the page of another project. A storage that can no longer be read SHALL leave a choice stored since the page loaded in force until the page reloads.

#### Scenario: Storage that can no longer be read
- **WHEN** an organizer opens the group "Alto" in a narrow container, the browser then refuses to read the storage of the device and the organizer opens the page of another project with 30 members in the line-up
- **THEN** "Alto" stands open there

#### Scenario: Blocked storage on another project
- **WHEN** the browser blocks the storage of the device, an organizer opens the group "Alto" in a narrow container and then opens the page of another project with 30 members in the line-up
- **THEN** "Alto" stands open there

### Requirement: Preview of joining below the field "Projects"
For a new gathering, and for a gathering without invited members that is not cancelled, a preview SHALL stand below the field "Projects" while at least one active member of a ticked line-up stands at the gathering after saving. It SHALL count each active member of the ticked line-ups once and SHALL be left out while the last day lies before today or a line-up loads or failed to load.

#### Scenario: One ticked project
- **WHEN** an organizer ticks Weihnachtsoratorium, whose line-up holds 25 active members, in the form of a new gathering
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.", in German "25 Mitwirkende im Projekt Weihnachtsoratorium stehen nach dem Speichern an diesem Treffen."

#### Scenario: One member
- **WHEN** the line-up of the only ticked project holds one active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium stands at this gathering after saving.", in German "Einer der Mitwirkenden im Projekt Weihnachtsoratorium steht nach dem Speichern an diesem Treffen."

#### Scenario: Two ticked projects
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold 50 active members together, 6 of them in both
- **THEN** the preview reads "50 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, 6 of them are in both.", in German "50 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen, 6 davon wirken in beiden mit."

#### Scenario: One shared member
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold 26 active members together, one of them in both
- **THEN** the preview reads "26 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, one of them is in both.", in German "26 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen, einer davon wirkt in beiden mit."

#### Scenario: One member in two line-ups
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold only the same active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium and Passion stands at this gathering after saving and is in both.", in German "Einer der Mitwirkenden in den Projekten Weihnachtsoratorium und Passion steht nach dem Speichern an diesem Treffen und wirkt in beiden mit."

#### Scenario: One shared member of three projects
- **WHEN** 30 active members stand in the line-ups of Weihnachtsoratorium, Passion and Sommer together, one of them in more than one, and an organizer ticks the three projects
- **THEN** the preview reads "30 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, one of them is in more than one.", in German "30 Mitwirkende in den Projekten Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, einer davon wirkt in mehreren mit."

#### Scenario: One member in three line-ups
- **WHEN** an organizer ticks Weihnachtsoratorium, Passion and Sommer, whose line-ups hold only the same active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium, Passion, and Sommer stands at this gathering after saving and is in more than one.", in German "Einer der Mitwirkenden in den Projekten Weihnachtsoratorium, Passion und Sommer steht nach dem Speichern an diesem Treffen und wirkt in mehreren mit."

#### Scenario: Two ticked projects without a shared member
- **WHEN** an organizer ticks two projects whose line-ups hold 40 active members and none in both
- **THEN** the preview reads "40 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving.", in German "40 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen."

#### Scenario: Three ticked projects
- **WHEN** an organizer ticks three projects whose line-ups hold 70 active members, 8 of them in more than one
- **THEN** the preview reads "70 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, 8 of them are in more than one.", in German "70 Mitwirkende in den Projekten Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, 8 davon wirken in mehreren mit."

#### Scenario: Ticked project without a line-up
- **WHEN** an organizer ticks only a project whose line-up holds no active member
- **THEN** the form shows no preview

#### Scenario: One project with and one without a line-up
- **WHEN** an organizer ticks Weihnachtsoratorium with 25 active members and Sommer without a line-up
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving."

#### Scenario: Inactive member in a ticked line-up
- **WHEN** the line-up of the ticked project Weihnachtsoratorium holds 25 active members and one inactive member
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving. One inactive member does not join.", whose second sentence reads in German "Ein inaktives Mitglied kommt nicht dazu."

#### Scenario: Two inactive members in ticked line-ups
- **WHEN** the line-ups of the ticked projects Weihnachtsoratorium and Passion hold 40 active members, none in both, and two inactive members
- **THEN** the preview ends with "2 inactive members do not join.", in German "2 inaktive Mitglieder kommen nicht dazu."

#### Scenario: Past last day
- **WHEN** an organizer ticks Weihnachtsoratorium with 25 active members in the form of a new gathering whose last day was yesterday
- **THEN** the form shows no preview

#### Scenario: Preview matches the notice after saving
- **WHEN** an organizer chooses "Create gathering" on the page of a project whose line-up holds 3 active members, reads the preview and saves the gathering
- **THEN** the preview read "3 members of the line-up of Weihnachtsoratorium stand at this gathering after saving." and the notice on the page of the project says "3 members of the line-up stand at it, not notified yet."

### Requirement: Preview of leaving below the field "Projects"
When an organizer removes the tick of a project the gathering lies in while members are invited to it, the preview SHALL read "All 25 stay at this gathering.", in German "Alle 25 bleiben an diesem Treffen.", counting every invitation of the gathering. Without an invitation leaving SHALL show no preview.

#### Scenario: Leave with invitations
- **WHEN** an organizer removes the tick of Weihnachtsoratorium in the form of a gathering with 25 invitations
- **THEN** the preview reads "All 25 stay at this gathering."

#### Scenario: Leave with one invitation
- **WHEN** an organizer removes the tick of Weihnachtsoratorium in the form of a gathering with one invitation
- **THEN** the preview reads "One member stays at this gathering.", in German "Ein Mitglied bleibt an diesem Treffen."

#### Scenario: Leave without invitations
- **WHEN** an organizer removes the tick of a project in the form of a gathering without invitations
- **THEN** the form shows no preview

#### Scenario: Tick set again
- **WHEN** an organizer removes the tick of Weihnachtsoratorium and sets it again
- **THEN** the form shows no preview

### Requirement: Look and announcement of the preview
The preview SHALL be a surface with an edge in the text colour and no alert colour, and it SHALL be no live region. A visually hidden region with `role="status"` SHALL hold only the first sentence of the preview after each change of a tick and SHALL stay empty until the first change. The preview SHALL ask nothing, and saving SHALL stay as it is and send no mail.

#### Scenario: Only the first sentence is spoken
- **WHEN** an organizer ticks a project whose line-up holds 25 active members and one inactive member
- **THEN** the region with `role="status"` holds "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving." without the sentence about the inactive member, and the preview itself has no `role` and no `aria-live`

#### Scenario: Form opened with a ticked project
- **WHEN** an organizer chooses "Create gathering" on the page of a project with a line-up
- **THEN** the preview shows and the region with `role="status"` is empty

#### Scenario: Preview vanishes
- **WHEN** an organizer removes the only tick that caused a preview
- **THEN** the preview and the region with `role="status"` are empty

#### Scenario: Saving sends no mail
- **WHEN** an organizer saves a new gathering while the preview names 25 members
- **THEN** the gathering has 25 invitations, not notified yet, and the outbox of mails holds no new mail

### Requirement: Sizes of the new parts of the line-up
The counts, the triggers of the groups and the preview SHALL hold at 320 px, at 390 px with text at 200 % and in a wide container, in the light and the dark colour scheme and while the operating system forces its own colours. A name of 100 characters SHALL break and never be cut. The page SHALL scroll only vertically. The edge of the preview SHALL stay visible while the operating system forces its own colours.

#### Scenario: Preview with a long name at enlarged text
- **WHEN** the form of a new gathering shows the preview for a ticked project with a name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Edge of the preview in forced colours
- **WHEN** the operating system forces its own colours and the form shows the preview
- **THEN** the preview has a visible solid edge of 1 px

#### Scenario: Folded groups at 320 px
- **WHEN** the page of a project with 60 members in the line-up, one of them with a last name of 100 characters without spaces, is shown at 320 px and an organizer opens the group of that member
- **THEN** the whole name and its counts are visible and the page has no horizontal scrollbar

### Requirement: Taking a member out of the line-up
When an organizer takes a member out of the line-up of a project, alone on the page of the member or through "Set line-up", the member SHALL leave the line-up and SHALL be taken out at every gathering of the project that has not ended, cancelled ones included, and the responses there SHALL be deleted. A gathering that has ended SHALL keep the member and the response.

#### Scenario: Gatherings that have not ended
- **WHEN** Clara accepted an upcoming gathering and a running gathering of the project Weihnachtsoratorium and an organizer takes her out of its line-up
- **THEN** Clara is no longer in the line-up, is taken out at both gatherings, both responses are deleted and the outbox of mails holds no new mail

#### Scenario: Ended gathering is a record
- **WHEN** Clara accepted a gathering of the project that has ended and an organizer takes her out of the line-up
- **THEN** Clara still stands at the ended gathering with her acceptance

#### Scenario: Member outside the line-up
- **WHEN** an organizer asks to take out a member who is not in the line-up of the project
- **THEN** Adunata changes nothing

### Requirement: Mails after taking a member out of the line-up
Taking out SHALL send no mail and SHALL drop every mail about these invitations that waits in the outbox, except at a cancelled gathering, whose waiting mail tells of the cancellation. A mail of the project that still waits in the outbox SHALL go out and carry the link that no longer works.

#### Scenario: Waiting mail is dropped
- **WHEN** an organizer notified Clara a minute ago, her invitation mail still waits in the outbox, and the organizer takes her out of the line-up
- **THEN** the outbox no longer holds that mail and no mail goes out to Clara

#### Scenario: Waiting cancellation mail stays
- **WHEN** Clara accepted "Stimmprobe", an organizer cancels it, the cancellation mail to Clara still waits in the outbox, and the organizer takes her out of the line-up
- **THEN** Clara is taken out at "Stimmprobe" without a response, and the cancellation mail to her stays

#### Scenario: Waiting mail of the project goes out
- **WHEN** a mail of the project to Clara still waits in the outbox and an organizer takes her out of the line-up
- **THEN** the mail goes out and carries the link that no longer works

### Requirement: Gathering in a second line-up of the member
A member taken out of the line-up of one project SHALL keep standing at a gathering that also lies in another project whose line-up holds the member, and SHALL keep the response there.

#### Scenario: Gathering in two projects
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion, Clara is in both line-ups and accepted it, and an organizer takes Clara out of the line-up of Weihnachtsoratorium
- **THEN** Clara stands at that gathering with her acceptance and is still in the line-up of Passion

### Requirement: Routes of taking out of the line-up
Taking out of the line-up SHALL need an organizer session. Without one Adunata SHALL answer with status 401 and change nothing. For a project id that no project has it SHALL answer with status 404 and change nothing. A member named both to join and to leave the line-up SHALL be neither added nor taken out, while the other members of the request change.

#### Scenario: Member in both lists
- **WHEN** an organizer adds Ben and takes out Ben and Clara in one request, while Clara and Ben are in the line-up and Ben accepted a gathering of the project
- **THEN** Clara is out of the line-up, Ben stays in it with his acceptance

#### Scenario: No organizer session
- **WHEN** a request to take a member out of the line-up comes without a valid organizer session
- **THEN** Adunata answers with status 401 and the member stays in the line-up

#### Scenario: Unknown project
- **WHEN** an organizer takes a member out of the line-up of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Page of one member in a project
The page SHALL live at `/projects/<id>/members/<memberId>` in the whole frame. Its heading `h1` and its browser tab SHALL read "{name} in {project}", in German "{name} im Projekt {project}". The sections "Gatherings", "Link to the project" and "Line-up" SHALL follow in this order.

#### Scenario: Open the page
- **WHEN** an organizer opens the page of the active member Clara Grün in the project Weihnachtsoratorium
- **THEN** the `h1` and the browser tab read "Clara Grün in Weihnachtsoratorium", the line below reads "in the line-up", and the sections "Gatherings", "Link to the project" and "Line-up" follow

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page of Clara Grün in Weihnachtsoratorium on a screen 1920 px wide
- **THEN** the content uses the whole frame of the organizer area

### Requirement: Status line on the page of one member
Below the heading the page SHALL show, muted, "in the line-up", in German "wirkt mit", or for an inactive member "in the line-up, inactive", in German "wirkt mit, inaktiv", and for an asked member "asked", in German "angefragt", or for an inactive asked member "asked, inactive", in German "angefragt, inaktiv".

#### Scenario: Inactive member
- **WHEN** an organizer opens the page of an inactive member of the line-up
- **THEN** the line below the heading reads "in the line-up, inactive"

#### Scenario: Asked member
- **WHEN** an organizer opens the page of the asked member Mia Zander in Weihnachtsoratorium
- **THEN** the `h1` reads "Mia Zander in Weihnachtsoratorium", the line below reads "asked", and the sections "Gatherings", "Link to the project" and "Line-up" follow in this order

### Requirement: Access to the page of one member
For a member who is neither in the line-up of the project nor asked for it, and for a deleted or unknown project, the address SHALL show the page for a missing record, as `user-interface` describes it. A failed load SHALL show the error of the route. Every route the page reads or writes SHALL need an organizer session and SHALL answer with status 401 without one.

#### Scenario: Member outside the line-up
- **WHEN** an organizer opens `/projects/<id>/members/<memberId>` for a member who is neither in the line-up of that project nor asked for it
- **THEN** the page reads "Perhaps the member no longer takes part." with the link "To the project"

#### Scenario: Asked member
- **WHEN** an organizer opens `/projects/<id>/members/<memberId>` for a member asked for that project
- **THEN** the page of the member opens

#### Scenario: Unknown project
- **WHEN** an organizer opens the page for a project id that no project has
- **THEN** the page reads "Perhaps the project was deleted." with the link "To the gatherings"

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

#### Scenario: No organizer session
- **WHEN** a request for the data of a member in a project comes without a valid organizer session
- **THEN** Adunata answers with status 401

### Requirement: Section "Gatherings" of the page of one member
The section "Gatherings", in German "Treffen", SHALL list one row per gathering of the project at which the member stands or is taken out, by first day. A cancelled gathering SHALL show "Cancelled", in German "Abgesagt", in place of the response.

#### Scenario: Cancelled and ended gatherings
- **WHEN** Clara is not notified at the cancelled gathering "Abgesagt" and accepted the ended gathering "Herbstcamp" without being notified
- **THEN** the row of "Abgesagt" shows "Cancelled" and the row of "Herbstcamp" shows "Accepted", and neither shows "not notified yet"

#### Scenario: Project without gatherings
- **WHEN** the project of the page has no gathering
- **THEN** the section reads "No gatherings yet", in German "Noch keine Treffen"

### Requirement: Row of a gathering on the page of one member
A row SHALL show the title as a link to the page of the member's invitation at that gathering, the days and the response in the words of the rows of the overview, with "not notified yet", in German "noch nicht benachrichtigt", for an invitation that is not notified at a gathering that has not ended.

#### Scenario: Rows of the gatherings
- **WHEN** Clara accepted the gathering "Probe" and is pending and not notified at "Konzert"
- **THEN** the section lists both gatherings by first day with their days, "Probe" links to Clara's invitation and shows "Accepted", and "Konzert" shows "Pending" and "not notified yet"

### Requirement: Taken out row on the page of one member
The row of a gathering where the member is taken out SHALL show "taken out", in German "herausgenommen", in place of the response and SHALL have no link.

#### Scenario: Taken out at one gathering
- **WHEN** Clara is taken out at "Stimmprobe"
- **THEN** the row of "Stimmprobe" shows its title without a link, its days and "taken out"

### Requirement: Section "Line-up" of the page of one member
The section "Line-up", in German "Mitwirkung", SHALL hold a sentence of consequence and the button "Remove from the line-up", in German "Aus den Mitwirkenden nehmen", with the variant `outline`. This requirement covers a member of the line-up. An asked member gets the section as "Section "Line-up" for an asked member" describes.

#### Scenario: Three acceptances lapse
- **WHEN** Clara accepted two gatherings and tentatively accepted one gathering of the project that are neither cancelled nor ended and lie in no other project of her line-up, and has no link to the project
- **THEN** the section reads "Clara Grün then stands at no upcoming gathering of the project. 3 acceptances lapse." and offers "Remove from the line-up"

### Requirement: Sentence of consequence on the page of one member
The sentence SHALL read "{name} then stands at no upcoming gathering of the project. 3 acceptances lapse.", in German "{name} steht danach an keinem kommenden Treffen des Projekts. 3 Zusagen verfallen.", and SHALL leave out the second sentence without an acceptance that lapses.

#### Scenario: One acceptance lapses
- **WHEN** one acceptance would lapse
- **THEN** the second sentence reads "One acceptance lapses.", in German "Eine Zusage verfällt."

#### Scenario: Nothing lapses
- **WHEN** Clara has no accepted or tentative response at a gathering of the project that is neither cancelled nor ended, or only at an ended or a cancelled one, and has no link to the project
- **THEN** the section reads only "Clara Grün then stands at no upcoming gathering of the project."

### Requirement: Sentence about the link on the page of one member
While the state of the member's link to the project is `active`, "The link to the project stops working then.", in German "Der Link zum Projekt gilt danach nicht mehr.", SHALL follow the sentences about acceptances and come before the sentences of "Gathering in a second project on the page of one member". A revoked or expired link SHALL leave the sentence out.

#### Scenario: Member with an active link
- **WHEN** Clara joined the line-up through her link to the project, which still works, and one acceptance would lapse
- **THEN** the section reads "Clara Grün then stands at no upcoming gathering of the project. One acceptance lapses. The link to the project stops working then."

#### Scenario: Member with an expired link
- **WHEN** Clara joined the line-up through her link to the project, which was never revoked, and the last gathering of the project ended yesterday
- **THEN** the section "Line-up" reads "Clara Grün then stands at no upcoming gathering of the project." without "The link to the project stops working then."

### Requirement: Gathering in a second project on the page of one member
For each gathering of the project that is neither cancelled nor ended and also lies in another project whose line-up holds the member, the sentence of consequence SHALL go on with "{name} stays at {title}, because {name} is also in the line-up of {other}.", in German "{name} bleibt am Treffen {title}, denn {name} wirkt auch im Projekt {other} mit.", with several projects, in German after "auch in den Projekten", joined as places are joined. The acceptance there SHALL not count as lapsing.

#### Scenario: Gathering in two projects
- **WHEN** the gathering "Generalprobe" of Weihnachtsoratorium also lies in Passion, whose line-up holds Clara, and Clara accepted it
- **THEN** the sentence goes on with "Clara Grün stays at Generalprobe, because Clara Grün is also in the line-up of Passion." and the acceptance at "Generalprobe" is not counted as lapsing

### Requirement: Narrow page of one member
A name or a title of 100 characters on the page of one member SHALL break and never be cut. At 320 px, at 390 px with text at 200 % and in a wide container, in light and dark and with forced colours, the page SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the page shows a member with a last name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible in the heading and the sentences and the page has no horizontal scrollbar

### Requirement: Taken out member and the link to a project
A gathering where a member of the line-up is taken out SHALL be closed to the member's link to the project: the page behind the link SHALL not list it, and an answer to it and its calendar file SHALL answer with status 404 and store nothing. The other gatherings of the project SHALL stay open to the link as before.

#### Scenario: Taken off one gathering
- **WHEN** Clara of the line-up of Weihnachtsoratorium was taken off "Stimmprobe" and opens her link to the project
- **THEN** the page lists "Probe" and not "Stimmprobe", and an answer to "Stimmprobe" or a request for its calendar file through the link answers with status 404

### Requirement: Asked member taken off a gathering by hand
A gathering where an organizer took the member off by hand SHALL be closed alike to the link of an asked member, and a decline the asked member stored for it SHALL not be handed over when the member joins the line-up.

#### Scenario: Asked member taken off by hand
- **WHEN** Clara was taken off "Stimmprobe" by hand, then taken out of the line-up, then invited to the project again, and opens the link of her new mail as an asked member
- **THEN** the page lists "Probe" and not "Stimmprobe", an answer to "Stimmprobe" answers with status 404, and her Yes at "Probe" leaves her taken out at "Stimmprobe" without a response

### Requirement: Gatherings that take responses
A gathering SHALL take responses while it is not cancelled, has not begun and its deadline has not passed. Only these gatherings SHALL decide whether an organizer may invite members to a project.

#### Scenario: Begun gathering takes no responses
- **WHEN** a project has one gathering, which began yesterday and ends tomorrow
- **THEN** the project has no gathering that takes responses

#### Scenario: Deadline passed
- **WHEN** a project has one upcoming gathering whose deadline passed yesterday and one cancelled upcoming gathering
- **THEN** the project has no gathering that takes responses

### Requirement: No mail on creating a project or a gathering
Creating a project or a gathering SHALL send no mail.

#### Scenario: Creating sends no mail
- **WHEN** an organizer creates a project and then a gathering in it
- **THEN** the outbox of mails holds no new mail

### Requirement: State after sending an invitation
After a send every page of a project and of a gathering SHALL show the state after the send, also for a project that shares a gathering with this one.

#### Scenario: Line-up of another project after a send
- **WHEN** Mia stands at "Konzert" through the line-up of Passion, not notified yet, an organizer opened the page of Mia in Passion, which shows "not notified yet" at "Konzert", then invites Mia to Weihnachtsoratorium, in which "Konzert" lies too, and opens the page of Mia in Passion again within the same session
- **THEN** the page shows "Konzert" without "not notified yet", and the client marked every cached query under `/api/projects` and `/api/gatherings` stale after the send

### Requirement: Route that invites members to a project
`POST /api/projects/{id}/invitations` SHALL take `memberIds` and invite the chosen members in one transaction. It SHALL skip a member who is inactive or in the line-up, and a member for whom the mail would name no gathering. For each other chosen member it SHALL store the hash of a new secret of the link to the project in place of an old one, record each gathering the mail names for the member and queue one mail.

#### Scenario: Second press invites again
- **WHEN** an organizer invites Mia and Ben to a project and then sends the same request again
- **THEN** the first answer counts 2 and queues 2 first mails, the second answer counts 2 and queues 2 mails "Invite again", and the links of the first mails open the page of an invalid link

#### Scenario: Members skipped
- **WHEN** an organizer invites an inactive member, a member of the line-up and Mia
- **THEN** the answer counts 1 and only Mia gets a mail and is asked

#### Scenario: Member who left the line-up
- **WHEN** an organizer took Clara out of the line-up of the project and then invites her to it
- **THEN** Clara is asked and gets a mail with a new link to the project

### Requirement: Answers of the route that invites members to a project
`POST /api/projects/{id}/invitations` SHALL answer 401 without an organizer session, 404 for an unknown project and 422 with the field `project` and the code `noOpenGathering` when no gathering of the project takes responses, and SHALL then create nothing. `POST /api/projects/{id}/invitations` SHALL answer 201 with the count of invited members of both kinds.

#### Scenario: Refused without a gathering that takes responses
- **WHEN** an organizer invites a member to a project whose only gatherings are cancelled or have begun
- **THEN** Adunata answers with status 422 and the code `noOpenGathering`, the member is not asked and the outbox of mails holds no new mail

### Requirement: Mail kind of a member invited to a project
A member who is asked SHALL get the mail "Invite again", and every other member SHALL get the first mail of the project, which makes the member asked. A member named twice SHALL get one mail.

#### Scenario: One send with both kinds
- **WHEN** an organizer sends the asked member Ben and Mia, who was not asked, with Ben named twice
- **THEN** the answer counts 2, Ben gets one mail "Invite again" and Mia gets the first mail of the project

### Requirement: Route that lists the asked members of a project
`GET /api/projects/{id}/asked` SHALL list the asked members of the project for an organizer, each with id, first and last name, whether the member is active, the count of stored declines at gatherings that still lie in the project and the state of the newest mail of the project to the member.

#### Scenario: List of asked members
- **WHEN** an organizer asks `GET /api/projects/{id}/asked` for a project with the asked member Mia
- **THEN** the answer lists Mia with her id, first and last name, whether she is active, the count of stored declines at gatherings that still lie in the project and the state of the newest mail of the project to her

### Requirement: A new mail of the project replaces the link
Each mail of the project to a member SHALL store the hash of a new secret in place of the old one in the transaction that queues the mail, so the link of an earlier mail of the project and every old link to a gathering that became a link of the member to the project stop working.

#### Scenario: Second mail invalidates the first link
- **WHEN** Clara was invited to a project, took the link of her mail, joined the line-up, was taken out of it and is invited again
- **THEN** the link of the first mail opens the page of an invalid link and the link of the second mail opens the project

#### Scenario: Mail invalidates the old link to a gathering
- **WHEN** Clara became asked for Weihnachtsoratorium through the join of "Adventssingen", joined the line-up by answering Yes, was taken out of it and is then invited to Weihnachtsoratorium by mail
- **THEN** her old link to "Adventssingen" opens the page of an invalid link

### Requirement: Gatherings a mail of the project names
A mail of the project SHALL name each gathering of the project that has neither ended nor been cancelled, ordered by first day, also one that has begun or whose deadline has passed. It SHALL name no gathering where the member is taken out, and SHALL count as no notification there.

#### Scenario: Past and cancelled gatherings missing
- **WHEN** a project has a past, a cancelled, a begun and two upcoming gatherings and an organizer invites a member
- **THEN** the mail names the begun gathering and the two upcoming gatherings by first day and neither the past nor the cancelled one

### Requirement: Member taken out in the mail of a project
A member counts as taken out here only where an organizer took the member off the gathering by hand. A member who left a line-up and is taken out only for that reason SHALL find the gathering named, because joining the line-up places the member there again.

#### Scenario: Taken off by hand
- **WHEN** Clara was taken off the gathering "Stimmprobe" by hand and an organizer invites her to its project with the further gathering "Probe"
- **THEN** her mail names "Probe" and not "Stimmprobe"

#### Scenario: Member who left a line-up
- **WHEN** Clara was taken out of the line-up of the project and is taken out at "Stimmprobe" only for that reason, and an organizer invites her to the project
- **THEN** her mail names "Stimmprobe"

### Requirement: Mail of a project
Each invited member SHALL receive one mail in the language of the member. Its subject SHALL read "Invitation: {name}, {count} gatherings", in German "Einladung: {name}, {count} Treffen", and with one named gathering "Invitation: {name}, one gathering", in German "Einladung: {name}, ein Treffen". The mail SHALL hold no description of the project, no place and no day strip in its head, and SHALL say "Maybe" and "take part" and never "tentative".

#### Scenario: Subject with several gatherings
- **WHEN** Adunata sends the mail of the project Weihnachtsoratorium 2027 with two named gatherings to an English-speaking member
- **THEN** the subject is "Invitation: Weihnachtsoratorium 2027, 2 gatherings"

#### Scenario: Subject with one gathering
- **WHEN** Adunata sends the mail of the project Passion with one named gathering to an English-speaking member
- **THEN** the subject is "Invitation: Passion, one gathering", in German "Einladung: Passion, ein Treffen"

#### Scenario: No description
- **WHEN** Adunata sends the mail of a project with a description to a member
- **THEN** neither part of the mail holds the description and the HTML part holds no day strip

### Requirement: Preheader of the mail of a project
The mail's preheader SHALL read "Will you take part? Tell us for each gathering whether you come.", in German "Wirkst du mit? Sag uns zu jedem Treffen, ob du kommst."

#### Scenario: Preheader
- **WHEN** Adunata sends the mail of a project
- **THEN** the first element in `<body>` of the HTML part is hidden with `display:none` and `mso-hide:all` and holds "Will you take part? Tell us for each gathering whether you come.", and the plain text part does not hold that sentence

### Requirement: HTML part of the mail of a project
The HTML part SHALL show top down the hidden preheader, the frame with the name of the ensemble above the card, the name of the project as `h1`, the line of the span, the greeting, the request, the sentence about joining, the button `invitation-mail-button` with the link to the project, `invitation-mail-personal` in muted text, a rule with 24 px above and 16 px below, the named gatherings, the sentence about the calendar file in muted text and the footer with privacy notice and imprint.

#### Scenario: Order of the HTML part
- **WHEN** Adunata sends the mail of a project with two named gatherings to an English-speaking member
- **THEN** the HTML part holds, in this order, the preheader, the name of the project in the only `h1`, the span of the two gatherings followed by ", 2 gatherings", "Hello {firstName},", the request, the sentence about joining, the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the two gatherings by first day and "The attached file adds the gatherings to your calendar. That does not answer the invitation yet."

### Requirement: Head of the HTML part of the mail of a project
Below the name of the project the HTML part SHALL show the line of the span in muted text as "{span}, {count} gatherings", in German "{span}, {count} Treffen", with the count as `gatherings-count` forms it, so one gathering reads "{span}, 1 gathering". Adunata SHALL form `{span}` like the span of a gathering from the earliest first day of the named gatherings to the latest last day of the named gatherings.

#### Scenario: Line of the span with one gathering
- **WHEN** Adunata sends the mail of a project with one named gathering to an English-speaking member
- **THEN** the line below the name of the project reads the span of that gathering followed by ", 1 gathering" in muted text

### Requirement: Greeting and request of the mail of a project
The HTML part SHALL show the greeting `invitation-mail-greeting` 20 px below the line of the span. The request SHALL read "we are asking whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich, ob du im Projekt {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.", 12 px below the greeting.

#### Scenario: Request of the project
- **WHEN** Adunata sends the mail of the project Weihnachtsoratorium 2027 to an English-speaking member
- **THEN** the HTML part shows "Hello {firstName}," 20 px below the line of the span and "we are asking whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come." 12 px below it

### Requirement: Sentence about joining in the mail of a project
The sentence about joining SHALL read "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do.", in German "Sagst du ein Treffen mit Ja oder Vielleicht zu, wirkst du mit. Wirkst du nicht mit, musst du nichts tun.", 20 px below the request.

#### Scenario: Sentence about joining
- **WHEN** Adunata sends the mail of a project to a German-speaking member
- **THEN** the HTML part shows "Sagst du ein Treffen mit Ja oder Vielleicht zu, wirkst du mit. Wirkst du nicht mit, musst du nichts tun." 20 px below the request

### Requirement: Rows of the gatherings in the mail of a project
Each gathering SHALL be one row with 16 px between rows, showing the place line as `mail-place` forms it, or with marked places as "Marked places in a line with the month" of `gatherings` says, in muted italics, the title in 18 px inside a `strong`, the full date as `full-date-*` forms it, or the times as "Times of a gathering in the mails of a project" says, and in muted text the line of its deadline. The titles SHALL be no headings.

#### Scenario: Titles are no headings
- **WHEN** someone reads the HTML part of a mail of a project
- **THEN** each title of a gathering stands inside a `strong` with 18 px and no `h2` or `h3` holds it

#### Scenario: Gathering without a place
- **WHEN** a mail of a project, such as the invitation or the reminder, names a gathering without a place in March 2027
- **THEN** the place line of that gathering reads "Place to follow, March 2027", in German "Ort folgt, März 2027", in both parts of the mail

### Requirement: Line of the deadline in the mail of a project
The line of the deadline of a gathering SHALL read "Answers until the end of {day}", in German "Antworten bis einschließlich {day}", with `{day}` as `invitation-mail-deadline` forms it. Without a deadline the line SHALL be missing. After the deadline it SHALL read "The deadline has passed.", in German "Die Frist ist abgelaufen." Both parts of the mail SHALL hold the same lines.

#### Scenario: Open deadline
- **WHEN** a named gathering has the last day to answer February 25, 2027, which has not passed, and the member speaks English
- **THEN** both parts of the mail hold "Answers until the end of February 25, 2027", in German "Antworten bis einschließlich 25. Februar 2027", for that gathering

#### Scenario: Without a deadline
- **WHEN** a named gathering has no deadline and has not begun
- **THEN** its row shows place line, title and full date and no line of the deadline

#### Scenario: Passed deadline
- **WHEN** the deadline of a named gathering has passed and it has not begun
- **THEN** its row ends with "The deadline has passed."

### Requirement: Line of a begun gathering in the mail of a project
Once the gathering has begun and while it has not ended, the line SHALL read "The gathering has begun.", in German "Das Treffen hat begonnen.", whether or not it has a deadline.

#### Scenario: Begun gathering
- **WHEN** a named gathering began yesterday and ends tomorrow
- **THEN** its row ends with "The gathering has begun." and holds no line about the deadline

### Requirement: Plain text part of the mail of a project
The plain text part SHALL follow the order of the HTML part without the preheader, with the full link in place of the button and a line `---` in place of the rule. Each gathering SHALL be a block of lines with place line, title, full date and the line of its deadline where it has one, with an empty line between blocks. The name of the ensemble SHALL start the plain text part as "Name of the ensemble in the plain text part" of `mail-delivery` requires for every mail.

#### Scenario: English plain text with two gatherings
- **WHEN** Adunata sends the mail of Weihnachtsoratorium 2027 to the English-speaking member Mehmet on an instance without the name of the ensemble, naming "Probenwochenende Frühjahr" in Kloster Drübeck from Friday, March 12 to Sunday, March 14, 2027 with the last day to answer February 25, 2027 and "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "March 12 – December 17, 2027, 2 gatherings", "", "Hello Mehmet,", "", "we are asking whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.", "", "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027", "Answers until the end of February 25, 2027", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: German plain text
- **WHEN** Adunata sends the same mail to a German-speaking member
- **THEN** the plain text part holds the German forms of the request, "we are asking whether you take part in Weihnachtsoratorium 2027.", in German "wir fragen dich, ob du im Projekt Weihnachtsoratorium 2027 mitwirkst.", of the first line of a deadline, "Answers until the end of February 25, 2027", in German "Antworten bis einschließlich 25. Februar 2027", and of the calendar sentence, "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", in German "Die angehängte Datei trägt die Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet."

### Requirement: Calendar file of the mail of a project
Every mail of a project SHALL carry one calendar file with one `VEVENT` per named gathering, in the order of the gatherings in the mail. Each `VEVENT` SHALL equal the event of the calendar file of that single gathering, with the same `UID` and `SEQUENCE`, so a calendar that holds the single file of a gathering updates that entry and adds no second one. Adunata SHALL read every gathering in the transaction that queues the mail.

#### Scenario: One event per gathering
- **WHEN** Adunata sends the mail of a project with three named gatherings
- **THEN** its calendar file holds one `VCALENDAR` with three `VEVENT`, and each has the `UID` and `SEQUENCE` of the calendar file of its gathering

### Requirement: Time zones in the calendar file of the mail of a project
The calendar file of every mail of a project SHALL hold one `VTIMEZONE` for each distinct time zone of all its entries, before the first `VEVENT`, with one part for each rule that holds at a time of any entry and for the rule that follows it, ordered by the start of the rule.

#### Scenario: Winter and summer gathering in one file
- **WHEN** the mail of a project names a gathering on 12 March 2027 and one on 5 July 2027, both with times in Europe/Berlin
- **THEN** the file holds one `VTIMEZONE` with `TZID:Europe/Berlin` before the first `VEVENT`, with the `STANDARD` part that starts `20261025T030000`, the `DAYLIGHT` part that starts `20270328T020000` and the `STANDARD` part that starts `20271031T030000`, each once

### Requirement: Name of the calendar file of the mail of a project
The attachment SHALL be named `gathering.ics` as for every mail with a calendar file.

#### Scenario: Name of the attachment
- **WHEN** Adunata sends the mail of a project with three named gatherings
- **THEN** the calendar file is attached as `gathering.ics`

### Requirement: Sentence about the calendar file in the mail of a project
The sentence about the calendar file SHALL be one catalog text with a selector on the number of named gatherings: with one gathering it SHALL read as `invitation-mail-calendar`, with several "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", in German "Die angehängte Datei trägt die Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet."

#### Scenario: Sentence with one gathering
- **WHEN** Adunata sends the mail of a project with one named gathering in English
- **THEN** the sentence about the calendar file reads "The attached file adds the gathering to your calendar. That does not answer the invitation yet."

### Requirement: Mails with another sentence about the calendar file
The mail about a single gathering SHALL keep `invitation-mail-calendar`. A mail "Notify line-up" that names only begun gatherings SHALL hold the sentence of "Preheader and calendar sentence of the mail "Notify line-up" that names only begun gatherings" instead of the one in "Sentence about the calendar file in the mail of a project".

#### Scenario: Invitation to a single gathering
- **WHEN** Adunata sends the invitation to a gathering that takes responses and lies in no project in English
- **THEN** the sentence about the calendar file reads "The attached file adds the gathering to your calendar. That does not answer the invitation yet."

### Requirement: A mail of the project notifies
A mail of the project SHALL count as the notification for each gathering it named to its member. Adunata SHALL record these gatherings per project and member. A gathering that joined the project after the mail SHALL not count as named.

#### Scenario: Join after the mail
- **WHEN** Mia was invited to a project with the gatherings "Probe" and "Konzert", a gathering "Generalprobe" then joins the project and Mia answers Yes to "Probe" through her link
- **THEN** Mia is in the line-up, "Probe" holds Yes, "Konzert" holds an invitation without a response that is notified and has an active link, "Generalprobe" holds an invitation marked "not notified yet" and the outbox of mails holds no new mail

### Requirement: Invitations notified by a mail of the project
Every invitation of the member at a gathering that a mail of the project named to the member and that is not taken out SHALL be notified, when the mail is queued for an invitation that exists then, and when a line-up creates it later, whether through the line-up of this or of another project and whether the member joins, turns active again or the gathering joins a project, so the outcome does not depend on whether the mail or the line-up came first.

#### Scenario: Added by hand after the mail
- **WHEN** Mia was invited to a project with the gathering "Konzert" and an organizer adds her to the line-up by hand
- **THEN** her invitation at "Konzert" is notified

#### Scenario: Invitation through another project
- **WHEN** Mia stands at "Konzert" through the line-up of Passion, not notified yet, and an organizer invites her to Weihnachtsoratorium, in which "Konzert" lies too
- **THEN** her invitation at "Konzert" is notified once the mail is queued

#### Scenario: Member who turns active after the mail
- **WHEN** a mail of the project named two gatherings to Clara, Clara turns inactive, answers Yes to the first and so joins the line-up, and an organizer then activates her
- **THEN** her new invitation at the second gathering is notified and has an active link

### Requirement: Line-up that notifies after a mail of the project
A line-up SHALL notify only an invitation that it creates or lets stand again after the member left a line-up, and only at a named gathering that is neither cancelled nor ended. Taking a member back at a gathering by hand SHALL leave the invitation not notified yet, as "Taking a member back" of `responses` states, also when a line-up places the member at another gathering later.

#### Scenario: Taken back by hand after the mail
- **WHEN** a mail of Weihnachtsoratorium named "Konzert" and "Probe" to Mia, who stands at "Konzert" through the line-up of Passion, an organizer takes her off "Konzert" and back and then adds her to the line-up of Weihnachtsoratorium
- **THEN** her invitation at "Konzert" is not notified yet and has no link, and her invitation at "Probe" is notified

#### Scenario: Cancelled named gathering
- **WHEN** a mail of the project named "Probe" and "Konzert" to Mia, "Probe" is then cancelled and an organizer adds her to the line-up
- **THEN** Mia has no invitation at "Probe" and a notified one at "Konzert"

#### Scenario: Ended named gathering
- **WHEN** a mail of the project named "Probe" and "Konzert" to Mia, "Probe" has ended since and an organizer adds her to the line-up
- **THEN** Mia has no invitation at "Probe" and a notified one at "Konzert"

### Requirement: Personal link of an invitation notified by a mail of the project
An invitation that turns notified this way and has no personal link SHALL get one of its own without a mail.

#### Scenario: Line-up of another project after the mail
- **WHEN** a mail of Weihnachtsoratorium named "Konzert" to Mia, who stood nowhere, and an organizer then adds her to the line-up of Passion, in which "Konzert" lies too
- **THEN** her invitation at "Konzert" is notified and has an active link

### Requirement: Record of the gatherings a mail of the project named
Deleting the project, the member or the gathering SHALL delete the record. The retention SHALL delete the record of a gathering together with its invitations.

#### Scenario: Deleted project
- **WHEN** a mail of the project named "Konzert" to Mia and an organizer deletes the project
- **THEN** the record of the gatherings that the mail named for Mia is deleted

#### Scenario: Retention
- **WHEN** a mail of the project named "Konzert" to Mia and the retention deletes "Konzert" together with its invitations
- **THEN** the record of "Konzert" for Mia is deleted

### Requirement: Section "Asked" on the page of a project
The page of a project SHALL show the section "Asked" directly after the section "Line-up" while the project has an asked member, and SHALL leave it out without one. The section SHALL be a `Collapsible` whose trigger is a `CollapsibleTrigger` reading "Asked ({count})", in German "Angefragt ({count})", with `aria-expanded` and `aria-controls`, where `{count}` counts every asked member, inactive ones included.

#### Scenario: No asked member
- **WHEN** an organizer opens the page of a project without an asked member
- **THEN** the page has no trigger "Asked" and no button "Invite again"

### Requirement: Open and folded section "Asked" on the page of a project
The section SHALL be open when the page opens while the line-up is empty and folded when the page opens while the line-up has a member. Open, it SHALL show the sentence "Asked members receive no reminder.", in German "Angefragte bekommen keine Erinnerung.", then the button "Invite again", in German "Erneut einladen", with the variant `outline`, then the list of asked members.

#### Scenario: Folded beside a line-up
- **WHEN** an organizer opens the page of a project whose line-up holds 5 members and which has 18 asked members
- **THEN** the section after "Line-up" shows the trigger "Asked (18)" with `aria-expanded="false"`, and pressing it shows "Asked members receive no reminder.", the button "Invite again" and 18 names

#### Scenario: Open with an empty line-up
- **WHEN** an organizer opens the page of a project with an empty line-up and one asked member
- **THEN** the trigger reads "Asked (1)" with `aria-expanded="true"` and the name of the asked member is visible

### Requirement: Section "Asked" while the line-up of the page of a project loads
While the line-up fails to load the section "Asked" SHALL stay folded. Once the line-up has loaded empty, also after a failed first load and "Try again", the section SHALL open, unless the organizer opened or folded it by hand before. A line-up held from an earlier load SHALL count only once its new load has answered. Once open this way, it SHALL stay open when the line-up gains a member later.

#### Scenario: Folded while the line-up fails to load
- **WHEN** the server answers the line-up with status 500 and the project has 18 active asked members and a gathering that takes responses
- **THEN** the trigger "Asked (18)" has `aria-expanded="false"`, and pressing it shows the 18 names and the button "Invite again"

#### Scenario: Opens after "Try again" brings an empty line-up
- **WHEN** the server first answers the line-up with status 500 and, after "Try again" in the section "Line-up", with an empty line-up, and the project has one asked member
- **THEN** the trigger "Asked (1)" first has `aria-expanded="false"` and then `aria-expanded="true"` with the name of the asked member visible

#### Scenario: Choice by hand stays
- **WHEN** the line-up fails to load, the organizer opens the section "Asked" by hand and folds it again, and "Try again" then brings an empty line-up
- **THEN** the trigger keeps `aria-expanded="false"`

#### Scenario: Stays open when the line-up gains a member
- **WHEN** the section "Asked" is open because the line-up loaded empty, and the line-up loads again with one member
- **THEN** the trigger keeps `aria-expanded="true"`

#### Scenario: Folded while a cached empty line-up loads again
- **WHEN** an organizer opens the page of a project with one asked member while an empty line-up of the project is held from an earlier load and the line-up loads again, and the server answers that load with one member
- **THEN** the trigger "Asked (1)" has `aria-expanded="false"` while the load runs and after it

### Requirement: Button "Invite again" in the section "Asked"
Without a gathering of the project that takes responses, or without an active asked member, the button "Invite again" SHALL be missing.

#### Scenario: No gathering takes responses
- **WHEN** an organizer opens the section "Asked" of a project whose only gatherings are cancelled, have begun or have a passed deadline
- **THEN** the section shows the sentence and the names and no button "Invite again"

#### Scenario: No active asked member
- **WHEN** an organizer opens the section "Asked" of a project with a gathering that takes responses, whose only asked member is inactive
- **THEN** the section shows the sentence and the name and no button "Invite again"

### Requirement: Error of the section "Asked" on the page of a project
When the asked members cannot load once the line-up and the sections have loaded, the page SHALL show the section "Asked" with the heading `h2` "Asked", in German "Angefragt", without a count and without a trigger, and below it `error-unexpected` with a button "Try again" that loads them again, as the section "Line-up" shows its error. While the line-up or the sections have no data, the section "Asked" SHALL show nothing.

#### Scenario: Asked members fail to load
- **WHEN** the server answers the list of asked members with status 500 and then, after "Try again", with the asked member Mia Zander
- **THEN** the section "Asked" first shows the heading "Asked" and below it "The server did not answer. Try again in a moment." with the button "Try again", and then the trigger "Asked (1)" and the name "Mia Zander"

#### Scenario: Nothing while the sections load
- **WHEN** the line-up loads, the server answers the list of asked members with status 500 and the sections have not answered yet
- **THEN** the page shows no heading "Asked" and no "The server did not answer. Try again in a moment."

### Requirement: Error of the sections "Asked" and "Line-up" together on the page of a project
When the asked members cannot load while the section "Line-up" shows its error, because the line-up or the sections cannot load, the page SHALL show one alert with one "Try again" in the section "Line-up", SHALL leave the section "Asked" out, and "Try again" SHALL load the failed lists and the asked members again. The page SHALL never show two alerts for one failed load, not even for a moment.

#### Scenario: Asked members and line-up fail to load
- **WHEN** the server answers the list of asked members and the line-up with status 500 and then, after "Try again", with one asked member and an empty line-up
- **THEN** the page first shows exactly one "The server did not answer. Try again in a moment." and one button "Try again", both in the section "Line-up", and no heading "Asked", and then the empty line-up and the open trigger "Asked (1)"

#### Scenario: Asked members and sections fail to load
- **WHEN** the line-up loads and the server answers the list of asked members and the sections with status 500
- **THEN** the page shows exactly one "The server did not answer. Try again in a moment." and one button "Try again", both in the section "Line-up", and no heading "Asked"

#### Scenario: Sections fail after the asked members
- **WHEN** the line-up loads, the server answers the list of asked members with status 500 and only then answers the sections with status 500
- **THEN** at no moment does the page show more than one "The server did not answer. Try again in a moment.", and in the end the one alert stands in the section "Line-up"

#### Scenario: "Try again" after the asked members and the sections failed
- **WHEN** the line-up loads empty, the server answers the list of asked members and the sections with status 500 and then, after "Try again" in the section "Line-up", with one asked member and the sections
- **THEN** the page shows the section "Line-up" without an alert and the open trigger "Asked (1)"

### Requirement: Names in the section "Asked"
The section "Asked" SHALL list the asked members as one `ul` without groups, alphabetical by last name, then first name. Each `li` SHALL hold the name as a link to the page of the member in the project and, in muted text after it, what the member said, such as "declines 1 gathering", in German "sagt 1 Treffen ab", or "declines {count} gatherings", in German "sagt {count} Treffen ab", counting the stored declines of the member for this project at gatherings that still lie in it.

#### Scenario: Names, declines and a failed mail
- **WHEN** the project has the asked members Mia Zander with 2 stored declines, Ben Adler without a decline and Clara Grün with 1 stored decline, whose newest mail of the project failed
- **THEN** the list reads, in this order, "Ben Adler", "Clara Grün" followed by "declines 1 gathering" and the sign with "mail failed", and "Mia Zander" followed by "declines 2 gatherings"

#### Scenario: Name opens the page of the member
- **WHEN** an organizer chooses "Mia Zander" in the section "Asked" of the project Weihnachtsoratorium
- **THEN** the page "Mia Zander in Weihnachtsoratorium" opens

#### Scenario: Sixty asked members
- **WHEN** the project has 60 asked members in several sections
- **THEN** the section shows one `ul` with 60 entries and no `h3`

### Requirement: Marks of an asked member in the section "Asked"
Without a stored decline that text SHALL be missing. An inactive asked member SHALL show `member-inactive` after it, as an inactive member of the line-up does. When the newest mail of the project to the member failed, the `li` SHALL show the sign `TriangleAlert` in `text-warning` and `invitation-mail-failed` as `MailNotice.tsx` shows a failed mail.

#### Scenario: Decline at a gathering that left the project
- **WHEN** the asked member Mia Zander declined "Probe" and "Probe" then leaves the project
- **THEN** the entry of Mia shows no text about declines and the section "Gatherings" of her page reads "No declines yet."

### Requirement: Size of the section "Asked"
A name of 100 characters in the section "Asked" SHALL break inside its row through `min-w-0` and `wrap-anywhere` and never be cut. At 320 px and at 390 px with text at 200 %, folded and open, with 0, 1, 18 and 60 asked members, the page of the project SHALL scroll only vertically. With 1, 18 and 60 asked members one row SHALL hold the longest content, an active asked member with a last name of 100 characters, stored declines and a failed newest mail of the project.

#### Scenario: Long name at enlarged text
- **WHEN** the section "Asked" is open with an asked member whose last name has 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Sixty asked members on a narrow screen
- **WHEN** an organizer opens the page of a project with 60 asked members at 320 px, first with the section "Asked" folded and then open
- **THEN** in both states the page has no horizontal scrollbar

#### Scenario: One and eighteen asked members with the longest row
- **WHEN** an organizer opens the page of a project with 1 and then with 18 asked members, one of them active with a last name of 100 characters, 2 stored declines and a failed newest mail of the project, at 320 px and at 390 px with text at 200 %, folded and open
- **THEN** the row shows the whole name, "declines 2 gatherings" and "mail failed", and the page has no horizontal scrollbar in any of these states

#### Scenario: No asked member
- **WHEN** an organizer opens the page of a project without an asked member at 320 px and at 390 px with text at 200 %
- **THEN** the page has no trigger "Asked" and no horizontal scrollbar

### Requirement: Mail "Invite again"
An asked member whom an organizer invites again SHALL receive the mail "Invite again" in the language of the member. It SHALL name the gatherings that the first mail of the project would name at the moment of sending, as "Gatherings a mail of the project names" states, with the same lines of the deadline.

#### Scenario: Named gatherings
- **WHEN** a project has a past, a cancelled, a gathering with a passed deadline and an upcoming gathering and an organizer invites an asked member again
- **THEN** the mail names the gathering with the passed deadline with "The deadline has passed." and the upcoming gathering, names neither the past nor the cancelled one, and its calendar file holds two `VEVENT`

### Requirement: Subject and preheader of the mail "Invite again"
The subject of the mail "Invite again" SHALL read "Once more: {name}, {count} gatherings", in German "Noch einmal: {name}, {count} Treffen", and with one named gathering "Once more: {name}, one gathering", in German "Noch einmal: {name}, ein Treffen". The preheader of the mail "Invite again" SHALL read "We are asking once more whether you take part.", in German "Wir fragen noch einmal, ob du mitwirkst."

#### Scenario: Subject with several gatherings
- **WHEN** Adunata sends the mail "Invite again" of Weihnachtsoratorium 2027 with two named gatherings to an English-speaking member
- **THEN** the subject is "Once more: Weihnachtsoratorium 2027, 2 gatherings", in German "Noch einmal: Weihnachtsoratorium 2027, 2 Treffen"

#### Scenario: Subject with one gathering
- **WHEN** Adunata sends the mail "Invite again" of Passion with one named gathering
- **THEN** the subject is "Once more: Passion, one gathering", in German "Noch einmal: Passion, ein Treffen"

### Requirement: Request of the mail "Invite again"
The request of the mail "Invite again" SHALL read "we are asking once more whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich noch einmal, ob du im Projekt {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst." The sentence before the button SHALL be `project-mail-join` followed by the sentence that the reminder of a gathering chooses. The mail SHALL say "Maybe" and never "tentative".

#### Scenario: Plain text part without the name of the ensemble
- **WHEN** Adunata sends the mail "Invite again" to a German-speaking member on an instance without the name of the ensemble and without a contact mail address
- **THEN** the plain text part holds the German form of the request "we are asking once more whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich noch einmal, ob du im Projekt {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.", and the German forms of `project-mail-join` and `reminder-mail-reply-link`, the full link in place of the button, `---` in place of the rule and not the preheader

### Requirement: Reply sentence of the mail "Invite again"
When the operator set no contact mail address, the HTML part SHALL use `reminder-mail-reply-button`, "Answer with the button. A reply to this mail does not arrive.", and the plain text part SHALL use `reminder-mail-reply-link`, "Answer through the link. A reply to this mail does not arrive.". With a contact mail address, both parts SHALL follow the requirement on the reply lines with a contact mail address in the capability `mail-delivery`.

#### Scenario: Reply sentence with a contact mail address
- **WHEN** Adunata sends the mail "Invite again" to an English-speaking member on an instance with a contact mail address
- **THEN** the paragraph before the button reads "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button." and the plain text part holds the same sentences with "Answer through the link." at the end

#### Scenario: HTML part with the name of the ensemble
- **WHEN** Adunata sends the mail "Invite again" of Weihnachtsoratorium 2027 to an English-speaking member on an instance with the name of the ensemble and without a contact mail address
- **THEN** the HTML part holds the hidden preheader "We are asking once more whether you take part.", the name of the project in the only `h1`, the request "we are asking once more whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.", the sentence "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button. A reply to this mail does not arrive.", the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the named gatherings and the sentence about the calendar file, and no description of the project

### Requirement: Layout of the mail "Invite again"
Everything else SHALL follow "HTML part of the mail of a project", "Plain text part of the mail of a project", "Calendar file of the mail of a project" and "Time zones in the calendar file of the mail of a project", with no description, no place and no day strip in its head, one row per named gathering and one calendar file with one `VEVENT` per named gathering.

#### Scenario: Rows and calendar file of the named gatherings
- **WHEN** Adunata sends the mail "Invite again" of Weihnachtsoratorium 2027 with two named gatherings
- **THEN** the mail holds no description, no place and no day strip in its head, one row per named gathering and one calendar file with two `VEVENT`

### Requirement: No reminder for an asked member
An asked member SHALL receive no reminder for being asked, neither of a gathering nor of the project. "Invite again" SHALL be the only mail to an asked member after the first. A reminder of a gathering SHALL reach an asked member only through an invitation the member holds there through the line-up of another project.

#### Scenario: Reminder of a gathering of the project
- **WHEN** Mia is asked for a project and stands at none of its gatherings, and an organizer sends the reminder of one of them
- **THEN** the outbox of mails holds no mail to Mia

### Requirement: Section "Link to the project" on the page of one member
For every member who is asked or in the line-up the page of the member SHALL show the section "Link to the project", in German "Link zum Projekt", with a heading `h2`. While the state of the link is `active` the section SHALL offer `invitation-revoke`. A revoked or expired link SHALL offer no `invitation-revoke`.

#### Scenario: Member of the line-up who joined through the link
- **WHEN** an organizer opens the page of Clara, who joined the line-up by answering Yes through her link, whose mail of the project was sent and who has answered every gathering that takes responses
- **THEN** the section reads "link works, mail sent", in German "Link gültig, Mail verschickt", and offers "Revoke link" and none of "Invite again", "Send invitation" and "Send reminder"

#### Scenario: Asked member of a past project
- **WHEN** an organizer opens the page of the asked member Mia, whose link was never revoked and whose mail of the project was sent, the day after the last day of the last gathering of the project
- **THEN** the section reads "link expired, mail sent" and offers none of "Revoke link", "Invite again", "Send invitation" and "Send reminder"

### Requirement: Failed action in the section "Link to the project"
A failed action of the section "Link to the project" SHALL show the text that "Text of a failed action" of `user-interface` gives as an `Alert` of the kind error in a region with `role="alert"`. After an action of the section that the server answers with status 404 the page SHALL stay open with that text and SHALL not read the member again, because that read would replace the page with the one for a missing record before anyone reads the reason.

#### Scenario: Member left the project meanwhile
- **WHEN** an organizer presses "Revoke link" on the page of the asked member Mia Zander and the server answers with status 404
- **THEN** the page stays open with the text that "Something that no longer exists" of `user-interface` gives and does not read the member again

### Requirement: Actions before "Revoke link" in the section "Link to the project"
For an active asked member, while a gathering of the project takes responses, the section "Link to the project" SHALL offer "Invite again", in German "Erneut einladen", before `invitation-revoke`. Before it the section SHALL offer "Send invitation" for a recipient of the notification of the project and "Send reminder" for a recipient of its reminder, as ""Send invitation" for a member who is not notified" and ""Send reminder" for one member of the line-up" describe.

#### Scenario: Asked member with a sent mail
- **WHEN** an organizer opens the page of the asked member Mia, whose link is active and whose newest mail of the project was sent
- **THEN** the section "Link to the project" reads "link works, mail sent" and offers "Invite again" and "Revoke link"

#### Scenario: Member of the line-up with an open gathering
- **WHEN** an organizer opens the page of Clara, who is notified, whose link is active and who has no response at a gathering that takes responses
- **THEN** the section offers "Send reminder" and then "Revoke link"

### Requirement: State of the link and mail in the section "Link to the project"
The section "Link to the project" SHALL show the state of the link as `invitation-link-active`, `invitation-link-revoked` or `invitation-link-expired`, followed by the state of the newest mail of the project to this member as `invitation-mail-sent`, `invitation-mail-waiting` or `invitation-mail-failed`, joined as the page of one invitation joins them. A member without a mail of the project SHALL show only the state of the link.

#### Scenario: Revoked link
- **WHEN** an organizer opens the page of an asked member whose link was revoked
- **THEN** the section reads "link revoked" followed by the state of the newest mail and offers "Invite again" and no "Revoke link"

#### Scenario: Expired link
- **WHEN** an organizer opens the page of a member of the line-up whose link was never revoked and whose newest mail of the project failed, the day after the last day of the last gathering of the project
- **THEN** the section reads "link expired, mail failed", in German "Link abgelaufen, Mail gescheitert"

#### Scenario: Revoked link of a past project
- **WHEN** an organizer opens the page of an asked member whose link was revoked, the day after the last day of the last gathering of the project
- **THEN** the section reads "link revoked" followed by the state of the newest mail

### Requirement: Member of the line-up without a link to the project in the section "Link to the project"
A member of the line-up who never had a link to the project and does not count as notified in the project, as "Member notified in a project" defines, SHALL show `notify-not-notified`, "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link, as the page of an invitation that is not notified does.

#### Scenario: Member of the line-up added by hand
- **WHEN** an organizer opens the page of Ben, whom an organizer added to the line-up by hand, who never had a link to the project, is notified at none of its gatherings and stands at no gathering that is neither cancelled nor ended
- **THEN** the section "Link to the project" reads "not notified yet" and offers none of "Revoke link", "Invite again", "Send invitation" and "Send reminder"

#### Scenario: Member added by hand with an open gathering
- **WHEN** Ben, added by hand, without a link to the project and notified at none of its gatherings, has no response at a gathering that takes responses
- **THEN** the section reads "not notified yet" and offers "Send invitation" and no "Revoke link"

### Requirement: "Invite again" for one member
"Invite again" on the page of an asked member SHALL send the mail "Invite again" to this member once the organizer has confirmed the question, with a new link that replaces the old one in the transaction of the mail. The question SHALL then close and the page SHALL show the state of the new link and mail and the notice "{name} invited again.", in German "{name} erneut eingeladen.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Invite one member again
- **WHEN** an organizer confirms "Invite again" on the page of the asked member Mia Zander
- **THEN** the outbox holds one mail "Invite again" to Mia, her old link opens the page of an invalid link, her new link opens the project and the page shows "Mia Zander invited again." with the focus

### Requirement: Waiting mail before "Invite again" for one member
When an organizer confirms "Invite again" on the page of an asked member, a mail of the project to this member that still waits in the outbox SHALL be withdrawn in the transaction that queues the new mail and SHALL not go out.

#### Scenario: Earlier mail still waits
- **WHEN** the first mail of the project to Mia and one to Ben still wait in the outbox and an organizer confirms "Invite again" on the page of Mia
- **THEN** the outbox no longer holds the first mail to Mia, holds the mail "Invite again" to her and still holds the mail to Ben

### Requirement: Failed "Invite again" for one member
When the server invites nobody, because the member left the asked state meanwhile or has no gathering left to name, the question SHALL stay open and show "No invitation went out, because {name} is inactive, in the line-up already or taken off every gathering.", in German "Es ging keine Einladung hinaus, weil {name} inaktiv ist, schon mitwirkt oder von jedem Treffen genommen ist.", in its region with `role="alert"`, and the page SHALL read the member again behind it.

#### Scenario: Member joined meanwhile
- **WHEN** Mia answered Yes through her link after the organizer opened her page, and the organizer confirms "Invite again"
- **THEN** the outbox holds no new mail, the question shows "No invitation went out, because Mia Zander is inactive, in the line-up already or taken off every gathering." in its region with `role="alert"`, and after "Back" the page shows the view of a member of the line-up with the focus on the main heading

### Requirement: Revoking the link of one member
"Revoke link" on the page of one member SHALL make the link of this member to the project invalid and SHALL send no mail. The member SHALL stay asked or stay in the line-up, and stored declines SHALL stay. The page SHALL then show `invitation-link-revoked` and the notice `invitation-revoked`, such as "Link of Mia Zander revoked.", as an `Alert` of the kind success that takes the focus. A mail of the project that still waits in the outbox SHALL go out and carry the link that no longer works.

#### Scenario: Revoke the link of an asked member
- **WHEN** an organizer presses "Revoke link" on the page of the asked member Mia Zander
- **THEN** her link opens the page of an invalid link, Mia is still asked with her declines, the outbox holds no new mail and the page shows "Link of Mia Zander revoked." with the focus

#### Scenario: Revoke the link of a member of the line-up
- **WHEN** an organizer revokes the link of Clara, who is in the line-up
- **THEN** Clara stays in the line-up with her responses and her link opens the page of an invalid link

### Requirement: Section "Gatherings" for an asked member
For an asked member the section "Gatherings" of the page of the member SHALL list only the gatherings that still lie in the project and that the member declined as an asked member of it, by first day, each with its title without a link, its days, the response "No" as the badge of the overview shows it and its comment below as the overview of a gathering shows the comment of a response. Without a stored decline the section SHALL read "No declines yet.", in German "Noch keine Absagen."

#### Scenario: Declines with a comment
- **WHEN** an organizer opens the page of the asked member Mia, who declined "Probe" with the comment "Bin im Urlaub" and "Konzert" without a comment
- **THEN** the section lists "Probe" and "Konzert" by first day, each with its days and "No", and "Bin im Urlaub" stands below "Probe"

#### Scenario: No decline
- **WHEN** an organizer opens the page of an asked member without a stored decline
- **THEN** the section "Gatherings" reads "No declines yet."

### Requirement: Section "Line-up" for an asked member
For an asked member the section "Line-up", in German "Mitwirkung", SHALL hold "Add to the line-up", in German "Von Hand eintragen", with the sentence "Added by hand, {firstName} stands at every gathering.", in German "Von Hand eingetragen steht {firstName} an jedem Treffen.", and "Stop asking", in German "Nicht mehr anfragen", with the variant `outline` and the sentence "The link to the project stops working then.", in German "Der Link zum Projekt gilt danach nicht mehr."

#### Scenario: Active asked member
- **WHEN** an organizer opens the page of the active asked member Mia Zander
- **THEN** the section "Line-up" offers "Add to the line-up" with the sentence "Added by hand, Mia stands at every gathering." and "Stop asking" with the sentence "The link to the project stops working then."

### Requirement: Adding an asked member to the line-up by hand
"Add to the line-up" SHALL add the member to the line-up as "Saving the line-up" does, without a mail, keeping the link, turning each stored decline at a gathering that is neither past nor cancelled into the response No and notifying the member at each gathering a mail of the project named. The page SHALL then stay, show the view of a member of the line-up and the notice "{name} is in the line-up now.", in German "{name} wirkt jetzt mit.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Add an asked member by hand
- **WHEN** an organizer presses "Add to the line-up" on the page of the asked member Mia Zander, who declined "Probe" and whose mail of the project named "Probe" and "Konzert"
- **THEN** Mia is in the line-up and no longer asked, "Probe" holds No, "Konzert" holds a notified invitation without a response, her link still opens the project, the outbox holds no new mail and the page reads "in the line-up" below the heading and "Mia Zander is in the line-up now." with the focus

### Requirement: Missing or failed "Add to the line-up"
For an inactive asked member "Add to the line-up" and its sentence SHALL be missing. A failed action SHALL show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`. When the member does not stand in the line-up afterwards, because the member became inactive meanwhile, the page SHALL show "Only active members can join the line-up.", in German "Nur aktive Mitglieder können mitwirken.", in that region.

#### Scenario: Inactive asked member
- **WHEN** an organizer opens the page of an inactive asked member
- **THEN** the section "Line-up" offers "Stop asking" and no "Add to the line-up"

#### Scenario: Member turned inactive meanwhile
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, who turned inactive after the page opened
- **THEN** the page shows "Only active members can join the line-up." in its region with `role="alert"` and no notice "Mia Zander is in the line-up now."

### Requirement: Reading the member again after "Add to the line-up"
After the action "Add to the line-up" the page SHALL read the member again on every path, also when the check whether the member stands in the line-up fails or throws, so the page shows the view the member has then. Only after a status 404 it SHALL not read again, because the page would then close before anyone reads the reason.

#### Scenario: Check after the save fails
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, answers the first read of the member afterwards with status 500 and the next read with Mia in the line-up
- **THEN** the page shows "This did not work. If it happens again, tell the operator the error {id}." in the region with `role="alert"` of the section "Line-up", together with "in the line-up" below the heading and the view of a member of the line-up, without a reload

#### Scenario: Check after the save throws
- **WHEN** the first read of the member after the save fails with a network error and the next read returns Mia in the line-up
- **THEN** the page shows "The server did not answer. Try again in a moment." together with the view of a member of the line-up, without a reload

### Requirement: Buttons while the member is read again
Until the read of the member after the action "Add to the line-up" ends, "Add to the line-up" and "Stop asking" SHALL stay disabled. "Remove from the line-up" SHALL stay disabled as long when the page already shows the view of a member of the line-up. Once the read ends, also when it fails or throws, the buttons SHALL be usable again.

#### Scenario: Buttons disabled while the member is read again
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action has not ended yet
- **THEN** "Add to the line-up" and "Stop asking" are disabled

#### Scenario: View changes before the read ends
- **WHEN** the server saves the addition, its answer does not arrive, and the page already shows Mia Zander in the line-up while the other data of the page still loads
- **THEN** "Remove from the line-up" is disabled until the text of the failure shows

#### Scenario: Buttons usable after a failed read
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action rejects
- **THEN** "Add to the line-up" and "Stop asking" are enabled again without a reload

### Requirement: Failure text after "Add to the line-up"
The text of a failure of the action "Add to the line-up" SHALL show once the read of the member after the action has ended. It SHALL stay in the section "Line-up" also when the page then shows the view of a member of the line-up. It SHALL go when a question of that section opens.

#### Scenario: Answer to the save is lost
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, its answer does not arrive and the next read returns Mia in the line-up
- **THEN** the page shows "The server did not answer. Try again in a moment." together with the view of a member of the line-up, without a reload

### Requirement: Invitation after "Stop asking"
After "Stop asking" the member SHALL be neither asked nor in the line-up and MAY be invited again through the shortlist.

#### Scenario: Invite after stop asking
- **WHEN** an organizer stopped asking Mia and then shortlists her and sends the invitations from the shortlist
- **THEN** Mia gets the first mail of the project with a new link and is asked again

### Requirement: Failed "Stop asking"
A failed action SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay asked. A member who left the project meanwhile follows "Reading the member again after a failed "Stop asking"", and one who joined the line-up meanwhile follows "Member who joined the line-up before a failed "Stop asking"".

#### Scenario: Stop asking fails
- **WHEN** the server answers "Stop asking" with status 500
- **THEN** the question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and Mia stays asked

### Requirement: Reading the member again after a failed "Stop asking"
After a failed "Stop asking" the page SHALL read the member again. When that read answers with status 404, the page and the question SHALL stay open with "{name} no longer belongs to this project.", in German "{name} gehört nicht mehr zu diesem Projekt.", or with "This project no longer exists." when the project is gone too.

#### Scenario: Member left the project meanwhile
- **WHEN** Mia Zander no longer belongs to the project when an organizer confirms the question of "Stop asking", so the server answers the action and the read with status 404
- **THEN** the page and the question stay open with "Mia Zander no longer belongs to this project."

#### Scenario: Project deleted meanwhile
- **WHEN** another organizer deleted the project when an organizer confirms the question of "Stop asking"
- **THEN** the page and the question stay open with "This project no longer exists." and the link "To the gatherings"

### Requirement: Member who joined the line-up before a failed "Stop asking"
When the read after a failed "Stop asking" shows that the member joined the line-up meanwhile, the question SHALL close and the page SHALL show the view of a member of the line-up without an error, with the focus on the main heading.

#### Scenario: Member joined the line-up meanwhile
- **WHEN** Mia joins the line-up through her link while the question of "Stop asking" is open, and the organizer confirms, so the server answers with status 404
- **THEN** the question closes and the page shows the view of a member of the line-up with "Remove from the line-up" and "in the line-up" below the heading, shows no error and has the focus on the main heading

### Requirement: Routes of the link of one member
`POST /api/projects/{id}/members/{memberId}/revocation` SHALL revoke the link of a member who is asked or in the line-up and has a link to the project, and SHALL answer 204. `DELETE /api/projects/{id}/asked/{memberId}` SHALL stop asking an asked member and SHALL answer 204. Both SHALL need an organizer session and SHALL answer 401 without one. Both SHALL answer 404 and change nothing for an unknown project and for a member they do not apply to. Neither SHALL send a mail.

#### Scenario: No organizer session
- **WHEN** a request to revoke the link of a member or to stop asking a member comes without a valid organizer session
- **THEN** Adunata answers with status 401 and the link still works

#### Scenario: Stop asking a member of the line-up
- **WHEN** an organizer sends `DELETE /api/projects/{id}/asked/{memberId}` for a member of the line-up
- **THEN** Adunata answers with status 404 and the member stays in the line-up with a working link

### Requirement: Joining a gathering with invited members
A gathering at which members stand SHALL join a project while it is neither cancelled nor ended. An invited member SHALL be a member who stands at the gathering, so the join SHALL leave a member taken out there as it is. Joining SHALL send no mail.

#### Scenario: Member taken out at the gathering
- **WHEN** an organizer took Dora off "Adventssingen" before it joins Weihnachtsoratorium
- **THEN** Dora stays taken out there, is not asked for Weihnachtsoratorium and is not in its line-up

#### Scenario: Join of a running gathering
- **WHEN** "Adventssingen" began yesterday and ends tomorrow and joins Weihnachtsoratorium
- **THEN** Adunata stores the join as for an upcoming gathering

### Requirement: Responses of invited members at a join
The join SHALL handle each invited member whom no line-up holds, as the line-ups stand before the join, of a project the gathering lies in after the save, by the response at this gathering. A member who accepted or accepted tentatively SHALL enter the line-up of the project, stay at the gathering with the response and the link to it, and stand at the other gatherings of the project as "Line-up stands at the gatherings" and "Invitations for a member who joins the line-up" describe.

#### Scenario: Join with responses
- **WHEN** the gathering "Adventssingen" lies in no project, 15 of its 27 invited members accepted, 3 accepted tentatively, 4 declined and 5 never answered, the line-up of Weihnachtsoratorium holds 7 active members of whom none stands at "Adventssingen", and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium from the step "Check the change"
- **THEN** "Adventssingen" lies in Weihnachtsoratorium, its line-up holds the 18 members who accepted or accepted tentatively and the 7 members it held before, the 18 stand at "Adventssingen" with their responses, the 9 others are asked for Weihnachtsoratorium and have no invitation at "Adventssingen", the 7 stand there without a response and not notified yet, and the outbox of mails holds no new mail

#### Scenario: Accepted member at the other gatherings
- **WHEN** Ben accepted "Adventssingen", Weihnachtsoratorium has the upcoming gathering "Probe", the cancelled gathering "Stimmprobe" and the past gathering "Auftakt", no mail of a project named "Probe" to Ben, and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Ben stands at "Probe" without a response and not notified yet, and has no invitation at "Stimmprobe" or "Auftakt"

#### Scenario: Accepted member after a mail of a project
- **WHEN** a mail of Weihnachtsoratorium named "Probe" to Ben, who was asked and then left the asked state, Ben accepted "Adventssingen", and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Ben's invitation at "Probe" is notified and has an active link

#### Scenario: Inactive member who accepted
- **WHEN** Ida is inactive, accepted "Adventssingen", no line-up holds her and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium from the step "Check the change"
- **THEN** Ida is in the line-up of Weihnachtsoratorium, still stands at "Adventssingen" with her acceptance and the check before the save counted her among the members who enter the line-up

### Requirement: Line-up members who come to a joining gathering
Every active member of the line-up who does not stand at the gathering yet SHALL come to it as "Gathering draws from the line-up" describes.

#### Scenario: Members of the line-up come to the gathering
- **WHEN** the line-up of Weihnachtsoratorium holds 7 active members of whom none stands at "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** the 7 stand at "Adventssingen" without a response and not notified yet

### Requirement: Members who become asked through a join
An invited member whom no line-up holds, as the line-ups stand before the join, of a project the gathering lies in after the save, and who declined or never answered SHALL become asked in the joining project and SHALL no longer stand at the gathering. Adunata SHALL keep no invitation and no response of the member there.

#### Scenario: Kept decline
- **WHEN** Clara declined "Adventssingen" with the comment "Bin im Urlaub" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Clara is asked for Weihnachtsoratorium, has no invitation at "Adventssingen", her stored decline at "Adventssingen" holds the comment "Bin im Urlaub", and the overview of "Adventssingen" does not list her

#### Scenario: Inactive member who never answered
- **WHEN** Jakob is inactive, never answered "Adventssingen", no line-up holds him and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium from the step "Check the change"
- **THEN** Jakob is asked for Weihnachtsoratorium, has no invitation at "Adventssingen" and the check before the save counted him among the members who never answered and not among the members of the line-up who come

### Requirement: Declines kept for members who become asked through a join
A decline SHALL stay stored with its comment as the decline of the asked member at this gathering, which becomes the response No once the member enters the line-up, as "Standing of a member who joins by answering" describes.

#### Scenario: Kept decline counts after joining the line-up
- **WHEN** Clara declined "Adventssingen", it joined Weihnachtsoratorium and Clara then answers Yes to "Probe" through the link to Weihnachtsoratorium
- **THEN** Clara is in the line-up, "Probe" holds Yes and "Adventssingen" holds No

### Requirement: Members who stay at a joining gathering
A member whom a line-up holds, as the line-ups stand before the join, of a project the gathering lies in after the save SHALL keep the invitation at the gathering with its response and link, and the join SHALL neither put the member in a line-up nor make the member asked. This SHALL hold for a member of the line-up of the joining project and for a member who stands at the gathering through the line-up of another project of the gathering.

#### Scenario: Member already in the line-up
- **WHEN** Emil is in the line-up of Weihnachtsoratorium, declined "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Emil still stands at "Adventssingen" with his decline and is not asked for Weihnachtsoratorium

#### Scenario: Member through another project
- **WHEN** "Adventssingen" lies in Passion, Fritz stands there through the line-up of Passion and never answered, and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Fritz still stands at "Adventssingen" without a response, is not asked for Weihnachtsoratorium and is not in its line-up

#### Scenario: Accepted member through another project
- **WHEN** "Adventssingen" lies in Passion, Greta stands there through the line-up of Passion and accepted, and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Greta still stands at "Adventssingen" with her acceptance and is not in the line-up of Weihnachtsoratorium

### Requirement: Joining two projects in one step
An organizer SHALL be able to tick two or more projects for a gathering with invited members and save them in one step. A member who accepted or accepted tentatively SHALL then enter the line-up of each of them, and a member who declined or never answered SHALL become asked in each of them, with the decline stored for each. The line-ups of all of them SHALL come to the gathering.

#### Scenario: Two projects
- **WHEN** Ben accepted and Clara declined "Adventssingen", and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium and Passion in one step
- **THEN** Ben is in both line-ups, Clara is asked for both projects with her decline stored for both, and every active member of both line-ups stands at "Adventssingen"

### Requirement: Joining cannot be taken back
When a gathering that joined a project with invited members leaves it later, every member who stands at it SHALL stay, the line-up of the project SHALL stay as it is and the members who became asked SHALL not come back to the gathering.

#### Scenario: Leave after the join
- **WHEN** "Adventssingen" joined Weihnachtsoratorium, which made Clara asked, and an organizer then removes the tick of Weihnachtsoratorium and saves
- **THEN** every member who stood at "Adventssingen" before still stands there, the line-up of Weihnachtsoratorium is unchanged, Clara has no invitation at "Adventssingen" and is still asked for Weihnachtsoratorium

### Requirement: Checking a join
The route `POST /api/gatherings/{id}/join-check` SHALL need an organizer session, SHALL take the ids of the projects as the form ticks them and the first and last day as the form holds them and SHALL answer the outcome that "Outcome of a check" and "Project of the old link in the outcome of a check" describe without storing anything.

#### Scenario: Check with a changed first day
- **WHEN** an organizer moves the first day of "Adventssingen" in the form and checks its join
- **THEN** the outcome follows the first day of the form, and the stored first day of "Adventssingen" is unchanged

#### Scenario: Check with a last day before today
- **WHEN** "Adventssingen" has begun, an organizer moves its last day in the form to yesterday, ticks Weihnachtsoratorium with 3 active members, checks its join and saves with the confirmation of the check
- **THEN** the outcome counts 0 members of the line-up who come, and the save lets "Adventssingen" lie in Weihnachtsoratorium without placing any of the 3

### Requirement: Refusals of a check of a join
The route `POST /api/gatherings/{id}/join-check` SHALL answer with status 401 without a session, 404 for an unknown gathering and 422 with the codes of "Joining and leaving projects" and "Refusal of a deleted project" of `gatherings` for a cancelled or ended gathering or a deleted project.

#### Scenario: Check without a session
- **WHEN** a request without a session cookie checks a join
- **THEN** Adunata answers with status 401

#### Scenario: Check for a deleted project
- **WHEN** an organizer checks a join to a project that was deleted meanwhile
- **THEN** Adunata answers with status 422 and the code `deleted` at `projectIds` with the id of that project as `conflict`

### Requirement: Outcome of a check
The outcome SHALL hold the number of invited members, then for each ticked project the gathering does not lie in yet its name, the number of members who enter its line-up, the number of members who become asked split into those who declined and those who never answered and the number of members of its line-up who come to the gathering, which is 0 while the last day of the check lies before today.

#### Scenario: Outcome before the save
- **WHEN** an organizer checks the join of "Adventssingen" with its 27 invited members to Weihnachtsoratorium as in "Join with responses"
- **THEN** the answer names 27 invited members, for Weihnachtsoratorium 18 who enter the line-up, 9 who become asked of whom 4 declined and 5 never answered and 7 who come from the line-up, the 9 names sorted by last name and a confirmation, and the gathering, its invitations and the line-up are unchanged

#### Scenario: Members who stay are not counted
- **WHEN** "Adventssingen" lies in Passion, 10 of its 27 invited members stand there only through the line-up of Passion, and an organizer checks the join to Weihnachtsoratorium
- **THEN** none of the 10 is counted among those who enter the line-up or become asked and none of them is named

### Requirement: Project of the old link in the outcome of a check
For each ticked project the gathering does not lie in yet the outcome SHALL also hold whether the old links of the members who become asked lead to it, as "Old link with two projects" describes with the first day of the check. When at least one project joins, exactly one joining project SHALL be the project of the old link.

#### Scenario: Project of the old link
- **WHEN** Weihnachtsoratorium has a gathering on 1 November, Passion has none before "Adventssingen" on 6 December, and an organizer checks the join of "Adventssingen" to both
- **THEN** the outcome names Weihnachtsoratorium as the project of the old link and Passion not

#### Scenario: Project of the old link after a changed first day
- **WHEN** neither Weihnachtsoratorium nor Passion has a gathering before 1 November, Weihnachtsoratorium has one on 1 November, and an organizer moves "Adventssingen" from 6 December to 20 October in the form and checks its join to both
- **THEN** the outcome names Passion as the project of the old link, the first by name of two projects that begin on 20 October

### Requirement: Names and confirmation in the outcome of a check
The outcome SHALL then hold the first and last names of every member who leaves the gathering, sorted by last name and then first name, and an opaque confirmation that stands for exactly this outcome.

#### Scenario: Names and confirmation
- **WHEN** an organizer checks the join of "Adventssingen" with its 27 invited members to Weihnachtsoratorium as in "Join with responses"
- **THEN** the answer holds the first and last names of the 9 members who leave the gathering, sorted by last name and then first name, and an opaque confirmation

### Requirement: Confirming the join
A save that joins a project for a gathering at which members stand SHALL carry the confirmation of a check. The save of the form and the join SHALL happen in one transaction.

#### Scenario: Member invited after the form opened
- **WHEN** an organizer opens the form of a gathering without invited members, another organizer invites a member, and the first organizer ticks a project and saves without a confirmation
- **THEN** the save answers with status 422 and the code `changed` at `projectIds` and stores nothing

#### Scenario: Unchanged outcome
- **WHEN** an organizer checked the join of "Adventssingen", changed its title in the form and saves with the confirmation while nothing else changed
- **THEN** "Adventssingen" has the new title and lies in the project in the same transaction

### Requirement: Confirmation checked under the locks of the save
The server SHALL compute the outcome again under the locks of the save and SHALL store the join only when the confirmation stands for that outcome and the members the save places at the gathering from the line-ups are exactly the members of the line-ups who come in that outcome. The old links SHALL lead to the project of the old link of that outcome. Otherwise it SHALL answer with status 422 and the code `changed` at `projectIds` and store nothing.

#### Scenario: Response changed after the check
- **WHEN** an organizer checked the join of "Adventssingen" and Clara then changes her response from No to Yes before the organizer saves
- **THEN** the save answers with status 422 and the code `changed` at `projectIds` and "Adventssingen" does not lie in the project

#### Scenario: Project of the old link without an asked member
- **WHEN** every invited member accepted "Adventssingen", an organizer checked its join to Weihnachtsoratorium and Passion, and another organizer then moves a gathering of Weihnachtsoratorium so that the project of the old link changes before the save
- **THEN** the save with the confirmation of the check lets "Adventssingen" lie in both projects, because no old link moves

#### Scenario: Member deactivated after the check
- **WHEN** an organizer checked the join of "Adventssingen" to Weihnachtsoratorium, whose line-up brings 7 active members, and another organizer then deactivates one of the 7 before the save
- **THEN** the save answers with status 422 and the code `changed` at `projectIds`, "Adventssingen" does not lie in Weihnachtsoratorium and nobody of the line-up stands at "Adventssingen"

#### Scenario: Member deactivated during the save
- **WHEN** an organizer saves the join of "Adventssingen" to Weihnachtsoratorium with the confirmation of a check, and a member of its line-up who comes is deactivated and committed after the save read the outcome but before it placed the line-up
- **THEN** the save answers with status 422 and the code `changed` at `projectIds`, "Adventssingen" does not lie in Weihnachtsoratorium and nobody of the line-up stands at "Adventssingen"

#### Scenario: Confirmation on a gathering without invited members
- **WHEN** nobody stands at "Adventssingen", the line-up of Weihnachtsoratorium holds 7 active members, and an organizer checks the join and saves the form with the confirmation of the check
- **THEN** "Adventssingen" lies in Weihnachtsoratorium and the 7 stand there without a response

#### Scenario: Old link after a changed first day
- **WHEN** an organizer moves "Adventssingen" from 6 December to 20 October and saves its join to Weihnachtsoratorium and Passion with the confirmation of a check of the form as in "Project of the old link after a changed first day", and Clara declined "Adventssingen" through her link
- **THEN** Clara's old link opens Passion

### Requirement: Old link to a gathering in a project
When a member becomes asked through a join, the link of the member to the gathering, if the invitation had an active one, SHALL become a link of the member to the project. It SHALL open the page of the member at `/project`, answer on every route of a link to a project as a link to the project does and answer with status 404 on every route of a link to a gathering. "End of an old link" says when it stops.

#### Scenario: Old link opens the project
- **WHEN** Clara declined "Adventssingen" through her link, "Adventssingen" joins Weihnachtsoratorium and Clara opens that link
- **THEN** the page of Clara in Weihnachtsoratorium opens at `/project` with the card of "Adventssingen" reading "Your response: No"

#### Scenario: Old link on the routes of a gathering
- **WHEN** a request to `GET /api/invitation`, `PUT /api/invitation/response` or `GET /api/invitation/calendar` carries the old secret of Clara's link to "Adventssingen" after the join
- **THEN** Adunata answers with status 404

#### Scenario: Secrets of members who stay
- **WHEN** "Adventssingen" joins Weihnachtsoratorium and Ben, who accepted, opens his link to "Adventssingen" and a request to `GET /api/project` carries his secret
- **THEN** the link opens the response page of "Adventssingen" and the request answers with status 404

### Requirement: Earlier links of a member who becomes asked through a join
A working link to the project that the member had before SHALL keep working. A revoked one SHALL stay revoked, and the old link then SHALL open nothing. A link that stopped working because the member left the line-up SHALL stay stopped. An invitation without an active link SHALL give the member no link.

#### Scenario: Earlier link to the project stays
- **WHEN** Clara was asked for Weihnachtsoratorium by a mail of the project, declined "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** both the link of the mail and the old link to "Adventssingen" open the page of Clara in Weihnachtsoratorium

#### Scenario: Revoked link to the gathering
- **WHEN** an organizer revoked Clara's link to "Adventssingen" before it joins Weihnachtsoratorium
- **THEN** that link still opens the page of an invalid link after the join

#### Scenario: Revoked link to the project before the join
- **WHEN** Clara is asked for Weihnachtsoratorium, her link to the project was revoked, she declined "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** her old link to "Adventssingen" opens the page of an invalid link and her link to the project stays revoked

#### Scenario: Former member of the line-up
- **WHEN** Clara was taken out of the line-up of Weihnachtsoratorium, so the link of her earlier mail of the project no longer works, she declined "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** her old link to "Adventssingen" opens the project and the link of her earlier mail still opens the page of an invalid link

### Requirement: End of an old link
A newer mail of the project, a revocation of the member's link to the project, the end of the project as "Expiry of a link to a project" describes and a member who is neither asked nor in the line-up SHALL stop the old link as they stop the link to the project.

#### Scenario: Newer mail of the project
- **WHEN** Clara became asked through the join of "Adventssingen", answered Yes to "Probe" through her old link, was taken out of the line-up of Weihnachtsoratorium and is then invited to Weihnachtsoratorium by mail
- **THEN** the old link to "Adventssingen" opens the page of an invalid link and the link of the mail opens the project

#### Scenario: Revoked link to the project
- **WHEN** Clara became asked through the join and her link to Weihnachtsoratorium is revoked
- **THEN** the old link to "Adventssingen" opens the page of an invalid link

#### Scenario: Project ended
- **WHEN** Clara became asked through the join and the last day of the last gathering of Weihnachtsoratorium has passed
- **THEN** the old link to "Adventssingen" opens the page of an invalid link

### Requirement: Old link with two projects
When a member becomes asked in two or more projects through one join, the old link SHALL open the project that begins earliest after the join, as "Span and order of projects" describes, and of projects that begin on the same day the first by name ignoring case. The member SHALL get no link to the other projects until a mail of such a project brings one.

#### Scenario: Earliest project
- **WHEN** Clara declined "Adventssingen" on 6 December, Weihnachtsoratorium has a gathering on 1 November, Passion has none before "Adventssingen", and "Adventssingen" joins both
- **THEN** Clara's old link opens Weihnachtsoratorium and Clara has no working link to Passion

#### Scenario: Same first day
- **WHEN** neither Weihnachtsoratorium nor Passion has a gathering before "Adventssingen" and "Adventssingen" joins both
- **THEN** Clara's old link opens Passion

### Requirement: Step "Check the change"
The step SHALL stand on the route of the form of the gathering in place of the title of the page and the form, and the form SHALL keep every value while the step is open.

#### Scenario: Step in place of the form
- **WHEN** an organizer ticks Weihnachtsoratorium for "Adventssingen" as in "Join with responses" and chooses "Save"
- **THEN** the step stands on the route of the form of the gathering in place of the title of the page and the form, and the form keeps every value while the step is open

### Requirement: Content of the step "Check the change"
From the top the step SHALL show the heading "Check the change", in German "Änderung prüfen", as the `h1` of the page with `tabIndex={-1}`, which receives the focus when the step opens.

#### Scenario: Step with 27 invited members
- **WHEN** an organizer ticks Weihnachtsoratorium for "Adventssingen" as in "Join with responses" and chooses "Save"
- **THEN** the heading "Check the change" has the focus and the step reads "Adventssingen joins Weihnachtsoratorium. For its 27 invited members this then holds:", the three paragraphs of the consequences, the 9 names, "This cannot be taken back. If you take the gathering out later, the 9 do not come back.", an empty region with `role="alert"`, "Save and add to the project" and "Back to the form"

### Requirement: Section of the step "Check the change"
Below the heading the step SHALL show a section with an edge named by the heading. The section SHALL hold the opening sentence, the paragraphs of "Texts of the consequences", the names of "Names in the step", the closing sentence, a region with `role="alert"`, and "Save and add to the project", in German "Speichern und ins Projekt hängen", as `primary` and "Back to the form", in German "Zurück zum Formular", as `outline`.

#### Scenario: Buttons of the section
- **WHEN** an organizer opens the step "Check the change"
- **THEN** the section named by the heading ends with a region with `role="alert"`, "Save and add to the project" with the variant `primary` and "Back to the form" with the variant `outline`

### Requirement: Opening and closing sentence of the step
The opening sentence SHALL read "{title} joins {name}. For its 27 invited members this then holds:", in German "{title} kommt ins Projekt {name}. Für die 27 Eingeladenen gilt dann:", and for one invited member "{title} joins {name}. For its one invited member this then holds:", in German "{title} kommt ins Projekt {name}. Für das eine eingeladene Mitglied gilt dann:".

#### Scenario: One invited member
- **WHEN** the gathering "Adventssingen" has one invited member who declined and an organizer opens the step for Weihnachtsoratorium
- **THEN** the step reads "Adventssingen joins Weihnachtsoratorium. For its one invited member this then holds:" and ends with "This cannot be taken back. If you take the gathering out later, the one member does not come back."

#### Scenario: Title of any grammatical gender
- **WHEN** the gathering "Generalprobe" has 27 invited members and an organizer opens the step for the project Passion
- **THEN** the step reads "Generalprobe joins Passion. For its 27 invited members this then holds:", in German "Generalprobe kommt ins Projekt Passion. Für die 27 Eingeladenen gilt dann:"

### Requirement: Closing sentence of the step
The closing sentence SHALL read "This cannot be taken back. If you take the gathering out later, the 9 do not come back.", in German "Das lässt sich nicht zurücknehmen. Hängst du das Treffen später aus, kommen die 9 nicht zurück.". Without a member who becomes asked it SHALL read only "This cannot be taken back.", in German "Das lässt sich nicht zurücknehmen."

#### Scenario: Nobody becomes asked
- **WHEN** every invited member of the gathering accepted and an organizer opens the step
- **THEN** the step shows no paragraph about asked members, no names and reads "This cannot be taken back." without a second sentence

### Requirement: Closing sentence of the step for one member
For one member who becomes asked the closing sentence SHALL read "This cannot be taken back. If you take the gathering out later, the one member does not come back.", in German "Das lässt sich nicht zurücknehmen. Hängst du das Treffen später aus, kommt das eine Mitglied nicht zurück.".

#### Scenario: One member becomes asked
- **WHEN** one invited member of the gathering becomes asked and an organizer opens the step
- **THEN** the step ends with "This cannot be taken back. If you take the gathering out later, the one member does not come back."

### Requirement: Texts of the consequences
Each consequence SHALL be a paragraph of its own, without a paragraph for a count of 0, with the part before the first verb in the weight 600.

#### Scenario: Nobody comes from the line-up
- **WHEN** every active member of the line-up of the ticked project stands at the gathering already and an organizer opens the step
- **THEN** the step shows no paragraph about members of the line-up who come to the gathering

### Requirement: Text of the members who enter the line-up
The members who enter the line-up SHALL read "18 take part in {name}, because they accepted or accepted tentatively.", in German "18 wirken im Projekt {name} mit, denn sie haben zugesagt oder vorläufig zugesagt.", for one "One member takes part in {name}, because they accepted or accepted tentatively.", in German "Ein Mitglied wirkt im Projekt {name} mit, denn es hat zugesagt oder vorläufig zugesagt."

#### Scenario: Plural texts
- **WHEN** the step shows the join of "Adventssingen" as in "Join with responses"
- **THEN** it reads "18 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.", the paragraph of the asked members and "7 members of the line-up of Weihnachtsoratorium come to Adventssingen.", with "18", "9" and "7 members of the line-up of Weihnachtsoratorium" in the weight 600

### Requirement: Text of the members of the line-up who come
The members of the line-up who come SHALL read, without a word about a notification, "7 members of the line-up of {name} come to {title}.", in German "7 Mitwirkende im Projekt {name} kommen zum Treffen {title} dazu.", for one "One member of the line-up of {name} comes to {title}.", in German "Einer der Mitwirkenden im Projekt {name} kommt zum Treffen {title} dazu."

#### Scenario: One of each
- **WHEN** one invited member accepted, one declined and the line-up brings one member
- **THEN** the step reads "One member takes part in Weihnachtsoratorium, because they accepted or accepted tentatively.", "One member no longer stands at Adventssingen and is asked in Weihnachtsoratorium. They declined. Their link to Adventssingen then leads to the project." and "One member of the line-up of Weihnachtsoratorium comes to Adventssingen."

#### Scenario: Member notified by an earlier mail of the project
- **WHEN** "Konzert" lies in Weihnachtsoratorium and Emil stands there through its line-up, a mail of Weihnachtsoratorium named "Konzert" to Mia while she was asked for it, Mia is in the line-up of Passion only, and an organizer ticks Passion in the form of "Konzert" and chooses "Save"
- **THEN** the step reads "One member of the line-up of Passion comes to Konzert.", in German "Einer der Mitwirkenden im Projekt Passion kommt zum Treffen Konzert dazu.", and after "Save and add to the project" Mia's invitation at "Konzert" is notified and has an active link

### Requirement: Paragraph of the members who become asked
The paragraph SHALL start with "9 no longer stand at {title} and are asked in {name}.", in German "9 stehen nicht mehr am Treffen {title} und sind im Projekt {name} angefragt.", for one "One member no longer stands at {title} and is asked in {name}.", in German "Ein Mitglied steht nicht mehr am Treffen {title} und ist im Projekt {name} angefragt.". The split SHALL follow.

#### Scenario: Declined and never answered
- **WHEN** of 9 members who become asked 4 declined and 5 never answered
- **THEN** the paragraph reads "9 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 4 of them declined, 5 never answered. Their link to Adventssingen then leads to the project."

### Requirement: Link sentence in the paragraph of the members who become asked
After the split the paragraph SHALL end with "Their link to {title} then leads to the project.", in German "Ihr Link zum Treffen {title} führt dann zum Projekt.", and for one member "Their link to {title} then leads to the project.", in German "Sein Link zum Treffen {title} führt dann zum Projekt.". With two or more joining projects only the paragraph under the project of the old link of the outcome SHALL end with it.

#### Scenario: Link sentence for one member in German
- **WHEN** one member becomes asked and a German-speaking organizer opens the step for the gathering "Adventssingen"
- **THEN** the paragraph ends with "Their link to Adventssingen then leads to the project.", in German "Sein Link zum Treffen Adventssingen führt dann zum Projekt."

#### Scenario: Link sentence with two projects
- **WHEN** Clara declined "Adventssingen", Weihnachtsoratorium has a gathering on 1 November, Passion has none before "Adventssingen" on 6 December, and an organizer ticks both and chooses "Save"
- **THEN** the paragraph of the asked members under "Weihnachtsoratorium" ends with "Their link to Adventssingen then leads to the project." and the paragraph under "Passion" ends with "They declined." without that sentence

### Requirement: Split of declined and never answered in the paragraph of asked members
The split SHALL read "4 of them declined, 5 never answered.", in German "4 davon haben abgesagt, 5 nie geantwortet.", with "One of them declined", in German "Einer davon hat abgesagt", and "one never answered", in German "einer nie geantwortet", for a count of one.

#### Scenario: One decline among several
- **WHEN** of 6 members who become asked one declined and 5 never answered
- **THEN** the split reads "One of them declined, 5 never answered."

### Requirement: Split when all declined or none answered in the paragraph of asked members
When all declined the split SHALL read "They declined.", in German "Sie haben abgesagt.", for one member "Es hat abgesagt.", and when none answered "They never answered.", in German "Sie haben nie geantwortet.", for one member "Es hat nie geantwortet."

#### Scenario: Only members who never answered
- **WHEN** the 3 members who become asked never answered
- **THEN** the paragraph reads "3 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. They never answered. Their link to Adventssingen then leads to the project."

### Requirement: Names in the step
Below the paragraph of the members who become asked the step SHALL name them as running text and not as a table, each with first and last name, separated by commas, sorted by last name and then first name.

#### Scenario: Names by last name
- **WHEN** Clara Zeller, Anton Berg and Hanna Adler become asked
- **THEN** the step reads "Hanna Adler, Anton Berg, Clara Zeller"

### Requirement: Saving without the step
When the check finds no member who enters a line-up, becomes asked or comes from a line-up, "Save" SHALL save with its confirmation without opening the step.

#### Scenario: Nothing changes for any member
- **WHEN** every member who stands at the gathering stands there through the line-up of Passion and every active member of the line-up of Weihnachtsoratorium stands there too, and an organizer ticks Weihnachtsoratorium and chooses "Save"
- **THEN** the gathering is saved in Weihnachtsoratorium without the step

### Requirement: Step with two projects
With two or more newly ticked projects the step SHALL show the opening sentence and the paragraphs of the consequences once per project, each block under the name of its project as `h3`, in the order of the field "Projects". The names of the members who leave the gathering SHALL stand once, after the last block, and the closing sentence SHALL count each of them once.

#### Scenario: Two projects
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion for "Adventssingen" and chooses "Save"
- **THEN** the step shows "Weihnachtsoratorium" and "Passion" as `h3`, each followed by its opening sentence and paragraphs, then the names once and then the closing sentence

### Requirement: Back to the form
"Back to the form" SHALL close the step, show the form with every value and move the focus to "Save".

#### Scenario: Back to the form
- **WHEN** an organizer changed the title, opened the step and chooses "Back to the form"
- **THEN** the form shows the changed title and the tick, and "Save" has the focus

### Requirement: Saving from the step
"Save and add to the project" SHALL save the gathering with every change of the form and the join in one transaction with the confirmation of the check. It SHALL then go where "Save" of the form goes and SHALL carry the notice "{title}, {span} saved.", as the catalog holds `gathering-saved`, which the page that opens, the page of the project, the gathering list or the overview of the gathering, shows as its notice. Both buttons SHALL be disabled while the save runs.

#### Scenario: Save from the step
- **WHEN** an organizer chooses "Save and add to the project" in the step of "Adventssingen" from 6 to 7 December 2027, whose form was opened from its overview
- **THEN** the overview of "Adventssingen" opens and shows the notice "Adventssingen, 6–7 December 2027 saved." with the span as the form writes it

#### Scenario: Save from the step of a form opened from the list
- **WHEN** an organizer opens the form of "Adventssingen" from its row in the gathering list and chooses "Save and add to the project" in the step
- **THEN** the gathering list opens and shows the notice that names "Adventssingen" as saved

### Requirement: Failed save from the step
A save that fails without an answer of the server or with an unexpected status SHALL show the text that "Text of a failed action" of `user-interface` gives, as an `Alert` of the kind error in the region with `role="alert"`, and the step SHALL stay open with every value.

#### Scenario: Failed save
- **WHEN** the server answers the save from the step with status 500
- **THEN** the region with `role="alert"` shows "This did not work. If it happens again, tell the operator the error {id}." as an `Alert` of the kind error and the step stays open with every value

### Requirement: Refused save from the step
A refusal with `changed` SHALL load the check again, show the new numbers and names in the open step and show "Something changed at {title} in the meantime. Check the change again.", in German "Am Treffen {title} hat sich inzwischen etwas geändert. Prüfe die Änderung noch einmal.", as an `Alert` of the kind error in that region. Every other refusal SHALL close the step and show the form as a refused "Save" shows it.

#### Scenario: Project deleted while the step was open
- **WHEN** Weihnachtsoratorium is deleted while the step is open and the organizer chooses "Save and add to the project"
- **THEN** the form returns with "The project Weihnachtsoratorium no longer exists. Its tick is removed. Save again." at the field "Projects", which has the focus

#### Scenario: Outcome changed while the step was open
- **WHEN** Clara changes her response from No to Yes while the step is open and the organizer chooses "Save and add to the project"
- **THEN** the step stays open, now reads "19 take part in Weihnachtsoratorium, because they accepted or accepted tentatively." and "8 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 3 of them declined, 5 never answered. Their link to Adventssingen then leads to the project.", no longer names Clara, and the region shows "Something changed at Adventssingen in the meantime. Check the change again."

### Requirement: Size of the step "Check the change"
The step SHALL hold at 320 px and at 390 px with text at 200 %. A name of a member or a project of 100 characters SHALL break and never be cut. The page SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the step names a member whose last name has 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Narrow screen
- **WHEN** the step for a project with a name of 100 characters without spaces is shown at 320 px
- **THEN** the whole name is visible and the page has no horizontal scrollbar

### Requirement: Arrival through the old link
When a member opens the old link to a gathering that became a link to a project, the client SHALL find out through the routes of a link to a project that the secret opens a project and SHALL then show the page at `/project` with the secret only in the fragment and in the header `Authorization`, replacing the entry of the history. The card of the gathering SHALL show a kept decline as the stored response, "Your response: No", in German "Deine Antwort: Nein".

#### Scenario: Arrival with a kept decline
- **WHEN** Clara declined "Adventssingen", it joined Weihnachtsoratorium and Clara opens `/invitation#<her old secret>`
- **THEN** the address becomes `/project#<her old secret>` and the card of "Adventssingen" reads "Your response: No"

#### Scenario: Arrival of a member who never answered
- **WHEN** Hanna never answered "Adventssingen", it joined Weihnachtsoratorium and Hanna opens her old link
- **THEN** the page of Hanna in Weihnachtsoratorium opens and the card of "Adventssingen" offers "Yes", "Maybe" and "No"

#### Scenario: Invalid link stays invalid
- **WHEN** someone opens `/invitation#<secret>` with a secret that matches neither an invitation nor a link to a project
- **THEN** the page of an invalid link of a gathering opens and the address stays `/invitation`

### Requirement: Failed arrival through the old link
When the request through the routes of a link to a project fails with another status than 200 or 404, the page SHALL show the error page of a page whose data does not load instead of the page of an invalid link.

#### Scenario: Project of the old link fails to load
- **WHEN** someone opens `/invitation#<secret>`, `GET /api/invitation` answers with status 404 and `GET /api/project` with status 500
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht", and not the page of an invalid link

#### Scenario: Failed refetch over an unknown link
- **WHEN** someone opens `/invitation#<secret>`, `GET /api/invitation` and `GET /api/project` answer with status 404 and a later refetch of `GET /api/project` fails
- **THEN** the page still shows "This link is not valid", in German "Dieser Link ist nicht gültig", and not the error page

#### Scenario: Shown gathering whose link stops working
- **WHEN** the response page shows a gathering, a later refetch of `GET /api/invitation` answers with status 404 and `GET /api/project` with status 500
- **THEN** the page shows "The page is not loading right now" and no longer the gathering and its form

### Requirement: Notice on arrival through the old link
As long as the gathering of the old link lies in the project, the page opened through the old link SHALL show "{title} now belongs to {name}.", in German "{title} gehört jetzt zum Projekt {name}.", in its region for notices, as a paragraph inside a block with an edge in the text colour, without an `Alert`, inside a live region. The page opened through any other link SHALL not show it.

#### Scenario: Notice with an edge
- **WHEN** Clara opens her old link to "Adventssingen" after it joined Weihnachtsoratorium
- **THEN** the region for notices reads "Adventssingen now belongs to Weihnachtsoratorium." as a paragraph inside a block with an edge and no `Alert`

#### Scenario: Link of the mail of the project
- **WHEN** Clara had a link to Weihnachtsoratorium from a mail of the project before the join and opens that link
- **THEN** the page shows no notice about "Adventssingen"

#### Scenario: Gathering left the project
- **WHEN** "Adventssingen" joined Weihnachtsoratorium, then left it again, and Clara opens her old link
- **THEN** the page of Clara in Weihnachtsoratorium opens without the notice

### Requirement: Recipients of the reminder of a project
The reminder of a project SHALL go to each active member of the line-up of the project who is notified at a gathering of the project, as "Member notified in a project" defines, and stands at one or more open gatherings of the project, as "Open gathering of a member in a project" defines. An inactive member of the line-up and an asked member SHALL never receive it.

#### Scenario: Who counts
- **WHEN** the line-up of a project with one upcoming gathering that takes responses holds Anna, who answered Yes, Ben, who has no response and is notified, Clara, who has no response, is notified and whose link to the project is revoked, Dora, who has no response and is inactive, Emil, who has no response and is taken out at the gathering, and Finn, who has no response and is not notified yet, and Mia is asked for the project
- **THEN** the reminder of the project goes to Ben and Clara only

### Requirement: Open gathering of a member in a project
An open gathering of a member SHALL be a gathering of the project that takes responses, as "Gatherings that take responses" defines, where the member has an invitation that is not taken out and has no response. A tentative response SHALL count as a response.

#### Scenario: Gatherings that take no responses
- **WHEN** a member of the line-up has no response at a cancelled gathering, at a begun gathering and at a gathering whose deadline passed, and at no other gathering of the project
- **THEN** the member receives no reminder of the project

#### Scenario: Notified at one of two gatherings
- **WHEN** Ben is notified at "Probe", where he answered, and stands at "Konzert", which takes responses, not notified yet and without a response
- **THEN** the reminder of the project goes to Ben and names only "Konzert"

### Requirement: One rule for the reminder of a project
A recipient SHALL count whether or not the invitation at an open gathering is notified, whether the link to the project is active, revoked or missing and whether a mail of the project ever reached the member. The button "Remind line-up", its dialog, the notice after sending, "Send reminder" and the mail SHALL all follow the rule of "Recipients of the reminder of a project".

#### Scenario: Same count everywhere
- **WHEN** a project has the recipients Ben, who never had a link to the project, and Clara, whose link is revoked, besides an inactive member, an asked member and a member who is notified at no gathering of the project, and an organizer sends the reminder from the dialog
- **THEN** the button reads "Remind line-up (2)", the dialog names Ben and Clara, the outbox holds two new mails, to Ben and Clara, and the notice reads "2 reminders sent."

### Requirement: Route that reminds the line-up of a project
`POST /api/projects/{id}/reminders` with the body `{}` SHALL queue one mail for every recipient of the reminder of the project in one transaction and answer 201 with `{"count": n}`, the number of queued mails. The mail SHALL be the reminder of the project, or the mail "Notify line-up" where "Reminder of a project while an earlier mail has not arrived" puts it in place of the reminder. The body MAY hold `memberIds`, and then the route SHALL remind only the recipients among those members.

#### Scenario: One member
- **WHEN** an organizer sends `POST /api/projects/{id}/reminders` with `{"memberIds":[<Ben>]}` and both Ben and Clara are recipients
- **THEN** Adunata answers with status 201 and `{"count":1}` and the outbox holds one new mail, to Ben

### Requirement: Reminder route with nobody to remind or without access
With nobody to remind `POST /api/projects/{id}/reminders` SHALL queue nothing and answer 201 with `{"count": 0}`. It SHALL answer 401 without an organizer session and 404 for an unknown project.

#### Scenario: Nobody to remind
- **WHEN** an organizer sends `POST /api/projects/{id}/reminders` with `{}` for a project whose line-up has answered every gathering that takes responses
- **THEN** Adunata answers with status 201 and `{"count":0}` and the outbox of mails holds no new mail

#### Scenario: Without a session
- **WHEN** the request comes without a valid organizer session
- **THEN** Adunata answers with status 401 and queues no mail

### Requirement: The reminder of a project replaces the link
Each reminder of a project SHALL store the hash of a new secret of the link of its member to the project in place of the old one, in the transaction that queues the mail. A member of the line-up without a link SHALL get one. The old link and every old link to a gathering that became a link of the member to the project SHALL stop working, and a revoked link SHALL be replaced by a working one.

#### Scenario: Old link stops working
- **WHEN** Clara holds a working link to the project and an organizer reminds the line-up
- **THEN** her old link opens the page of an invalid link and the link in the reminder opens the project

#### Scenario: Revoked link works again
- **WHEN** the link of Clara to the project was revoked and an organizer reminds the line-up
- **THEN** the link in the reminder opens the project and the section "Link to the project" of her page reads "link works, mail waiting" or "link works, mail sent"

### Requirement: The reminder of a project asks nobody
The reminder SHALL never make a member asked. It SHALL be no mail of the project in the sense of "Asking a member of a project", "Mail kind of a member invited to a project" and "Gatherings a mail of the project names", also where it is the first mail of the project to its member.

#### Scenario: Member added by hand
- **WHEN** Ben was added to the line-up by hand, was notified by the invitation mail of one gathering, never had a link to the project and an organizer reminds the line-up
- **THEN** Ben has a working link to the project, stays in the line-up and is not listed in the section "Asked"

### Requirement: Gatherings the reminder of a project names
The reminder SHALL name the open gatherings of its member and no other gathering, ordered by first day. "Reminder of a project while an earlier mail has not arrived" says when the member gets another mail in its place. Its calendar file SHALL hold one `VEVENT` per named gathering, as "Calendar file of the mail of a project" and "Time zones in the calendar file of the mail of a project" describe.

#### Scenario: Only open gatherings
- **WHEN** Ben stands at "Probe", without a response, at "Konzert", with the response Yes, and at "Stimmprobe", without a response but cancelled, and an organizer reminds the line-up
- **THEN** Ben's reminder names only "Probe" and its calendar file holds one `VEVENT` with the `UID` of "Probe"

### Requirement: Invitations notified by the reminder of a project
After the reminder of a project is queued each invitation of the member at a named gathering SHALL be notified, as a mail of the project notifies, so "not notified yet" disappears there.

#### Scenario: Notified afterwards
- **WHEN** Ben is notified at "Konzert", his invitation at "Probe" is not notified yet and an organizer reminds the line-up
- **THEN** the invitation at "Probe" is notified with an active personal link and the overview of "Probe" no longer shows "not notified yet" for Ben

### Requirement: Mail of the reminder of a project
The reminder SHALL go to its member in the language of the member. Its subject SHALL read "Your gatherings in {name}: {count} open", in German "Erinnerung: {name}, {count} Treffen offen", and with one named gathering "Your gatherings in {name}: one open", in German "Erinnerung: {name}, ein Treffen offen".

#### Scenario: Subjects
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 with one, two and three named gatherings to an English-speaking and to a German-speaking member
- **THEN** the subjects read "Your gatherings in Weihnachtsoratorium 2027: one open", "Your gatherings in Weihnachtsoratorium 2027: 2 open" and "Your gatherings in Weihnachtsoratorium 2027: 3 open", in German "Erinnerung: Weihnachtsoratorium 2027, ein Treffen offen", "Erinnerung: Weihnachtsoratorium 2027, 2 Treffen offen" and "Erinnerung: Weihnachtsoratorium 2027, 3 Treffen offen"

### Requirement: Content left out of the reminder of a project
The reminder SHALL hold no description of the project, no place and no day strip in its head. It SHALL say "Maybe" and "take part" and never "tentative". No part of it SHALL say that the member was asked before or that an answer is still missing.

#### Scenario: No description
- **WHEN** Adunata sends the reminder of a project with a description
- **THEN** neither part of the mail holds the description and the HTML part holds no day strip

### Requirement: Preheader of the reminder of a project
The preheader SHALL read "Tell us whether you come to {titles}.", in German "Sag uns zum Treffen {titles}, ob du kommst.", and with two named gatherings "Tell us whether you come to {titles}.", in German "Sag uns zu den Treffen {titles}, ob du kommst.". "Titles in the preheader of the reminder of a project" defines `{titles}`.

#### Scenario: Titles for one, two and three gatherings
- **WHEN** Adunata sends the reminder naming "Probenwochenende Frühjahr", then "Probenwochenende Frühjahr" and "Generalprobe", then those two and "Konzert", in this order
- **THEN** the hidden preheader reads "Tell us whether you come to Probenwochenende Frühjahr.", "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe." and "Tell us whether you come to Probenwochenende Frühjahr and 2 more gatherings.", in German "Sag uns zum Treffen Probenwochenende Frühjahr, ob du kommst.", "Sag uns zu den Treffen Probenwochenende Frühjahr und Generalprobe, ob du kommst." and "Sag uns zum Treffen Probenwochenende Frühjahr und zu 2 weiteren Treffen, ob du kommst.", and the plain text part holds none of them

### Requirement: Titles in the preheader of the reminder of a project
In the preheader of the reminder of a project `{titles}` SHALL name the title of one named gathering, the titles of two joined by "and", in German "und", and from three on the first title followed by "and {count} more gatherings", in German "und zu {count} weiteren Treffen", where `{count}` counts the other named gatherings.

#### Scenario: Three gatherings
- **WHEN** Adunata sends the reminder naming "Probenwochenende Frühjahr", "Generalprobe" and "Konzert", in this order
- **THEN** the hidden preheader names "Probenwochenende Frühjahr and 2 more gatherings", in German "Probenwochenende Frühjahr und zu 2 weiteren Treffen"

### Requirement: Head and request of the reminder of a project
Below the name of the project the reminder SHALL show in muted text the line "{count} open gatherings", in German "{count} offene Treffen", or with one gathering "one open gathering", in German "ein offenes Treffen", without a span. The request after the greeting `invitation-mail-greeting` SHALL read "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", in German "du wirkst im Projekt {name} mit. Sag uns zu den Treffen unten, ob du kommst.".

#### Scenario: Line below the name with one gathering
- **WHEN** Adunata sends the reminder naming one gathering to a German-speaking member
- **THEN** the line below the name of the project reads "one open gathering", in German "ein offenes Treffen"

### Requirement: HTML part of the reminder of a project
The HTML part SHALL show top down the hidden preheader, the frame with the name of the ensemble above the card, the name of the project as the only `h1`, the line below it, the greeting, the request, the sentence before the button and the button `invitation-mail-button` with the new link to the project, with spacing as in the mail of a project.

#### Scenario: Order of the HTML part with the name of the ensemble
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming two gatherings to the English-speaking member Mehmet on an instance with the name of the ensemble and without a contact mail address
- **THEN** the HTML part holds, in this order, the hidden preheader, the name of the ensemble, "Weihnachtsoratorium 2027" in the only `h1`, "2 open gatherings", "Hello Mehmet,", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "Answer with the button. A reply to this mail does not arrive." and the button "Answer now" with `/project#<secret>`

### Requirement: HTML part of the reminder of a project below the button
Below the button the HTML part SHALL show `invitation-mail-personal` in muted text, the rule, the rows of the named gatherings, the calendar sentence of a project in muted text and the footer, with rows and spacing as in the mail of a project.

#### Scenario: Order below the button
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming two gatherings
- **THEN** the button is followed, in this order, by the personal note, an `hr`, the two gatherings by first day with their titles in 18 px inside a `strong` and "The attached file adds the gatherings to your calendar. That does not answer the invitation yet."

### Requirement: Sentence before the button of the reminder of a project
The sentence before the button SHALL be `reminder-mail-reply-button`, with and without the name of the ensemble. When the operator set a contact mail address, the sentence SHALL instead be "Answer with the button.", in German "Antworte über den Button.".

#### Scenario: Without the name of the ensemble
- **WHEN** Adunata sends the reminder on an instance without the name of the ensemble and without a contact mail address
- **THEN** the sentence before the button reads "Answer with the button. A reply to this mail does not arrive."

#### Scenario: With a contact mail address
- **WHEN** Adunata sends the reminder on an instance with a contact mail address
- **THEN** the sentence before the button reads "Answer with the button.", in German "Antworte über den Button."

### Requirement: Plain text part of the reminder of a project
The plain text part SHALL follow the order of the HTML part without the preheader, with the full link in place of the button, a line `---` in place of the rule and the blocks of the gatherings of the mail of a project. The name of the ensemble SHALL start the part as `mail-delivery` requires for every mail.

#### Scenario: English plain text with one gathering
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming only "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027 to the English-speaking member Clara on an instance without the name of the ensemble and without a contact mail address
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "one open gathering", "", "Hello Clara,", "", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "", "Answer through the link. A reply to this mail does not arrive.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gathering to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: German plain text with the name of the ensemble
- **WHEN** Adunata sends the same reminder to a German-speaking member on an instance with the name of the ensemble and without a contact mail address
- **THEN** the plain text part starts with the name of the ensemble and an empty line, then holds "Weihnachtsoratorium 2027", "one open gathering", in German "ein offenes Treffen", the request in German and "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.", before the link

### Requirement: Sentence before the link of the reminder of a project
The sentence before the link in the plain text part SHALL be `reminder-mail-reply-link`, with and without the name of the ensemble. When the operator set a contact mail address, the sentence SHALL instead be "Answer through the link.", in German "Antworte über den Link.".

#### Scenario: Plain text with a contact mail address
- **WHEN** Adunata sends the reminder on an instance with a contact mail address
- **THEN** the line before the link reads "Answer through the link.", in German "Antworte über den Link."

### Requirement: Action "Remind line-up" in the section "Line-up"
While the project has a recipient of the reminder, the section "Line-up" SHALL offer "Remind line-up ({count})", in German "Mitwirkende erinnern ({count})", with the variant `outline`, where `{count}` counts the recipients and is part of the accessible name of the button. Without a recipient the button SHALL be missing.

#### Scenario: Button with its count
- **WHEN** an organizer opens the page of a project with 11 recipients of the reminder
- **THEN** the section "Line-up" shows a button whose accessible name is "Remind line-up (11)"

#### Scenario: No recipient
- **WHEN** every member of the line-up has answered every gathering that takes responses or is inactive
- **THEN** the section "Line-up" shows no button "Remind line-up"

### Requirement: Dialog "Remind the line-up?"
"Remind line-up" SHALL open a `Dialog` with a focus trap. The title SHALL read "Remind the line-up?", in German "Mitwirkende erinnern?". The buttons SHALL be `overview-remind-back` and `overview-remind-send`. When sending fails the dialog SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in its region with `role="alert"`.

#### Scenario: One recipient
- **WHEN** an organizer presses "Remind line-up (1)" with the recipient Ben Adler
- **THEN** the dialog shows "Remind the line-up?", "One member of the line-up receives a reminder by mail with a new link to the project. Their old link stops working then.", "Ben Adler", and "Back" holds the focus

#### Scenario: Failed send
- **WHEN** the server answers the reminder with status 500
- **THEN** the dialog stays open and shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`

### Requirement: Closing the dialog "Remind the line-up?" without a send
While no send runs the dialog "Remind the line-up?" SHALL close on Escape, on "Back" and on a click outside it, and such a close SHALL return the focus to the button "Remind line-up". On opening, the focus SHALL rest on "Back", so Enter sends nothing.

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and closes it with Escape, another time with "Back" and another time with a click outside it, without pressing "Send reminders"
- **THEN** each time the dialog closes, the focus returns to "Remind line-up" and no request reaches the server

### Requirement: Closing the dialog "Remind the line-up?" during the send
While the send runs, Escape, "Back" and a click outside the dialog SHALL leave it open, and "Back" SHALL be disabled like "Send reminders". The dialog SHALL close on its own only after a successful send, as "Notice after reminding the line-up" describes. After a failed send "Back", Escape and a click outside SHALL close it again. While the send is running the button "Remind line-up" SHALL stay `aria-disabled` and open no dialog.

#### Scenario: Closing during the send
- **WHEN** an organizer presses "Send reminders" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the notice appears and holds the focus

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Send reminders" and the server has not answered yet
- **THEN** "Back" and "Send reminders" are disabled, and a click on "Back" leaves the dialog open

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Send reminders" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Send reminders", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Back" then closes it and returns the focus to "Remind line-up"

#### Scenario: Button during the send
- **WHEN** the send runs
- **THEN** the button "Remind line-up" has `aria-disabled="true"`

### Requirement: Text and names of the dialog "Remind the line-up?"
The text SHALL read "{count} members of the line-up receive a reminder by mail with a new link to the project. Their old link stops working then.", in German "{count} Mitwirkende bekommen per Mail eine Erinnerung mit einem neuen Link zum Projekt. Ihr alter Link funktioniert dann nicht mehr.".

#### Scenario: Eleven recipients
- **WHEN** the dialog opens with 11 recipients
- **THEN** its text reads "11 members of the line-up receive a reminder by mail with a new link to the project. Their old link stops working then."

### Requirement: Text of the dialog "Remind the line-up?" for one recipient
With one recipient the text of the dialog "Remind the line-up?" SHALL read "One member of the line-up receives a reminder by mail with a new link to the project. Their old link stops working then.", in German "Ein Mitwirkender bekommt per Mail eine Erinnerung mit einem neuen Link zum Projekt. Sein alter Link funktioniert dann nicht mehr.".

#### Scenario: One recipient

- **WHEN** the dialog opens with one recipient
- **THEN** its text reads "One member of the line-up receives a reminder by mail with a new link to the project. Their old link stops working then."

### Requirement: Names in the dialog "Remind the line-up?"
Below its text the dialog SHALL name up to twelve recipients as text, joined by commas and "and", in German "und", and with more SHALL show them behind the button "Show names", in German "Namen zeigen".

#### Scenario: Twelve and thirteen recipients
- **WHEN** the dialog opens with 12 recipients, and another time with 13
- **THEN** with 12 the names stand as text joined by commas and "and", and with 13 the dialog shows the button "Show names", which reveals the 13 names

### Requirement: Notice after reminding the line-up
After sending, the dialog SHALL close and the page of the project SHALL show `reminders-sent`, such as "11 reminders sent.", in German "11 Erinnerungen gesendet.", as an `Alert` of the kind success with `data-arrival-focus` at the place of "Notice on the page of a project", which SHALL take the focus. After a successful send the dialog SHALL NOT return the focus to its button, so that the notice keeps it. The section "Line-up" SHALL then show the recipients as they are after sending.

#### Scenario: Notice takes the focus
- **WHEN** an organizer sends the reminder to 11 recipients
- **THEN** the dialog closes without returning the focus to its button, "11 reminders sent." stands below the head of the page and holds the focus, and the button still reads "Remind line-up (11)", because the 11 members still have no response

### Requirement: "Send reminder" for one member of the line-up
While an active member of the line-up is a recipient of the reminder of the project, the section "Link to the project" of the page of the member SHALL offer "Send reminder", in German "Erinnerung senden", with the variant `outline` before "Revoke link", also when the member never got a mail of the project. No sentence SHALL explain the button.

#### Scenario: Recipient of the reminder
- **WHEN** an organizer opens the page of an active member of the line-up who is a recipient of the reminder of the project
- **THEN** the section "Link to the project" shows "Send reminder" before "Revoke link" and no sentence that explains it

### Requirement: Members without "Send invitation" and "Send reminder"
For an asked member, an inactive member and a member who is a recipient of neither the notification nor the reminder of the project the section "Link to the project" SHALL show neither "Send invitation" nor "Send reminder".

#### Scenario: Inactive member
- **WHEN** an organizer opens the page of an inactive member of the line-up who has no response at a gathering that takes responses
- **THEN** the section "Link to the project" shows neither "Send invitation" nor "Send reminder"

#### Scenario: No open gathering
- **WHEN** an organizer opens the page of a notified member of the line-up who answered every gathering that takes responses
- **THEN** the section "Link to the project" shows neither "Send invitation" nor "Send reminder"

### Requirement: Sending the reminder to one member of the line-up
"Send reminder" SHALL send the reminder of the project to this member alone once the organizer has confirmed the question. When the server reminded the member, the question SHALL close and the page SHALL show the state of the new link and mail and the notice "Reminder sent to {name}.", in German "Erinnerung an {name} gesendet.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Reminder to one member
- **WHEN** an organizer confirms "Send reminder" on the page of Clara Grün, who is notified and has an open gathering
- **THEN** the outbox holds one reminder of the project to Clara, her old link opens the page of an invalid link and the page shows "Reminder sent to Clara Grün." with the focus

### Requirement: "Send reminder" that reminds nobody
When the server reminds nobody after "Send reminder", the question SHALL stay open and show "No reminder went out, because {name} is inactive, no longer in the line-up or has no open gathering left to answer.", in German "Es ging keine Erinnerung hinaus, weil {name} inaktiv ist, nicht mehr mitwirkt oder kein offenes Treffen mehr zu beantworten hat.", in its region with `role="alert"`.

#### Scenario: Member answered meanwhile
- **WHEN** Clara answered her last open gathering after the organizer opened her page, and the organizer confirms "Send reminder"
- **THEN** the outbox holds no new mail and the question shows "No reminder went out, because Clara Grün is inactive, no longer in the line-up or has no open gathering left to answer." in its region with `role="alert"`

### Requirement: Reading the member again after a mail to one member of the line-up
After a "Send invitation" or "Send reminder" that reaches nobody and after every failed one the section "Link to the project" SHALL read the member again behind the question, also when no answer arrives, apart from a status 404. The text of the failure SHALL stay in the question.

#### Scenario: Reminder fails
- **WHEN** the server answers "Send reminder" on the page of Clara Grün with status 500
- **THEN** the question stays open with "This did not work. If it happens again, tell the operator the error {id}." and the section reads Clara again

#### Scenario: Answer is lost
- **WHEN** the server sends the mail after "Send invitation" on the page of Clara Grün and its answer never arrives
- **THEN** the question stays open with "The server did not answer. Try again in a moment." and the section behind it shows the state of the new link and mail

### Requirement: Recipients in the reads of the line-up
Each member of `GET /api/projects/{id}/line-up` and the member of `GET /api/projects/{id}/line-up/{memberId}` SHALL carry `remindable`, which SHALL be true exactly when the member is a recipient of the reminder of the project at the moment of the read.

#### Scenario: Flag of the line-up
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up` for the project of the scenario "Who counts"
- **THEN** Ben and Clara carry `"remindable": true` and Anna, Dora, Emil and Finn carry `"remindable": false`

### Requirement: Back after deleting a project
After the deletion of a project the gathering list SHALL take the place of the form of the project in the history of the browser, so "Back" never opens the form of the deleted project. When "Back" reaches the page of the deleted project that stood before the form, the page for a missing record SHALL show, not the project from data loaded before.

#### Scenario: Back from the gathering list
- **WHEN** an organizer opens the gathering list, then the form of the project Weihnachtsoratorium directly, deletes the project and goes back in the browser from the gathering list that opens
- **THEN** the gathering list the organizer came from opens, no request `GET /api/projects/{id}` for the deleted project goes out after the deletion and no error page appears

#### Scenario: Back to the page of the deleted project
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium, then "Edit project", deletes the project and goes back in the browser from the gathering list that opens
- **THEN** the form of the project does not open and the page reads "Perhaps the project was deleted." with the link "To the gatherings"

### Requirement: Long name in the texts of deleting a project
The question before the deletion of a project SHALL wrap a name without spaces inside the dialog.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete project" on the form of a project whose name has 100 characters without spaces, shown at 390 px with text at 200 %
- **THEN** the title of the question shows the whole name and neither the page nor the dialog scrolls horizontally

### Requirement: Return to a form left during a wait
An answer that arrives while the form of a gathering is left SHALL still show in the form and in the step "Check the change". An organizer who comes back before the next page opened SHALL find a stored gathering named as saved and SHALL never store it twice. An answer that stores nothing SHALL leave the form usable without a saved line.

#### Scenario: Back after a save stored while away
- **WHEN** an organizer presses "Save" in the form of a new gathering, chooses "Gatherings" in the header while `POST /api/gatherings` has not answered yet, the server answers 201 and the organizer goes back before the list of gatherings opened
- **THEN** the form names the gathering as saved, its days are empty, "Save" is enabled and exactly one `POST /api/gatherings` went out

#### Scenario: Back after the step saved while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, the save answers 200 and the organizer goes back before the list of gatherings opened
- **THEN** the step is closed, the form names the gathering as saved and "Save" is enabled

#### Scenario: Back after the step failed while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, the save answers 500 and the organizer goes back before the list of gatherings opened
- **THEN** the step shows "This did not work. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled

#### Scenario: Back after the step opened while away
- **WHEN** an organizer ticks Weihnachtsoratorium in the form of a gathering with invited members and chooses "Save", chooses "Gatherings" in the header while the check of the join has not answered yet, the check answers with members who enter and the organizer goes back before the list of gatherings opened
- **THEN** the step "Check the change" is open, "Save and add to the project" is enabled and no `PUT /api/gatherings/{id}` went out

#### Scenario: Back after the step was refused as changed while away
- **WHEN** the server refuses the save from the step with `changed` while the organizer chose "Gatherings" in the header, and the organizer goes back before the list of gatherings opened
- **THEN** no further check of the join went out, the step is closed and "Save" of the form is enabled

#### Scenario: Back after the session ended while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, and the save answers 401 before the list of gatherings opened
- **THEN** the sign-in page opens, says that the last change is not saved, and the list of gatherings opens after the next sign-in

### Requirement: Failure after the save from the step "Check the change"
When the server took the save from the step "Check the change" with 200 and a later part of that save fails, the step SHALL close and the form SHALL show "Your change is saved, but the next page did not open. Reload the page.", in German "Deine Änderung ist gespeichert, aber die nächste Seite ging nicht auf. Lade die Seite neu.", in its alert region with every value and the focus on "Save".

#### Scenario: Failure after the server took the save
- **WHEN** an organizer chooses "Save and add to the project" in the step, the server answers the save with 200 and a step of the form after that answer throws, before the overview of the gathering opens
- **THEN** the step is closed, the form shows "Your change is saved, but the next page did not open. Reload the page." in its alert region and "Save" has the focus

### Requirement: One save from the step "Check the change"
After a save that the server took with 200 the step "Check the change" SHALL never open again with an enabled "Save and add to the project" for that save, and the form SHALL send exactly one `PUT /api/gatherings/{id}`.

#### Scenario: One request despite a later failure
- **WHEN** a save from the step fails as "Failure after the save from the step "Check the change"" describes
- **THEN** the step stays closed and the form sent exactly one `PUT /api/gatherings/{id}`

### Requirement: Focus after a failed save from the step "Check the change"
When a save from the step ends and the step stays open with an error in its region with `role="alert"`, the focus SHALL lie on "Save and add to the project" once it is enabled again, never on the body of the page.

#### Scenario: Focus after a failed save from the step
- **WHEN** the server answers the save from the step with status 500
- **THEN** the step stays open, its region with `role="alert"` shows "This did not work. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled and has the focus

### Requirement: State of the link in the reads of the line-up
The member of `GET /api/projects/{id}/line-up/{memberId}` SHALL carry the state of the link to the project as `link.state` with the value `active`, `revoked` or `expired`, and `link` SHALL be null for a member who never had a link. A link without a secret SHALL be `revoked`. A link with a secret SHALL be `expired` when it fails by "Expiry of a link to a project" at the moment of the read, and `active` otherwise.

#### Scenario: Link of a past project
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up/{memberId}` for an asked member with a link that was never revoked, the day after the last day of the last gathering of the project
- **THEN** the member carries `"state": "expired"` in `link` and the link opens the page of an invalid link

#### Scenario: Last day today
- **WHEN** the last day of the last gathering of the project is today
- **THEN** the member carries `"state": "active"` and the link opens the page of the project

#### Scenario: Cancelled last gathering
- **WHEN** the last gathering of the project by last day is cancelled and ends tomorrow, while every other gathering ended last week
- **THEN** the member carries `"state": "active"`

#### Scenario: Project without a gathering
- **WHEN** the project has no gathering and the member has a link that was never revoked
- **THEN** the member carries `"state": "active"`

#### Scenario: Revoked link of a past project
- **WHEN** the link of the member was revoked and the last gathering of the project ended yesterday
- **THEN** the member carries `"state": "revoked"`

### Requirement: Working link in the read of the line-up
Each member of `GET /api/projects/{id}/line-up` SHALL carry `linkActive`, which SHALL be true exactly when the state of the member's link is `active`.

#### Scenario: Flag of the line-up
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up` while Clara has a working link, Ben a revoked link, Dora no link, and the project has a gathering that ends next month
- **THEN** Clara carries `"linkActive": true` and Ben and Dora carry `"linkActive": false`

### Requirement: Ending links in the status line of the page "Set line-up"
While members whose link to the project is `active` are ticked for removal, the status line SHALL end with "{count} links to the project stop working", in German "{count} Links zum Projekt gelten nicht mehr", or "one link to the project stops working", in German "ein Link zum Projekt gilt nicht mehr". Without such a member the part SHALL be left out.

#### Scenario: Removals with links and acceptances
- **WHEN** an organizer clears the ticks of three members of the line-up who hold 4 acceptances at gatherings of the project that are neither cancelled nor ended, and two of them have a working link to the project
- **THEN** the status line reads "25 of 58 in the line-up, 3 are removed, 4 acceptances lapse, 2 links to the project stop working"

#### Scenario: One link
- **WHEN** an organizer clears the tick of one member of the line-up without acceptances whose link to the project works
- **THEN** the status line reads "25 of 58 in the line-up, one is removed, one link to the project stops working"

#### Scenario: Revoked link does not count
- **WHEN** an organizer clears the tick of one member of the line-up without acceptances whose link to the project was revoked
- **THEN** the status line reads "25 of 58 in the line-up, one is removed"

#### Scenario: Announcement
- **WHEN** an organizer clears the tick of one member of the line-up whose link works and waits 500 ms
- **THEN** the region with `role="status"` speaks the line ending with "one link to the project stops working"

### Requirement: Control characters in the name of a project
Adunata SHALL refuse a project whose name, after trimming, holds a control character, which is every character of the Unicode category Cc (U+0000 to U+001F, U+007F and U+0080 to U+009F). It SHALL answer with status 422 and the code `invalid` at the field `name` and store nothing. The codes `required` and `tooLong` SHALL take precedence. The form SHALL show "This value is not valid.", in German "Dieser Wert ist ungültig.", at the field.

#### Scenario: Line break inside the name
- **WHEN** an organizer saves the project "Weihnachts" followed by a line feed and "oratorium"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `name` and stores nothing

#### Scenario: NUL in the name
- **WHEN** an organizer saves a project whose name holds U+0000
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `name`

#### Scenario: Line break at the end is trimmed
- **WHEN** an organizer saves the project "Passion" followed by a line feed
- **THEN** Adunata stores the project with the name "Passion"

#### Scenario: Message at the field
- **WHEN** the server refuses the name of a project with the code `invalid`
- **THEN** the field "Name" has `aria-invalid="true"` and shows "This value is not valid.", in German "Dieser Wert ist ungültig."

### Requirement: Control characters in the description of a project
Adunata SHALL refuse a project whose description, after trimming, holds a control character other than line feed U+000A, carriage return U+000D and tab U+0009. It SHALL answer with status 422 and the code `invalid` at the field `description` and store nothing. The code `tooLong` SHALL take precedence. Stored descriptions SHALL stay as they are.

#### Scenario: Line breaks and tabs are kept
- **WHEN** an organizer saves a project whose description holds a carriage return, a line feed and a tab between words
- **THEN** Adunata stores the description with them

#### Scenario: Control character other than a line break
- **WHEN** an organizer saves a project whose description holds U+0007 between two words
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `description`

### Requirement: Expiry of the line-up of a project
Once the last day of the last gathering of a project, counting cancelled gatherings, lies further back than the retention period for whole responses, the retention SHALL delete the shortlist and the line-up of the project, its asked members with their stored declines, every link to the project and the record of every mail of the project. The project SHALL stay with its name, its description and its gatherings. A project without a gathering SHALL keep all of it. Adunata SHALL send no mail.

#### Scenario: Project past the period
- **WHEN** the operator configured the default periods, the last gathering of Weihnachtsoratorium ended 366 days ago, Clara is in its line-up, Mia is asked with a link to the project and the retention runs
- **THEN** the line-up of Weihnachtsoratorium and its asked members are empty, Mia's link to the project opens the page of an invalid link, the project keeps its name, its description and its gatherings and the outbox of mails holds no new mail

#### Scenario: Project with only a shortlist past the period
- **WHEN** the operator configured the default periods, the last gathering of Sommer ended 366 days ago, Sommer shortlists Ben, has no line-up, no asked member and no mail and the retention runs
- **THEN** the shortlist of Sommer is empty

#### Scenario: Shortlist within the period or without a gathering
- **WHEN** the operator configured the default periods, a project whose last gathering ended 365 days ago and a project without a gathering shortlist Ben and the retention runs
- **THEN** Ben stays on both shortlists

#### Scenario: Project within the period
- **WHEN** the operator configured the default periods, the last gathering of Weihnachtsoratorium ended 365 days ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Cancelled last gathering counts
- **WHEN** the operator configured the default periods, a gathering of Weihnachtsoratorium ended 400 days ago, its last gathering is cancelled and ended 300 days ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Project without a gathering
- **WHEN** the operator configured the default periods, the project Sommer was created two years ago, has no gathering or lost every gathering by deletion, holds Clara in its line-up and Mia as asked and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked with her link to the project

#### Scenario: New gathering before the period ends
- **WHEN** the operator configured the default periods, a gathering of Weihnachtsoratorium ended 400 days ago, an organizer added a gathering that ends next month and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Deleted gathering moves the last day back
- **WHEN** the operator configured the default periods, the gatherings of Weihnachtsoratorium ended 400 and 100 days ago, an organizer deletes the one that ended 100 days ago and the retention runs
- **THEN** the line-up of Weihnachtsoratorium and its asked members are empty

#### Scenario: Keep everything
- **WHEN** the operator set the period for whole responses to `never`, the last gathering of Weihnachtsoratorium ended two years ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked with her link to the project

#### Scenario: Page of a project after its line-up expired
- **WHEN** an organizer opens the page of Weihnachtsoratorium after the retention deleted its line-up and its asked members
- **THEN** the page shows the project with its gatherings, the section reads "Line-up (0)" and "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", the page has no trigger "Asked" and shows no error

### Requirement: Focus after a failed save of a project
After a save of the form of a project that fails and shows its text in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 for a field of the form SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer enters the name "Sommer" in the form of a new project, presses "Save" and the server answers `POST /api/projects` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Refusal without a field of the form
- **WHEN** an organizer presses "Save" in the form of a new project and the server answers with 422 and an empty list of errors
- **THEN** the alert region shows "This was not accepted. Note your entries and reload the page, because it then loses them." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new project with 422 for the field "Name"
- **THEN** the field "Name" has the focus

### Requirement: Size of the line-up in the lists of projects
Each project in `GET /api/projects` and in the projects of `GET /api/gatherings` SHALL carry `activeLineUpCount`, the number of active members in its line-up, next to the data of the project. The answers of `GET /api/projects/{id}`, of creating and of changing a project SHALL carry the data of the project without it.

#### Scenario: Project with a line-up in the list
- **WHEN** an organizer reads `GET /api/projects` while a project has two active members and one inactive member in its line-up
- **THEN** the entry of the project carries its name, its span and `activeLineUpCount` 2

#### Scenario: Single project
- **WHEN** an organizer reads the same project with `GET /api/projects/{id}`
- **THEN** the response holds no `activeLineUpCount`

#### Scenario: Preselection by a project
- **WHEN** an organizer opens the selection of members for a gathering while one project has a line-up and another has none
- **THEN** the preselection offers only the project with a line-up, with the number of its active members

### Requirement: Question before removing from the line-up
"Remove from the line-up", in German "Aus den Mitwirkenden nehmen", SHALL open the question "Remove {name} from the line-up?", in German "{name} aus den Mitwirkenden nehmen?", as "Question before a destructive action" of `user-interface` describes, with the sentences of consequence of the section "Line-up" as its description. The button on the page SHALL keep the variant `outline`.

#### Scenario: Question
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün, whose section reads "Clara Grün then stands at no upcoming gathering of the project. One acceptance lapses."
- **THEN** no request goes out and the question "Remove Clara Grün from the line-up?", in German "Clara Grün aus den Mitwirkenden nehmen?", shows those sentences and the buttons "Back", in German "Zurück", and "Remove from the line-up"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and Clara stays in the line-up

### Requirement: Member asked again behind the question
When the member is asked again while the question of "Remove from the line-up" is open, the question SHALL stay open. Once it closes, the page SHALL show the view of an asked member with the focus on the main heading.

#### Scenario: Back after the member is asked again
- **WHEN** another organizer takes Clara Grün out of the line-up and asks her again while the question is open, the page loads again and the organizer presses "Back"
- **THEN** no request goes out, the page shows "Stop asking" and the main heading has the focus

### Requirement: Question before "Stop asking"
"Stop asking", in German "Nicht mehr anfragen", SHALL open the question "Stop asking {name}?", in German "{name} nicht mehr anfragen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence that the page shows for the action as its description. The button on the page SHALL keep the variant `outline`.

#### Scenario: Question
- **WHEN** an organizer presses "Stop asking" on the page of Mia Zander
- **THEN** no request goes out and the question "Stop asking Mia Zander?", in German "Mia Zander nicht mehr anfragen?", shows "The link to the project stops working then.", in German "Der Link zum Projekt gilt danach nicht mehr.", and the buttons "Back", in German "Zurück", and "Stop asking"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and Mia stays asked

### Requirement: Question before deleting a project
The section's button "Delete project", in German "Projekt löschen", SHALL open the question "Delete {name}?", in German "{name} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the section as its description. The button SHALL keep the variant `outline`.

#### Scenario: Question
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium, which has no gathering
- **THEN** no request to delete goes out and the question "Delete Weihnachtsoratorium?", in German "Weihnachtsoratorium löschen?", shows "This also removes the shortlist, the line-up, the asked members and the links to the project." and the buttons "Back", in German "Zurück", and "Delete project"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out and the project stays

### Requirement: Outcome of a confirmed removal from the line-up
After the confirmation of the question, Adunata SHALL take the member out of the line-up and open the page of the project with "{name} was removed from the line-up.", in German "{name} ist aus den Mitwirkenden genommen.", as an `Alert` of the kind success with `data-arrival-focus`. When the member left the line-up meanwhile, the page of the project SHALL open without that alert.

#### Scenario: Confirm
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün and confirms the question
- **THEN** Clara is out of the line-up and the page of the project opens with the focus on "Clara Grün was removed from the line-up."

#### Scenario: Member left while the question is open
- **WHEN** another organizer takes Clara Grün out of the line-up while the question is open and the page of Clara loads again
- **THEN** no request to remove goes out and the page reads "Perhaps the member no longer takes part." in place of the page with the question

#### Scenario: Member left meanwhile
- **WHEN** another organizer takes Clara Grün out of the line-up while the question is open and the organizer confirms it
- **THEN** the page of the project opens without "Clara Grün was removed from the line-up."

### Requirement: Failed removal from the line-up
A failed removal SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay in the line-up.

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and Clara stays in the line-up

### Requirement: Outcome of a confirmed "Stop asking"
Once the question is confirmed, Adunata SHALL end the asked state of the member, make the link to the project invalid, delete the declines the member stored as an asked member of this project and send no mail. A mail of the project that still waits in the outbox SHALL go out and carry the link that no longer works. The page of the project SHALL open with "{name} is no longer asked.", in German "{name} ist nicht mehr angefragt.", as an `Alert` of the kind success with `data-arrival-focus`.

#### Scenario: Confirm
- **WHEN** an organizer presses "Stop asking" on the page of Mia Zander, who declined one gathering, and confirms the question
- **THEN** Mia is not asked, her link opens the page of an invalid link, her decline is gone, the outbox holds no new mail and the page of the project opens with the focus on "Mia Zander is no longer asked."

### Requirement: Invitation to a project names its members
`POST /api/projects/{id}/invitations` SHALL name at least one member in `memberIds`. Adunata SHALL refuse a request without `memberIds` or with an empty list with status 422 and the code `required` on the field `memberIds`, whichever project it addresses, and SHALL ask nobody and queue no mail. A request without a valid organizer session SHALL still get status 401.

#### Scenario: Request without members
- **WHEN** an organizer sends `POST /api/projects/{id}/invitations` with the body `{}` while Ben is asked and Mia is active and neither asked nor in the line-up
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, Mia is not asked, the link of Ben keeps working and the outbox of mails holds no new mail

#### Scenario: Request with an empty list
- **WHEN** an organizer sends `POST /api/projects/{id}/invitations` with the body `{"memberIds":[]}` while Mia is active and neither asked nor in the line-up
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"memberIds","code":"required"}]}`, Mia is not asked and the outbox of mails holds no new mail

### Requirement: Link to a project after a change of the mail address
A change of the mail address of a member SHALL stop every link of the member to a project whose mail was sent or failed, as a revocation does, and every old link to a gathering that opens a project. The member SHALL stay asked or in the line-up, and stored declines SHALL stay. A link to a project that has ended SHALL stop too, so a gathering that joins the project later does not bring it back.

#### Scenario: Member of the line-up
- **WHEN** a mail of a project reached the old address of Clara, who is in the line-up, and an organizer changes her address without sending new links
- **THEN** the link opens the page of an invalid link, Clara stays in the line-up with her responses and the section "Link to the project" of her page reads "link revoked" followed by the state of the newest mail

#### Scenario: Old link to a gathering
- **WHEN** Clara became asked through the join of "Adventssingen" and her address changes
- **THEN** her old link to "Adventssingen" opens the page of an invalid link

#### Scenario: Ended project that grows
- **WHEN** the project of a mailed link ended yesterday, the address of its member changes and a gathering of next month then joins the project
- **THEN** the link opens the page of an invalid link

### Requirement: Gathering that joins a project during a change of the mail address
When a gathering joins a project while the mail address of a member changes and the change can therefore not stop the old link of the member to that gathering, the change SHALL fail and store nothing.

#### Scenario: Gathering that joins a project during the change
- **WHEN** Clara has a mailed link to "Adventssingen", an organizer changes her address while "Adventssingen" joins a project and the join ends first
- **THEN** the change fails as an unexpected error and her address stays, and a second save stops her old link to "Adventssingen"

### Requirement: Link to a project that did not go to the old address
A change of the mail address SHALL keep a link to a project whose mail still waits, because that mail goes to the new address, unless a new link to the project replaces it. The kept link SHALL not count as a link that stops and SHALL by itself cause no new mail. Old links to gatherings SHALL stop also then. When a delivery of the mail is in progress, the change SHALL wait until that attempt ends and then decide.

#### Scenario: Mail of the project waits
- **WHEN** the first mail of a project to Mia still waits in the outbox and an organizer changes her address
- **THEN** the outbox holds that one mail with the new address and its link opens the project

### Requirement: New link to a project after a change of the mail address
When the organizer chose to send new links, Adunata SHALL send for each project with a link that stopped the mail with a new link that it can send today. An active asked member SHALL get the mail of "Invite again" and a member of the line-up who is a recipient of the reminder of the project SHALL get that reminder. The new mail SHALL replace a waiting mail of the project and its link. Where no mail of the project can go out, the link SHALL stop all the same.

#### Scenario: Asked member
- **WHEN** Mia is asked for a project with a gathering that takes responses and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds one mail "Invite again" to the new address, its link opens the project and the old link opens the page of an invalid link

#### Scenario: Member of the line-up with an open gathering
- **WHEN** the same change concerns Clara, who is in the line-up, is notified and has no response at a gathering that takes responses
- **THEN** the outbox holds one reminder of the project to the new address and its link opens the project

#### Scenario: Waiting mail from before "Stop asking"
- **WHEN** a mail of the project to Mia still waits, an organizer stopped asking her, "Adventssingen" with her mailed link then joined the project and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds one mail of the project to the new address, its link opens the project and her old link to "Adventssingen" opens the page of an invalid link

#### Scenario: Everything answered
- **WHEN** the same change concerns a notified member of the line-up who answered every gathering that takes responses
- **THEN** the link stops working and no mail of the project goes out

### Requirement: Notification after a change of the mail address
When the organizer chose to send new links, a member of the line-up who is a recipient of the notification of a project SHALL get the mail "Notify line-up" in place of the reminder. Whether the member is asked or a recipient of the notification or of the reminder before the first of these mails SHALL decide for every project.

#### Scenario: Member of the line-up who is not notified
- **WHEN** a mail of the project named only "Probe" to Clara, "Probe" was cancelled, Clara was then added to the line-up by hand and stands only at "Konzert", not notified yet, and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds exactly one mail of the project to the new address, the mail "Notify line-up" naming "Konzert", and its link opens the project

#### Scenario: Two projects that share a gathering
- **WHEN** Clara is in the line-ups of two projects, holds a mailed link to each, is notified in neither, both hold the gathering "Konzert" where she stands and whose last day to answer has passed, and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds one mail "Notify line-up" for each of the two projects to the new address, and both links open their project

### Requirement: Two groups on the page of a project
From a window of 108rem the page of a project SHALL show the section "Gatherings" at the left and the sections "Shortlisted", "Line-up" and "Asked" below each other at the right, 2rem apart, as "Pages with two groups" of `user-interface` describes. Notice and description SHALL stay above both groups. The right group SHALL reach beyond the frame of the organizer area, and the heading row and the footer SHALL end at its right edge.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the page of a project at 1728 px and at 1727 px, in a browser whose scroll bar takes no room
- **THEN** at 1728 px "Shortlisted" stands right of "Gatherings" with its heading at the same height
- **AND** at 1727 px "Shortlisted" stands below "Gatherings" and the footer is 62rem wide

#### Scenario: Place on a wide screen
- **WHEN** an organizer opens the page of a project at 1920 px and at 2560 px, in the same browser
- **THEN** the content reaches from 592 px to 1808 px and from 912 px to 2128 px, and the right edges of "Edit project", in German "Projekt bearbeiten", of the right group and of the footer are the same, each within 1 px
- **AND** the page does not scroll sideways

#### Scenario: Forms of the lists
- **WHEN** an organizer opens the page of a project with an upcoming gathering and a line-up of 41 members in two sections at 1728 px
- **THEN** the counts of the gathering stand in a column at the right of its row, and the two groups of the line-up stand side by side without a fold

#### Scenario: Project without content
- **WHEN** an organizer opens the page of a project without a gathering, a shortlist and a line-up at 1920 px
- **THEN** the text about no gatherings stands at the left and the sections "Shortlisted" and "Line-up" with their texts and their actions at the right

### Requirement: Gatherings of a project stay in view
While the page of a project shows two groups, the left group SHALL stay in view 1rem below the top of the window while the page scrolls, as long as it fits the window with 1rem above and below. A higher group SHALL scroll with the page. When opening a fold makes the group too high, the pressed fold SHALL keep its place in the window. Below each other, no group SHALL stay in view.

#### Scenario: Group that fits
- **WHEN** an organizer scrolls the page of a project with one gathering and a line-up much higher than the window by 600 px, at 1920 by 1080 px
- **THEN** the left group stands 16 px below the top of the window, within 1 px

#### Scenario: Group that is too high
- **WHEN** the same page is open at 1920 px in a window lower than the left group and 2rem, and the organizer scrolls to its end
- **THEN** the left group has scrolled out of view with the page

#### Scenario: Window grows
- **WHEN** that window then grows to a height of 1080 px while the page is scrolled
- **THEN** the left group stays in view again without a reload

#### Scenario: Fold makes the group too high
- **WHEN** an organizer has scrolled the page of a project with 30 past or cancelled gatherings and a line-up much higher than the window by 600 px, at 1920 by 1080 px, and opens "Past and cancelled (30)", in German "Vergangen und abgesagt (30)"
- **THEN** the pressed fold stands at the same place in the window as before, within 1 px, and the gatherings it opened follow below it
- **AND** the group scrolls with the page from then on

#### Scenario: Fold beside a short line-up
- **WHEN** the left group is higher than the right one and fits the window, the organizer has scrolled its top edge out of the window and opens "Past and cancelled (30)"
- **THEN** the pressed fold stands at the same place in the window as before, within 1 px

#### Scenario: Group grows without a press
- **WHEN** the left group becomes too high while the organizer reads the line-up, without a press in the group, and the focus is still on a control in it
- **THEN** the page does not scroll

#### Scenario: Groups below each other
- **WHEN** an organizer scrolls the same page by 1000 px at 1280 px
- **THEN** the section "Gatherings" scrolls out of view

### Requirement: Page of one member in two groups
From a window of 74rem the page of one member in a project SHALL show the section "Gatherings" at the left and the sections "Link to the project" and "Line-up" below each other at the right, as "Pages with two groups" of `user-interface` describes. The same SHALL hold for an asked member with the declines at the left. The notice after an action SHALL stay above both groups.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the page of a member of the line-up and the page of an asked member at 1184 px and at 1183 px, in a browser whose scroll bar takes no room
- **THEN** at 1184 px "Link to the project" stands right of "Gatherings" with its top edge at the same height, and "Line-up" stands 1rem below it
- **AND** at 1183 px the three sections stand below each other and use the whole frame

#### Scenario: Notice after an action
- **WHEN** an organizer presses "Revoke link", in German "Link widerrufen", at 1280 px
- **THEN** the notice stands below the heading row and above both groups, and it is no wider than the reading width

### Requirement: Check of the form of a project in the client
The form of a project SHALL refuse, before it sends anything, an empty name, a name of more than 100 characters and a description of more than 2000 characters. Each refusal SHALL show the message that "Errors in the form of a project" and "Error for a description that is too long" name for it.

#### Scenario: Empty name
- **WHEN** an organizer saves a new project with a name of three spaces
- **THEN** Adunata sends no request and the field "Name" shows "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: Description that is too long
- **WHEN** an organizer saves a project with a description of 2010 characters
- **THEN** Adunata sends no request and the field of the description shows "The description has 2010 characters. At most 2,000 are allowed.", in German "Die Beschreibung hat 2010 Zeichen. Erlaubt sind höchstens 2000."

#### Scenario: Count follows the description
- **WHEN** the field of the description shows the message for 2010 characters and the organizer deletes 5 characters
- **THEN** the field shows "The description has 2005 characters. At most 2,000 are allowed.", in German "Die Beschreibung hat 2005 Zeichen. Erlaubt sind höchstens 2000."

### Requirement: Check for control characters in the form of a project
The form of a project SHALL refuse, before it sends anything, a control character in the name or the description and show "This value is not valid.", in German "Dieser Wert ist ungültig.", at the field. In the description a line break and a tab SHALL stay allowed.

#### Scenario: Control character in the name
- **WHEN** an organizer saves a project whose name holds a tab between two words
- **THEN** Adunata sends no request and the field "Name" shows "This value is not valid.", in German "Dieser Wert ist ungültig."

#### Scenario: Description of several lines
- **WHEN** an organizer saves a project with a description of two lines
- **THEN** the form sends the request

### Requirement: Times of a gathering on the pages of a project
The card of a gathering on the page of a project for members SHALL show the times of a gathering with times in the compact form of `user-interface` directly below its day strip. Every line of a page of a project that names a gathering by its span of days SHALL name a gathering with times in the short form in place of that span. The first and the last day of the project itself SHALL stay days. Cards and lines SHALL show the mark of days that are not fixed yet, as `user-interface` says.

#### Scenario: Card of a gathering
- **WHEN** a member opens the link to a project with a gathering from Friday 18:00 to Sunday 15:00
- **THEN** the card of the gathering shows "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00", below its day strip

#### Scenario: Line with a gathering
- **WHEN** a member opens the past gatherings on the page of a project that holds a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** its line names "Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00"

#### Scenario: Span of the project
- **WHEN** that gathering is the only one of the project
- **THEN** the head of the project names 12 to 14 March 2027 and no time

#### Scenario: Gathering without times
- **WHEN** a project holds a gathering without times whose days are not marked
- **THEN** every line and card names its days as before

#### Scenario: Card with marked days
- **WHEN** a member opens the link to a project with a gathering from 12 to 14 March 2027 without times and with marked days
- **THEN** its card shows "Probably March 12 to 14", in German "Voraussichtlich 12. bis 14. März", below its day strip

#### Scenario: Declined gathering of an asked member
- **WHEN** an organizer opens the page of an asked member who declined that gathering
- **THEN** the row of the gathering names its days with "Probably" before them

### Requirement: Times of a gathering in the mails of a project
A mail of a project that names a gathering with its full date SHALL name a gathering with times in the full form of `user-interface`. The span of the project in the mail SHALL stay days.

#### Scenario: Entry of a gathering
- **WHEN** a member reads the mail of a project with a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00 in German
- **THEN** the entry of the gathering reads "Friday, March 12, 18:00 to Sunday, March 14, 2027, 15:00", in German "Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 15:00"

#### Scenario: Gathering without times
- **WHEN** the project holds a gathering without times
- **THEN** its entry names the full date as before

### Requirement: Fold of a group across tabs
When an organizer opens or folds a group of the line-up in one tab and the browser stores it, that group in every other open tab of the same browser SHALL follow without a reload while its line-up folds.

#### Scenario: Group opened in another tab
- **WHEN** two tabs show the folded groups of a line-up with 24 members in a narrow container and an organizer opens the group "Alto" in one of them
- **THEN** "Alto" stands open in the other tab too and every other group stays folded

### Requirement: Link and asked state of a member taken out of the line-up
In the same transaction the member SHALL stop being asked and the link of the member to the project SHALL stop working, so adding the member again later does not make the old link work.

#### Scenario: Link stops working on the page of the member
- **WHEN** Clara joined the line-up through her link to the project and an organizer takes her out on her page
- **THEN** her link opens the page of an invalid link and the outbox of mails holds no new mail

#### Scenario: Link stops working through "Set line-up"
- **WHEN** Clara joined the line-up through her link, an organizer takes her out through "Set line-up" and later adds her again by hand
- **THEN** her old link opens the page of an invalid link and Clara is not asked

### Requirement: Page behind a link to a project without a gathering
Without a gathering the page behind a link to a project SHALL show below its first section, in place of the cards, the muted sentence "No upcoming gatherings.", in German "Keine kommenden Treffen."

#### Scenario: Project without a gathering
- **WHEN** a member opens the link to a project without a gathering
- **THEN** the page shows its first section and below it "No upcoming gatherings.", and no card

#### Scenario: Only past gatherings
- **WHEN** a member opens the link to a project whose gatherings have all ended
- **THEN** the page shows the folded past gatherings and no "No upcoming gatherings."

### Requirement: Member notified in a project
A member SHALL count as notified in a project while the invitation of the member at one or more gatherings of the project is notified. A cancelled gathering, an ended gathering and a gathering where the member is taken out SHALL count too, because the member got a mail about them.

#### Scenario: Notified only at an ended gathering
- **WHEN** Ben is notified at the ended gathering "Probe" and not notified yet at the upcoming gathering "Konzert" of the same project
- **THEN** Ben counts as notified in the project, so he is no recipient of its notification and is a recipient of its reminder while "Konzert" takes responses and he has no response there

#### Scenario: Notified only where taken off
- **WHEN** Ben was notified at "Probe", an organizer took him off "Probe" and he stands at "Konzert", not notified yet
- **THEN** Ben counts as notified in the project

#### Scenario: Gathering of another project
- **WHEN** Ben is notified only at a gathering that lies in Passion and not in Weihnachtsoratorium, and he is in the line-up of both
- **THEN** Ben does not count as notified in Weihnachtsoratorium

#### Scenario: Gathering shared with another project
- **WHEN** Ben is in the line-ups of Passion and Weihnachtsoratorium, "Probe" lies in both, and the notification of Passion notified him at "Probe"
- **THEN** Ben counts as notified in Weihnachtsoratorium too, and a gathering that lies only in Weihnachtsoratorium still reads "not notified yet" for him

### Requirement: Recipients of the notification of a project
The notification of a project SHALL go to each active member of its line-up who is not notified in the project and who stands, not taken out, at one or more gatherings of the project that are neither cancelled nor ended. A begun gathering, a gathering with a passed deadline and a gathering with a response that an organizer saved SHALL count. An inactive member and an asked member SHALL never receive it.

#### Scenario: Who is notified
- **WHEN** the line-up of a project with one upcoming gathering holds Ben, who is not notified yet, Clara, who is notified, Dora, who is not notified yet and inactive, and Emil, who is not notified yet and taken out at the gathering, and Mia is asked for the project
- **THEN** the notification of the project goes to Ben only

#### Scenario: Gathering that takes no responses
- **WHEN** Ben is not notified in the project and stands only at a begun gathering, and Finn is not notified in the project and stands only at a cancelled gathering
- **THEN** the notification goes to Ben and not to Finn

#### Scenario: Response saved by an organizer
- **WHEN** an organizer saved an acceptance for Ben at the only gathering of the project before any mail went to him
- **THEN** Ben is a recipient of the notification

### Requirement: Notification or reminder of a project
No member SHALL be a recipient of both the notification and the reminder of a project at the same time. The button "Notify line-up", its dialog, its notice, "Send invitation" on the page of a member and the route that notifies the line-up SHALL all follow "Recipients of the notification of a project". The mail "Notify line-up" SHALL go to these recipients and to the recipients of the reminder for whom "Reminder of a project while an earlier mail has not arrived" puts it in place of the reminder.

#### Scenario: Line-up with both kinds
- **WHEN** a project has one upcoming gathering that takes responses, 3 members of the line-up who are not notified yet and 2 notified members without a response
- **THEN** the section "Line-up" offers "Notify line-up (3)" and "Remind line-up (2)", and the two dialogs name different members

#### Scenario: Notified members become recipients of the reminder
- **WHEN** an organizer sends the notification to these 3 members
- **THEN** "Notify line-up" is missing and the button of the reminder reads "Remind line-up (5)"

### Requirement: Route that notifies the line-up of a project
`POST /api/projects/{id}/notifications` with the body `{}` SHALL queue the mail "Notify line-up" for every recipient of the notification in one transaction and answer 201 with `{"count": n}`, the number of queued mails. The body MAY hold `memberIds`, and then the route SHALL notify only the recipients among those members. Without a recipient it SHALL queue nothing and answer 201 with `{"count": 0}`.

#### Scenario: One mail for the whole project
- **WHEN** Ben and Clara are not notified yet at the 6 upcoming gatherings of a project and an organizer sends `POST /api/projects/{id}/notifications` with `{}`
- **THEN** Adunata answers with status 201 and `{"count":2}` and the outbox holds two new mails, one to Ben and one to Clara, each naming the 6 gatherings

#### Scenario: Second send
- **WHEN** the organizer sends the same request again
- **THEN** Adunata answers with status 201 and `{"count":0}` and queues no mail

#### Scenario: Chosen members
- **WHEN** Ben and Clara are recipients, Anna is notified, and an organizer sends the request with `{"memberIds":[<Ben>, <Anna>]}`
- **THEN** Adunata answers with status 201 and `{"count":1}` and the outbox holds one new mail, to Ben

### Requirement: Refusals of the route that notifies the line-up of a project
`POST /api/projects/{id}/notifications` SHALL answer 401 without an organizer session and 404 for an unknown project, and SHALL then queue no mail and change no link.

#### Scenario: Without a session
- **WHEN** the request comes without a valid organizer session
- **THEN** Adunata answers with status 401, queues no mail and every link to the project works as before

#### Scenario: Unknown project
- **WHEN** an organizer sends the request for an id that no project has
- **THEN** Adunata answers with status 404

### Requirement: State after the notification of a project
The mail "Notify line-up" SHALL be a mail of the project, so it replaces the link of its member to the project, creates a missing one and notifies its member at each gathering it names. It SHALL never make its member asked and SHALL leave the line-up and every response as they are.

#### Scenario: Member added by hand
- **WHEN** Ben was added to the line-up by hand, stands at "Probe" and "Konzert", not notified yet, and an organizer notifies the line-up of the project
- **THEN** Ben is notified at both with an active personal link, the link in the mail opens the project, Ben stays in the line-up and the section "Asked" does not list him

#### Scenario: Earlier link to the project
- **WHEN** Clara holds a working link to the project, is not notified in the project and an organizer notifies the line-up
- **THEN** her old link opens the page of an invalid link and the link in the new mail opens the project

#### Scenario: Gathering that joins the project later
- **WHEN** "Generalprobe" joins the project after the mail to Ben
- **THEN** Ben stands at "Generalprobe", not notified yet, is no recipient of the notification of the project and the page of "Generalprobe" offers "Notify line-up (1)"

### Requirement: Gatherings the mail "Notify line-up" names
The mail "Notify line-up" SHALL name the gatherings that "Gatherings a mail of the project names" gives, each gathering of the project that has neither ended nor been cancelled and where the member is not taken out, by first day. When it takes the place of a reminder, it SHALL name only the gatherings that "Reminder of a project while an earlier mail has not arrived" gives. Its calendar file SHALL hold one `VEVENT` per gathering, as "Calendar file of the mail of a project" describes.

#### Scenario: Gatherings of the mail
- **WHEN** a project has an ended, a cancelled, a begun and two upcoming gatherings, Ben is taken out at one of the upcoming ones, and an organizer notifies the line-up
- **THEN** the mail to Ben names the begun gathering and the other upcoming one, its calendar file `gathering.ics` holds these two as `VEVENT`, and Ben stays not notified at the gathering where he is taken out

### Requirement: Subject and head of the mail "Notify line-up"
The mail "Notify line-up" SHALL go to its member in the language of the member, with the subject of "Mail of a project" and the line of the span of "Head of the HTML part of the mail of a project" below the name of the project.

#### Scenario: Subjects
- **WHEN** Adunata sends the mail "Notify line-up" of Weihnachtsoratorium 2027 with one and with two named gatherings
- **THEN** the subjects read "Invitation: Weihnachtsoratorium 2027, one gathering" and "Invitation: Weihnachtsoratorium 2027, 2 gatherings", in German "Einladung: Weihnachtsoratorium 2027, ein Treffen" and "Einladung: Weihnachtsoratorium 2027, 2 Treffen"

### Requirement: Preheader and request of the mail "Notify line-up"
While one or more gatherings that the mail names have not begun, the preheader SHALL be the one of "Preheader of the reminder of a project". The request SHALL then read "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", in German "du wirkst im Projekt {name} mit. Sag uns zu den Treffen unten, ob du kommst.".

#### Scenario: Preheader with two gatherings
- **WHEN** Adunata sends the mail "Notify line-up" naming "Probenwochenende Frühjahr" and "Generalprobe"
- **THEN** the hidden preheader reads "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe.", in German "Sag uns zu den Treffen Probenwochenende Frühjahr und Generalprobe, ob du kommst.", and the plain text part does not hold it

### Requirement: Content left out of the mail "Notify line-up"
The mail "Notify line-up" SHALL hold no sentence about joining and no description of the project. No part of it SHALL ask whether the member takes part, and none SHALL say that the member was asked, that the mail is a reminder or that an answer is missing.

#### Scenario: No question and no reminder
- **WHEN** Adunata sends the mail "Notify line-up" in English and in German
- **THEN** neither part holds "Will you take part?", "whether you take part", "you join the line-up", "once more", "Reminder" or "no answer", in German "Wirkst du mit?", "ob du im Projekt", "wirkst du mit.", "noch einmal", "Erinnerung" or "keine Antwort"

### Requirement: Parts of the mail "Notify line-up"
Both parts of the mail "Notify line-up" SHALL follow the order of the mail of a project. While one or more gatherings that the mail names have not begun, in place of the sentence about joining the HTML part SHALL hold the sentence of "Sentence before the button of the reminder of a project" and the plain text part the one of "Sentence before the link of the reminder of a project".

#### Scenario: English plain text with two gatherings
- **WHEN** Adunata sends the mail "Notify line-up" of Weihnachtsoratorium 2027 to the English-speaking member Mehmet on an instance without the name of the ensemble and without a contact mail address, naming "Probenwochenende Frühjahr" in Kloster Drübeck from Friday, March 12 to Sunday, March 14, 2027 with the last day to answer February 25, 2027 and "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "March 12 – December 17, 2027, 2 gatherings", "", "Hello Mehmet,", "", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "", "Answer through the link. A reply to this mail does not arrive.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027", "Answers until the end of February 25, 2027", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: Order of the HTML part
- **WHEN** Adunata sends the same mail on an instance with the name of the ensemble
- **THEN** the HTML part holds, in this order, the hidden preheader, the name of the project in the only `h1`, the line of the span, the greeting, the request, "Answer with the button. A reply to this mail does not arrive.", the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the two gatherings by first day and the sentence about the calendar file

### Requirement: Action "Notify line-up" in the section "Line-up"
While the project has a recipient of the notification, the section "Line-up" SHALL offer "Notify line-up ({count})", in German "Mitwirkende benachrichtigen ({count})", with the variant `outline`, where `{count}` counts the recipients and is part of the accessible name. Without a recipient the button SHALL be missing. It SHALL never be disabled for want of a gathering that takes responses.

#### Scenario: Button with its count
- **WHEN** an organizer opens the page of a project with 11 recipients of the notification
- **THEN** the section "Line-up" shows a button whose accessible name is "Notify line-up (11)", in German "Mitwirkende benachrichtigen (11)"

#### Scenario: One recipient
- **WHEN** the project has one recipient of the notification
- **THEN** the button reads "Notify line-up (1)"

#### Scenario: No recipient
- **WHEN** every active member of the line-up is notified in the project
- **THEN** the section shows no button "Notify line-up"

#### Scenario: No gathering that takes responses
- **WHEN** the only gathering of the project has begun and one active member stands there, not notified yet
- **THEN** "Notify line-up (1)" is enabled and opens its dialog

### Requirement: Dialog of "Notify line-up" on the page of a project
"Notify line-up" SHALL open a `Dialog` titled "Notify the line-up?", in German "Mitwirkende benachrichtigen?", with "{count} members of the line-up each receive one invitation to the whole project {name} by mail.", in German "{count} Mitwirkende bekommen per Mail je eine Einladung zum ganzen Projekt {name}.". It SHALL show the names as "Names in the dialog "Remind the line-up?"" describes and offer "Back", in German "Zurück", and "Notify", in German "Benachrichtigen".

#### Scenario: Two recipients
- **WHEN** an organizer presses "Notify line-up (2)" on the page of Weihnachtsoratorium with the recipients Ben Adler and Clara Grün
- **THEN** the dialog shows "Notify the line-up?", "2 members of the line-up each receive one invitation to the whole project Weihnachtsoratorium by mail.", "Ben Adler and Clara Grün", "Back" and "Notify", and no mail is queued

#### Scenario: One recipient
- **WHEN** the dialog opens with one recipient
- **THEN** its text reads "One member of the line-up receives one invitation to the whole project Weihnachtsoratorium by mail.", in German "Einer der Mitwirkenden bekommt per Mail eine Einladung zum ganzen Projekt Weihnachtsoratorium."

#### Scenario: Long name of the project
- **WHEN** the project has a name of 100 characters without spaces and the dialog opens at 320 px
- **THEN** the whole name is visible and the dialog scrolls only vertically

### Requirement: Focus and closing of the dialog of "Notify line-up" on the page of a project
The dialog SHALL place the focus and close as the dialog "Remind the line-up?" does, before, during and after a failed send, with "Notify" in place of "Send reminders" and "Notify line-up" as the button that gets the focus back. A failed send SHALL show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"` inside the dialog.

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and presses Enter, another time Escape and another time clicks outside it
- **THEN** the focus first lies on "Back", each time the dialog closes, the focus returns to "Notify line-up" and no request reaches the server

#### Scenario: Close attempt during the send
- **WHEN** an organizer presses "Notify" and then Escape before the server answers
- **THEN** the dialog stays open and "Back" and "Notify" are disabled

#### Scenario: Failed send
- **WHEN** the server answers with status 500
- **THEN** the dialog stays open, shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Notify" is enabled and has the focus

### Requirement: Notice after notifying the line-up of a project
After a successful send the dialog SHALL close and the page of the project SHALL show "{count} members of the line-up notified.", in German "{count} Mitwirkende benachrichtigt.", or "One member of the line-up notified.", in German "Ein Mitwirkender benachrichtigt.", at the place and in the form of "Notice after reminding the line-up", with the count of the server. The notice SHALL take the focus, and the section "Line-up" SHALL show the state after the send.

#### Scenario: Notice takes the focus
- **WHEN** an organizer sends the notification to 11 recipients who all stand at a gathering that takes responses
- **THEN** the dialog closes, "11 members of the line-up notified." stands below the head of the page and holds the focus, "Notify line-up" is missing and the section offers "Remind line-up (11)"

### Requirement: Notice when nobody is left to notify
When the server reports a count of 0 after "Notify line-up" on the page of a project, the notice SHALL read "Nobody left to notify.", in German "Niemand mehr zu benachrichtigen.", at the place and in the form of "Notice after notifying the line-up of a project", and SHALL take the focus.

#### Scenario: Line-up notified meanwhile
- **WHEN** another organizer notified the line-up after the page opened, and the organizer confirms with "Notify"
- **THEN** the dialog closes, no further mail is queued and "Nobody left to notify." holds the focus

### Requirement: "Send invitation" for a member who is not notified
While a member of the line-up is a recipient of the notification of the project, the section "Link to the project" of the page of the member SHALL offer "Send invitation", in German "Einladung senden", with the variant `outline` before "Revoke link". No sentence SHALL explain the button.

#### Scenario: Recipient of the notification
- **WHEN** an organizer opens the page of Ben, who is active, in the line-up and not notified in the project, and stands at an upcoming gathering
- **THEN** the section reads "not notified yet" and offers "Send invitation", no "Send reminder" and no sentence that explains the button

### Requirement: Sending the invitation to a member who is not notified
"Send invitation" SHALL send the mail "Notify line-up" to this member alone once the organizer has confirmed the question. The question SHALL then close and the page SHALL show the state of the new link and mail and the notice "Invitation sent to {name}.", in German "Einladung an {name} gesendet.", as an `Alert` of the kind success that takes the focus.

#### Scenario: Invitation to one member
- **WHEN** Ben Adler and Clara Grün are recipients of the notification and an organizer confirms "Send invitation" on the page of Ben
- **THEN** the outbox holds one mail "Notify line-up" to Ben and none to Clara, and the page shows "Invitation sent to Ben Adler." with the focus and offers "Send reminder" while Ben has no response at a gathering that takes responses

### Requirement: "Send invitation" that notifies nobody
When the server notifies nobody after "Send invitation", the question SHALL stay open and show "No invitation went out, because {name} is inactive, no longer in the line-up, notified already or has no gathering left.", in German "Es ging keine Einladung hinaus, weil {name} inaktiv ist, nicht mehr mitwirkt, schon benachrichtigt ist oder kein Treffen mehr hat.", in its region with `role="alert"`.

#### Scenario: Member notified meanwhile
- **WHEN** another organizer notified the line-up after the page of Ben Adler opened, and the organizer confirms "Send invitation"
- **THEN** the outbox holds no further mail to Ben, the question shows "No invitation went out, because Ben Adler is inactive, no longer in the line-up, notified already or has no gathering left.", and after "Back" the page offers no "Send invitation" and the main heading has the focus

### Requirement: Recipients of the notification in the reads of the line-up
Each member of `GET /api/projects/{id}/line-up` and the member of `GET /api/projects/{id}/line-up/{memberId}` SHALL carry `notifiable`, which SHALL be true exactly when the member is a recipient of the notification of the project at the moment of the read.

#### Scenario: Flag of the line-up
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up` for the project of the scenario "Who is notified"
- **THEN** Ben carries `"notifiable": true` and `"remindable": false`, and Clara, Dora and Emil carry `"notifiable": false`

#### Scenario: Asked member
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up/{memberId}` for the asked member Mia
- **THEN** the answer carries `"notifiable": false`

### Requirement: Question before "Invite again" for one member
"Invite again" on the page of an asked member SHALL open the question "Invite {name} again?", in German "{name} erneut einladen?", with the description "{name} gets a mail with the invitation to the project {project}.", in German "{name} bekommt eine Mail mit der Einladung zum Projekt {project}.". Only the confirming button SHALL send the mail.

#### Scenario: Question
- **WHEN** an organizer presses "Invite again" on the page of Mia Zander, whose link is revoked, in the project Weihnachtsoratorium
- **THEN** no request goes out and the question "Invite Mia Zander again?" shows "Mia Zander gets a mail with the invitation to the project Weihnachtsoratorium." and the buttons "Back" and "Invite again"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and the link of Mia stays as it is

### Requirement: Question before a reminder to one member of the line-up
"Send reminder" SHALL open the question "Send reminder to {name}?", in German "Erinnerung an {name} senden?", with the description "{name} gets a mail with the reminder of the project {project}.", in German "{name} bekommt eine Mail mit der Erinnerung zum Projekt {project}.". Only the confirming button SHALL send the mail.

#### Scenario: Question
- **WHEN** an organizer presses "Send reminder" on the page of Ben Adler, who never had a link to the project Weihnachtsoratorium
- **THEN** no request goes out and the question "Send reminder to Ben Adler?" shows "Ben Adler gets a mail with the reminder of the project Weihnachtsoratorium." and the buttons "Back" and "Send reminder"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and the outbox holds no new mail

### Requirement: Question before an invitation to one member of the line-up
"Send invitation" on the page of a member of the line-up SHALL open the question "Send invitation to {name}?", in German "Einladung an {name} senden?", with the description "{name} gets a mail with the invitation to the project {project}.", in German "{name} bekommt eine Mail mit der Einladung zum Projekt {project}.". Only the confirming button SHALL send the mail.

#### Scenario: Question
- **WHEN** an organizer presses "Send invitation" on the page of Ben Adler, who is in the line-up of the project Weihnachtsoratorium, is not notified there and never had a link to the project
- **THEN** no request goes out and the question "Send invitation to Ben Adler?" shows "Ben Adler gets a mail with the invitation to the project Weihnachtsoratorium." and the buttons "Back" and "Send invitation"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out, the outbox holds no new mail and Ben is still not notified

### Requirement: Old link in the question before a mail of a project to one member
While the state of the link of the member to the project is `active`, the description of the question before "Invite again", before "Send invitation" and before "Send reminder" SHALL go on with "The mail holds a new link. The old link stops working then.", in German "Die Mail enthält einen neuen Link. Der alte Link funktioniert dann nicht mehr.". Otherwise it SHALL say nothing about a link.

#### Scenario: Link works
- **WHEN** an organizer presses "Send reminder" on the page of Clara Grün, whose link to the project Weihnachtsoratorium works
- **THEN** the description reads "Clara Grün gets a mail with the reminder of the project Weihnachtsoratorium. The mail holds a new link. The old link stops working then."

#### Scenario: Link works before the invitation
- **WHEN** an organizer presses "Send invitation" on the page of a member of the line-up who was asked before, is not notified in the project and whose link to the project works
- **THEN** the description names the invitation to the project and goes on with "The mail holds a new link. The old link stops working then."

#### Scenario: Link revoked
- **WHEN** an organizer presses "Invite again" on the page of a member whose link is revoked
- **THEN** the description says nothing about a link

### Requirement: Old link in the dialog of "Notify line-up" on the page of a project
While the link to the project works for one or more recipients of the notification, the text of the dialog of "Notify line-up" on the page of the project SHALL go on with "Whoever has a link already can no longer use it then.", in German "Wer schon einen Link hat, kann ihn dann nicht mehr nutzen.". Otherwise it SHALL say nothing about a link.

#### Scenario: One recipient has a working link
- **WHEN** an organizer presses "Notify line-up (2)" on the page of Weihnachtsoratorium, Clara Grün was asked before and holds a working link to the project, and Ben Adler never had one
- **THEN** the text of the dialog ends with "Whoever has a link already can no longer use it then."

#### Scenario: Nobody has a link
- **WHEN** the dialog opens and no recipient has a working link to the project
- **THEN** its text says nothing about a link

### Requirement: Form of a gathering left before its answer
A form of a gathering that the organizer left while it waits SHALL send no save and no check of the join and SHALL open no page. Leaving starts with the navigation away from the form, also while the next page still loads. A navigation that goes back to the form before the next page opened SHALL not count as leaving. A press of a save button while the next page loads SHALL send nothing. This SHALL hold for every wait of the form and of the step "Check the change".

#### Scenario: Save pressed while the next page loads
- **WHEN** an organizer fills in the form of a new gathering, chooses "Gatherings" in the header and presses "Save" while the list of gatherings has not answered yet
- **THEN** no `POST /api/gatherings` goes out and the address becomes `/gatherings`

#### Scenario: Back before the next page opened
- **WHEN** an organizer fills in the form of a new gathering, chooses "Gatherings" in the header, goes back while the list of gatherings has not answered yet and then presses "Save & add another"
- **THEN** the form saves the gathering and names it as saved

#### Scenario: Left while a save is on its way
- **WHEN** an organizer presses "Save" in the form of a new gathering, chooses "Gatherings" in the header while `POST /api/gatherings` has not answered yet, and the server then answers 201
- **THEN** the address stays `/gatherings` and the page of the gathering does not open

#### Scenario: Left while the step "Check the change" opens
- **WHEN** an organizer ticks Weihnachtsoratorium in the form of a gathering with invited members and chooses "Save", chooses "Gatherings" in the header while the check of the join has not answered yet, and the check then answers that the join changes nothing for any member
- **THEN** no `PUT /api/gatherings/{id}` goes out and the address stays `/gatherings`

#### Scenario: Left while the step "Check the change" saves
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, and the save then answers 200
- **THEN** the address stays `/gatherings` and the overview of the gathering does not open

#### Scenario: Left while the step "Check the change" loads the check again
- **WHEN** the server refuses the save from the step with `changed`, the organizer chooses "Gatherings" in the header while the new check has not answered yet, and the check then answers
- **THEN** no `PUT /api/gatherings/{id}` and no further check of the join goes out and the address stays `/gatherings`

### Requirement: Notice after changing a gathering from a project
After the save of a changed gathering whose form was opened from its row on the page of a project, the page of the project SHALL show the notice of `gathering-saved` as "Notice after saving a gathering from a project" describes, with its first sentence alone.

#### Scenario: Return after changing a gathering
- **WHEN** an organizer opens the form of "Probe" on 5 December 2026 with 3 notified members from its row on the page of the project Weihnachtsoratorium, changes the description and saves
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved." and the notice holds no second sentence

### Requirement: Marks of a gathering in the mails of a project
The entry of a gathering in every mail of a project SHALL show marked places in its place line and marked days in its full date, as the invitation mail does. The span of the project in the mail SHALL carry no mark.

#### Scenario: Entry with both marks
- **WHEN** Adunata sends the mail of a project with a gathering at "Harz" from 12 to 14 March 2027 without times and with both marks
- **THEN** its entry reads "March 2027, probably Harz", the title and "Probably Friday, March 12 to Sunday, March 14, 2027" in both parts, in German "März 2027, voraussichtlich Harz" and "Voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027"
- **AND** the line below the name of the project names March 12–14, 2027 without "probably"

### Requirement: Shortlist of a project
A project SHALL have a shortlist of members, "Shortlisted", in German "Vorgemerkt". It SHALL hold each member at most once, and every organizer SHALL read and change the same one. A shortlisted member SHALL be neither asked nor in the line-up and SHALL stand at no gathering through the shortlist. A project without gatherings MAY have a shortlist.

#### Scenario: Shortlist without gatherings
- **WHEN** an organizer adds two active members to the shortlist of a project without gatherings and another organizer opens the page of the project
- **THEN** the other organizer sees both members on the shortlist

#### Scenario: Shortlisted member stands nowhere
- **WHEN** an organizer shortlists Mia for a project with two upcoming gatherings
- **THEN** Mia has no invitation at either gathering, is missing from `GET /api/projects/{id}/line-up` and `GET /api/projects/{id}/asked` and the outbox of mails holds no new mail

#### Scenario: New gathering in the project
- **WHEN** an organizer creates a gathering in a project that shortlists Mia
- **THEN** Mia has no invitation at the gathering and stays on the shortlist

### Requirement: Routes of the shortlist
`GET /api/projects/{id}/shortlist` SHALL list the members on the shortlist by last name, then first name, each with `memberId`, `firstName`, `lastName`, `sectionId`, `active` and `takenOffEverywhere`. `POST /api/projects/{id}/shortlist` SHALL take the added members as `memberIds` and the removed ones as `removedMemberIds` and answer with status 204. Both SHALL need an organizer session.

#### Scenario: Read the shortlist
- **WHEN** an organizer reads the shortlist of a project that holds the active Mia Zander and the inactive Ben Adler
- **THEN** the answer lists Ben with `"active": false` and then Mia with `"active": true`

#### Scenario: No organizer session
- **WHEN** a request without a valid organizer session reads or changes the shortlist, also one that carries the secret of a personal link
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown project
- **WHEN** an organizer reads or changes the shortlist of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Shortlisted member taken off every gathering
In the answer of `GET /api/projects/{id}/shortlist` `takenOffEverywhere` SHALL be true when the project has a gathering that is neither cancelled nor ended and an organizer took the member off each of these by hand.

#### Scenario: Member taken off every gathering
- **WHEN** a project has two upcoming gatherings and a past one, and an organizer took Mia off both upcoming ones and Ben off one of them by hand
- **THEN** the answer holds `"takenOffEverywhere": true` for Mia and `false` for Ben

#### Scenario: New gathering after the member was taken off
- **WHEN** an organizer then creates another upcoming gathering in the project
- **THEN** the answer holds `"takenOffEverywhere": false` for Mia

#### Scenario: No gathering that a mail would name
- **WHEN** an organizer reads the shortlist of a project without a gathering, and another time of a project whose only gathering, which Mia was taken off, is cancelled
- **THEN** the answer holds `"takenOffEverywhere": false` for every member

### Requirement: Changing the shortlist
A change of the shortlist SHALL add the members in `memberIds` and take out those in `removedMemberIds` in one step and SHALL leave every other member as it is. It SHALL do neither with a member in both lists. A member already on the shortlist SHALL stay on it once, and taking out a member who is not on it SHALL change nothing. A change SHALL send no mail.

#### Scenario: Two organizers save one after the other
- **WHEN** two organizers open the page "Shortlist members" of a project that shortlists Anton, the first adds Pia and saves, and the second, whose page still shows the old list, takes Anton out, adds Theo and saves
- **THEN** the shortlist holds Pia and Theo

#### Scenario: Both add the same member
- **WHEN** two organizers add Pia at the same moment
- **THEN** both requests get status 204 and the shortlist holds Pia once

#### Scenario: Member in both lists
- **WHEN** a request names Anton, who is on the shortlist, and Pia, who is not, in `memberIds` and in `removedMemberIds`
- **THEN** Anton stays on the shortlist and Pia stays off it

### Requirement: Members who can be shortlisted
A change SHALL add only active members who are neither asked for the project nor in its line-up. It SHALL leave out every other member and every id that no member has without a refusal and SHALL store the rest of the change.

#### Scenario: Inactive member
- **WHEN** a request adds an active and an inactive member
- **THEN** only the active member is on the shortlist

#### Scenario: Member asked meanwhile
- **WHEN** an organizer ticks Mia and Pia on the page "Shortlist members", another organizer sends Mia the invitation to the project and the first one saves
- **THEN** the shortlist holds Pia and not Mia, and Mia stays asked

#### Scenario: Member of the line-up
- **WHEN** a request adds a member of the line-up of the project
- **THEN** the member stays in the line-up and is not on the shortlist

#### Scenario: Member taken out of the line-up
- **WHEN** an organizer takes Clara out of the line-up, or stops asking her, and then shortlists her
- **THEN** the shortlist holds Clara

### Requirement: End of the state "Shortlisted"
A member who becomes asked for the project or joins its line-up in any way SHALL leave the shortlist in the same step. The shortlists of other projects SHALL keep the member. Ending the asking or leaving the line-up SHALL not put the member back on the shortlist.

#### Scenario: Invitation to the project
- **WHEN** an organizer sends the invitation to a project that shortlists Mia and Ben to Mia
- **THEN** Mia is asked and off the shortlist, and Ben stays on it

#### Scenario: Invitation that skips a member
- **WHEN** an organizer invites the shortlisted Mia, whom an organizer took off by hand at every gathering the mail would name
- **THEN** Mia gets no mail, is not asked and stays on the shortlist

#### Scenario: "Set line-up"
- **WHEN** an organizer adds the shortlisted Mia through the page "Set line-up"
- **THEN** Mia is in the line-up and off the shortlist

#### Scenario: Gathering with invited members joins the project
- **WHEN** the project shortlists Clara, who declined "Adventssingen", Jakob, who never answered it, and Mia, who accepted it, no line-up holds them, and "Adventssingen" joins the project
- **THEN** Clara and Jakob are asked, Mia is in the line-up and the shortlist holds none of them

#### Scenario: Shortlist of another project
- **WHEN** Weihnachtsoratorium and Passion both shortlist Mia and she becomes asked for Weihnachtsoratorium
- **THEN** Mia stays on the shortlist of Passion

#### Scenario: Asking ends
- **WHEN** an organizer presses "Stop asking" for Mia, who was on the shortlist before she was asked
- **THEN** Mia is neither asked nor on the shortlist

#### Scenario: Save and invitation at the same moment
- **WHEN** one organizer saves Mia on the shortlist while another sends her the invitation to the project
- **THEN** in the end Mia is asked and not on the shortlist, whichever request came first

### Requirement: Inactive members of the shortlist
A shortlisted member who is deactivated SHALL stay on the shortlist, and an organizer SHALL be able to take the member out.

#### Scenario: Deactivated member
- **WHEN** an organizer deactivates the shortlisted Ben and then takes him out on the page "Shortlist members"
- **THEN** Ben is on the shortlist after the deactivation and off it after the save

### Requirement: Deleting a member and the shortlist
Deleting a member SHALL remove the member from every shortlist.

#### Scenario: Deleted member
- **WHEN** an organizer deletes a member whom two projects shortlist
- **THEN** the deletion succeeds and neither shortlist holds the member

### Requirement: Section "Shortlisted" on the page of a project
Between the section "Gatherings" and the section "Line-up" the page of a project SHALL show the section "Shortlisted". Its heading SHALL be an `h2` with the count, "Shortlisted (21)", in German "Vorgemerkt (21)", counting inactive members. Below it SHALL stand "Shortlist members", in German "Mitglieder vormerken", which opens the page `/projects/<id>/shortlist` and is never disabled.

#### Scenario: Order of the sections
- **WHEN** an organizer opens the page of a project with a gathering and an asked member
- **THEN** the sections "Gatherings", "Shortlisted", "Line-up" and "Asked" follow each other in this order

#### Scenario: Project without a gathering
- **WHEN** an organizer opens the page of a project without a gathering and chooses "Shortlist members"
- **THEN** the page `/projects/<id>/shortlist` opens

### Requirement: Members in the section "Shortlisted"
With shortlisted members the section SHALL show a box with the text "Not invited yet", in German "Noch nicht eingeladen", and below it the names in the groups, the headings and the order that "Members in the section "Line-up"" describes. A name SHALL be text and no link.

#### Scenario: Names by section
- **WHEN** the shortlist holds 2 members of "Soprano", 1 of "Alto" and 1 without a section
- **THEN** the box shows "Not invited yet", then "Soprano (2)", "Alto (1)" and "No section (1)" as `h3` in the order of the sections, each followed by its names sorted by last name, and no name is a link

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the shortlist holds 5 members
- **THEN** the box shows the 5 names as one list without `h3`

### Requirement: Notes after a name in the section "Shortlisted"
In the section "Shortlisted" an inactive member SHALL show "Inactive", in German "Inaktiv", after the name. A member with `takenOffEverywhere` SHALL show "taken off every gathering", in German "von allen Treffen genommen", muted after the name. A member with both SHALL show both, joined by a comma.

#### Scenario: Inactive member
- **WHEN** the shortlist holds the inactive Ben Adler
- **THEN** his entry reads "Ben Adler" followed by "Inactive"

#### Scenario: Member taken off every gathering
- **WHEN** the shortlist holds the active Mia Zander, whom an organizer took off every upcoming gathering of the project
- **THEN** her entry reads "Mia Zander" followed by "taken off every gathering"

#### Scenario: Inactive member taken off every gathering
- **WHEN** Mia Zander is also inactive
- **THEN** her entry reads "Mia Zander" followed by "Inactive, taken off every gathering"

### Requirement: Empty section "Shortlisted"
Without a shortlisted member the section SHALL read "Nobody shortlisted.", in German "Niemand vorgemerkt.", and SHALL show no box.

#### Scenario: Nobody shortlisted
- **WHEN** an organizer opens the page of a project without a shortlisted member
- **THEN** the section reads "Shortlisted (0)", offers "Shortlist members" and reads "Nobody shortlisted." without "Not invited yet"

### Requirement: Folded groups of the section "Shortlisted"
The groups of the section "Shortlisted" SHALL fold under the rule of "Folded groups of the section "Line-up"", with the number of shortlisted members in place of that of the line-up. A trigger SHALL read such as "Alto, 6 shortlisted", in German "Alt, 6 vorgemerkt", and "No section, 2 shortlisted", in German "Ohne Register, 2 vorgemerkt".

#### Scenario: Narrow container from 24 members on
- **WHEN** the page of a project that shortlists 24 members in two sections and has 5 members in the line-up is shown at 390 px without a remembered choice
- **THEN** the groups of the section "Shortlisted" show only their triggers, and the groups of the section "Line-up" show their names

#### Scenario: Below 24 members
- **WHEN** a project that shortlists 23 members in two sections is shown at 390 px
- **THEN** the groups of the section "Shortlisted" show their names without a trigger

#### Scenario: Wide container
- **WHEN** a project that shortlists 60 members in three sections is shown at 1280 px
- **THEN** the groups stand side by side with their names and without a trigger

### Requirement: Remembered fold in the section "Shortlisted"
The device SHALL remember the fold of each group of the shortlist as it does for the line-up, across projects and tabs, but apart from the choices of the line-up.

#### Scenario: Same section in both lists
- **WHEN** the shortlist and the line-up of a project hold 30 members each, both folded at 390 px, and an organizer opens "Alto" in the section "Shortlisted"
- **THEN** "Alto" stands open there and stays folded in the section "Line-up"

#### Scenario: Remembered after a reload
- **WHEN** the organizer then reloads the page
- **THEN** "Alto" stands open in the section "Shortlisted" and every other group is folded

### Requirement: Size of the section "Shortlisted"
A name of 100 characters in the section "Shortlisted" SHALL break and never be cut. At 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Long name on a narrow screen
- **WHEN** a project that shortlists a member with a last name of 100 characters without spaces is shown at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

### Requirement: Failed load of the section "Shortlisted"
When the shortlist cannot load, the section SHALL keep its heading without a count and "Shortlist members" and SHALL show "The server did not answer. Try again in a moment." with "Try again", which loads the shortlist again. When only the sections of the ensemble cannot load, the section SHALL show the names as one list without groups and no failure, because the section "Line-up" shows it.

#### Scenario: Shortlist fails
- **WHEN** the server answers the shortlist with status 500 and then, after "Try again", with one member
- **THEN** the section first reads "Shortlisted" with "Shortlist members" and the failure, while the section "Line-up" shows its members, and then "Shortlisted (1)" with the name

#### Scenario: Sections of the ensemble fail
- **WHEN** the shortlist loads with 3 members and the server answers the sections with status 500
- **THEN** the section "Shortlisted" shows the 3 names as one list, and the page shows exactly one "The server did not answer. Try again in a moment.", in the section "Line-up"

### Requirement: Page "Shortlist members"
The page SHALL live at `/projects/<id>/shortlist`. Its browser tab and its `h1` SHALL read "Shortlist members", in German "Mitglieder vormerken", and below the `h1`, muted, SHALL stand "for the project {name}", in German "für das Projekt {name}". It SHALL open for every project, also without a gathering. An unknown project SHALL show the page for a missing record, and a failed load the error of the route.

#### Scenario: Project without gatherings
- **WHEN** an organizer opens the page for Weihnachtsoratorium, which has no gathering
- **THEN** the page shows "Shortlist members" and "for the project Weihnachtsoratorium"

#### Scenario: Unknown project
- **WHEN** an organizer opens the page for an id that no project has
- **THEN** the page reads "Perhaps the project was deleted." and the address stays

#### Scenario: Failed load
- **WHEN** the server answers the shortlist with status 500 while the page loads
- **THEN** the page shows the error of the route

### Requirement: Parts of the page "Shortlist members"
From top the page SHALL show "Apply a preselection", the list with the `legend` "Members", in German "Mitglieder", the search field, the choice "Show" with "All" and "Shortlisted", in German "Alle" and "Vorgemerkte", the status line, the checkbox "Select all shown", the rows and the bar with "Save" as `primary` and "Cancel". Search and bar SHALL behave as on the page "Set line-up".

#### Scenario: Order of the parts
- **WHEN** an organizer opens the page of a project with active members
- **THEN** the parts follow each other in this order, "All" is chosen and "Save" and "Cancel" stand in the bar

#### Scenario: Search without a match
- **WHEN** an organizer enters "xyz", which no listed member has, and chooses "Reset search and filters"
- **THEN** the page first shows "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“.", without "Select all shown", and then every row with the focus on the search field

### Requirement: Rows of the page "Shortlist members"
The page SHALL list every active member and every inactive shortlisted member by last name with name and section. Shortlisted members SHALL be ticked at first. A row SHALL say to the right, muted, "shortlisted", in German "vorgemerkt", for a shortlisted member with a tick, "is added", in German "kommt dazu", for a new tick and "is removed", in German "wird herausgenommen", for a cleared one. A shortlisted inactive member SHALL also show "Inactive".

#### Scenario: State of each row
- **WHEN** a project shortlists Anton and Theo, and an organizer opens the page, ticks Pia and clears the tick of Theo
- **THEN** the row of Anton is ticked and reads "shortlisted", that of Pia is ticked and reads "is added", that of Theo is not ticked and reads "is removed", and a row without a tick from the start shows no text

#### Scenario: Tick taken back
- **WHEN** the organizer then clears Pia and ticks Theo again
- **THEN** the row of Pia shows no text and that of Theo reads "shortlisted"

#### Scenario: Inactive members
- **WHEN** the inactive Ben is shortlisted and the inactive Dora is not
- **THEN** the row of Ben has a ticked checkbox and reads "shortlisted, Inactive", and Dora has no row

### Requirement: Members without a checkbox on the page "Shortlist members"
The row of an active member who is asked or in the line-up SHALL have no checkbox and SHALL read "asked", in German "angefragt", or "in the line-up", in German "wirkt mit". A changed tick of a member who becomes asked or joins the line-up while the page is open SHALL be dropped and SHALL not come back when that state ends. No preselection and no press on "Select all shown" SHALL tick such a member.

#### Scenario: Asked member and member of the line-up
- **WHEN** Hugo is asked for the project, Clara is in its line-up and an organizer applies "All active members ({count})"
- **THEN** the rows of Hugo and Clara have no checkbox and read "asked" and "in the line-up", and every other active member is ticked

#### Scenario: Member asked for a while
- **WHEN** an organizer ticks Pia, the page then shows her as "asked" after another organizer invited her, and later shows her with a checkbox again because the asking ended
- **THEN** Pia is not ticked and "Save" does not send her

### Requirement: Preselection on the page "Shortlist members"
"Apply a preselection", in German "Vorauswahl übernehmen", SHALL offer what the choice of members for a gathering offers, without the line-up of the own project. It SHALL tick each member with a checkbox among the active members of the choice and never remove a tick. Its running load, its failed load and the failed load of the projects SHALL behave as in the step "Choice" of an invitation. While the members of a chosen preselection load, "Save" SHALL be locked too, so no save leaves them out.

#### Scenario: Line-up of another project
- **WHEN** an organizer applies the line-up of Passion, which holds Anton, who is shortlisted, Pia, who is not, and Hugo, who is asked for this project
- **THEN** Anton reads "shortlisted", Pia reads "is added", Hugo has no checkbox and the status line starts with "2 applied, 1 of them were ticked already.", in German "2 übernommen, 1 davon waren schon angehakt."

#### Scenario: Inactive member in the choice
- **WHEN** an organizer clears the tick of Ben, who is inactive and shortlisted, and applies a gathering that invited Ben and Pia
- **THEN** Pia reads "is added", Ben keeps the cleared tick and the status line starts with "1 applied."

#### Scenario: Save while a preselection loads
- **WHEN** an organizer applies the line-up of Passion and the server has not answered yet
- **THEN** "Save" is locked, ticking a member by hand still works, and "Save" is free once the members of Passion are ticked

#### Scenario: Own project not offered
- **WHEN** an organizer opens "Choose a preselection" on the page of Weihnachtsoratorium
- **THEN** the group "Line-up of a project" does not offer Weihnachtsoratorium

#### Scenario: Failed load of a preselection
- **WHEN** the server answers the line-up of the chosen project with status 500
- **THEN** the bar shows the error alert of the step "Choice" and every tick stays

### Requirement: Checkbox in the head of the page "Shortlist members"
While a row shows, "Select all shown", in German "Alle angezeigten auswählen", SHALL stand directly above the rows and behave as "State of the checkbox in the head" and "Press on the checkbox in the head" of `invitations` describe. A tick SHALL move neither the head nor a row.

#### Scenario: Search and head
- **WHEN** an organizer enters a search that shows only Pia, who is not shortlisted, and presses "Select all shown" and then empties the search
- **THEN** Pia reads "is added" and every other tick is as before

#### Scenario: Clear all
- **WHEN** every shown row with a checkbox is ticked, 2 of them shortlisted, and an organizer presses "Select all shown"
- **THEN** no shown row is ticked, the 2 shortlisted members read "is removed" and the head keeps its position on the page at 1280 px and at 390 px

### Requirement: View "Shortlisted" on the page "Shortlist members"
The view "Shortlisted" SHALL list the shortlisted members and the members ticked when the view was chosen or by a preselection since. A tick cleared in the view SHALL keep its row. Without such a member the place of the rows SHALL show "No member matches the filter." with "Reset search and filters", as "Empty list after filter or search" of `user-interface` asks.

#### Scenario: View with a new tick
- **WHEN** an organizer ticks Pia, clears the tick of the shortlisted Theo and chooses "Shortlisted"
- **THEN** the rows show the shortlisted members, Theo among them, and Pia, and no member who is asked or in the line-up

#### Scenario: Nobody shortlisted
- **WHEN** nobody is shortlisted or ticked and an organizer chooses "Shortlisted"
- **THEN** the page shows "No member matches the filter.", in German "Kein Mitglied passt auf den Filter.", and "Reset search and filters"

### Requirement: Status line of the page "Shortlist members"
The status line SHALL name the stored shortlist, the rows listed, the new ticks and the cleared ones, such as "4 of 58 shortlisted, one is added, one is removed", in German "4 von 58 vorgemerkt, eines kommt dazu, eines wird herausgenommen", with "2 are added", in German "2 kommen dazu", and "2 are removed", in German "2 werden herausgenommen". A part with 0 SHALL be left out. A screen reader SHALL hear it as on the page "Set line-up".

#### Scenario: Added and removed members
- **WHEN** the shortlist holds 4 members, the page lists 58 and an organizer ticks two members and clears one shortlisted member
- **THEN** the status line reads "4 of 58 shortlisted, 2 are added, one is removed"

#### Scenario: No change
- **WHEN** an organizer opens that page
- **THEN** the status line reads "4 of 58 shortlisted"

### Requirement: Saving the shortlist
"Save", in German "Speichern", SHALL send only the members whose tick the organizer changed and SHALL open the page of the project with the success alert "Shortlist saved.", in German "Vorgemerkte gespeichert.", which takes the focus. It SHALL do so without a changed tick too. "Cancel", in German "Abbrechen", SHALL open the page of the project, store nothing and show no alert.

#### Scenario: Save
- **WHEN** a project shortlists Anton and Theo and an organizer ticks Pia, clears Theo and presses "Save"
- **THEN** the request holds only Pia in `memberIds` and only Theo in `removedMemberIds`, and the page of the project opens with the focus on "Shortlist saved." and shows Anton and Pia under "Shortlisted (2)"

#### Scenario: Save without a change
- **WHEN** an organizer presses "Save" without a changed tick
- **THEN** the shortlist stays as it is and the page of the project opens with "Shortlist saved."

#### Scenario: Cancel
- **WHEN** an organizer ticks Pia and presses "Cancel"
- **THEN** no request to change the shortlist goes out and the page of the project opens without an alert and without Pia on the shortlist

### Requirement: Page left while the shortlist or the line-up saves
When an organizer leaves the page "Shortlist members" or "Set line-up" while its save runs, the save SHALL still take effect. After the answer the organizer SHALL stay on the page they opened, and no success alert SHALL show.

#### Scenario: Other page during the save
- **WHEN** an organizer presses "Save" on the page "Shortlist members" or "Set line-up", opens "Members" in the navigation and the server then answers that the change is stored
- **THEN** the list of members stays open and the change is stored

### Requirement: Failed save of the shortlist
A failed save of the shortlist SHALL behave as "Failed save of the line-up" describes.

#### Scenario: Server fails
- **WHEN** the server answers "Save" with status 500
- **THEN** the bar shows "This did not work. If it happens again, tell the operator the error {id}.", every tick stays and the next change of a tick hides the error

#### Scenario: Project deleted meanwhile
- **WHEN** the server answers "Save" with status 404
- **THEN** every tick stays and the bar shows "This project no longer exists." with the link "To the gatherings"

### Requirement: Reminder of a project while an earlier mail has not arrived
When the newest mail of the project to a recipient of the reminder still waits in the outbox or failed, the mail that replaces it SHALL also name each gathering of the project that this mail named, that is neither cancelled nor ended and where the member stands. If the reminder alone would drop one of them, the member SHALL get the mail "Notify line-up" in place of the reminder, with these gatherings and the open ones by first day. The route and the notice SHALL count it as a reminder.

#### Scenario: Waiting notification with a begun gathering
- **WHEN** the mail "Notify line-up" to Clara names the begun gathering "Probe" and the open gathering "Konzert" and still waits, and an organizer reminds the line-up
- **THEN** Adunata answers with `{"count":1}`, and the only waiting mail of the project to Clara is a new mail "Notify line-up" that names "Probe" and "Konzert", with both in its calendar file and a link that opens the project

#### Scenario: Reminder to one member
- **WHEN** the same mail still waits and an organizer confirms "Send reminder" on the page of Clara
- **THEN** the only waiting mail of the project to Clara names "Probe" and "Konzert"

#### Scenario: Second reminder
- **WHEN** an organizer reminds the line-up twice while the mail server is down and the first mail of the project to Clara named "Probe" and "Konzert"
- **THEN** the only waiting mail of the project to Clara names "Probe" and "Konzert"

#### Scenario: Invitation of an asked member who joined by hand
- **WHEN** the invitation to the project for Mia names a begun and an open gathering and still waits, an organizer adds her to the line-up by hand and then reminds the line-up
- **THEN** the only waiting mail of the project to Mia is the mail "Notify line-up" and names both gatherings

#### Scenario: Failed notification
- **WHEN** the mail "Notify line-up" to Clara named the begun gathering "Probe" and the open gathering "Konzert" and failed, and an organizer reminds the line-up
- **THEN** the new mail to Clara names "Probe" and "Konzert"

### Requirement: Reminder of a project after an earlier mail that needs no repeat
When the newest mail of the project to the member was sent, or when the reminder names every gathering that has to be repeated, the member SHALL get the reminder with the open gatherings alone. A gathering that was cancelled, has ended or has left the project since, or where the member was taken out since, SHALL not be repeated.

#### Scenario: Notification was sent
- **WHEN** the mail "Notify line-up" to Clara named the begun gathering "Probe" and the open gathering "Konzert" and was sent, and an organizer reminds the line-up
- **THEN** Clara gets the reminder, which names only "Konzert"

#### Scenario: Older mail was sent
- **WHEN** a sent mail of the project named the begun gathering "Probe" to Clara, a reminder that names only "Konzert" waits and an organizer reminds the line-up again
- **THEN** the only waiting mail of the project to Clara is a reminder that names only "Konzert"

#### Scenario: Waiting notification with open gatherings only
- **WHEN** the waiting mail "Notify line-up" to Clara names two gatherings, both take responses and she answered neither, and an organizer reminds the line-up
- **THEN** the only waiting mail of the project to Clara is the reminder, which names both

#### Scenario: Gathering cancelled since
- **WHEN** the waiting mail "Notify line-up" to Clara names "Probe" and "Konzert", "Probe" is then cancelled and an organizer reminds the line-up
- **THEN** the only waiting mail of the project to Clara is the reminder, which names only "Konzert"

#### Scenario: Gathering left the project since
- **WHEN** the waiting mail "Notify line-up" to Clara names the begun gathering "Probe" and the open gathering "Konzert", "Probe" then leaves the project and an organizer reminds the line-up
- **THEN** the only waiting mail of the project to Clara is the reminder, which names only "Konzert"

### Requirement: Mail "Notify line-up" that names only begun gatherings
When every gathering that the mail "Notify line-up" names has begun, the mail SHALL ask for no answer. The button SHALL read "View gathering", in German "Treffen ansehen", and lead to the project. The mail SHALL hold no sentence before the button or the link. Its subject, the line of the span, the personal note and the rows SHALL stay as in every mail "Notify line-up". A gathering whose deadline passed and that has not begun SHALL not count as begun.

#### Scenario: English plain text with one begun gathering
- **WHEN** Adunata sends the mail "Notify line-up" of Weihnachtsoratorium 2027 to an English-speaking member and it names only a begun gathering
- **THEN** the plain text part holds the request of "Request of the mail "Notify line-up" that names only begun gatherings" and right after it the link, its row ends with "The gathering has begun.", and neither part holds "Tell us", "Answer now", "Answer with the button", "Answer through the link" or "That does not answer the invitation yet."

#### Scenario: German HTML part with two begun gatherings
- **WHEN** Adunata sends the mail to a German-speaking member and it names two begun gatherings
- **THEN** the button reads "View gathering", in German "Treffen ansehen", with `/project#<secret>`, and neither part holds "Tell us", in German "Sag uns", "Answer now", in German "Jetzt antworten", "Answer with the button", in German "Antworte über den Button", "Answer through the link", in German "Antworte über den Link", or "That does not answer the invitation yet.", in German "Damit hast du noch nicht geantwortet."

#### Scenario: One gathering has not begun
- **WHEN** the mail names a begun gathering and one that takes responses, and another time a begun gathering and one whose deadline passed
- **THEN** each time the request reads "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", the button reads "Answer now" and the row of the begun gathering ends with "The gathering has begun."

### Requirement: Request of the mail "Notify line-up" that names only begun gatherings
With one begun gathering the request SHALL read "you are in the line-up of {name}. The gathering below has begun, so you can no longer respond through your personal link. Speak with the people who plan the project.", in German "du wirkst im Projekt {name} mit. Das Treffen unten hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Projekt planen.".

#### Scenario: Several begun gatherings
- **WHEN** the mail names two begun gatherings of Weihnachtsoratorium 2027
- **THEN** the request reads "you are in the line-up of Weihnachtsoratorium 2027. The gatherings below have begun, so you can no longer respond through your personal link. Speak with the people who plan the project.", in German "du wirkst im Projekt Weihnachtsoratorium 2027 mit. Die Treffen unten haben begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Projekt planen."

### Requirement: Preheader and calendar sentence of the mail "Notify line-up" that names only begun gatherings
With one begun gathering the preheader SHALL read `invitation-mail-preheader-begun` and the sentence about the calendar file `invitation-mail-calendar-begun`. With several the preheader SHALL read "The gatherings have begun. Responses are closed.", in German "Die Treffen haben begonnen. Antworten geht nicht mehr.", and the sentence "The attached file adds the gatherings to your calendar.", in German "Die angehängte Datei trägt die Treffen in deinen Kalender ein.".

#### Scenario: One begun gathering
- **WHEN** the mail names one begun gathering
- **THEN** the hidden preheader reads "The gathering has begun. Responses are closed.", in German "Das Treffen hat begonnen. Antworten geht nicht mehr.", and both parts hold "The attached file adds the gathering to your calendar.", in German "Die angehängte Datei trägt das Treffen in deinen Kalender ein."

#### Scenario: Two begun gatherings
- **WHEN** the mail names two begun gatherings
- **THEN** the hidden preheader reads "The gatherings have begun. Responses are closed." and both parts hold "The attached file adds the gatherings to your calendar."

### Requirement: Notified member without a link to the project in the section "Link to the project"
A member of the line-up who never had a link to the project and counts as notified in the project, as "Member notified in a project" defines, SHALL show "no link yet", in German "noch kein Link", in place of the state of the link.

#### Scenario: Notified by the invitation to one gathering
- **WHEN** an organizer opens the page of Ben, who got the invitation to the gathering "Probe" of the project, never had a link to the project and has no response at a gathering that takes responses
- **THEN** the section "Link to the project" reads "no link yet", not "not notified yet", and offers "Send reminder" and no "Send invitation"

#### Scenario: Notified only at an ended gathering
- **WHEN** Ben, without a link to the project, is notified only at an ended gathering of the project
- **THEN** the section reads "no link yet"

### Requirement: Reading the line-up again after a failed mail to the line-up
After a failed "Notify line-up" or "Remind line-up" the page of the project SHALL read the line-up again behind the open dialog, also when no answer arrives, apart from a status 404. The dialog SHALL stay open and show the text of the failure without waiting for this read. The buttons of the section "Line-up" and the count and names in the dialog SHALL then follow the new read.

#### Scenario: Further members join before the answer is lost
- **WHEN** the page offers "Notify line-up (3)", the server notifies the 3 members, its answer never arrives and another organizer has added 2 members who are not notified yet meanwhile
- **THEN** the dialog stays open with "The server did not answer. Try again in a moment." and names only these 2 members, and behind it the button reads "Notify line-up (2)"

#### Scenario: Answer to the reminder is lost
- **WHEN** an organizer sends the reminder to Ben and Clara, Clara answered her last open gathering meanwhile and the answer of the server never arrives
- **THEN** the dialog stays open with "The server did not answer. Try again in a moment." and names only Ben, and behind it the button reads "Remind line-up (1)"

#### Scenario: Read gets no answer
- **WHEN** the send fails with status 500 and the read of the line-up after it gets no answer
- **THEN** the dialog shows the text of the failure and "Back" closes it

#### Scenario: Project is gone
- **WHEN** the server answers the send with status 404
- **THEN** the dialog stays open with "This project no longer exists." and the page does not read the line-up again

### Requirement: Failed mail to the line-up that leaves no recipient
When the read after a failed send finds no recipient, the dialog SHALL stay open with its title, the text of the failure and "Back" alone, without the question, the names and the button that sends. "Back" SHALL have the focus. Behind the dialog the button that opened it SHALL be missing. When the dialog then closes, the focus SHALL be on the main heading of the page.

#### Scenario: Answer to the notification is lost
- **WHEN** an organizer confirms "Notify line-up (11)", the server notifies the 11 members, who all have an open gathering, and its answer never arrives
- **THEN** the dialog "Notify the line-up?" shows "The server did not answer. Try again in a moment." and offers only "Back", and once the organizer pressed "Back" the section offers "Remind line-up (11)" and no "Notify line-up" and the main heading has the focus

### Requirement: Nobody left to mail while the question to the line-up is open
When a read of the line-up finds no recipient while the dialog of "Notify line-up" or "Remind line-up" is open and shows no failure, the dialog SHALL keep its buttons and the question and the names of the last read that found a recipient, also during a send. The button that opened it SHALL be missing behind the dialog. When the organizer closes the dialog without a send, the focus SHALL be on the main heading of the page.

#### Scenario: Another organizer notified the line-up
- **WHEN** the dialog "Notify the line-up?" names 2 members, another organizer notifies both, the page reads the line-up again and the organizer presses "Notify"
- **THEN** the dialog names both members until the server answers, then closes, and "Nobody left to notify." holds the focus

#### Scenario: Recipients shrink before nobody is left
- **WHEN** the dialog "Notify the line-up?" names 3 members, a read of the line-up finds 2 of them and a later read finds none
- **THEN** the dialog names the 2 members and its question counts 2

### Requirement: Route that sends invitations from the shortlist
`POST /api/projects/{id}/shortlist/invitations` SHALL take `memberIds` and invite, in one transaction, those of them who are on the shortlist when the request takes effect. For them it SHALL do what `POST /api/projects/{id}/invitations` does, with the same mail. It SHALL leave every other member as it is.

#### Scenario: Send to the shortlist
- **WHEN** a project with an upcoming gathering that takes responses shortlists Mia and Ben and an organizer sends the request with both ids
- **THEN** the answer has status 201 and the count 2, the outbox holds one first mail of the project for each, both are asked and the shortlist is empty

#### Scenario: Member added meanwhile
- **WHEN** another organizer shortlists Pia after the dialog named Mia and Ben, and the request holds the ids of Mia and Ben
- **THEN** Mia and Ben are asked, and Pia gets no mail and stays on the shortlist

#### Scenario: Other route unchanged
- **WHEN** an organizer sends `POST /api/projects/{id}/invitations` for a member who is not on the shortlist
- **THEN** the member is asked and gets the mail as before

### Requirement: Members whom a send from the shortlist skips
A send from the shortlist SHALL skip without a refusal each named member who is no longer shortlisted, who is inactive or for whom the mail would name no gathering. A skipped member SHALL get no mail and SHALL keep the state and the link the member has. The count of the answer SHALL hold only the invited members.

#### Scenario: Taken out, asked or in the line-up meanwhile
- **WHEN** the dialog named Mia, Ben, Clara and Pia, other organizers then took Ben off the shortlist, invited Clara and put Pia into the line-up, and the request holds all four ids
- **THEN** the answer counts 1, only Mia gets a mail through this request, Ben is not asked, the link in the mail of Clara still works and Pia stays in the line-up

#### Scenario: Inactive or taken off every gathering
- **WHEN** the request names a shortlisted inactive member and a shortlisted member whom an organizer took off by hand at every gathering the mail would name
- **THEN** the answer counts 0, no mail is queued and both stay on the shortlist

#### Scenario: Two sends at the same moment
- **WHEN** two organizers send the invitations to the shortlisted Mia at the same moment
- **THEN** one answer counts 1 and the other 0, and the outbox holds one mail for Mia, whose link works

#### Scenario: Send and removal at the same moment
- **WHEN** one organizer sends the invitation to the shortlisted Mia while another takes her off the shortlist
- **THEN** either Mia is asked with one mail, or she is not asked and has no mail, and in both cases she is off the shortlist

### Requirement: Refusals of a send from the shortlist
`POST /api/projects/{id}/shortlist/invitations` SHALL answer 401 without an organizer session, 404 for an unknown project, 422 with the field `memberIds` and the code `required` without a member and 422 with the field `project` and the code `noOpenGathering` when no gathering of the project takes responses. It SHALL then change nothing.

#### Scenario: No organizer session
- **WHEN** a request without a valid organizer session names a shortlisted member, also one that carries the secret of a personal link
- **THEN** Adunata answers with status 401, the member stays on the shortlist and no mail is queued

#### Scenario: Unknown project
- **WHEN** an organizer sends the request for a project id that no project has
- **THEN** Adunata answers with status 404

#### Scenario: No member named
- **WHEN** an organizer sends the request with empty or missing `memberIds` for a project that shortlists Mia
- **THEN** Adunata answers with status 422 and the code `required`, and Mia stays on the shortlist

#### Scenario: No gathering takes responses
- **WHEN** the only gathering of the project was cancelled after the dialog opened and the request names the shortlisted Mia
- **THEN** Adunata answers with status 422 and the code `noOpenGathering`, Mia stays on the shortlist and no mail is queued

### Requirement: Button "Send invitations" in the section "Shortlisted"
The box of the section "Shortlisted" SHALL offer "Send invitations ({count})", in German "Einladungen senden ({count})", with the variant `outline`. It SHALL stand to the right of "Not invited yet". On a page so narrow that its sections run edge to edge it SHALL always stand below that text. On a wider page it SHALL stand below it only when both do not fit side by side. `{count}` SHALL be part of the accessible name.

#### Scenario: Wide and narrow
- **WHEN** a project with an upcoming gathering that takes responses shortlists 21 active members and its page is shown at 1280 px and at 390 px
- **THEN** "Send invitations (21)" stands to the right of "Not invited yet" at 1280 px and below it at 390 px, above the names both times

#### Scenario: Primary button of the page
- **WHEN** an organizer opens that page
- **THEN** "Shortlist members" is still the only button of the page with the variant `primary`

### Requirement: Recipients of the send from the shortlist
The recipients SHALL be the shortlisted members who are active and not taken off every gathering. The number in the button SHALL count only them, also while the button is disabled. Without a recipient the button and its reason SHALL be missing.

#### Scenario: Members without a mail
- **WHEN** a project shortlists 5 members, one of them inactive and another one taken off every gathering
- **THEN** the heading reads "Shortlisted (5)" and the button "Send invitations (3)"

#### Scenario: No recipient
- **WHEN** a project shortlists only inactive members and members taken off every gathering
- **THEN** the box shows "Not invited yet" and the names without a button "Send invitations"

### Requirement: Button "Send invitations" without an open gathering
Without a gathering of the project that takes responses the button SHALL have `aria-disabled="true"`, SHALL stay focusable, SHALL open nothing when pressed and SHALL have the sentence "Create an upcoming gathering first.", in German "Lege zuerst ein kommendes Treffen an.", below it as its `aria-describedby`.

#### Scenario: Project without a gathering
- **WHEN** a project without a gathering shortlists 21 active members and an organizer presses "Send invitations (21)"
- **THEN** no dialog opens, and the button has `aria-disabled="true"` and "Create an upcoming gathering first." below it as its description

#### Scenario: Only a begun gathering
- **WHEN** the only gathering of the project has begun
- **THEN** the button is disabled with the same sentence

### Requirement: Button "Send invitations" without the gatherings
While the gatherings of the project have not loaded or cannot load, the button SHALL be missing, because the page then knows neither their number nor whether one takes responses.

#### Scenario: Gatherings fail
- **WHEN** the server answers the gatherings of a project that shortlists 3 active members with status 500 and then, after "Try again" in the section "Gatherings", with an upcoming gathering that takes responses
- **THEN** the box first shows the 3 names without the button and then "Send invitations (3)"

### Requirement: Dialog "Send invitations?"
The button SHALL open a `Dialog` titled "Send invitations?", in German "Einladungen senden?", with "{count} members receive an invitation to the project {name} with {gatherings} gatherings by mail.", in German "{count} Mitglieder bekommen per Mail eine Einladung zum Projekt {name} mit {gatherings} Treffen.". `{gatherings}` SHALL count the gatherings neither cancelled nor ended. It SHALL offer "Back", in German "Zurück", and "Send invitations", in German "Einladungen senden".

#### Scenario: Several members and gatherings
- **WHEN** an organizer presses "Send invitations (4)" on the page of Weihnachtsoratorium, which has 4 upcoming gatherings, a past and a cancelled one
- **THEN** the dialog reads "4 members receive an invitation to the project Weihnachtsoratorium with 4 gatherings by mail." and no request goes out

#### Scenario: One member and one gathering
- **WHEN** the dialog opens with one recipient for a project with one upcoming gathering
- **THEN** it reads "One member receives an invitation to the project Weihnachtsoratorium with one gathering by mail.", in German "Ein Mitglied bekommt per Mail eine Einladung zum Projekt Weihnachtsoratorium mit einem Treffen."

#### Scenario: One member and several gatherings
- **WHEN** the dialog opens with one recipient for a project with 4 upcoming gatherings
- **THEN** it reads "One member receives an invitation to the project Weihnachtsoratorium with 4 gatherings by mail.", in German "Ein Mitglied bekommt per Mail eine Einladung zum Projekt Weihnachtsoratorium mit 4 Treffen."

### Requirement: Names in the dialog "Send invitations?"
The dialog SHALL name the recipients as "Names in the dialog "Remind the line-up?"" describes. While it is open its text and its names SHALL stay those it opened with, and each send from it SHALL name exactly these members to the server.

#### Scenario: Twelve and thirteen recipients
- **WHEN** the dialog opens with 12 recipients, and another time with 13
- **THEN** with 12 the names stand as text joined by commas and "and", in German "und", and with 13 "Show names", in German "Namen zeigen", reveals them

#### Scenario: Shortlist changes behind the dialog
- **WHEN** the dialog names Mia and Ben, the page loads the shortlist again with Pia added and the organizer presses "Send invitations"
- **THEN** the dialog still names Mia and Ben, and the request holds exactly their ids

### Requirement: Focus and closing of the dialog "Send invitations?"
The dialog SHALL place the focus and close as the dialog "Remind the line-up?" does, before, during and after a failed send, with "Send invitations" in place of "Send reminders". When the page no longer offers the button, a dialog that closes without a send SHALL put the focus on the main heading of the page. The focus SHALL also move there when the button has the focus and the page stops offering it. A button that only becomes disabled SHALL keep the focus.

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and presses Enter, another time Escape and another time clicks outside it
- **THEN** the focus first lies on "Back", each time the dialog closes, the focus returns to "Send invitations ({count})" and no request goes out

#### Scenario: Close attempt during the send
- **WHEN** an organizer presses "Send invitations" in the dialog and then Escape before the server answers
- **THEN** the dialog stays open, and "Back" and "Send invitations" are disabled

#### Scenario: Button with the focus goes
- **WHEN** the focus is on "Send invitations (2)" and the page reads its data again after another organizer invited both members
- **THEN** the page offers no button "Send invitations" and the main heading has the focus

#### Scenario: Button with the focus becomes disabled
- **WHEN** the focus is on "Send invitations (2)" and the page reads its data again after the only gathering was cancelled
- **THEN** the button has `aria-disabled="true"` and still has the focus

### Requirement: Notice after a send from the shortlist
After a successful send the dialog SHALL close and the page SHALL show the alert `invitations-sent` with the count of the server, such as "4 members invited.", in German "4 Mitglieder eingeladen.", at the place and in the form of "Notice after reminding the line-up". It SHALL take the focus. The sections "Shortlisted" and "Asked" SHALL then show the state after the send.

#### Scenario: Sent
- **WHEN** a project shortlists 4 active members and an inactive one, and an organizer sends the 4 invitations
- **THEN** the dialog closes, "4 members invited." holds the focus, the section reads "Shortlisted (1)" without the button, and the trigger reads "Asked (4)"

#### Scenario: Nobody left
- **WHEN** another organizer sent the same invitations after the dialog opened and the organizer confirms
- **THEN** the dialog closes, no further mail is queued and "Nobody new to invite.", in German "Niemand Neues einzuladen.", holds the focus

### Requirement: Failed send from the shortlist
When a send fails, the dialog SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`. An unknown project SHALL give "This project no longer exists.". A send that Adunata refuses or that fails before it is stored SHALL change nothing.

#### Scenario: Server fails
- **WHEN** the server answers the send with status 500 and an identifier
- **THEN** the dialog stays open with its names and "This did not work. If it happens again, tell the operator the error {id}."

#### Scenario: Database fails in the middle
- **WHEN** the database fails after the first of two mails is queued
- **THEN** both members stay on the shortlist, nobody is asked and the outbox holds no new mail

#### Scenario: Project deleted meanwhile
- **WHEN** the server answers the send with status 404
- **THEN** the dialog stays open and shows "This project no longer exists."

### Requirement: Reading the page again after a failed send from the shortlist
After a failed send, unless the project is gone or the session ended, the page SHALL read its data again. The dialog SHALL stay open with its error, also when the page then no longer offers the button or shows no box.

#### Scenario: Lost answer of a send that took effect
- **WHEN** a project shortlists Mia and Ben, the server invites both, the answer is lost and the page has read its data again
- **THEN** the dialog still shows "The server did not answer. Try again in a moment.", and behind it the section reads "Shortlisted (0)" and the trigger "Asked (2)"

#### Scenario: Closing after the lost answer
- **WHEN** the organizer then presses "Back"
- **THEN** the dialog closes, the page offers no button "Send invitations" and the main heading has the focus

#### Scenario: Second press after the lost answer
- **WHEN** the organizer presses "Send invitations" in that dialog once more instead
- **THEN** no further mail is queued, the links of the first mails still work and "Nobody new to invite." holds the focus

#### Scenario: Lost request
- **WHEN** the request never reached the server
- **THEN** the dialog shows the same error, both members are still under "Shortlisted (2)" and a second press invites them

### Requirement: Size of the send from the shortlist
At 320 px and at 390 px with text at 200 % the button, its reason, the mark of a member and the dialog SHALL be visible as a whole and the page SHALL scroll only vertically.

#### Scenario: Long name of the project
- **WHEN** the project has a name of 100 characters without spaces and the dialog opens at 320 px
- **THEN** the whole name is visible and the dialog scrolls only vertically

### Requirement: Focus when a button that mails the line-up leaves the page
When a read of the line-up finds no recipient and "Notify line-up" or "Remind line-up" leaves the page while it holds the focus, the focus SHALL move to the main heading. The focus SHALL also be on the main heading when that read returns after the organizer closed the dialog without a successful send and before the focus is back on the button. The page SHALL keep its scroll position in both cases. When another element holds the focus as the button leaves, the focus SHALL stay there.

#### Scenario: Read returns after the dialog closed
- **WHEN** the answer to "Notify line-up (2)" is lost although the server notified both members, the organizer presses "Back" while the page still reads the line-up, the focus is back on "Notify line-up (2)" and the read then finds nobody left to notify
- **THEN** "Notify line-up" is missing and the main heading has the focus

#### Scenario: Reminder leaves the page
- **WHEN** the send of "Remind line-up (2)" fails, the organizer presses "Back" while the page still reads the line-up, the focus is back on "Remind line-up (2)" and the read then finds nobody left to remind
- **THEN** "Remind line-up" is missing and the main heading has the focus

#### Scenario: Read returns while the dialog closes
- **WHEN** the send of "Notify line-up (2)" fails, the organizer presses "Back" and the read finds nobody left to notify before the closing dialog has given the focus back
- **THEN** "Notify line-up" is missing and the main heading has the focus once the dialog is gone and the page does not scroll

#### Scenario: Organizer scrolled away from the button
- **WHEN** the organizer closed the dialog after a failed "Notify line-up (2)", scrolled down while the button kept the focus, and the read then finds nobody left to notify
- **THEN** the main heading has the focus and the page does not scroll

#### Scenario: Focus is elsewhere
- **WHEN** the organizer closed the dialog after a failed "Notify line-up (2)" and moved the focus to the link that edits the project, and the read then finds nobody left to notify
- **THEN** "Notify line-up" is missing and the link still has the focus

### Requirement: Focus after the session ended during a send to the line-up
When the server answers "Notify line-up" or "Remind line-up" with status 401 and the sign-in page opens, the dialog that leaves with the page SHALL NOT take the focus from the field for the mail address.

#### Scenario: Session ended during the send
- **WHEN** the organizer sends "Notify line-up (2)" and the server answers with status 401
- **THEN** the sign-in page opens and the field "Mail address", in German "Mailadresse", keeps the focus

### Requirement: Scroll position when "Send invitations" leaves the section "Shortlisted"
When the main heading of the page of a project takes the focus because the section "Shortlisted" no longer offers "Send invitations", the page SHALL keep its scroll position. This SHALL hold when the button leaves while it holds the focus and when the dialog "Send invitations?" closes without a successful send after the button left.

#### Scenario: Button leaves while it holds the focus
- **WHEN** the focus is on "Send invitations (2)", the organizer scrolled away from the button and the page reads its data again after another organizer invited both members
- **THEN** "Send invitations" is missing, the main heading has the focus and the page does not scroll

#### Scenario: Dialog closes after the button left
- **WHEN** the answer to "Send invitations (2)" is lost although the server invited both members, the page has read its data again and the organizer presses "Back"
- **THEN** the dialog closes, the main heading has the focus and the page does not scroll

### Requirement: Old address of the page that invited members
The address `/projects/<id>/invite`, with or without `?step=check`, SHALL open the page of the project, whether or not a gathering takes responses. In the browser history the page of the project SHALL take the place of the old address.

#### Scenario: Old address
- **WHEN** an organizer opens `/projects/7/invite`, and another time `/projects/7/invite?step=check`, of an existing project
- **THEN** the page of the project shows and the address is `/projects/7`

#### Scenario: Back from the old address
- **WHEN** an organizer opens `/projects/7/invite` from the list of gatherings and goes back once in the browser
- **THEN** the list of gatherings shows

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/99/invite` and no project has the id 99
- **THEN** the page reads "Perhaps the project was deleted.", as `/projects/99` does

### Requirement: Opening the dialog "Invite asked members again?"
"Invite again" in the section "Asked" SHALL open the dialog "Invite asked members again?" on the page of the project. Pressing it SHALL send no request and open no other page.

#### Scenario: Open the dialog
- **WHEN** an organizer presses "Invite again" in the section "Asked"
- **THEN** the dialog opens, the address stays `/projects/<id>` and no request goes out

### Requirement: Dialog "Invite asked members again?"
The dialog SHALL be a `Dialog` titled "Invite asked members again?", in German "Angefragte erneut einladen?". It SHALL offer "Back", in German "Zurück", and "Invite again", in German "Erneut einladen". Without a ticked member "Invite again" SHALL be disabled.

#### Scenario: Open dialog
- **WHEN** an organizer presses "Invite again" in the section "Asked" of a project with 6 active asked members
- **THEN** the dialog shows its title, its text, 6 ticked checkboxes, "Back" and "Invite again"

#### Scenario: No tick
- **WHEN** the organizer clears every tick
- **THEN** "Invite again" is disabled, and it is enabled again once one member is ticked

### Requirement: Text of the dialog "Invite asked members again?"
The dialog SHALL read "{count} members receive another invitation to the project {name} by mail. An old link stops working then.", in German "{count} Mitglieder bekommen per Mail noch einmal eine Einladung zum Projekt {name}. Ein alter Link funktioniert dann nicht mehr.". `{count}` SHALL be the number of ticked members at every moment.

#### Scenario: Number follows the ticks
- **WHEN** the dialog of Weihnachtsoratorium opens with 6 members and the organizer clears one tick
- **THEN** its text starts with "6 members receive another invitation to the project Weihnachtsoratorium by mail." and then with "5 members receive"

#### Scenario: One member
- **WHEN** one member is ticked
- **THEN** the text reads "One member receives another invitation to the project Weihnachtsoratorium by mail. An old link stops working then.", in German "Ein Mitglied bekommt per Mail noch einmal eine Einladung zum Projekt Weihnachtsoratorium. Ein alter Link funktioniert dann nicht mehr."

#### Scenario: No member
- **WHEN** no member is ticked
- **THEN** the text starts with "0 members receive", in German "0 Mitglieder bekommen"

### Requirement: Members in the dialog "Invite asked members again?"
The dialog SHALL list the active asked members in the order of the section "Asked", each with a checkbox. Every checkbox SHALL be ticked each time the dialog opens. A member with stored declines SHALL carry the text of the section, such as "declines 2 gatherings", in German "sagt 2 Treffen ab". While the dialog is open the list SHALL stay the one it opened with.

#### Scenario: Active and inactive members
- **WHEN** a project has the active asked members Ben Adler and Mia Zander, who declined 2 gatherings, and the inactive asked member Tom, and the dialog opens
- **THEN** it lists "Ben Adler" and then "Mia Zander" with "declines 2 gatherings", both ticked, and does not list Tom

#### Scenario: Press on the name
- **WHEN** an organizer presses the name of a member in the dialog
- **THEN** the tick of that member changes

#### Scenario: Opened again
- **WHEN** an organizer clears a tick, closes the dialog with "Back" and opens it again
- **THEN** every member is ticked

#### Scenario: Asked members change behind the dialog
- **WHEN** the page loads the asked members again with Pia added while the dialog lists Ben and Mia, with the tick of Mia cleared
- **THEN** the dialog still lists only Ben and Mia, and Mia stays without a tick

### Requirement: Size of the dialog "Invite asked members again?"
A list that does not fit SHALL scroll inside the dialog for any number of members, so that text and buttons stay in view. A list that fits SHALL take no more height than its rows need. Only where text and buttons leave no room for the list, such as with enlarged text, MAY the whole dialog scroll. One or two members SHALL then show as whole rows. The dialog SHALL never scroll sideways or cut a name.

#### Scenario: Sixty members
- **WHEN** the dialog opens with 60 members at 1280 × 800 px and at 390 × 844 px
- **THEN** "Back" and "Invite again" are visible without scrolling, before and after the list is scrolled to its last member

#### Scenario: Keyboard
- **WHEN** an organizer moves the focus with Tab to the last of 60 checkboxes
- **THEN** the list has scrolled, and the checkbox and its focus mark are visible as a whole

#### Scenario: Long names
- **WHEN** a member has a last name of 100 characters without spaces and the project a name of the same length, at 320 px and at 390 px with text at 200 %
- **THEN** both names are visible as a whole, every control can be reached and nothing scrolls sideways

#### Scenario: Two members with long names
- **WHEN** the dialog opens at 320 × 568 px with two members whose last names have 100 characters without spaces and the name of the project fits on one line
- **THEN** the title, "Back" and "Invite again" are visible as a whole at the same time, the list scrolls to the end of the second name and the dialog itself does not scroll

#### Scenario: Short list
- **WHEN** the dialog opens at 390 × 844 px with one member, and once more with two, whose names each fit on one line
- **THEN** the list ends right below its last row and does not scroll

#### Scenario: Few members with enlarged text
- **WHEN** the dialog shows one or two members, with short names or with last names of 100 characters, at 390 × 844 px with text at 200 %
- **THEN** the whole dialog scrolls, the list shows every row at its full height and does not scroll itself, and each checkbox can be reached with its focus mark visible as a whole

#### Scenario: Low window
- **WHEN** the dialog shows two members with last names of 100 characters at 320 px in a window that leaves 100 px for the list, which is less than one of its rows needs
- **THEN** the list scrolls and the dialog does not

#### Scenario: Lost room without a failure
- **WHEN** the dialog shows its title, no sending has failed, the keyboard has not moved the focus and the window becomes so low that text and buttons leave no room for the list
- **THEN** the title stays visible as a whole

#### Scenario: Failed sending
- **WHEN** the dialog shows two members with last names of 100 characters at 320 px, sending fails, the message takes the last room of the list or the list had no room before, and message and buttons fit into the dialog together
- **THEN** the message, "Back" and "Invite again" are visible as a whole without the organizer scrolling

#### Scenario: Three members with enlarged text
- **WHEN** the dialog shows three members, two of them with last names of 100 characters, at 390 × 844 px with text at 200 %
- **THEN** the list is 8 rem high and scrolls, and each checkbox can be reached with its focus mark visible as a whole

### Requirement: Focus while the dialog "Invite asked members again?" changes its room
When the room for the rows of one or two members changes, a focused checkbox SHALL stay in view, and so SHALL a button with keyboard focus, except when the message of a failed send appears.

#### Scenario: Window without room for the list
- **WHEN** the dialog shows two members with last names of 100 characters at 320 px in a window that leaves 100 px for the list, the focus is on the second checkbox, the window becomes so low that text and buttons leave no room for the list, and then grows again
- **THEN** the list first shows both rows at their full height while the whole dialog scrolls, after that the list scrolls and the dialog does not, and the checkbox and its focus mark are visible as a whole each time

#### Scenario: Lost room with a focused button
- **WHEN** an organizer has moved the focus to "Back" with the keyboard and the window becomes so low that text and buttons leave no room for the list
- **THEN** "Back" and "Invite again" are visible as a whole

### Requirement: Focus and closing of the dialog "Invite asked members again?"
The dialog SHALL place the focus and close as "Focus and closing of the dialog "Send invitations?"" describes, with "Invite again" in the section "Asked" as the button that opened it. While the send runs the checkboxes SHALL be disabled too, and "Invite again" in the section SHALL stay locked when the organizer leaves the page and comes back.

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and presses Enter, another time Escape and another time clicks outside it
- **THEN** the focus first lies on "Back", each time the dialog closes, the focus returns to "Invite again" in the section and no request goes out

#### Scenario: During the send
- **WHEN** an organizer presses "Invite again" in the dialog and then Escape before the server answers
- **THEN** the dialog stays open, and "Back", "Invite again" and every checkbox are disabled

#### Scenario: Page left during the send
- **WHEN** an organizer presses "Invite again" in the dialog, goes back and then forward in the browser before the server answers and presses "Invite again" in the section
- **THEN** no dialog opens and no second request goes out, and after the answer "Invite again" in the section is enabled

#### Scenario: Button gone
- **WHEN** the page no longer offers "Invite again" in the section, because it read its data again after a failed send, and the organizer presses "Back"
- **THEN** the dialog closes and the main heading has the focus

### Requirement: Notice after inviting asked members again
"Invite again" in the dialog SHALL send `POST /api/projects/{id}/invitations` with exactly the ticked members. After a successful send the dialog SHALL close, the page SHALL read its data again, and the alert `invitations-sent` with the count of the server SHALL show and take the focus as "Notice after a send from the shortlist" describes. With the count 0 the alert SHALL read "No invitation went out.", in German "Es ging keine Einladung hinaus.", in place of the text of `invitations-sent`.

#### Scenario: Sent without one member
- **WHEN** the dialog lists Ben, Mia and Pia, and an organizer clears the tick of Pia and presses "Invite again"
- **THEN** one request goes out that names only Ben and Mia, the dialog closes, "2 members invited.", in German "2 Mitglieder eingeladen.", holds the focus, and the outbox holds one mail "Invite again" for each of the two and none for Pia

#### Scenario: Link of a member without a tick
- **WHEN** that send has succeeded
- **THEN** the old links of Ben and Mia no longer work, and the link of Pia still works

#### Scenario: Member who joined meanwhile
- **WHEN** Mia joined the line-up after the dialog opened and the organizer sends to Ben and Mia
- **THEN** Mia gets no mail and the notice reads "One member invited."

#### Scenario: Only member joined meanwhile
- **WHEN** the dialog lists only Mia, she joins the line-up after it opened and the organizer presses "Invite again"
- **THEN** Mia gets no mail, the dialog closes and the notice "No invitation went out." holds the focus

### Requirement: Failed send of the dialog "Invite asked members again?"
When the send fails, the dialog SHALL stay open with its ticks and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`. An unknown project SHALL give "This project no longer exists.". A send that Adunata refuses or that fails before it is stored SHALL change nothing.

#### Scenario: Server fails
- **WHEN** the tick of Pia is cleared and the server answers the send with status 500 and an identifier
- **THEN** the dialog stays open, Pia is still without a tick, and it shows "This did not work. If it happens again, tell the operator the error {id}."

#### Scenario: No gathering takes responses any more
- **WHEN** the server answers the send with status 422 and the code `noOpenGathering`
- **THEN** the dialog stays open with its ticks and shows "No gathering of this project takes responses at the moment.", in German "Zurzeit nimmt kein Treffen dieses Projekts Antworten an."

#### Scenario: Project deleted meanwhile
- **WHEN** the server answers the send with status 404
- **THEN** the dialog stays open and shows "This project no longer exists."

### Requirement: Reading the page again after a failed "Invite again" from the section "Asked"
After a failed send, unless the project is gone or the session ended, the page SHALL read its data again. The dialog SHALL stay open with its ticks and its error, also when the page then shows no section "Asked" or no button "Invite again".

#### Scenario: Lost answer
- **WHEN** the server invites Ben and Mia again, the answer is lost and the page has read its data again
- **THEN** the dialog still lists both with their ticks and shows "The server did not answer. Try again in a moment."

#### Scenario: Section gone behind the dialog
- **WHEN** the send fails with status 500 and the page then reads that nobody is asked any more
- **THEN** the page shows no section "Asked", and the dialog stays open with its error

### Requirement: "Notify line-up" as the first action of the section "Line-up"
"Notify line-up ({count})" SHALL stand first, before "Remind line-up ({count})" and "Set line-up". No action of the section SHALL have the variant `primary`.

#### Scenario: Order with all three actions
- **WHEN** an organizer opens the page of a project with 3 recipients of the notification and 2 recipients of the reminder
- **THEN** the section offers "Notify line-up (3)", "Remind line-up (2)" and "Set line-up" in this order, and none of them has the variant `primary`

### Requirement: Only primary button of the page of a project
"Shortlist members" SHALL be the only button of the page of a project with the variant `primary`, whatever the project holds. "Create gathering" SHALL have the variant `outline`.

#### Scenario: Every state of the page
- **WHEN** an organizer opens the page of a project without a gathering, of one with an upcoming gathering and nobody shortlisted, of one with shortlisted members and of one whose gatherings are all past
- **THEN** on each of them "Shortlist members" is the only button with the variant `primary`

### Requirement: "Remind line-up" after a return during the send
While the reminders of a project are being sent, "Remind line-up" on the page of that project SHALL stay locked when the organizer leaves the page and comes back without a reload. It SHALL then show the sign that "Sign of a running request" of `user-interface` describes, counted from the press in the dialog. Once the send has ended, the button SHALL be enabled again. The running reminder SHALL lock neither "Notify line-up" on the page opened again nor a button of another project.

#### Scenario: Page left during the reminder
- **WHEN** an organizer presses "Send reminders" in the dialog, goes back and then forward in the browser before the server answers and presses "Remind line-up"
- **THEN** the button has `aria-disabled="true"`, no dialog opens and the server has received exactly one `POST /api/projects/{id}/reminders`

#### Scenario: Reminder ends after the return
- **WHEN** the organizer has come back during the send, the server then answers with status 201 or 500 and the project still has a recipient of the reminder
- **THEN** "Remind line-up" is enabled and a press on it opens the dialog without an error

#### Scenario: Notification after the return
- **WHEN** the organizer has come back during the send and the line-up has a member to notify
- **THEN** "Notify line-up" is enabled and a press on it opens its dialog

#### Scenario: Another project during the reminder
- **WHEN** an organizer sends the reminders of one project and opens the page of another project with a recipient of the reminder before the server answers
- **THEN** "Remind line-up" is enabled there

### Requirement: Sheet music in the section "Line-up"
The section "Line-up" on the page of a project SHALL show, muted, below the heading and the line about inactive members and before the actions, how many members of the line-up use sheet music on paper, how many use it digitally and for how many the form is not specified. Inactive members SHALL count, as in the heading. A part with 0 SHALL be left out. While no member of the line-up has a sheet music form, the line SHALL be missing.

#### Scenario: All three parts
- **WHEN** the line-up holds 25 members, of whom 15 use paper, 7 use digital sheet music and 3 have no form specified
- **THEN** the line reads "Sheet music: 15 on paper, 7 digital, 3 not specified", in German "Noten: 15 auf Papier, 7 digital, 3 ohne Angabe"

#### Scenario: Part with 0
- **WHEN** the line-up holds 4 members on paper and 1 without a form
- **THEN** the line reads "Sheet music: 4 on paper, 1 not specified", in German "Noten: 4 auf Papier, 1 ohne Angabe"

#### Scenario: No form specified
- **WHEN** the line-up holds 5 members and none has a sheet music form
- **THEN** the section shows no line about sheet music

#### Scenario: Empty line-up
- **WHEN** the line-up holds no members
- **THEN** the section shows no line about sheet music

#### Scenario: Inactive member
- **WHEN** the line-up holds 2 members on paper and one of them is inactive
- **THEN** the line reads "Sheet music: 2 on paper" and stands below "one of them inactive"

#### Scenario: Shortlisted and asked members
- **WHEN** the line-up holds 1 member on paper and a shortlisted and an asked member use digital sheet music
- **THEN** the line reads "Sheet music: 1 on paper"

#### Scenario: Form changed
- **WHEN** an organizer changes the form of a member of the line-up from paper to digital and returns to the page of the project
- **THEN** the line counts the member as digital

### Requirement: Skeleton of the page behind a link to a project
The skeleton of the page behind a link to a project SHALL show a card with the title and the span and below it two cards in the form of a gathering, each with the place, the title, the day strip and three answers. The client does not know the number of gatherings or the lines below the span, so what stands below the span MAY move when the answer arrives. The device SHALL remember nothing for this skeleton.

#### Scenario: Three cards
- **WHEN** the skeleton of the page shows
- **THEN** it holds exactly three cards, the first with a bar for the title and one for the span, the other two with bars for place, title, day strip and three answers each

#### Scenario: Project with one gathering
- **WHEN** the skeleton shows at 1280 px and at 390 px and the answer is a project with one gathering and a name and a span of one line each
- **THEN** title and span have the same top edge before and after, within 1 px, and one card of a gathering stands below the first card

#### Scenario: Nothing remembered
- **WHEN** a member has opened a link to a project on a device without a record of "Remembered shape" of `user-interface`
- **THEN** the local storage still holds no such record

### Requirement: Legal links within the wait of the page of a project
When the project arrives within 1 second after the client opened the link, the page SHALL wait for the legal links until they arrive, fail for good or the second is over, because the sentence with the contact in the first card needs them. It SHALL then appear without a skeleton. Legal links that arrive later SHALL add the sentence, and without them it SHALL be missing. The failure of the project and the page of an invalid link SHALL not wait for them.

#### Scenario: Legal links arrive within the second
- **WHEN** a member of the line-up opens the link, the project has its answer after 0.3 seconds and the legal links with a contact mail address have theirs after 0.6 seconds
- **THEN** the page appears after 0.6 seconds together with the sentence about the contact

#### Scenario: Legal links are slow
- **WHEN** the project has its answer after 0.3 seconds and the legal links have none after 1 second
- **THEN** the page appears 1 second after the link was opened, without a skeleton and without the sentence about the contact
- **AND** the sentence appears once the legal links arrive

#### Scenario: Project arrives after the second
- **WHEN** the skeleton has stood for 500 milliseconds, the project arrives and the legal links have no answer
- **THEN** the page replaces the skeleton at once

### Requirement: One wait for a gathering that moved into a project
When the response page asks for the project of an old link, both requests and the change to the page of the project SHALL belong to one wait. The clock SHALL not start again, a skeleton that stands SHALL stay until the page of the project shows, and no empty main area SHALL follow a skeleton. The legal links count within the same second as on the page of the project.

#### Scenario: Both answers within the second
- **WHEN** a member opens an old link, the request for the invitation has its answer 404 after 0.4 seconds and the requests for the project and the legal links have theirs after 0.8 seconds
- **THEN** the page of the project appears without a skeleton

#### Scenario: Project is slow
- **WHEN** the request for the invitation has its answer 404 after 0.9 seconds and the request for the project has none
- **THEN** the skeleton of the response page appears 1 second after the link was opened
- **AND** it stays without a gap until the page of the project replaces it

#### Scenario: Answer 404 while the skeleton stands
- **WHEN** the skeleton of the response page stands and the request for the invitation has its answer 404
- **THEN** the same skeleton stays while the client asks for the project

#### Scenario: Project arrives right after the skeleton
- **WHEN** the project arrives 100 milliseconds after the skeleton appeared
- **THEN** the page of the project shows 500 milliseconds after the skeleton appeared

#### Scenario: Retry leads to the project
- **WHEN** the request for the invitation failed with status 500, the member presses "Try again", in German "Erneut versuchen", the invitation has its answer 404 and the project has none after 1 second
- **THEN** the notice of "Page that does not load" still stands without a skeleton, and the page of the project replaces it once the project arrives

### Requirement: Announcement of a gathering that moved into a project
The region of "Announcement of the loading" of `user-interface` SHALL speak for the response page and the page of the project as for one page when the skeleton of the response page leads to the project. A response page that already showed SHALL lead to the project without a skeleton and with an empty region.

#### Scenario: Skeleton leads to the project
- **WHEN** the skeleton of the response page stands and the project arrives
- **THEN** the region says "The page is loading." once and then "Everything is loaded.", in German "Alles ist geladen."

#### Scenario: Gathering moves while its page shows
- **WHEN** the response page showed after its skeleton, the gathering joins a project and the client loads the page again
- **THEN** the page of the project opens, no skeleton appears and the region is empty

### Requirement: Scroll position after a failed send of the dialog "Invite asked members again?"
With one or two members, the dialog SHALL scroll to the message of a failed send only when the message appears or the list changes between scrolling and full height. Message and buttons SHALL then be visible as a whole, or the message SHALL start at the top of the dialog where both do not fit. Other changes of size SHALL leave the scroll position alone, except to keep a focused control in view as "Focus while the dialog "Invite asked members again?" changes its room" describes.

#### Scenario: Member unticked after a failed send
- **WHEN** the whole dialog scrolls with two members, a send has failed, the organizer scrolls up and clears a tick in a browser that does not focus a pressed checkbox, and the question then wraps onto another number of lines while the list keeps its full height
- **THEN** the dialog does not scroll to its end, and the pressed checkbox is visible as a whole

#### Scenario: Window changes after the organizer scrolled up
- **WHEN** the whole dialog scrolls, a send started with the pointer has failed, the organizer scrolls to the title and the height of the window changes while the list keeps its full height
- **THEN** the title stays visible as a whole

#### Scenario: Message and buttons higher than the dialog
- **WHEN** a send fails, started once with the pointer and once with Enter, in a window so low that message and buttons together are higher than the dialog
- **THEN** the upper edge of the message is visible at the top of the dialog without the organizer scrolling, and the dialog scrolls on to "Back" and "Invite again"

#### Scenario: Second failed send
- **WHEN** message and buttons together are higher than the dialog, a send has failed, the organizer scrolls on to the buttons and sends again with Enter, and the second send fails at once with the same message
- **THEN** the upper edge of the message is visible at the top of the dialog, and a later change of the height of the window that leaves the list at its full height does not move a dialog that the organizer has scrolled to its title and in which no control has the focus

### Requirement: Room for the list of the dialog "Invite asked members again?" beside a scroll bar
With one or two members, whether the list or the whole dialog scrolls SHALL NOT depend on whether the dialog showed a scroll bar before. This SHALL hold also where scroll bars take up width. Only where the room for the list is within 2 px of the height at which the part that scrolls changes MAY the dialog keep the part that scrolled before.

#### Scenario: Window grows again
- **WHEN** scroll bars take up width, the dialog opens with two members whose last names have 100 characters in a window where the list scrolls and the dialog does not, the window becomes so low that the whole dialog scrolls and then grows back to its first size
- **THEN** the list scrolls, the dialog does not, and the title, "Back" and "Invite again" are visible as a whole at the same time

#### Scenario: Question that wraps beside a scroll bar
- **WHEN** scroll bars take up width, the question needs one more line in a dialog narrowed by a scroll bar, and the dialog opens in a window and once more reaches the same size of the window from a lower one
- **THEN** the same part scrolls both times, either the list or the whole dialog
