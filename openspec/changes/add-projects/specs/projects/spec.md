## Purpose
Keeps the projects of an ensemble, collections of gatherings with a name and a description, their span and order, and the pages where organizers create, read, change and delete them.

## ADDED Requirements

### Requirement: Project data
A project SHALL have a name and an optional description and no other data of its own. The name SHALL have 1 to 100 characters after trimming and SHALL be unique among projects, ignoring case. The description SHALL have at most 2000 characters. Only an organizer with a session SHALL read, create, change or delete a project. Creating, changing or deleting a project SHALL send no mail.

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
- **WHEN** a request to any route of the projects comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Deleting sends no mail
- **WHEN** an organizer creates, changes and deletes a project
- **THEN** the outbox of mails holds no new mail

#### Scenario: Deleting keeps the gatherings
- **WHEN** an organizer deletes a project with a gathering to which members are invited and some responded
- **THEN** the gathering stays with every invitation and response, lies in no project any more and the outbox of mails holds no new mail

### Requirement: Span and order of projects
A project SHALL begin with the first day of its first gathering and SHALL end with the last day of its last gathering, counting cancelled gatherings. Projects MAY overlap. A project SHALL be past once the last day of its last gathering has passed in the time zone of the instance, and current otherwise. A project without a gathering SHALL be current. The next gathering of a project SHALL be its first gathering by first day that is neither cancelled nor ended. Current projects SHALL have one order wherever Adunata lists them: projects without a gathering first, the newest first, then projects with a next gathering by the first day of that gathering, then current projects whose gatherings that have not ended are all cancelled, by their last day. The API SHALL list the current projects in this order, followed by the past projects with the latest last day first.

#### Scenario: Span with a cancelled gathering at either end
- **WHEN** a project has a cancelled gathering from 1 to 2 March, a gathering from 10 to 12 March and a cancelled gathering from 20 to 21 March
- **THEN** the project spans from 1 to 21 March and its next gathering is the one from 10 to 12 March

#### Scenario: Past project
- **WHEN** the last day of the last gathering of a project was yesterday
- **THEN** the project is past

#### Scenario: Project without a gathering
- **WHEN** a project has no gathering
- **THEN** it is current, has no span and stands before every project with a gathering, after newer projects without a gathering

#### Scenario: Order of current projects
- **WHEN** project A has its next gathering in two weeks, project B in one week and project C has only a cancelled gathering next week
- **THEN** the order is B, A, C

### Requirement: Form of a project
The form SHALL live at `/projects/new` for a new project and at `/projects/<id>/edit` for an existing one, in reading width. From top it SHALL show the heading "Create project", in German "Projekt anlegen", or "Edit Weihnachtsoratorium" for the project Weihnachtsoratorium, in German "Weihnachtsoratorium bearbeiten", then a region with `role="alert"` that exists before any failure, then the field "Name", in German "Name", and the field "Description", in German "Beschreibung", as a text area of six rows, neither with a hint, then "Save", in German "Speichern", and "Cancel", in German "Abbrechen". The form of an existing project SHALL end with the section "Delete project", in German "Projekt löschen". While a save runs every field and button SHALL be disabled. "Cancel" SHALL open the gathering list from a new project and the page of the project from an existing one. The form of a deleted or unknown project SHALL redirect to the gathering list, also when the project is deleted while its form is open and the organizer saves it.

#### Scenario: New project
- **WHEN** an organizer opens `/projects/new`
- **THEN** the page shows the heading "Create project", the fields "Name" and "Description", "Save" and "Cancel" and no section "Delete project"

#### Scenario: Cancel a new project
- **WHEN** an organizer presses "Cancel" in the form of a new project
- **THEN** the gathering list opens and no project was stored

#### Scenario: Cancel an existing project
- **WHEN** an organizer presses "Cancel" in the form of the project Weihnachtsoratorium
- **THEN** the page of the project Weihnachtsoratorium opens

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/edit` for an id that no project has
- **THEN** the gathering list opens

#### Scenario: Saved after a deletion elsewhere
- **WHEN** another organizer deletes the project Weihnachtsoratorium while its form is open and the organizer presses "Save"
- **THEN** the gathering list opens

#### Scenario: Locked while saving
- **WHEN** an organizer presses "Save" and the server has not answered yet
- **THEN** the fields "Name" and "Description" and the buttons "Save" and "Cancel" are disabled

### Requirement: Errors in the form of a project
An empty name SHALL show "Fill in this field.", in German "Fülle dieses Feld aus.", at the field. A name longer than 100 characters SHALL show "This is too long.", in German "Das ist zu lang.". A taken name SHALL show "A project named Weihnachtsoratorium already exists. Choose another name.", in German "Ein Projekt mit dem Namen Weihnachtsoratorium gibt es schon. Wähle einen anderen Namen.", where Weihnachtsoratorium is the stored name. A description that is too long SHALL show "The description has 2010 characters. At most 2,000 are allowed.", in German "Die Beschreibung hat 2010 Zeichen. Erlaubt sind höchstens 2000.", for 2010 characters. A field with an error SHALL carry `aria-invalid="true"` and an `aria-describedby` that points to its error text, and the focus SHALL move to the first field with an error once the save has ended. A save that fails for another reason SHALL show "Something went wrong. Try again." as `error-unexpected` reads, as an error alert in the alert region, and every value SHALL stay.

#### Scenario: Empty name
- **WHEN** an organizer saves a new project with an empty name
- **THEN** the field "Name" has `aria-invalid="true"`, has the focus and shows "Fill in this field."

#### Scenario: Taken name
- **WHEN** an organizer saves a new project "weihnachtsoratorium" while a project "Weihnachtsoratorium" exists
- **THEN** the field "Name" has the focus and shows "A project named Weihnachtsoratorium already exists. Choose another name."

#### Scenario: Description too long
- **WHEN** an organizer saves a project with a description of 2010 characters
- **THEN** the field "Description" has the focus and shows "The description has 2010 characters. At most 2,000 are allowed."

#### Scenario: Unexpected failure
- **WHEN** the server answers a save with status 500
- **THEN** the alert region shows the text of `error-unexpected` and both fields keep their values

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
The section "Delete project", in German "Projekt löschen", SHALL show one sentence of consequence below its heading. For a project with several gatherings it SHALL read "The 4 gatherings stay with everyone who stands at them.", in German "Die 4 Treffen bleiben mit allen, die daran stehen.", with the number of gatherings. For a project with one gathering it SHALL read "The gathering stays with everyone who stands at it.", in German "Das Treffen bleibt mit allen, die daran stehen.". A project without a gathering SHALL show no sentence. Its button "Delete project" SHALL never ask for a confirmation. It SHALL turn into "Withdraw deletion", in German "Löschen widerrufen", with the seconds left for ten seconds, keep the variant `outline` and keep the focus. The number of seconds SHALL carry `aria-hidden`. While the period runs a region with `role="status"` SHALL read "Weihnachtsoratorium will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.", in German "Weihnachtsoratorium wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.". Pressing the button again SHALL keep the project and read "Weihnachtsoratorium stays.", in German "Weihnachtsoratorium bleibt.". When the period ends Adunata SHALL delete the project and open the gathering list with its notice. A failed deletion SHALL show the text of `error-unexpected` in a region with `role="alert"` of its own, and the project SHALL stay.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and waits ten seconds
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Withdraw
- **WHEN** an organizer presses "Delete project" and then "Withdraw deletion" within ten seconds
- **THEN** the project stays and the status region reads "Weihnachtsoratorium stays."

#### Scenario: Sentence of consequence
- **WHEN** an organizer opens the form of a project with 4 gatherings, then of a project with one gathering and then of a project without a gathering
- **THEN** the section "Delete project" reads "The 4 gatherings stay with everyone who stands at them.", then "The gathering stays with everyone who stands at it." and then no sentence

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected` in its own alert region and the form stays open

### Requirement: Page of a project
The page SHALL live at `/projects/<id>` in listing width and SHALL have no tiles and no key figures. Its head SHALL show the name as `h1` and directly below it, muted, the span and the number of gatherings as one block with the name, such as "Fri, December 4 – Sun, December 20, 2026, 4 gatherings", in German "Fr., 4. – So., 20. Dezember 2026, 4 Treffen", with the span as `gathering-saved` writes it and the number as `gatherings-count` writes it. Without a gathering the line SHALL read "No gatherings yet", in German "Noch keine Treffen". To the right SHALL stand "Edit project", in German "Projekt bearbeiten", with the variant `outline`, which opens the form of the project. In a narrow container the action SHALL break below the block and never between name and line. Below the head SHALL stand the notice after an action. Then SHALL follow the description in reading width with its line breaks. A description over 600 characters SHALL show eight lines and the button "Full description", in German "Ganze Beschreibung", which shows the rest. Without a description that part SHALL be left out. The browser tab SHALL show the name of the project. A deleted or unknown project SHALL redirect to the gathering list. A failed load of the page SHALL show the error of the route.

#### Scenario: Project without a description
- **WHEN** an organizer opens the page of a project without a description and without a gathering
- **THEN** the page shows the name as `h1`, "No gatherings yet" and "Edit project" and no part for a description

#### Scenario: Span and number in the head
- **WHEN** an organizer opens the page of a project with 4 gatherings from 4 to 20 December 2026
- **THEN** the line below the name reads "Fri, December 4 – Sun, December 20, 2026, 4 gatherings"

#### Scenario: Long description
- **WHEN** an organizer opens the page of a project with a description of 2000 characters
- **THEN** the description shows eight lines and the button "Full description", and pressing it shows the whole description with its line breaks

#### Scenario: Description changed elsewhere
- **WHEN** the page of a project shows a short description and a refetch brings a description of 2000 characters
- **THEN** the description shows eight lines and the button "Full description"

#### Scenario: Browser tab
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium
- **THEN** the title of the document names Weihnachtsoratorium

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>` for an id that no project has
- **THEN** the gathering list opens

### Requirement: Gatherings on the page of a project
Below the description the page SHALL show the section "Gatherings", in German "Treffen", as `h2` with "Create gathering", in German "Treffen anlegen", to the right of the heading with the variant `outline`. Below it SHALL stand "Upcoming", in German "Kommende", as `h3` in the sans serif with the weight 600, followed by the gatherings that are neither cancelled nor ended, by first day, as rows of the gathering list with date block, title as link to the overview, places, tally bar and counts. Without such a gathering the heading "Upcoming" SHALL be left out. A gathering that lies in other projects too SHALL name them in its row below the places, muted in small text, as "also in Passion", in German "auch in Passion", with several names joined as places are joined. With up to four upcoming gatherings all of them SHALL stand open. With five or more the next three SHALL stand open and the others SHALL stand in a collapsed area "More upcoming gatherings (2)", in German "Weitere kommende Treffen (2)". Past and cancelled gatherings SHALL stand in a collapsed area "Past and cancelled (3)", in German "Vergangen und abgesagt (3)", with the latest first day first. Both collapsed areas SHALL look like a year of past gatherings on the gathering list, with a chevron and a trigger that carries `aria-expanded`. Without a gathering the section SHALL show "No gatherings yet. Create one or tick this project in the form of an existing gathering.", in German "Noch keine Treffen. Lege eines an oder hake dieses Projekt im Formular eines vorhandenen Treffens an.", and "Create gathering" SHALL be the one action of the page with the variant `primary`. A failed load of the gatherings SHALL show the failure of a load with a way to try again.

#### Scenario: No gathering
- **WHEN** an organizer opens the page of a project without a gathering
- **THEN** the section "Gatherings" shows "No gatherings yet. Create one or tick this project in the form of an existing gathering." and "Create gathering" with the variant `primary`

#### Scenario: One gathering
- **WHEN** an organizer opens the page of a project with one upcoming gathering
- **THEN** "Upcoming" shows its row with the title as a link to its overview and there is no collapsed area

#### Scenario: Four upcoming gatherings
- **WHEN** an organizer opens the page of a project with four upcoming gatherings
- **THEN** all four rows stand open and there is no area "More upcoming gatherings"

#### Scenario: Five upcoming gatherings
- **WHEN** an organizer opens the page of a project with five upcoming gatherings
- **THEN** three rows stand open and the collapsed area reads "More upcoming gatherings (2)"

#### Scenario: Eight gatherings
- **WHEN** a project has five upcoming gatherings, two past gatherings and one cancelled gathering
- **THEN** three rows stand open, "More upcoming gatherings (2)" and "Past and cancelled (3)" are collapsed, and expanding the second shows the three rows

#### Scenario: Twenty gatherings
- **WHEN** a project has 14 upcoming gatherings and 6 past ones
- **THEN** three rows stand open, "More upcoming gatherings (11)" and "Past and cancelled (6)" are collapsed

#### Scenario: Only past gatherings
- **WHEN** every gathering of a project has ended
- **THEN** the section shows no heading "Upcoming" and only the collapsed area "Past and cancelled"

#### Scenario: Gathering in two projects
- **WHEN** a gathering of the project Weihnachtsoratorium lies in the project Passion too
- **THEN** its row on the page of Weihnachtsoratorium reads "also in Passion" below the places

#### Scenario: Failed load of the gatherings
- **WHEN** the server answers the gatherings of the project with status 500
- **THEN** the page shows the head and the failure of the load with a button to try again

### Requirement: Create a gathering from a project
"Create gathering" on the page of a project SHALL open the form of a new gathering with this project ticked. "Save" in that form SHALL open the page of the project with the notice of `gathering-saved`, such as "Probe, Sat, December 5, 2026 saved.", as a success alert with `data-arrival-focus`. "Cancel" in that form SHALL open the page of the project.

#### Scenario: Create from the project
- **WHEN** an organizer chooses "Create gathering" on the page of the project Weihnachtsoratorium
- **THEN** the form of a new gathering opens with Weihnachtsoratorium ticked

#### Scenario: Return after saving
- **WHEN** the organizer saves that gathering with the title "Probe" on 5 December 2026
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved." and lists the gathering under "Upcoming"

#### Scenario: Cancel returns to the project
- **WHEN** the organizer presses "Cancel" in that form
- **THEN** the page of the project opens

### Requirement: Narrow page of a project
A name of 100 characters and a description of 2000 characters SHALL wrap and never be cut. A title or a project name in a row of the section "Gatherings" SHALL wrap anywhere, and a button with a long text SHALL grow in height instead of overflowing. At 320 px and at 390 px with text at 200 % the page of a project and its form SHALL scroll only vertically.

#### Scenario: Long name on a narrow screen
- **WHEN** the page of a project with a name of 100 characters without spaces is shown at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar
