## Purpose
Keeps the projects of an ensemble, collections of gatherings with a name and a description, and the pages where organizers create, read, change and delete them.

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

### Requirement: Form of a project
The form SHALL live at `/projects/new` for a new project and at `/projects/<id>/edit` for an existing one, in reading width. From top it SHALL show the heading "Create project", in German "Projekt anlegen", or "Edit Weihnachtsoratorium" for the project Weihnachtsoratorium, in German "Weihnachtsoratorium bearbeiten", then a region with `role="alert"` that exists before any failure, then the field "Name", in German "Name", and the field "Description", in German "Beschreibung", as a text area of six rows, neither with a hint, then "Save", in German "Speichern", and "Cancel", in German "Abbrechen". The form of an existing project SHALL end with the section "Delete project", in German "Projekt löschen". While a save runs every field and button SHALL be disabled. "Cancel" SHALL open the gathering list from a new project and the page of the project from an existing one. The form of a deleted or unknown project SHALL redirect to the gathering list.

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

### Requirement: Deleting a project
The section "Delete project", in German "Projekt löschen", SHALL show no sentence of consequence. Its button "Delete project" SHALL never ask for a confirmation. It SHALL turn into "Withdraw deletion", in German "Löschen widerrufen", with the seconds left for ten seconds, keep the variant `outline` and keep the focus. The number of seconds SHALL carry `aria-hidden`. While the period runs a region with `role="status"` SHALL read "Weihnachtsoratorium will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.", in German "Weihnachtsoratorium wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.". Pressing the button again SHALL keep the project and read "Weihnachtsoratorium stays.", in German "Weihnachtsoratorium bleibt.". When the period ends Adunata SHALL delete the project and open the gathering list with its notice. A failed deletion SHALL show the text of `error-unexpected` in a region with `role="alert"` of its own, and the project SHALL stay.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and waits ten seconds
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Withdraw
- **WHEN** an organizer presses "Delete project" and then "Withdraw deletion" within ten seconds
- **THEN** the project stays and the status region reads "Weihnachtsoratorium stays."

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected` in its own alert region and the form stays open

### Requirement: Page of a project
The page SHALL live at `/projects/<id>` in listing width and SHALL have no tiles and no key figures. Its head SHALL show the name as `h1` and directly below it, muted, "No gatherings yet", in German "Noch keine Treffen", and to the right "Edit project", in German "Projekt bearbeiten", with the variant `outline`, which opens the form of the project. In a narrow container the action SHALL break below the name and the line. Below the head SHALL stand the notice after an action. Then SHALL follow the description in reading width with its line breaks. A description over 600 characters SHALL show eight lines and the button "Full description", in German "Ganze Beschreibung", which shows the rest. Without a description that part SHALL be left out. The browser tab SHALL show the name of the project. A deleted or unknown project SHALL redirect to the gathering list. A failed load SHALL show the error of the route.

#### Scenario: Project without a description
- **WHEN** an organizer opens the page of a project without a description
- **THEN** the page shows the name as `h1`, "No gatherings yet" and "Edit project" and no part for a description

#### Scenario: Long description
- **WHEN** an organizer opens the page of a project with a description of 2000 characters
- **THEN** the description shows eight lines and the button "Full description", and pressing it shows the whole description with its line breaks

#### Scenario: Browser tab
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium
- **THEN** the title of the document names Weihnachtsoratorium

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>` for an id that no project has
- **THEN** the gathering list opens

### Requirement: Narrow page of a project
A name of 100 characters and a description of 2000 characters SHALL wrap and never be cut. At 320 px and at 390 px with text at 200 % the page of a project and its form SHALL scroll only vertically.

#### Scenario: Long name on a narrow screen
- **WHEN** the page of a project with a name of 100 characters without spaces is shown at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar
