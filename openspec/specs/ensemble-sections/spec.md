# ensemble-sections Specification

## Purpose
Keeps the sections of an ensemble, its voice or instrument groups, with their names and the order that organizers set.

## Requirements

### Requirement: Section data
A section SHALL have a name and a position in the order of all sections. The name SHALL have 1 to 100 characters after trimming and SHALL be unique among sections, ignoring case. Adunata SHALL store the sections in the database, and no setting of the instance SHALL name them. Only organizers SHALL read or change sections.

#### Scenario: Add a section
- **WHEN** an organizer adds the section "Alt" while three sections exist
- **THEN** Adunata stores "Alt" as the fourth and last section

#### Scenario: Name taken
- **WHEN** an organizer saves a section named "alt" while a section "Alt" exists
- **THEN** Adunata refuses it with the code `taken` at the field `name` and names the conflicting name "Alt"

#### Scenario: Name too long
- **WHEN** an organizer saves a section whose name has 101 characters after trimming
- **THEN** Adunata refuses it with the code `tooLong` at the field `name`

#### Scenario: Empty name
- **WHEN** an organizer saves a section whose name holds only spaces
- **THEN** Adunata refuses it with the code `required` at the field `name`

#### Scenario: No organizer session
- **WHEN** a request to any route of the sections comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

### Requirement: Order of sections
An organizer SHALL be able to move a section one place up or down. The server SHALL keep the positions a strict order when several organizers move, add or delete sections at the same time. A move of the first section up or of the last section down SHALL change nothing. Deleting a section SHALL keep the order of the others.

#### Scenario: Move up
- **WHEN** the sections are Sopran, Alt, Tenor and Bass and an organizer moves Tenor up
- **THEN** the order is Sopran, Tenor, Alt and Bass

#### Scenario: First section up
- **WHEN** an organizer moves the first section up through the API
- **THEN** the order stays as it was

#### Scenario: Moves at the same time
- **WHEN** two organizers move sections of the same list at the same time
- **THEN** afterwards every section has a distinct position and the list holds each section once

### Requirement: Settings entry opens the sections
The header entry "Settings", in German "Einstellungen", SHALL open the list of sections at `/settings/sections`. The form of a new section SHALL live at `/settings/sections/new` and the form of an existing one at `/settings/sections/<id>`.

#### Scenario: Open the settings
- **WHEN** an organizer chooses "Settings", in German "Einstellungen", in the header
- **THEN** the list of sections opens at `/settings/sections`

### Requirement: List of sections
The list SHALL have the listing width, the main heading "Sections", in German "Register", and the page action "Add section", in German "Register hinzufügen", placed like the page action of the member list. Below the heading a line in the soft text colour SHALL say "This order applies wherever Adunata shows sections.", in German "Die Reihenfolge gilt überall, wo Adunata Register zeigt." Each row SHALL show the name as a link to the form of the section.

#### Scenario: English list
- **WHEN** an organizer with English as the language of the interface opens the list of sections while at least one section exists
- **THEN** the header shows "Settings" and the page shows the heading "Sections" and the page action "Add section"

### Requirement: Narrow list of sections
At a width of 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Narrow screen
- **WHEN** the list of four sections is shown at 390 px with text at 200 %
- **THEN** the page has no horizontal scrollbar

### Requirement: Move buttons of a row
Each row SHALL end with two icon buttons without a visible edge that move the section up and down, together and at the same place in every row. The buttons SHALL be named "Move Alt up", in German "Alt nach oben", and "Move Alt down", in German "Alt nach unten", for a section Alt. The button up of the first row and the button down of the last row SHALL be disabled.

#### Scenario: Rows in order
- **WHEN** an organizer opens the list with the sections Sopran, Alt, Tenor and Bass in this order
- **THEN** the rows show them in this order, the button "Move Sopran up", in German "Sopran nach oben", and the button "Move Bass down", in German "Bass nach unten", are disabled and every other move button is enabled

### Requirement: Moving a section in the list
After a move the list SHALL show the new order and a status region SHALL say where the section stands now, such as "Alt is now in place 1 of 4.", in German "Alt steht jetzt an Stelle 1 von 4." The focus SHALL stay on the pressed button of the moved section. When that button is now disabled, the focus SHALL move to the other move button of the same row.

#### Scenario: Move to the top
- **WHEN** the sections are Sopran, Alt, Tenor and Bass and an organizer presses "Move Alt up", in German "Alt nach oben"
- **THEN** Alt is the first row, the status region says "Alt is now in place 1 of 4.", in German "Alt steht jetzt an Stelle 1 von 4.", and the focus is on "Move Alt down", in German "Alt nach unten"

#### Scenario: Move within the list
- **WHEN** the sections are Sopran, Alt, Tenor and Bass and an organizer presses "Move Alt down", in German "Alt nach unten"
- **THEN** Alt is the third row, the status region says "Alt is now in place 3 of 4.", in German "Alt steht jetzt an Stelle 3 von 4.", and the focus is on "Move Alt down", in German "Alt nach unten"

#### Scenario: Move fails
- **WHEN** the server refuses or fails a move
- **THEN** the list keeps the order of the server and shows an error alert

### Requirement: List without sections
Without a section the list SHALL show, below the main heading, a section with the heading "No sections yet", in German "Noch keine Register", the text "Add a section for each voice or instrument, such as soprano or violin.", the sentence "The overview of a gathering then shows how each section is staffed.", and the action "Add section", in German "Register hinzufügen". The page action in the header of the page SHALL be hidden then.

#### Scenario: First visit
- **WHEN** an organizer opens the list and no section exists
- **THEN** the page shows "No sections yet", in German "Noch keine Register", with its text "Add a section for each voice or instrument, such as soprano or violin.", in German "Lege für jede Stimme oder jedes Instrument ein Register an, etwa Sopran oder Violine.", the sentence "The overview of a gathering then shows how each section is staffed.", in German "Die Übersicht eines Treffens zeigt dann, wie jedes Register besetzt ist.", and one link "Add section", in German "Register hinzufügen", and no page action

### Requirement: Form of a section
The form SHALL have the reading width, the heading "Add section", in German "Register hinzufügen", for a new section or "Edit Alto" for the section Alto, in German "Alt bearbeiten" for the section Alt, the field "Name" and the buttons "Save", in German "Speichern", and "Cancel", in German "Abbrechen". "Cancel", in German "Abbrechen", SHALL return to the list.

#### Scenario: Cancel
- **WHEN** an organizer presses "Cancel", in German "Abbrechen", on the form of a new section
- **THEN** the list of sections opens and no section was added

### Requirement: Taken name of a section
A name that another section has SHALL be refused at the field, which gets the focus and says "A section named Alt already exists. Choose another name.", in German "Ein Register mit dem Namen Alt gibt es schon. Wähle einen anderen Namen.", where Alt is the stored name.

#### Scenario: Taken name
- **WHEN** an organizer saves a new section "alt" while a section "Alt" exists
- **THEN** the field "Name" has `aria-invalid="true"`, has the focus and says "A section named Alt already exists. Choose another name.", in German "Ein Register mit dem Namen Alt gibt es schon. Wähle einen anderen Namen."

### Requirement: Alert after saving a section
After an organizer saves a section, the list SHALL open with a success alert that names the section, such as "Alt was saved.", in German "Alt ist gespeichert.", and SHALL move the focus to it. The name SHALL travel in the state of the navigation, never in the address of the page. Opening the list any other way SHALL show no such alert.

#### Scenario: Save a new section
- **WHEN** an organizer saves the new section "Alt"
- **THEN** the list at `/settings/sections` shows "Alt was saved.", in German "Alt ist gespeichert.", with the focus on it and Alt as its last row

#### Scenario: Open from the header
- **WHEN** an organizer opens the list through the entry "Settings", in German "Einstellungen"
- **THEN** the page shows no alert about a saved or deleted section

### Requirement: Delete a section
Below the form of an existing section the button "Delete section", in German "Register löschen", SHALL delete the section after a withdraw period of ten seconds, as "Withdraw period of a deletion" of the member roster describes for a member. During the period the button SHALL read "Withdraw deletion", in German "Löschen widerrufen". Withdrawing SHALL report "Alt stays.", in German "Alt bleibt."

#### Scenario: Withdraw
- **WHEN** an organizer presses "Delete section", in German "Register löschen", on the form of Alt and presses "Withdraw deletion", in German "Löschen widerrufen", within ten seconds
- **THEN** no request to delete goes out, the button reads "Delete section", in German "Register löschen", again and the status says "Alt stays.", in German "Alt bleibt."

#### Scenario: Leave the page
- **WHEN** the organizer leaves the form within the ten seconds
- **THEN** no request to delete goes out and the section stays

### Requirement: Alert after deleting a section
After the deletion of a section the list SHALL open with the success alert "Alt was deleted.", in German "Alt ist gelöscht.", and the focus on it, with the name in the state of the navigation.

#### Scenario: Period ends
- **WHEN** ten seconds pass after "Delete section", in German "Register löschen", without a second press
- **THEN** the form sends the deletion, the list at `/settings/sections` opens with "Alt was deleted.", in German "Alt ist gelöscht.", and the focus on it, and Alt is no row of the list

### Requirement: Notice while a section is deleted
During the withdraw period a warning alert with `role="status"` below the button SHALL say "Alt will be deleted shortly. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then.", in German "Alt wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Register. Das Löschen lässt sich dann nicht mehr widerrufen."

#### Scenario: Period to withdraw
- **WHEN** an organizer presses "Delete section", in German "Register löschen", on the form of Alt
- **THEN** no request to delete goes out, the button has the accessible name "Withdraw deletion", in German "Löschen widerrufen", and the warning alert shows that text

### Requirement: Members of a deleted section
Deleting a section SHALL leave its members without a section. Their invitations, responses and every other field SHALL stay. The texts of the deletion SHALL stay as "Delete a section" and "Alert after deleting a section" describe.

#### Scenario: Delete a section with members
- **WHEN** an organizer deletes the section Alto while Anna Bergmann belongs to it
- **THEN** Anna Bergmann is still a member, `GET /api/members` returns `"sectionId": null` for her and her invitations and responses are unchanged
