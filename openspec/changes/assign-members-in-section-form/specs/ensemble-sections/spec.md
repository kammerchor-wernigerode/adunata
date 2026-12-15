## MODIFIED Requirements

### Requirement: Form of a section
The form SHALL have the reading width, the heading "Add section", in German "Register hinzufügen", for a new section or "Edit Alto" for the section Alto, in German "Alt bearbeiten" for the section Alt, the field "Name", the list "Members", in German "Mitglieder", below it and the buttons "Save", in German "Speichern", and "Cancel", in German "Abbrechen". "Cancel", in German "Abbrechen", SHALL return to the list. "Save" and "Cancel" SHALL stand in a bar at the lower edge of the form, set apart by an edge, which sticks to the bottom of the window while the list scrolls, as "Bar of the page "Edit line-up"" of the projects describes. The bar SHALL hold the region with `role="alert"` of the form above the buttons. The field "Name" SHALL stand in a card of its own. The legend, the hint, the search, the choice "Show" and the status line of the list "Members" SHALL stand on the page colour below it, and the rows in a card below them that ends with the bar. While the form shows no list, the bar SHALL end the card of the field "Name".

#### Scenario: Cancel
- **WHEN** an organizer presses "Cancel", in German "Abbrechen", on the form of a new section
- **THEN** the list of sections opens and no section was added

#### Scenario: Bar sticks while the list scrolls
- **WHEN** an organizer opens the form of a section at 1280 by 720 px while 100 members exist and scrolls to the middle of the list
- **THEN** "Save" and "Cancel" stand fully visible at the bottom of the window, with an edge above them

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row of the list
- **THEN** the checkbox stands fully above the bar

### Requirement: Notice while a section is deleted
During the withdraw period a warning alert with `role="status"` below the button SHALL say "Alt will be deleted shortly. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then.", in German "Alt wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Register. Das Löschen lässt sich dann nicht mehr widerrufen." While the time stands, its first sentence SHALL read "Alt is not deleted while the time stands still.", in German "Alt wird nicht gelöscht, solange die Zeit steht.", and the other sentences SHALL stay. While the list "Members" shows a tick that differs from the stored section of its member, both texts SHALL end with "Your changes to the members are lost then.", in German "Deine Änderungen an den Mitgliedern gehen dabei verloren."

#### Scenario: Period to withdraw
- **WHEN** an organizer presses "Delete section", in German "Register löschen", on the form of Alt
- **THEN** no request to delete goes out, the button has the accessible name "Withdraw deletion", in German "Löschen widerrufen", and the warning alert shows that text

#### Scenario: Time stands
- **WHEN** the organizer then presses "Pause the time", in German "Zeit anhalten"
- **THEN** the warning alert says "Alt is not deleted while the time stands still. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then.", and after "Let the time run", in German "Zeit weiterlaufen lassen", it says "Alt will be deleted shortly. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then." again

#### Scenario: Unsaved changes of the members
- **WHEN** an organizer ticks a member without a section on the form of Alt and presses "Delete section"
- **THEN** the warning alert says "Alt will be deleted shortly. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then. Your changes to the members are lost then.", and after "Pause the time" it says "Alt is not deleted while the time stands still. Press the button again to withdraw it. The list of sections opens afterwards. The deletion cannot be withdrawn then. Your changes to the members are lost then."

#### Scenario: Ticks no longer shown
- **WHEN** an organizer ticks Ben on the form of Alto, presses "Delete section" and a new load of `GET /api/members` fails
- **THEN** the warning alert no longer says "Your changes to the members are lost then."

#### Scenario: Ticks back as stored
- **WHEN** an organizer ticks a member on the form of Alt, clears the tick again and presses "Delete section"
- **THEN** the warning alert does not say "Your changes to the members are lost then."

## ADDED Requirements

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
