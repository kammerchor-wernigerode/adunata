## MODIFIED Requirements

### Requirement: Member list
Adunata SHALL show organizers the members sorted by last name, with a filter for active and inactive members, a filter by section and a search by name or mail address. A member SHALL show only when it passes all three. Each row SHALL show on its first line the name as a link with the labels "Inactive", in German "Inaktiv", and "Organizer", in German "Organisator", where they apply, then the mail address and the copy button. The search SHALL be the shared search field.

#### Scenario: Search
- **WHEN** an organizer searches for part of a last name
- **THEN** the list shows only members whose name or mail address contains that text, ignoring case

#### Scenario: Row of an inactive organizer
- **WHEN** the list shows an inactive member who is an organizer
- **THEN** the first line of the row shows the name, "Inactive", in German "Inaktiv", with a dashed edge and "Organizer", in German "Organisator", with a gap between name and label at 390 px

#### Scenario: Count with a filter
- **WHEN** the filter "Active", in German "Aktive", is on and 40 members are active
- **THEN** the count reads "1 to 25 of 40 active members", in German "1 bis 25 von 40 aktiven Mitgliedern"

#### Scenario: Empty after search
- **WHEN** an organizer searches for "xyz" and no member matches
- **THEN** the list reads "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“.", and offers "Reset search and filters", in German "Suche und Filter zurücksetzen", which clears the search, sets the filter to "All", in German "Alle", turns off every chip of the group "Sections", in German "Register", and shows page 1

#### Scenario: Empty after a section filter
- **WHEN** an organizer turns on the chip "Tenor 2" while "Show" is set to "Inactive", in German "Inaktive", and both members of Tenor are active
- **THEN** the list reads "No member matches the filter.", in German "Kein Mitglied passt auf den Filter.", and offers "Reset search and filters", in German "Suche und Filter zurücksetzen"

#### Scenario: Reset clears the sections
- **WHEN** an organizer chooses "Reset search and filters", in German "Suche und Filter zurücksetzen", while the chip "Tenor 2" is on
- **THEN** no chip of the group "Sections", in German "Register", is on, the list shows every member and the address of the page is `/members`

#### Scenario: Failure while loading
- **WHEN** the request for the member list fails
- **THEN** the page shows an alert of the kind error in place of the list

### Requirement: Announcement of the member count
The member count SHALL announce the result of a search in a status region only once typing has paused for 500 ms, while its visible text follows every key press. A change of the filter or of the chips of the group "Sections", in German "Register", SHALL be announced at once.

#### Scenario: Visible count while typing
- **WHEN** an organizer types "Lov" into the search field one key at a time
- **THEN** the visible count shows the range of the matching members after each key press

#### Scenario: Announce a search once typing pauses
- **WHEN** an organizer types "Lov" into the search field with less than 500 ms between key presses
- **THEN** the status region of the member count keeps its previous text until 500 ms after the last key press and then reads the range of the members matching "Lov"

#### Scenario: Announce a filter change
- **WHEN** an organizer chooses the filter "Active", in German "Aktive", and 40 members are active
- **THEN** the status region of the member count reads "1 to 25 of 40 active members", in German "1 bis 25 von 40 aktiven Mitgliedern", without waiting for a pause

#### Scenario: Announce a section chip
- **WHEN** an organizer turns on the chip "Alto 3" while "Show" is set to "All", in German "Alle"
- **THEN** the status region of the member count reads "1 to 3 of 3 members", in German "1 bis 3 von 3 Mitgliedern", without waiting for a pause

### Requirement: Paging of the member list
The member list SHALL show 25 members per page of the filtered and sorted members, as "Paging of a list" and "Focus after a turn of the page" describe. Search, filter and the chips of the group "Sections", in German "Register", SHALL return to the first page, also when the chips change in the address.

#### Scenario: Next page
- **WHEN** an organizer on page 1 of 97 members scrolled down chooses "Next", in German "Weiter"
- **THEN** the list shows members 26 to 50, the window is scrolled to the top and the focus is on the count "26 to 50 of 97 members", in German "26 bis 50 von 97 Mitgliedern"

#### Scenario: Search returns to page 1
- **WHEN** an organizer on page 3 types into the search field
- **THEN** the list shows the first page of the matching members

#### Scenario: Section chip returns to page 1
- **WHEN** an organizer on page 2 of 97 members turns on the chip of a section with 30 members
- **THEN** the list shows members 1 to 25 of that section

#### Scenario: Address change returns to page 1
- **WHEN** an organizer on page 2 of a section opens the member list with an address that chooses other chips or none, as by a link or by Back to an earlier entry of the member list
- **THEN** the list shows its first page

#### Scenario: Address with the same chips keeps the page
- **WHEN** an organizer on page 2 of "Alto" and "Bass" opens the member list with an address that chooses the same chips in another order or adds a value that names no chip
- **THEN** the list stays on page 2

#### Scenario: One page
- **WHEN** the filtered list holds 25 members or fewer
- **THEN** the page shows no paging

## ADDED Requirements

### Requirement: Section filter of the member list
While at least one section exists, the member list SHALL offer the group "Sections", in German "Register", with one chip per section in the order of the sections. Each chip SHALL name the section and the number of its members, such as "Soprano 23". While a member has no section, the chip "No section N", in German "Ohne Register N", SHALL follow last. The chips SHALL switch on and off on their own, and each chosen chip SHALL add its members to the list.

#### Scenario: Chips of the sections
- **WHEN** an organizer opens the member list of an ensemble with 3 members of "Alto", 2 of "Bass" and 1 without a section, with the sections in the order "Alto", "Bass", "Tenor"
- **THEN** the group "Sections", in German "Register", shows "Alto 3", "Bass 2", "Tenor 0" and "No section 1", in German "Ohne Register 1", in this order, and each chip reports whether it is pressed

#### Scenario: Every member has a section
- **WHEN** an organizer opens the member list while every member has a section
- **THEN** the group "Sections", in German "Register", shows no chip "No section", in German "Ohne Register"

#### Scenario: Two sections
- **WHEN** the organizer turns on "Alto" and "Bass"
- **THEN** the list shows the members of Alto and of Bass and no other member

#### Scenario: No section
- **WHEN** the organizer turns on "No section", in German "Ohne Register"
- **THEN** the list shows only the members without a section

#### Scenario: Section and status
- **WHEN** the organizer turns on "Alto" while "Show" is set to "Active", in German "Aktive", and searches for "ann"
- **THEN** the list shows only the active members of Alto whose name or mail address contains "ann"

#### Scenario: No chip on
- **WHEN** no chip of the group is on
- **THEN** the list does not filter by section

#### Scenario: Ensemble without sections
- **WHEN** an organizer opens the member list while the ensemble has no section
- **THEN** the page shows neither the group "Sections", in German "Register", nor the disclosure "More filters", in German "Weitere Filter"

### Requirement: Numbers on the section chips
The number on each chip of the group "Sections", in German "Register", SHALL count every member of that section, active or not. The search and "Show", in German "Anzeigen", SHALL not change it.

#### Scenario: Inactive members count
- **WHEN** the section "Alto" has 2 active and 1 inactive member
- **THEN** its chip reads "Alto 3"

#### Scenario: Search and Show leave the numbers
- **WHEN** an organizer sets "Show" to "Inactive", in German "Inaktive", and searches for "xyz"
- **THEN** the chip of "Alto" still reads "Alto 3"

### Requirement: Disclosure of the section filter
In a container narrower than 48rem the group "Sections", in German "Register", SHALL sit in a disclosure "More filters", in German "Weitere Filter", that names the number of chosen chips, such as "(1 active)", in German "(1 aktiv)". In a wider container the group SHALL stand open without a head that collapses it. In a wide container the label "Sections", in German "Register", SHALL stand beside the first line of its chips.

#### Scenario: Narrow page
- **WHEN** an organizer turns on "Alto" in a container narrower than 48rem
- **THEN** the disclosure reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)"

#### Scenario: Nothing chosen in a narrow page
- **WHEN** an organizer opens the member list in a container narrower than 48rem without a chosen chip
- **THEN** the disclosure reads "More filters", in German "Weitere Filter", and is closed

#### Scenario: Wide page
- **WHEN** an organizer opens the member list in a container of 48rem or wider
- **THEN** the chips of the group "Sections", in German "Register", are visible and the page shows no head "More filters", in German "Weitere Filter"

#### Scenario: Chips wrap
- **WHEN** the chips of the group "Sections", in German "Register", wrap onto more than one line in a container of 48rem or wider
- **THEN** the label of the group stays beside their first line

### Requirement: Section filter in the address
The chosen chips of the group "Sections", in German "Register", SHALL be part of the address of the member list in the search parameter `sections`. A link SHALL be able to choose chips with a comma-separated list of section ids and `none` for "No section". Without a chosen chip the address SHALL be `/members`. A value that names no chip on the page SHALL not filter and SHALL not count as chosen.

#### Scenario: Link to members without a section
- **WHEN** an organizer opens `/members?sections=none` while 8 members have no section
- **THEN** the chip "No section 8", in German "Ohne Register 8", is on, the list shows only those 8 members and in a narrow container the disclosure is open and reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)"

#### Scenario: Link to one section
- **WHEN** an organizer opens `/members?sections=3` while the section "Alto" with the id 3 has 3 members
- **THEN** the chip "Alto 3" is on and the list shows only the members of Alto

#### Scenario: Link to two chips
- **WHEN** an organizer opens `/members?sections=3,none`
- **THEN** the chip of the section with the id 3 and the chip "No section", in German "Ohne Register", are on

#### Scenario: Reload keeps the chips
- **WHEN** an organizer turns on "Alto" and "No section", in German "Ohne Register", and reloads the page
- **THEN** both chips are still on and the list shows the same members

#### Scenario: Unknown section
- **WHEN** an organizer opens `/members?sections=999` and no section has the id 999
- **THEN** no chip is on, the list shows every member and the disclosure names no active chip

#### Scenario: Back after a chip
- **WHEN** an organizer opens the member list from the gathering list, turns on "Alto" and goes back in the browser
- **THEN** the gathering list opens

### Requirement: Member list on a narrow screen
The member list with its filters SHALL scroll only vertically at 320 px and at 390 px with the text enlarged to 200 %.

#### Scenario: Narrow screen with large text
- **WHEN** an organizer opens the member list of an ensemble with 13 sections with long names at 390 px with the text enlarged to 200 % and opens "More filters", in German "Weitere Filter"
- **THEN** every chip shows its whole label inside the page and the page scrolls only vertically

#### Scenario: Smallest screen
- **WHEN** an organizer opens the member list of the same ensemble at 320 px
- **THEN** the page scrolls only vertically
