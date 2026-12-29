# Spec Delta

## ADDED Requirements

### Requirement: Return to the member list
When an organizer returns from the form of a member or of a new member to the member list, the list SHALL show the search, the filter "Show", in German "Anzeigen", the chips of the group "Sections", in German "Register", and the page it had when the organizer left it. This SHALL hold for "Cancel", in German "Abbrechen", "Save", in German "Speichern", the deletion of the member, the link "Members", in German "Mitglieder", in the breadcrumbs and Back in the browser.

#### Scenario: Cancel
- **WHEN** an organizer turns on the chip "Alto" with the id 3, sets "Show" to "Active", in German "Aktive", searches for "an", turns to page 2, opens a member from the list and presses "Cancel", in German "Abbrechen"
- **THEN** the search field reads "an", "Active" is chosen, the chip "Alto" is on, the list shows page 2 and the search parameter `sections` of the address reads `3`

#### Scenario: Save
- **WHEN** an organizer with the same search, filter, chip and page changes the language of a member and presses "Save", in German "Speichern"
- **THEN** the member list shows the same search, filter, chip and page

#### Scenario: Deletion
- **WHEN** an organizer with the same search, filter, chip and page deletes a member and page 2 still exists afterwards
- **THEN** the member list shows the same search, filter, chip and page and the alert about the deletion has the focus

#### Scenario: Link in the breadcrumbs
- **WHEN** an organizer with the same search, filter, chip and page opens a member and chooses "Members", in German "Mitglieder", in the breadcrumbs
- **THEN** the member list shows the same search, filter, chip and page

#### Scenario: Back in the browser
- **WHEN** an organizer with the same search, filter, chip and page opens a member and goes back in the browser
- **THEN** the member list shows the same search, filter, chip and page

#### Scenario: Form of a new member
- **WHEN** an organizer with the same search, filter, chip and page chooses "Add member", in German "Mitglied hinzufügen", and leaves the form once with "Cancel", once with "Save" and once with "Members" in the breadcrumbs
- **THEN** the member list shows the same search, filter, chip and page each time

#### Scenario: Back to an entry with other chips
- **WHEN** an organizer opens a member from `/members`, presses "Cancel", turns on the chip "Alto", searches for "an" and goes back in the browser twice, over the form to the first entry of the member list
- **THEN** no chip is on, as the address of that entry says, the search field reads "an" and the list shows page 1

#### Scenario: Member gone before the form opens
- **WHEN** an organizer with the chip "Alto" on and the search "an" opens the form of a member who does not exist anymore, so that the member list opens instead
- **THEN** the chip "Alto" is on and the search field reads "an"

#### Scenario: Chip disappears with its last member
- **WHEN** an organizer on page 2 of the chips "Alto" and "No section", in German "Ohne Register", deletes the only member without a section and page 2 still exists afterwards
- **THEN** the chip "Alto" is on, the chip "No section" is gone and the list shows page 2

#### Scenario: Chip appears again
- **WHEN** the chip "No section", in German "Ohne Register", disappeared this way and the organizer then adds a member without a section
- **THEN** the member list shows the chip "No section" turned off, the chip "Alto" is on, the search parameter `sections` of the address reads `3` and the list shows page 2

#### Scenario: Return after a failed load
- **WHEN** an organizer opens the member list at an address, its load fails, and the organizer chooses "Add member", in German "Mitglied hinzufügen", and presses "Cancel", in German "Abbrechen"
- **THEN** the search parameter `sections` of the address reads as it did before "Add member", also when it was missing and an earlier member list had chips on

### Requirement: Start again with Members in the header
Choosing "Members", in German "Mitglieder", in the header SHALL open the member list with an empty search, "Show" set to "All", in German "Alle", no chip and page 1, from the form of a member and from the open member list alike. A click that opens the link in another tab or window SHALL leave the member list of this tab as it is.

#### Scenario: From the form of a member
- **WHEN** an organizer filters the member list by search, "Show" and a chip, opens a member and chooses "Members", in German "Mitglieder", in the header
- **THEN** the address is `/members`, the search field is empty, "All", in German "Alle", is chosen, no chip is on and the list shows page 1

#### Scenario: From the open member list
- **WHEN** an organizer on page 2 of a member list filtered by search and "Show" chooses "Members", in German "Mitglieder", in the header
- **THEN** the search field is empty, "All", in German "Alle", is chosen and the list shows page 1 of every member

#### Scenario: Other tab
- **WHEN** an organizer with the search "an" clicks "Members", in German "Mitglieder", in the header while holding Ctrl or Cmd
- **THEN** the search field of this tab still reads "an"

### Requirement: End of the kept member list
Adunata SHALL keep the search, the filter "Show", in German "Anzeigen", and the page of the member list only until the organizer opens a page other than the member list and the forms of members, reloads the page or the session ends. After that the member list SHALL open without them. Its chips SHALL follow its address.

#### Scenario: Form opened by its address
- **WHEN** an organizer opens the form of a member by its address, without a member list before it, and presses "Cancel", in German "Abbrechen"
- **THEN** the address is `/members`, the search field is empty, "All", in German "Alle", is chosen, no chip is on and the list shows page 1

#### Scenario: Other page in between
- **WHEN** an organizer searches the member list for "an", opens the gathering list, opens the own member entry in the account menu and presses "Cancel", in German "Abbrechen"
- **THEN** the search field is empty and the list shows page 1 of every member

#### Scenario: Link to members without a section
- **WHEN** an organizer searches the member list for "an", opens the list of sections in the settings and follows its link to the members without a section
- **THEN** the search field is empty and only the chip "No section", in German "Ohne Register", is on

#### Scenario: Next organizer in the same tab
- **WHEN** an organizer searches the member list for "an", opens a member, the session ends by sign-out or by an answer with status 401, and an organizer opens the member list in the same tab after a new sign-in without a reload
- **THEN** the search field is empty, "All", in German "Alle", is chosen and the list shows page 1

### Requirement: Privacy of the member search
The search term of the member list SHALL appear neither in the address nor in the state of an entry of the history nor in the storage of the browser, because it often is the name or mail address of a member.

#### Scenario: Search kept over a form
- **WHEN** an organizer searches the member list for "lovelace", opens a member and presses "Cancel", in German "Abbrechen"
- **THEN** the search field reads "lovelace", and neither an address nor a state in the history, nor the local storage, nor the session storage contains "lovelace"

### Requirement: Page behind the end of the member list
When the filtered member list has fewer pages than the page it is on, it SHALL show the last page that exists and stay on that page when the list grows again.

#### Scenario: Deletion empties the last page
- **WHEN** an organizer on page 2 of 26 members opens the only member of that page and deletes the member
- **THEN** the list shows members 1 to 25, the count reads "1 to 25 of 25 members", in German "1 bis 25 von 25 Mitgliedern", and the page shows no paging

#### Scenario: Save shortens the filtered list
- **WHEN** an organizer on page 3 of 51 members of the filter "Active", in German "Aktive", makes the only member of that page inactive and saves
- **THEN** the list shows members 26 to 50 and the paging reads "Page 2 of 2", in German "Seite 2 von 2"

#### Scenario: List grows again
- **WHEN** an organizer on page 2 of 26 members deletes the only member of that page and then adds a member
- **THEN** the list shows members 1 to 25 and the count reads "1 to 25 of 26 members", in German "1 bis 25 von 26 Mitgliedern"

## MODIFIED Requirements

### Requirement: Alert after deleting a member
After an organizer deletes a member, the member list SHALL open with a success alert that names the member, such as "Anna Bergmann was deleted.", in German "Anna Bergmann ist gelöscht.", and SHALL move the focus to it. The name SHALL travel in the state of the navigation, never in the address of the page. Opening the member list any other way SHALL show no such alert.

#### Scenario: Delete a member
- **WHEN** an organizer deletes Anna Bergmann from a list of 97 members
- **THEN** the member list shows "Anna Bergmann was deleted.", in German "Anna Bergmann ist gelöscht.", with the focus on it, Anna Bergmann is not in the list and the count reads "1 to 25 of 96 members", in German "1 bis 25 von 96 Mitgliedern"

#### Scenario: Name not in the address
- **WHEN** the member list shows the alert after a deletion
- **THEN** the address of the page is `/members`, with the search parameter `sections` only if the address of the member list held it before, and never holds the name

#### Scenario: Reload
- **WHEN** an organizer opens `/members` from the navigation
- **THEN** the page shows no alert about a deletion
