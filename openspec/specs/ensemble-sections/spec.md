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
The header entry "Settings", in German "Einstellungen", SHALL open the page "Settings" at `/settings`, and its row "Sections", in German "Register", SHALL open the list of sections at `/settings/sections`. The form of a new section SHALL live at `/settings/sections/new` and the form of an existing one at `/settings/sections/<id>`.

#### Scenario: Open the settings
- **WHEN** an organizer chooses "Settings", in German "Einstellungen", in the header and then "Sections", in German "Register"
- **THEN** the page at `/settings` opens first and the list of sections opens at `/settings/sections`

### Requirement: List of sections
The list SHALL use the whole frame and have the main heading "Sections", in German "Register", and the page action "Add section", in German "Register hinzufügen", placed like the page action of the member list. Below the heading a line in the soft text colour SHALL say "This order applies wherever Adunata shows sections.", in German "Die Reihenfolge gilt überall, wo Adunata Register zeigt."

#### Scenario: English list
- **WHEN** an organizer with English as the language of the interface opens the list of sections while at least one section exists
- **THEN** the header shows "Settings" and the page shows the heading "Sections" and the page action "Add section"

### Requirement: Member count of a section row
Each row SHALL show the name as a link to the form of the section and, after the name in the soft text colour, the number of members of the section as "23 members", "One member" or "No member", in German "23 Mitglieder", "Ein Mitglied" or "Kein Mitglied". The number SHALL count every member whose section it is, active or not. A row SHALL keep its number after a section is moved.

#### Scenario: Numbers per row
- **WHEN** an organizer opens the list while Soprano has 23 members, Alto has one member, Tenor has none and Bass has 2 members of which one is inactive
- **THEN** the rows show "23 members", "One member", "No member" and "2 members", in German "23 Mitglieder", "Ein Mitglied", "Kein Mitglied" and "2 Mitglieder"

#### Scenario: Numbers after a move
- **WHEN** an organizer presses "Move Alto up", in German "Alto nach oben", while Alto has one member and Soprano has 23
- **THEN** the row of Alto still shows "One member" and the row of Soprano still shows "23 members"

### Requirement: Failed member load on the section list
When the members cannot be loaded while at least one section exists, the page SHALL show the alert of "Page that does not load" of the user interface in place of the list, and SHALL keep the page action "Add section". While no section exists, a failed member list SHALL show no alert.

#### Scenario: Members do not load on the list
- **WHEN** an organizer opens the list of sections while at least one section exists and `GET /api/members` fails
- **THEN** the page shows the alert with "Try again", in German "Erneut versuchen", in place of the list and keeps the page action "Add section"

### Requirement: Narrow list of sections
The list of sections SHALL scroll only vertically at a width of 320 px and at a width of 390 px with text at 200 %. In a list too narrow to show name, number and move buttons on one line, as "Columns follow the width of the list" of the user interface describes, the number SHALL stand below the name and the move buttons SHALL keep their place at the end of the row. A long name SHALL wrap within the row.

#### Scenario: Narrow screen
- **WHEN** the list of four sections is shown at 390 px with text at 200 %
- **THEN** the page has no horizontal scrollbar

#### Scenario: Long names at 320 px
- **WHEN** the list of sections whose names have 100 characters each is shown at 320 px with text at 100 % and at 390 px with text at 200 %
- **THEN** `document.documentElement.scrollWidth` is not larger than its `clientWidth`, each name is whole inside the viewport and each number stands below its name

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
The form SHALL stand in the narrow column and have the heading "Add section", in German "Register hinzufügen", for a new section or "Edit Alto" for the section Alto, in German "Alt bearbeiten" for the section Alt, the field "Name", the list "Members", in German "Mitglieder", below it and the buttons "Save", in German "Speichern", and "Cancel", in German "Abbrechen". "Cancel", in German "Abbrechen", SHALL return to the list.

#### Scenario: Cancel
- **WHEN** an organizer presses "Cancel", in German "Abbrechen", on the form of a new section
- **THEN** the list of sections opens and no section was added

### Requirement: Bar of the form of a section
"Save" and "Cancel" SHALL stand in a bar at the lower edge of the form, set apart by an edge, which sticks to the bottom of the window while the list scrolls, as "Bar of the page "Edit line-up"" of the projects describes. The bar SHALL hold the region with `role="alert"` of the form above the buttons.

#### Scenario: Bar sticks while the list scrolls
- **WHEN** an organizer opens the form of a section at 1280 by 720 px while 100 members exist and scrolls to the middle of the list
- **THEN** "Save" and "Cancel" stand fully visible at the bottom of the window, with an edge above them

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row of the list
- **THEN** the checkbox stands fully above the bar

#### Scenario: Fields clear of the bar in a short window
- **WHEN** an organizer opens the form of a section with 22 members at 1280 by 500 px, where the sticky bar covers part of the form on load, and moves the focus to the field "Name", the search, each option of "Show" and the checkbox of the first and of the last row
- **THEN** each of them stands fully above the top of the bar once it has the focus, and the page scrolls only vertically

#### Scenario: Low window
- **WHEN** an organizer opens the same form at 1280 by 480 px with text at 200 %, where the window is 15rem high
- **THEN** the bar does not stick and stands right below the last row of the list

### Requirement: Bar of the form of a section outside the group "Members"
The bar SHALL lie outside the group "Members", in German "Mitglieder", so that a screen reader does not announce "Save", "Cancel" or the error of the form as part of that group. When the list "Members" appears or disappears, the bar SHALL stay the same element, and a focus on "Save" or "Cancel" SHALL stay on that button.

#### Scenario: Bar outside the group "Members"
- **WHEN** an organizer opens the form of Alto while members exist
- **THEN** the group with the name "Members", in German "Mitglieder", holds no button "Save" or "Cancel" and no region with `role="alert"` of the form

#### Scenario: Focus stays while the list disappears
- **WHEN** the focus is on "Save" on the form of Alto and a new load of `GET /api/members` fails, so that the list "Members" disappears
- **THEN** the focus is still on the same button "Save"

#### Scenario: Focus stays while the list appears
- **WHEN** the focus is on "Save" on the form of Alto while the list "Members" does not show, and a new load of `GET /api/members` succeeds, so that the list appears
- **THEN** the focus is still on the same button "Save"

### Requirement: Cards of the form of a section
The field "Name" SHALL stand in a card of its own. The legend, the hint, the search, the choice "Show" and the status line of the list "Members" SHALL stand on the page colour below it, and the rows in a card below them that ends with the bar. While the form shows no list, the bar SHALL end the card of the field "Name".

#### Scenario: Cards of the form
- **WHEN** an organizer opens the form of a section while members exist
- **THEN** the field "Name" stands in a card of its own, the legend, the hint, the search, the choice "Show" and the status line of the list "Members" stand on the page colour below it and the rows stand in a card below them that ends with the bar

#### Scenario: Form without a list
- **WHEN** an organizer opens the form of a section while the form shows no list
- **THEN** the bar ends the card of the field "Name"

### Requirement: Bar that ends a card of the form of a section
The bar SHALL end a card by its look while it lies outside the group "Members" as "Bar of the form of a section outside the group "Members"" asks. The card SHALL have no bottom edge and no rounded bottom corners of its own, the edge of 1 px on top of the bar SHALL be the only line between them, no gap SHALL stand between them and the bar SHALL be as wide as the card. The bar SHALL bring the bottom edge and the bottom corners of the card.

#### Scenario: Bar joins the card of the rows
- **WHEN** an organizer opens the form of Alto while members exist, at 1280 px and at 320 px wide, with the list scrolled to its end
- **THEN** the top of the bar equals the bottom of the card of the rows, the left and right of the bar equal those of the card, the card has a bottom edge of 0 px and a bottom left radius of 0 px, and the bar has a top edge of 1 px and a bottom edge of 1 px
- **AND** at 1280 px the bottom left radius of the bar equals the top left radius of the card, and at 320 px it is 0 px

#### Scenario: Bar joins the card of the field "Name"
- **WHEN** an organizer opens the form of a section while no member exists, at 1280 px and at 320 px wide
- **THEN** the top of the bar equals the bottom of the card of the field "Name", the left and right of the bar equal those of the card, the card has a bottom edge of 0 px and a bottom left radius of 0 px, and the bar has a top edge of 1 px and a bottom edge of 1 px
- **AND** at 1280 px the bottom left radius of the bar equals the top left radius of the card, and at 320 px it is 0 px

### Requirement: One place for the join of a card and its bar
One place SHALL decide the edges of a card that the bar ends, and the form SHALL not depend on a gap of its parent to close the join.

#### Scenario: One place for the join
- **WHEN** someone reads `client/src/components/ActionBar.tsx` and the files in `client/src/routes/_organizer/settings/sections/-components/`
- **THEN** `ActionBar.tsx` holds no negative top margin, and neither `SectionForm.tsx` nor `MembersField.tsx` holds `rounded-b-none` or `border-b-0`, because both cards take their bottom edges from a variant of `Section`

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
- **WHEN** an organizer opens the page "Settings" through the header and there the row "Sections", in German "Register"
- **THEN** the page shows no alert about a saved or deleted section

### Requirement: Member count in the alert after deleting a section
The alert SHALL say "Alt was deleted. 22 members now have no section.", in German "Alt ist gelöscht. 22 Mitglieder haben jetzt kein Register.", or "Alt was deleted. One member now has no section.", in German "Alt ist gelöscht. Ein Mitglied hat jetzt kein Register." The number SHALL be the one that the text below "Delete section" showed when the deletion was sent.

#### Scenario: Delete a section with one member
- **WHEN** an organizer deletes Alto while it has one member
- **THEN** the alert says "Alto was deleted. One member now has no section.", in German "Alto ist gelöscht. Ein Mitglied hat jetzt kein Register."

### Requirement: Members without a section after deleting
After the deletion the list and its line about members without a section SHALL show the members of the deleted section as members without a section.

#### Scenario: Delete a section with members
- **WHEN** an organizer deletes Alto while it has 22 members and every other member has a section
- **THEN** the list opens with "Alto was deleted. 22 members now have no section.", in German "Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register.", with the focus on it, and below the list the line says "22 members have no section."

### Requirement: Single opening of the list after deleting a section
The list SHALL open once, with the alert, also when the members answer late or fail to load after the deletion. From the request to delete until the list opens, the text about the members of the section SHALL keep the number it showed when the request was sent, also when the members answer before the sections.

#### Scenario: Members answer late after the deletion
- **WHEN** an organizer deletes Alto while it has 22 members and `GET /api/members` answers late after the deletion
- **THEN** the list opens once, with "Alto was deleted. 22 members now have no section.", in German "Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register."

#### Scenario: Members answer before the sections after the deletion
- **WHEN** an organizer deletes Alto while it has 22 members, and after the deletion `GET /api/members` answers while `GET /api/sections` has not answered yet
- **THEN** in that gap the form still says "Alto has 22 members." and does not say "Alto has no member.", in German "Alto hat kein Mitglied.", and the list opens once with "Alto was deleted. 22 members now have no section."

#### Scenario: Members fail to load after the deletion
- **WHEN** an organizer deletes Alto while it has 22 members and `GET /api/members` fails after the deletion
- **THEN** the list opens once, with "Alto was deleted. 22 members now have no section.", in German "Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register."

### Requirement: Members of a deleted section
Deleting a section SHALL leave its members without a section. Their invitations, responses and every other field SHALL stay.

#### Scenario: Delete a section with members
- **WHEN** an organizer deletes the section Alto while Anna Bergmann belongs to it
- **THEN** Anna Bergmann is still a member, `GET /api/members` returns `"sectionId": null` for her and her invitations and responses are unchanged

### Requirement: Text about the members of a section to delete
Below the heading "Delete section", in German "Register löschen", of the form of a section, where "Delete member" has its consequence text, a text SHALL name the members of the section, counted like the number of its row in the list. For several members the text SHALL read "Alt has 22 members. They have no section afterwards. Their invitations and responses stay.", in German "Alt hat 22 Mitglieder. Sie stehen danach ohne Register da. Ihre Einladungen und Rückmeldungen bleiben."

#### Scenario: Text for several members
- **WHEN** an organizer opens the form of Alto while it has 22 members, one of them inactive
- **THEN** below the heading "Delete section" the page says "Alto has 22 members. They have no section afterwards. Their invitations and responses stay.", in German "Alto hat 22 Mitglieder. Sie stehen danach ohne Register da. Ihre Einladungen und Rückmeldungen bleiben."

### Requirement: Text about one member or none of a section to delete
For one member the text about the members of a section to delete SHALL read "Alt has one member. That member has no section afterwards. Its invitations and responses stay.", in German "Alt hat ein Mitglied. Es steht danach ohne Register da. Seine Einladungen und Rückmeldungen bleiben." For no member it SHALL read "Alt has no member.", in German "Alt hat kein Mitglied."

#### Scenario: Text for one member
- **WHEN** an organizer opens the form of Alto while it has one member
- **THEN** the page says "Alto has one member. That member has no section afterwards. Its invitations and responses stay.", in German "Alto hat ein Mitglied. Es steht danach ohne Register da. Seine Einladungen und Rückmeldungen bleiben."

#### Scenario: Text without members
- **WHEN** an organizer opens the form of Alto while it has no member
- **THEN** the page says "Alto has no member.", in German "Alto hat kein Mitglied."

### Requirement: Members without a section
Below the list of sections a line SHALL say how many members, active or not, have no section, followed by the link "Show these", in German "Diese anzeigen", to the member list at `/members?sections=none`. The line SHALL be missing while every member has a section and while no section exists.

#### Scenario: Members without a section
- **WHEN** an organizer opens the list of sections while 8 members, one of them inactive, have no section
- **THEN** below the list the page says "8 members have no section.", in German "8 Mitglieder haben kein Register.", and the link "Show these", in German "Diese anzeigen", points to `/members?sections=none`

#### Scenario: One member without a section
- **WHEN** an organizer opens the list of sections while one member has no section
- **THEN** below the list the page says "One member has no section.", in German "Ein Mitglied hat kein Register."

#### Scenario: Show these
- **WHEN** an organizer follows "Show these", in German "Diese anzeigen"
- **THEN** the member list opens with the chip "No section" chosen and shows only the members without a section

#### Scenario: Every member has a section
- **WHEN** an organizer opens the list of sections while every member has a section
- **THEN** the page shows no line about members without a section

#### Scenario: No section exists
- **WHEN** an organizer opens the list while no section exists and members exist
- **THEN** the page shows "No sections yet", in German "Noch keine Register", and no line about members without a section

### Requirement: Narrow form of a section
The form of a section, with its section "Delete section" and the text below its heading, SHALL scroll only vertically at a width of 320 px and at a width of 390 px with text at 200 %.

#### Scenario: Form at 320 px and at 200 %
- **WHEN** the form of a section whose name has 100 characters and that has 22 members is shown at 320 px with text at 100 % and at 390 px with text at 200 %
- **THEN** `document.documentElement.scrollWidth` is not larger than its `clientWidth`

### Requirement: Members saved with a section
The routes that add and change a section SHALL take, beside the name, the ids of members to put into the section and of members to take out of it, and SHALL store the name and every member change in one transaction or nothing. A member put in leaves the section it had. A member taken out loses only this section. An id in both lists, an unknown id and a deleted member SHALL change nothing. A body without the lists SHALL still work.

#### Scenario: Add a section with members
- **WHEN** an organizer adds the section Alto with the ids of Anna, who has no section, and Ben, who is in Tenor
- **THEN** `GET /api/members` returns the id of Alto as `sectionId` of Anna and of Ben

#### Scenario: Take members out
- **WHEN** an organizer changes Alto with the id of Anna, who is in Alto, among the members to take out
- **THEN** `GET /api/members` returns `"sectionId": null` for Anna

#### Scenario: Member moved elsewhere meanwhile
- **WHEN** an organizer changes Alto with the id of Anna among the members to take out while Anna is in Tenor by now
- **THEN** Anna stays in Tenor

#### Scenario: Deleted member
- **WHEN** an organizer changes Alto with the ids of Anna and of a member that was deleted meanwhile
- **THEN** Adunata answers with status 200 and Anna is in Alto

#### Scenario: Taken name stores no member
- **WHEN** an organizer changes Tenor to the name "alto" while a section "Alto" exists, with the id of Anna among the members to put in
- **THEN** Adunata refuses it with the code `taken` at the field `name` and `GET /api/members` returns the section Anna had before

#### Scenario: Body without members
- **WHEN** an organizer renames Alto with a body that holds only the name
- **THEN** Adunata renames it and no member changes its section

### Requirement: List "Members" in the form of a section
The list SHALL be a `fieldset` with the legend "Members", in German "Mitglieder", and the hint "A member is in one section at most. Whoever gets a tick here leaves the section they had. Whoever loses the tick has no section." It SHALL name every member, active or not, in the order of `GET /api/members`, without paging. While no member exists, the form SHALL show no list.

#### Scenario: Open the form of a section
- **WHEN** an organizer opens the form of Alto while 97 members exist, 24 of them in Alto
- **THEN** below the field "Name" the fieldset "Members" shows the hint "A member is in one section at most. Whoever gets a tick here leaves the section they had. Whoever loses the tick has no section.", in German "Ein Mitglied steht in höchstens einem Register. Wer hier ein Häkchen bekommt, verlässt sein bisheriges Register. Wer das Häkchen verliert, steht ohne Register da.", and 97 rows, the 24 members of Alto ticked and no other row ticked

#### Scenario: New section
- **WHEN** an organizer opens the form of a new section while members exist
- **THEN** the list "Members" shows every member and no row is ticked

#### Scenario: No member
- **WHEN** an organizer opens the form of a section while no member exists
- **THEN** the form shows no fieldset "Members"

### Requirement: Rows of the list "Members"
Each row SHALL be a checkbox whose `label` holds the name and fills the height of the row, at least 2.75rem. An inactive member SHALL carry "Inactive", in German "Inaktiv". The end of a row SHALL say, muted, "in {section}", in German "in {section}", for an unticked member of another section, "moves from {section}", in German "wechselt von {section}", for a ticked member of another section and "loses the section", in German "verliert das Register", for a member of this section without a tick.

#### Scenario: Member of another section
- **WHEN** Ben is in Tenor and the form of Alto opens
- **THEN** the row of Ben ends with "in Tenor", and once ticked with "moves from Tenor", in German "wechselt von Tenor"

#### Scenario: Member who loses the section
- **WHEN** an organizer clears the tick of Anna on the form of Alto while Anna is in Alto
- **THEN** the row of Anna ends with "loses the section", in German "verliert das Register"

#### Scenario: Inactive member
- **WHEN** the inactive member Dora has no section and the form of Alto opens
- **THEN** her row carries "Inactive", in German "Inaktiv", and nothing at its end

#### Scenario: Click on the name
- **WHEN** an organizer clicks the name of Ben
- **THEN** the checkbox of Ben is ticked

### Requirement: Search and "Show" in the list "Members"
Above the list SHALL stand the shared search field and the choice "Show", in German "Anzeigen", with "All", "No section" and "Selected", in German "Alle", "Ohne Register" and "Ausgewählte", with "All" chosen when the form opens. The search SHALL filter the rows by name. "No section" SHALL show the members without a stored section. "Selected" SHALL show the members ticked when the search or "Show" changed last. The Enter key in the search field SHALL never save the form.

#### Scenario: Search
- **WHEN** an organizer enters "Grün" in the search
- **THEN** only the rows whose name contains "Grün" stand

#### Scenario: No section
- **WHEN** an organizer chooses "No section"
- **THEN** only the rows of members without a stored section stand

#### Scenario: Selected
- **WHEN** an organizer ticks Ben on the form of Alto and chooses "Selected"
- **THEN** the rows show the members of Alto and Ben

#### Scenario: Enter in the search field
- **WHEN** an organizer types "Anna" in the search field and presses Enter
- **THEN** no request to save goes out and the form stays open

### Requirement: Rows stay in place in the list "Members"
A row SHALL stay in the list when its checkbox changes, under every choice of "Show". Only a change of the search or of "Show" SHALL decide again which rows stand. The focus SHALL stay on the checkbox.

#### Scenario: Clear a tick under "Selected"
- **WHEN** an organizer chooses "Selected" and clears the tick of Anna
- **THEN** the row of Anna stays in its place with the focus on its checkbox

#### Scenario: Tick under "No section"
- **WHEN** an organizer chooses "No section" on the form of Alto and ticks Dora
- **THEN** the row of Dora stays in its place with the focus on its checkbox

### Requirement: Status line of the list "Members"
A status line above the list SHALL say how many members are ticked of all listed, how many ticked members come from another section and how many members of this section lost their tick. A part with 0 SHALL be left out. A region with `role="status"` SHALL speak the line once it has not changed for 500 ms.

#### Scenario: Form opens
- **WHEN** an organizer opens the form of Alto while 24 of 97 members are in Alto
- **THEN** the status line reads "24 of 97 selected"

#### Scenario: Moves and a loss
- **WHEN** an organizer ticks two members of Tenor and clears the tick of one member of Alto
- **THEN** the status line reads "25 of 97 selected, 2 move from other sections, one member loses its section", in German "25 von 97 ausgewählt, 2 wechseln aus anderen Registern, ein Mitglied verliert sein Register"

#### Scenario: One move and several losses
- **WHEN** an organizer ticks one member of Tenor and clears the ticks of three members of Alto
- **THEN** the status line reads "22 of 97 selected, one member moves from another section, 3 lose their section", in German "22 von 97 ausgewählt, ein Mitglied wechselt aus einem anderen Register, 3 verlieren ihr Register"

#### Scenario: Delayed announcement
- **WHEN** an organizer ticks three rows within 300 ms
- **THEN** the region with `role="status"` speaks only the line with three ticks, 500 ms after the last tick

### Requirement: Empty list "Members" after search and "Show"
When search and "Show" leave no row, the list SHALL name the search term and whether "Show" filters, as "Empty list after filter or search" of the user interface asks. It SHALL offer the button "Reset search and filter", in German "Suche und Filter zurücksetzen". The button SHALL empty the search, choose "All" and move the focus to the search field.

#### Scenario: Nothing matches
- **WHEN** an organizer chooses "No section" and searches for "Anna", whom no member without a section matches
- **THEN** the list says "No member matches the search “Anna” and the filter.", in German "Kein Mitglied passt auf die Suche „Anna“ und den Filter.", and offers "Reset search and filter"

#### Scenario: Search alone matches nobody
- **WHEN** an organizer searches for "xyz" while "All" is chosen
- **THEN** the list says "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“."

#### Scenario: Filter alone matches nobody
- **WHEN** an organizer chooses "Selected" on the form of a new section before any tick
- **THEN** the list says "No member matches the filter.", in German "Kein Mitglied passt auf den Filter."

#### Scenario: Reset
- **WHEN** the organizer chooses "Reset search and filter"
- **THEN** the search is empty, "All" is chosen, every member has a row and the focus is on the search field

### Requirement: Saving the members of a section
"Save" SHALL send the name with the ids of the ticked members outside this section and of the members of this section without a tick. After the save the list of sections SHALL open with "Alt was saved.", in German "Alt ist gespeichert.", also when members changed, and its counts and the texts of the deletion SHALL show the saved state at once. A refused save SHALL keep every tick of the form.

#### Scenario: Save members
- **WHEN** an organizer ticks two members of Tenor on the form of Alto, which has 24 members, and presses "Save"
- **THEN** the list of sections opens with "Alto was saved." and the row of Alto shows "26 members" and the row of Tenor two members fewer than before

#### Scenario: Refused name keeps the ticks
- **WHEN** an organizer ticks Ben and saves the name of another section
- **THEN** the field "Name" says the name is taken, Ben stays ticked and `GET /api/members` returns the section Ben had before

#### Scenario: Members of a new section
- **WHEN** an organizer adds the section Alto with Anna and Ben ticked
- **THEN** the list of sections opens with "Alto was saved." and Alto as its last row with "2 members"

### Requirement: Members that do not load in the form of a section
When the members cannot be loaded, the alert of "Page that does not load" of the user interface SHALL stand in place of the list "Members", on the form of a new section too. "Save" SHALL then store the name without a change of members, also when ticks were set before the list failed to load. The ticks SHALL return once the list loads again.

#### Scenario: Members fail to load
- **WHEN** an organizer opens the form of a new section and `GET /api/members` fails
- **THEN** in place of the list the page shows the alert with "Try again", in German "Erneut versuchen", and "Save" adds the section without members

#### Scenario: Members fail to load again after ticks
- **WHEN** an organizer ticks Ben on the form of Alto, a new load of `GET /api/members` fails and the organizer presses "Save"
- **THEN** the alert stands in place of the list and the save sends no member to put in or take out

### Requirement: Narrow list "Members"
A name of 100 characters in the list "Members" SHALL wrap and never be cut. The status at the end of a row SHALL wrap or move below the name and never leave the row. The form SHALL scroll only vertically at 320 px and at 390 px with text at 200 %.

#### Scenario: Long names at 320 px and at 200 %
- **WHEN** the form of a section lists a member with a last name of 100 characters without spaces who is in another section, shown at 320 px with text at 100 % and at 390 px with text at 200 %
- **THEN** `document.documentElement.scrollWidth` is not larger than its `clientWidth` and the whole name and "in {section}" stand inside the row

### Requirement: Back after deleting a section
After the deletion of a section the list of sections SHALL take the place of the form of the section in the history of the browser, so "Back" never opens the form of the deleted section. A save of the form SHALL keep adding the list to the history as before.

#### Scenario: Back after the deletion
- **WHEN** an organizer opens the gathering list, then the list of sections, then the form of Alt, deletes the section and goes back in the browser from the list of sections that opens
- **THEN** the list of sections the organizer came from opens, the form of Alt does not, and going back once more opens the gathering list

### Requirement: Long name in the texts of deleting a section
The question before the deletion of a section SHALL wrap a name without spaces inside the dialog, as its sentence of consequence does inside the page.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete section" on the form of a section whose name has 100 characters without spaces, shown at 390 px with text at 200 %
- **THEN** the title and the description of the question show the whole name and neither the page nor the dialog scrolls horizontally

### Requirement: Control characters in the name of a section
Adunata SHALL refuse a section whose name, after trimming, holds a control character, which is every character of the Unicode category Cc (U+0000 to U+001F, U+007F and U+0080 to U+009F). It SHALL answer with status 422 and the code `invalid` at the field `name` and store nothing. The codes `required` and `tooLong` SHALL take precedence. Stored names SHALL stay as they are.

#### Scenario: NUL in the name
- **WHEN** an organizer saves a section named "Al" followed by U+0000 and "t"
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"name","code":"invalid"}]}` and stores no section

#### Scenario: Line break inside the name
- **WHEN** an organizer renames a section to "Alt" followed by a line feed and "Tenor"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `name` and keeps the old name

#### Scenario: Line break at the end is trimmed
- **WHEN** an organizer saves a section named "Alt" followed by a line feed
- **THEN** Adunata stores the section with the name "Alt"

#### Scenario: Format character stays allowed
- **WHEN** an organizer saves a section whose name holds a zero width joiner U+200D
- **THEN** Adunata stores the section

### Requirement: Message for an invalid name of a section
When the server refuses the name of a section with the code `invalid`, the form SHALL show "This value is not valid.", in German "Dieser Wert ist ungültig.", at the field "Name", which gets `aria-invalid="true"` and the focus.

#### Scenario: Invalid name
- **WHEN** an organizer saves a section and the server refuses the name with the code `invalid`
- **THEN** the field "Name" has `aria-invalid="true"`, has the focus and shows "This value is not valid.", in German "Dieser Wert ist ungültig."

### Requirement: Focus after a failed save of a section
After a save of the form of a section that fails and shows its text in the alert region of its bar, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the field "Name".

#### Scenario: Failed save
- **WHEN** an organizer enters the name "Alto" in the form of a new section, presses "Save" and the server answers `POST /api/sections` with status 500
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Refused name keeps the focus
- **WHEN** the server refuses a save of the form of a new section with 422 for the name
- **THEN** the field "Name" has the focus

### Requirement: Unsaved ticks in the question of deleting a section
While the list "Members" shows a tick that differs from the stored section of its member when the question opens, the description of the question SHALL end with "Your changes to the members are lost then.", in German "Deine Änderungen an den Mitgliedern gehen dabei verloren.".

#### Scenario: Unsaved changes of the members
- **WHEN** an organizer ticks a member without a section on the form of Alto and presses "Delete section"
- **THEN** the description of the question ends with "Your changes to the members are lost then."

#### Scenario: Ticks back as stored
- **WHEN** an organizer ticks a member on the form of Alto, clears the tick again and presses "Delete section"
- **THEN** the description of the question does not say "Your changes to the members are lost then."

### Requirement: Question before deleting a section
Below the form of an existing section the button "Delete section", in German "Register löschen", SHALL open the question "Delete {name}?", in German "{name} löschen?", as "Question before a destructive action" of `user-interface` describes, with the text about the members of the section as its description. After the confirmation the form SHALL send the deletion and on success open the list of sections with its report.

#### Scenario: Question
- **WHEN** an organizer presses "Delete section", in German "Register löschen", on the form of Alto while it has 22 members
- **THEN** no request to delete goes out and the question "Delete Alto?", in German "Alto löschen?", shows "Alto has 22 members. They have no section afterwards. Their invitations and responses stay." and the buttons "Back", in German "Zurück", and "Delete section"

#### Scenario: Confirm
- **WHEN** the organizer presses "Delete section" in the question
- **THEN** the request to delete goes out once and the list of sections opens with "Alto was deleted. 22 members now have no section."

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out and the section stays

### Requirement: Members text that does not load
When the members cannot be loaded, the alert of "Page that does not load" of the user interface SHALL stand in place of the text and the button "Delete section" SHALL be disabled until the text shows. While the question is open and while the deletion runs, the text SHALL keep the number it showed when the question opened, even when the members fail to load meanwhile.

#### Scenario: Members do not load
- **WHEN** an organizer opens the form of Alto and `GET /api/members` fails
- **THEN** the section "Delete section" shows the alert with "Try again", in German "Erneut versuchen", and the button "Delete section" is disabled

#### Scenario: Members fail while the question is open
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members, `GET /api/members` fails while the question is open and the organizer confirms
- **THEN** the description keeps "Alto has 22 members.", the deletion goes through and the list opens with "Alto was deleted. 22 members now have no section."

#### Scenario: Back while the members fail
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members, `GET /api/members` fails while the question is open and the organizer presses "Back"
- **THEN** no request to delete goes out, the section "Delete section" shows the alert with "Try again", in German "Erneut versuchen", in place of the text, the button "Delete section" is disabled and "Try again" has the focus

### Requirement: Alert after a confirmed deletion of a section
After the deletion of a section the list SHALL open with a success alert and the focus on it, with the name and the number of members of the section in the state of the navigation. For a section without members it SHALL say "Alt was deleted.", in German "Alt ist gelöscht."

#### Scenario: Confirm
- **WHEN** an organizer confirms the question of "Delete section", in German "Register löschen", on the form of Alt without members
- **THEN** the form sends the deletion, the list at `/settings/sections` opens with "Alt was deleted.", in German "Alt ist gelöscht.", and the focus on it, and Alt is no row of the list

### Requirement: Row of the sections on the settings page
The card "Lists of the ensemble", in German "Listen des Ensembles", SHALL have a row with the link "Sections", in German "Register", and the number of sections in the soft text colour. It SHALL read "4 sections", in German "4 Register", for one section "One section", in German "Ein Register", and without any "No sections yet", in German "Noch keine Register".

#### Scenario: One section
- **WHEN** one section exists and an organizer opens the page "Settings"
- **THEN** the row reads "Sections" and "One section"

#### Scenario: No section
- **WHEN** no section exists and an organizer opens the page "Settings"
- **THEN** the row reads "Sections" and "No sections yet" and still links to `/settings/sections`

### Requirement: Check of the name of a section in the client
The form of a section SHALL refuse, before it sends anything, an empty name, a name of more than 100 characters and a name with a control character. Each refusal SHALL show the message that the form shows when the server refuses the name for that reason.

#### Scenario: Empty name
- **WHEN** an organizer saves a new section without a name
- **THEN** Adunata sends no request and the field "Name" has `aria-invalid="true"` and the focus and shows "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: Name that is too long
- **WHEN** an organizer saves a section whose name has 101 characters
- **THEN** Adunata sends no request and the field "Name" shows the message for a name that is too long

#### Scenario: Control character in the name
- **WHEN** an organizer saves a section whose name holds a tab between two words
- **THEN** Adunata sends no request and the field "Name" shows "This value is not valid.", in German "Dieser Wert ist ungültig."

### Requirement: Lock while a section moves
While a move runs, every arrow of the list SHALL be locked and a press on any of them SHALL send nothing. The pressed arrow SHALL keep its colour and the focus. Every other arrow SHALL be disabled and stand at an opacity of 40 percent.

#### Scenario: Second arrow during a move
- **WHEN** an organizer presses "Move Alto down", in German "Alto nach unten", and then "Move Tenor up", in German "Tenor nach oben", before the server answers
- **THEN** exactly one request to move goes out, "Move Alto down" has `aria-disabled="true"` and the focus, and every other arrow is disabled at an opacity of 40 percent

#### Scenario: Move fails
- **WHEN** the server answers the move with status 500
- **THEN** the arrows are enabled as before the press and "Move Alto down" has the focus

### Requirement: Sign of a moving section
From 1 second on a spinner SHALL take the place of the pressed arrow. Under reduced motion the arrow SHALL stay and "Saving …", in German "Speichert …", SHALL stand in place of the number of members in the same row. The size of the row SHALL not change.

#### Scenario: Spinner
- **WHEN** a move of Alto has run for more than 1 second
- **THEN** a spinner stands in place of the pressed arrow, and its button keeps the name "Move Alto down"

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and a move of Alto has run for more than 1 second
- **THEN** the row of Alto reads "Saving …" in place of its number of members, the pressed arrow is still visible, and the number returns once the move has ended
