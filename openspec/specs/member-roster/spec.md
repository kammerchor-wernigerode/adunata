# member-roster Specification

## Purpose
Keeps the list of ensemble members that organizers invite, with only the data that invitations and the planning of projects need.

## Requirements

### Requirement: Member data
A member SHALL have a first name, a last name, a mail address, a language, an active flag, one section or none and a sheet music form or none. The mail address SHALL be unique among members, ignoring case. Adunata SHALL store no other personal data about a member. Only organizers SHALL see the section of a member. The response page, the data the server sends for a personal link and every mail SHALL never hold it.

#### Scenario: Add a member
- **WHEN** an organizer adds a member with first name, last name, mail address and language
- **THEN** Adunata stores the member as active

#### Scenario: Duplicate address
- **WHEN** an organizer adds a member whose mail address differs from an existing one only in case
- **THEN** Adunata rejects the member and names the conflicting address

#### Scenario: Existing members after the update
- **WHEN** an instance whose members were stored without a section is updated and starts
- **THEN** every member has no section and `GET /api/members` returns `"sectionId": null` for each

#### Scenario: Add a member with a section
- **WHEN** an organizer adds a member with the `sectionId` of the section "Alto"
- **THEN** Adunata stores the member with the section "Alto" and returns that `sectionId`

#### Scenario: Unknown section
- **WHEN** an organizer adds or changes a member with a `sectionId` that names no section
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `sectionId` and stores nothing

#### Scenario: Personal link holds no section
- **WHEN** a member of the section "Alto" opens the response page through a personal link
- **THEN** the data the server sends for the link holds no key `sectionId` and does not contain the text "Alto"

### Requirement: Edit members
An organizer SHALL be able to change every field of a member.

#### Scenario: Change the mail address
- **WHEN** an organizer changes a member's mail address
- **THEN** Adunata sends future mail to the new address

### Requirement: Active and inactive members
An organizer SHALL be able to deactivate a member and to activate the member again. Adunata SHALL offer only active members for new invitations.

#### Scenario: Deactivate a member
- **WHEN** an organizer deactivates a member
- **THEN** the member stays in the list as inactive and is not invited to new gatherings

### Requirement: Delete members
An organizer SHALL be able to delete a member. Adunata SHALL then delete the member together with all of the member's invitations, responses, sessions, sign-in links and mail in the outbox.

#### Scenario: Delete a member
- **WHEN** an organizer deletes a member
- **THEN** the member, the member's invitations, responses, sessions and queued mail are gone and the member's invitation links no longer work

### Requirement: Member list
Adunata SHALL show organizers the members sorted by last name, with a filter for active and inactive members, a filter by section and a search by name or mail address. A member SHALL show only when it passes all three. Each row SHALL show on its first line the name as a link with the labels "Inactive", in German "Inaktiv", and "Organizer", in German "Organisator", where they apply, then the mail address and the copy button. The search SHALL be the shared search field.

#### Scenario: Search
- **WHEN** an organizer searches for part of a last name
- **THEN** the list shows only members whose name or mail address contains that text, ignoring case

#### Scenario: Row of an inactive member
- **WHEN** the list shows an inactive member
- **THEN** the first line of the row shows the name and "Inactive", in German "Inaktiv", with a dashed edge and a gap between name and label at 390 px

#### Scenario: Row of an organizer
- **WHEN** the list shows a member who is an organizer
- **THEN** the first line of the row shows the name and "Organizer", in German "Organisator", with a gap between name and label at 390 px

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

#### Scenario: Reset with a section the page does not have
- **WHEN** an organizer opens `/members?sections=999`, where 999 names no section, searches for "xyz" so that no member matches and chooses "Reset search and filters", in German "Suche und Filter zurücksetzen"
- **THEN** the address of the page is `/members`, the search field is empty, the list shows every member and Adunata sends no new request `GET /api/members`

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

### Requirement: Copy mail address of a member
Each row SHALL offer a button that copies only the member's mail address to the clipboard, without name and without angle brackets. The page SHALL announce the result of a copy in a status region of its own, separate from the member count.

#### Scenario: Copy a mail address
- **WHEN** an organizer clicks the button "Copy mail address" in the row of Ada Lovelace with the mail address `ada@example.org`
- **THEN** the clipboard holds exactly `ada@example.org`, the button's accessible name is "Mail address of Ada Lovelace copied" and the copy status region reads "Mail address copied"

#### Scenario: Confirmation ends
- **WHEN** two seconds have passed since a successful copy in the row of Ada Lovelace
- **THEN** the button shows the copy icon again, its accessible name is "Copy mail address of Ada Lovelace" and the copy status region is empty

#### Scenario: Name with a comma
- **WHEN** an organizer copies the mail address of a member with first name `Ada`, last name `Lovelace, Countess` and mail address `ada@example.org`
- **THEN** the clipboard holds exactly `ada@example.org`

#### Scenario: Name with a double quote
- **WHEN** an organizer copies the mail address of a member with first name `Ada "Bird"`, last name `Lovelace` and mail address `ada@example.org`
- **THEN** the clipboard holds exactly `ada@example.org`

#### Scenario: Inactive member
- **WHEN** an organizer opens the member list and it shows an inactive member
- **THEN** the row of the inactive member offers the button "Copy mail address" too

#### Scenario: Copy fails
- **WHEN** an organizer clicks "Copy mail address" and the browser offers no clipboard or rejects the write, for example outside a secure context
- **THEN** the copy status region reads "Could not copy the mail address. Select and copy it by hand." and the button keeps the copy icon

#### Scenario: Member count stays
- **WHEN** an organizer copies a mail address while the list shows three members
- **THEN** the status region of the member count still reads "1 to 3 of 3 members", in German "1 bis 3 von 3 Mitgliedern"

### Requirement: Page action of the member list
The member list SHALL offer "Add member" as the page action in the page header. The page action SHALL sit at the top right on the line of the main heading, outside the heading. When heading and action do not fit on one line, the action SHALL wrap below the heading. The search field SHALL stay below the header.

#### Scenario: Add member in the header
- **WHEN** an organizer opens the member list
- **THEN** the link "Add member" is the first control after the main heading outside the heading. The search field follows it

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

### Requirement: Active and organizer in the form of a member
The checkboxes "Active", in German "Aktiv", and "Organizer", in German "Organisator", SHALL appear only when an organizer edits a member. They SHALL carry no hint and, while they have no error, no accessible description.

#### Scenario: Edit a member
- **WHEN** an organizer edits a member
- **THEN** the form shows the checkboxes "Active", in German "Aktiv", and "Organizer", in German "Organisator", without a hint below them and without `aria-describedby`

#### Scenario: New member
- **WHEN** an organizer opens the form of a new member
- **THEN** the form shows neither "Active" nor "Organizer"

### Requirement: Message for an incomplete mail address
When the server refuses a mail address as invalid, the form SHALL say "This mail address is incomplete. Enter an address such as name@example.org.", in German "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein.", at the field.

#### Scenario: Incomplete address
- **WHEN** an organizer saves a member and the server refuses the mail address with the code `invalid`
- **THEN** the field shows "This mail address is incomplete. Enter an address such as name@example.org.", in German "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein."

### Requirement: Section in the form of a member
The form of a new and of an existing member SHALL offer the select "Section" after the language. Its first option SHALL be "No section" and the sections SHALL follow in their order. The select SHALL carry no hint. While no section exists, the form SHALL hide the field and save the member without a section. When the server refuses the section with the code `invalid`, the field SHALL say "This section no longer exists. Choose another one."

#### Scenario: German texts
- **WHEN** the language of the organizer is German and the form of a member is open
- **THEN** the select reads "Section", in German "Register", and its first option "No section", in German "Kein Register"
- **AND** a refused section reads "This section no longer exists. Choose another one.", in German "Dieses Register gibt es nicht mehr. Wähle ein anderes."

#### Scenario: Choose a section
- **WHEN** the sections are Soprano, Alto, Tenor and Bass and an organizer opens the form of a member
- **THEN** the select "Section" follows the language with the options "No section", "Soprano", "Alto", "Tenor" and "Bass", has no hint below it and no `aria-describedby` while it has no error, and saving with "Alto" chosen stores the member in Alto

#### Scenario: Remove the section
- **WHEN** an organizer chooses "No section" on the form of a member of Alto and saves
- **THEN** the member has no section

#### Scenario: No sections
- **WHEN** no section exists and an organizer opens the form of a new member
- **THEN** the form shows no field "Section"

#### Scenario: Section deleted meanwhile
- **WHEN** an organizer saves a member with a section that another organizer deleted after the form loaded
- **THEN** the field "Section" shows "This section no longer exists. Choose another one." and the member keeps its stored section

### Requirement: Section in the member list
Each row of the member list SHALL show the name of the member's section as plain text in the soft text colour, never as a label. In a wide container it SHALL stand between name and mail address. In a narrow container it SHALL stand before the mail address on the second line. A member without a section SHALL show nothing there.

#### Scenario: Member with a section
- **WHEN** the member list shows Anna Bergmann of the section Alto
- **THEN** her row shows "Alto" as plain text between her name and her mail address, without the style of a badge

#### Scenario: Member without a section
- **WHEN** the member list shows a member without a section
- **THEN** the row shows name and mail address with no text for a section and no empty separator

#### Scenario: Narrow container
- **WHEN** the member list is shown at 390 px
- **THEN** the second line of the row of a member of Alto reads "Alto" before the mail address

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
In a container narrower than 44rem the group "Sections", in German "Register", SHALL sit in a disclosure "More filters", in German "Weitere Filter", that names the number of chosen chips, such as "(1 active)", in German "(1 aktiv)". In a wider container the group SHALL stand open without a head that collapses it. In a wide container the label "Sections", in German "Register", SHALL stand beside the first line of its chips.

#### Scenario: Narrow page
- **WHEN** an organizer turns on "Alto" in a container narrower than 44rem
- **THEN** the disclosure reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)"

#### Scenario: Nothing chosen in a narrow page
- **WHEN** an organizer opens the member list in a container narrower than 44rem without a chosen chip
- **THEN** the disclosure reads "More filters", in German "Weitere Filter", and is closed

#### Scenario: Wide page
- **WHEN** an organizer opens the member list in a container of 44rem or wider
- **THEN** the chips of the group "Sections", in German "Register", are visible and the page shows no head "More filters", in German "Weitere Filter"

#### Scenario: Chips wrap
- **WHEN** the chips of the group "Sections", in German "Register", wrap onto more than one line in a container of 44rem or wider
- **THEN** the label of the group stays beside their first line

#### Scenario: Beside the sidebar
- **WHEN** an organizer opens the member list at 992 px
- **THEN** the chips of the group "Sections", in German "Register", are visible without a disclosure and the list shows its rows in columns

### Requirement: Disclosure opens for a later address
The disclosure SHALL open when a later address of the open member list chooses a chip while none was chosen.

#### Scenario: Later address chooses a chip
- **WHEN** an organizer has `/members` open in a container narrower than 44rem with the disclosure closed and the address changes to `/members?sections=none`, as by Forward in the browser
- **THEN** the disclosure is open, reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)", and the chip "No section", in German "Ohne Register", is on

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

### Requirement: Chips chosen during the session check
Chips chosen one after another SHALL add up, also while the check of the session of the organizer pages has not answered yet.

#### Scenario: Two chips while the session check runs
- **WHEN** an organizer turns on "Alto" with the id 3 and then "Bass" with the id 5 while the request for the session has not answered yet
- **THEN** both chips are on, and once the session answers both chips are still on and the search parameter `sections` of the address reads `3,5`

### Requirement: Member list on a narrow screen
The member list with its filters SHALL scroll only vertically at 320 px and at 390 px with the text enlarged to 200 %.

#### Scenario: Narrow screen with large text
- **WHEN** an organizer opens the member list of an ensemble with 13 sections with long names at 390 px with the text enlarged to 200 % and opens "More filters", in German "Weitere Filter"
- **THEN** every chip shows its whole label inside the page and the page scrolls only vertically

#### Scenario: Smallest screen
- **WHEN** an organizer opens the member list of the same ensemble at 320 px
- **THEN** the page scrolls only vertically

### Requirement: Member list while another page loads
While an organizer leaves the member list for another page and that page still loads, the member list SHALL show and announce what it showed before. Its chosen chips of the group "Sections", in German "Register", its page of the paging, its visible count, its status region and the alert after deleting a member SHALL stay as they are until the other page is shown.

#### Scenario: Filtered page while another page loads
- **WHEN** an organizer on page 2 of the section "Alto" with 30 members chooses "Gatherings", in German "Treffen", in the header and the request for the gatherings has not answered yet
- **THEN** the chip "Alto 30" is still on, the list still shows members 26 to 30 of Alto, the visible count and the status region of the member count still read "26 to 30 of 30 members", in German "26 bis 30 von 30 Mitgliedern", and the paging still marks page 2

#### Scenario: Alert while another page loads
- **WHEN** the member list shows "Anna Bergmann was deleted.", in German "Anna Bergmann ist gelöscht.", and the organizer chooses "Gatherings", in German "Treffen", in the header while the request for the gatherings has not answered yet
- **THEN** the member list still shows the alert

#### Scenario: Other page shown
- **WHEN** the request for the gatherings answers and the organizer turned on no chip of the group "Sections", in German "Register", meanwhile
- **THEN** the gathering list is shown in place of the member list

### Requirement: Reload of the member list from the navigation
Choosing "Members", in German "Mitglieder", in the header while the member list is open SHALL load the members again and show the answer. A change of the chips of the group "Sections", in German "Register", SHALL load nothing, because the page filters the members it already holds.

#### Scenario: Members on the open member list
- **WHEN** an organizer on `/members` chooses "Members", in German "Mitglieder", in the header after a member was added elsewhere
- **THEN** Adunata sends a new request `GET /api/members` and the list shows the added member

#### Scenario: Members on a filtered member list
- **WHEN** an organizer on `/members?sections=3` chooses "Members", in German "Mitglieder", in the header
- **THEN** the address is `/members`, no chip is on and Adunata sends a new request `GET /api/members`

#### Scenario: Chip loads nothing
- **WHEN** an organizer turns the chip "Alto" on and off again
- **THEN** Adunata sends no request `GET /api/members` and no request `GET /api/sections`

#### Scenario: Chip after Members
- **WHEN** an organizer on `/members` chooses "Members", in German "Mitglieder", in the header, the new list shows and the organizer turns on the chip "Alto" and then the chip "Bass"
- **THEN** Adunata sends no request `GET /api/members` after the one of "Members"

#### Scenario: Chip while Members still loads
- **WHEN** an organizer on `/members` chooses "Members", in German "Mitglieder", in the header and turns on the chip "Alto" before the request `GET /api/members` of "Members" answers
- **THEN** Adunata sends no further request `GET /api/members`, the chip "Alto" is on and the search parameter `sections` of the address reads `3`

#### Scenario: Chip while another page loads
- **WHEN** an organizer on `/members` chooses "Gatherings", in German "Treffen", in the header and turns on the chip "Alto" before the gathering list shows
- **THEN** Adunata sends no request `GET /api/members`, the chip "Alto" is on, the member list stays and the gathering list does not show

#### Scenario: Chip after coming back
- **WHEN** an organizer on `/members` chooses "Gatherings", in German "Treffen", in the header, the gathering list shows, the organizer comes back through "Members", in German "Mitglieder", and turns on the chip "Alto"
- **THEN** Adunata sends no request `GET /api/members` after the one that loaded the member list again

### Requirement: History of the member list
A change of the chips of the group "Sections", in German "Register", SHALL add no entry to the history of the browser. Turning chips on and off on the member list at `/members` SHALL NOT make a later click on "Members", in German "Mitglieder", in the header add an entry to the history that the same click without the chips would not add. "Members" in the header and Back or Forward between two entries of the member list SHALL load the members again, also right after a chip.

#### Scenario: Chip on and off, then Members
- **WHEN** an organizer opens the member list from the gathering list, turns the chip "Alto" on and off again and chooses "Members", in German "Mitglieder", in the header
- **THEN** Adunata sends a new request `GET /api/members`, the history holds as many entries as before the chips and one press of "Back" opens the gathering list

#### Scenario: Back and Forward within the member list
- **WHEN** the history holds the entries `/members?sections=3` and `/members` of the member list one after another and the organizer presses "Back" and then "Forward"
- **THEN** Adunata sends a new request `GET /api/members` after each press

#### Scenario: Chip off during the session check, then Members
- **WHEN** an organizer on `/members?sections=3` turns the chip "Alto" off while the request for the session has not answered yet and chooses "Members", in German "Mitglieder", in the header before it answers
- **THEN** Adunata sends a new request `GET /api/members` and the address is `/members`

### Requirement: Chip chosen right before leaving the member list
A chip of the group "Sections", in German "Register", that the organizer chose right before choosing another page in the header SHALL stay on while that page loads, also while the check of the session of the organizer pages has not answered yet. "Back" to the member list SHALL show the chip on again.

#### Scenario: Chip during the session check, then Gatherings
- **WHEN** an organizer on `/members` turns on the chip "Alto" with the id 3 while the request for the session has not answered yet and then chooses "Gatherings", in German "Treffen", in the header while the request for the gatherings has not answered yet
- **THEN** the chip "Alto" is still on and the list shows only the members of Alto

#### Scenario: Back after leaving with a chip
- **WHEN** the gathering list from the scenario above is shown and the organizer presses "Back"
- **THEN** the address is `/members` with the chip "Alto" in its parameter `sections`, which the router writes for a chip as `sections=%223%22`, and the chip "Alto" is on

### Requirement: One load on a failed reload of the member list
When "Members", in German "Mitglieder", in the header reloads the open member list and the load fails, Adunata SHALL load the members once and SHALL NOT start a second load after the failure. The list SHALL stay with the warning about the last state of `user-interface`.

#### Scenario: Reload answered with an error status
- **WHEN** an organizer on `/members` chooses "Members" in the header and the server answers `GET /api/members` with status 500
- **THEN** exactly one more request `GET /api/members` goes out, the list stays and the page shows "The server did not answer. You see the last state."

#### Scenario: Reload without an answer
- **WHEN** an organizer on `/members` chooses "Members" in the header and every request `GET /api/members` fails without an answer from the server
- **THEN** exactly one more request `GET /api/members` goes out, the list stays and the page shows "The server did not answer. You see the last state."

### Requirement: Back after deleting a member
After the deletion of a member the member list SHALL take the place of the form of the member in the history of the browser, so "Back" never opens the form of the deleted member. A save of the form SHALL keep adding the member list to the history as before.

#### Scenario: Back after the deletion
- **WHEN** an organizer opens the gathering list, then the member list, then the form of Anna Bergmann, deletes her and goes back in the browser from the member list that opens
- **THEN** the member list the organizer came from opens, the form of Anna Bergmann does not, and going back once more opens the gathering list

### Requirement: Long name in the texts of deleting a member
The sentence of consequence and the question before the deletion of a member SHALL wrap a name without spaces, the sentence inside the page and the question inside the dialog.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete member" on the form of a member whose last name has 100 characters without spaces, shown at 390 px with text at 200 %
- **THEN** the sentence of consequence on the page and the title and the description of the question show the whole name, and neither the page nor the dialog scrolls horizontally

### Requirement: Control characters in the names of a member
Adunata SHALL refuse a member whose first name or last name, after trimming, holds a control character, which is every character of the Unicode category Cc (U+0000 to U+001F, U+007F and U+0080 to U+009F). It SHALL answer with status 422 and the code `invalid` at the field `firstName` or `lastName` and store nothing. The codes `required` and `tooLong` SHALL take precedence. Stored names SHALL stay as they are.

#### Scenario: NUL in the first name
- **WHEN** an organizer adds a member whose first name is "An" followed by U+0000 and "na"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `firstName` and stores no member

#### Scenario: Escape character in the last name
- **WHEN** an organizer changes a member's last name to "Mül" followed by U+001B and "ler"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `lastName` and keeps the old last name

#### Scenario: Line break at the end is trimmed
- **WHEN** an organizer adds a member whose last name is "Müller" followed by a line feed
- **THEN** Adunata stores the member with the last name "Müller"

### Requirement: Mail address with a NUL
Adunata SHALL refuse a mail address of a member that holds U+0000 with status 422 and the code `invalid` at the field `mail`, as its validation of mail addresses already does, and SHALL never answer such a value with status 500.

#### Scenario: NUL in the mail address
- **WHEN** an organizer adds a member with the mail address "an" followed by U+0000 and "na@example.org"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail` and stores no member

### Requirement: Message for an invalid name of a member
When the server refuses the first name or the last name with the code `invalid`, the form of a member SHALL show "This value is not valid.", in German "Dieser Wert ist ungültig.", at that field.

#### Scenario: Invalid first name
- **WHEN** an organizer saves a member and the server refuses the first name with the code `invalid`
- **THEN** the field "First name" has `aria-invalid="true"` and shows "This value is not valid.", in German "Dieser Wert ist ungültig."

### Requirement: Focus after a failed save of a member
After a save of the form of a member that fails and shows its text in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer fills in the form of a new member, presses "Save" and the server answers `POST /api/members` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Failed save of a change
- **WHEN** an organizer changes the first name in the form of an existing member, presses "Save" and the server answers `PUT /api/members/{id}` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new member with 422 for the field "Mail address"
- **THEN** the field "Mail address" has the focus

### Requirement: Question before deleting a member
The button "Delete member", in German "Mitglied löschen", of the form of a member SHALL open the question "Delete {name}?", in German "{name} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the form as its description. After the confirmation the form SHALL send the deletion and on success open the member list with the alert "{name} was deleted.", in German "{name} ist gelöscht.".

#### Scenario: Question
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", on the form of Anna Bergmann
- **THEN** no request to delete goes out and the question "Delete Anna Bergmann?", in German "Anna Bergmann löschen?", shows "This also removes all invitations, responses and waiting mail of Anna Bergmann." and the buttons "Back", in German "Zurück", and "Delete member"

#### Scenario: Confirm
- **WHEN** the organizer presses "Delete member" in the question
- **THEN** the form sends the deletion once and on success opens the member list with the alert "Anna Bergmann was deleted.", in German "Anna Bergmann ist gelöscht."

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out, the member stays and the form shows no message about it

### Requirement: Refused deletion of a member
When the server refuses the deletion of a member with a reason, the question SHALL stay open and show that reason as an `Alert` of the kind error in a region with `role="alert"` inside the dialog, and the member SHALL stay. The focus SHALL move to "Back", because a new try cannot succeed. Closing and opening the question SHALL remove the reason.

#### Scenario: Last organizer
- **WHEN** an organizer confirms the deletion of the only active organizer and the server refuses it
- **THEN** the question stays open and shows "The instance needs at least one active organizer.", in German "Die Instanz braucht mindestens einen aktiven Organisator.", inside the dialog, "Back" has the focus and the member stays

#### Scenario: Reason is gone after a new opening
- **WHEN** the question shows that reason, the organizer presses "Back" and opens the question again
- **THEN** the question shows no alert

### Requirement: Member deleted meanwhile
When the server answers the deletion of a member with status 404, the form SHALL treat the member as deleted and open the member list as after a deletion.

#### Scenario: Deleted in another window
- **WHEN** an organizer confirms the deletion of Anna Bergmann, whom another organizer deleted meanwhile, so the server answers with status 404
- **THEN** the member list opens with the alert "Anna Bergmann was deleted." and no error shows

### Requirement: Invisible characters in a mail address
A character of a mail address SHALL count as invisible when Unicode classes it as a control character, a format character, white space or a default ignorable code point, or when it is one of the blank symbols U+2800 and U+1D159. No other character SHALL count as invisible. The answer SHALL not depend on the version of a library.

#### Scenario: Characters of every class
- **WHEN** the rule reads U+0007, U+00A0, U+00AD, U+200B, U+202A, U+202C, U+2800, U+3164, U+FE0F, U+FEFF, U+1D159 or U+E0041
- **THEN** it counts the character as invisible

#### Scenario: Visible characters outside ASCII
- **WHEN** the rule reads `ä`, `é`, `ß`, `я` or `漢`
- **THEN** it does not count the character as invisible

### Requirement: Refused invisible character in the address of a member
Adunata SHALL refuse a mail address of a member that holds an invisible character with status 422 and the code `invalid` at the field `mail`, wherever the character stands. White space at both ends SHALL not count, because Adunata drops it before the check. Letters outside ASCII SHALL stay allowed.

#### Scenario: Every position
- **WHEN** an organizer adds a member with the address `ada@example.org` that holds U+200B, U+00AD, U+3164, U+202A, U+202C or U+FEFF before the address, before the at sign, inside the domain or at the end
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail` and stores no member

#### Scenario: Changed member
- **WHEN** an organizer changes the address of a member to `ada@exam`, U+200B and `ple.org`
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail` and keeps the old address

#### Scenario: Letters outside ASCII
- **WHEN** an organizer adds a member with the address `ädä@exämple.org`
- **THEN** Adunata stores the member with this address

#### Scenario: Spaces at both ends
- **WHEN** an organizer adds a member with a space before and a non-breaking space after `ada@example.org`
- **THEN** Adunata stores the address `ada@example.org`

#### Scenario: Space in a quoted part
- **WHEN** an organizer adds a member with the address `"ada lovelace"@example.org`
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail`

### Requirement: Signs outside ASCII before the at sign
Adunata SHALL refuse a mail address of a member with status 422 and the code `invalid` at the field `mail` when it holds a character outside ASCII before the at sign that is neither a letter nor a digit.

#### Scenario: Typographic sign from a copied text
- **WHEN** an organizer adds a member with the address `„ada@example.org` or `…ada@example.org`
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail` and stores no member

#### Scenario: Letters in a quoted part
- **WHEN** an organizer adds a member with the address `"ädä"@example.org`
- **THEN** Adunata stores the member with this address

### Requirement: Check of the mail address in the form of a member
The form of a member SHALL refuse a mail address with an invisible character before it sends anything. The field SHALL then show the message for an incomplete mail address, have `aria-invalid="true"` and have the focus. White space at both ends SHALL not count. A browser may drop an invisible character from the domain before the page reads the field. The form then SHALL check and send the address without it.

#### Scenario: Pasted zero width space
- **WHEN** an organizer enters `ada`, U+200B and `@example.org` in the form of a new or an existing member and presses "Save", in German "Speichern"
- **THEN** no request to save goes out, the field "Mail address" has the focus and `aria-invalid="true"` and shows "This mail address is incomplete. Enter an address such as name@example.org.", in German "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein."

#### Scenario: Corrected address
- **WHEN** the organizer then replaces the address with `ada@example.org` and presses "Save"
- **THEN** the form sends the member with the address `ada@example.org`

### Requirement: Signs outside ASCII in the form of a member
The form of a member SHALL refuse a mail address in the same way when it holds a character outside ASCII before the at sign that is neither a letter nor a digit.

#### Scenario: Pasted typographic quote
- **WHEN** an organizer enters `„ada@example.org` in the form of a member and presses "Save"
- **THEN** no request to save goes out and the field shows "This mail address is incomplete. Enter an address such as name@example.org."

### Requirement: Links after a change of the mail address
When an organizer changes the mail address of a member, Adunata SHALL stop the links that went to the old address in the transaction that stores the new one. "Personal link after a change of the mail address" of `invitations`, "Link to a project after a change of the mail address" of `projects` and "Sign-in link after a change of the mail address" of `organizer-access` say which links these are. Adunata SHALL decide this when it saves.

#### Scenario: Links of every kind
- **WHEN** an organizer with a mailed link to a gathering, a mailed link to a project and an unused sign-in link gets a new mail address
- **THEN** none of the three links works any longer

#### Scenario: Link created while the dialog is open
- **WHEN** the dialog names 1 link, a reminder with a new link to another gathering reaches the old address and the organizer then presses "Save without sending"
- **THEN** both links stop working

#### Scenario: Save that fails
- **WHEN** a change of the mail address is refused or fails
- **THEN** every link of the member still works and the outbox holds no new mail

### Requirement: Changes that stop no link
A change of a member that leaves the mail address as it is, or that changes only upper and lower case in it, SHALL stop no link and SHALL ask nothing.

#### Scenario: New name
- **WHEN** an organizer changes only the last name of a member with a working link to a gathering
- **THEN** Adunata saves without a dialog and the link still works

#### Scenario: Upper and lower case
- **WHEN** an organizer changes `Ada@example.org` to `ada@example.org` for a member with a working link to a gathering
- **THEN** Adunata saves without a dialog, stores `ada@example.org` and the link still works

### Requirement: Number of links that stop
The number of links that stop SHALL count each link that went to the old address and works before the change. That is each such link to a gathering, also to one that has ended or is cancelled, each such link to a project that has not ended, each old link to a gathering that opens a project and each sign-in link that is neither used nor expired. A revoked link SHALL not count. A sign-in link that the same save already ends, because it deactivates the organizer, SHALL not count either.

#### Scenario: Mixed links
- **WHEN** a member has a mailed link to an upcoming gathering, one to a gathering that ended last week, a revoked link to a third gathering and a mailed link to a project that has not ended
- **THEN** the number is 3

#### Scenario: Expired sign-in link
- **WHEN** the only link of an organizer is a sign-in link that expired and an organizer changes the mail address
- **THEN** Adunata saves without a dialog

### Requirement: Decision about new links in the route of a member
`PUT /api/members/{id}` SHALL accept the optional boolean `newLinks`. When the change would stop at least one counted link and `newLinks` is missing, Adunata SHALL store nothing and answer 409 with `{"count": n}`. With `true` it SHALL save and send new links, with `false` it SHALL save without sending. A change that stops no counted link SHALL ignore the field. Every other refusal SHALL come before the 409.

#### Scenario: Missing decision
- **WHEN** a request changes the address of a member with 2 working mailed links and holds no `newLinks`
- **THEN** Adunata answers with status 409 and `{"count":2}`, the member keeps the old address and both links work

#### Scenario: Decision given
- **WHEN** the same request holds `"newLinks": false`
- **THEN** Adunata answers with status 200, both links stop working and the outbox holds no new mail

#### Scenario: Address taken
- **WHEN** a request without `newLinks` changes the address of a member with a working mailed link to the address of another member
- **THEN** Adunata answers with status 422 and the code `taken` at the field `mail`

### Requirement: Dialog before links stop
When the answer to "Save" is the number of links, the form SHALL open a modal dialog and nothing SHALL be saved yet. Its title SHALL read "Send new links to {mail}?", in German "Neue Links an {mail} senden?", with the new address. Its description SHALL name the number of links that stop working and say that new links go out only where Adunata can still send a mail and that a sign-in link is not replaced.

#### Scenario: Several links
- **WHEN** an organizer changes the address of Anna Bergmann, who has 3 working mailed links, to `anna@example.net` and presses "Save"
- **THEN** a dialog with the title "Send new links to anna@example.net?" opens and its description reads "3 links that went to the old address stop working. New links go out for gatherings and projects that can still get mail. A sign-in link is not replaced.", in German "3 Links, die an die alte Adresse gingen, funktionieren dann nicht mehr. Neue Links gibt es für Treffen und Projekte, zu denen noch Mails möglich sind. Ein Anmeldelink wird nicht ersetzt."

#### Scenario: One link
- **WHEN** the member has one such link
- **THEN** the description begins with "One link that went to the old address stops working.", in German "Ein Link, der an die alte Adresse ging, funktioniert dann nicht mehr."

#### Scenario: No such link
- **WHEN** an organizer changes the address of a member without a link that stops working and presses "Save"
- **THEN** no dialog opens and the list of members opens as after every save

### Requirement: Choices of the dialog before links stop
The dialog SHALL offer "Save and send new links", in German "Speichern und neue Links senden", as the primary button with the focus when the dialog opens, "Save without sending", in German "Speichern ohne zu senden", and "Cancel", in German "Abbrechen", both with the variant `outline`. At 320 px and at 390 px with text at 200 % every label SHALL be whole and the dialog SHALL scroll only vertically.

#### Scenario: Preselected choice
- **WHEN** the dialog opens and the organizer presses Enter
- **THEN** Adunata saves the member and sends new links

#### Scenario: Save without sending
- **WHEN** the organizer presses "Save without sending"
- **THEN** Adunata saves the member, the outbox holds no new mail and the list of members opens

#### Scenario: Narrow screen
- **WHEN** the dialog is open in German at 390 px with text at 200 %
- **THEN** all three labels wrap without a cut and the page does not scroll sideways

### Requirement: Cancelling the dialog before links stop
"Cancel" and Escape SHALL close the dialog, save nothing, keep every value of the form and put the focus on "Save". While a request of the dialog runs, its buttons SHALL be disabled and nothing SHALL close it.

#### Scenario: Cancel
- **WHEN** an organizer changes the last name and the address, presses "Save" and then "Cancel" in the dialog
- **THEN** the dialog closes, the form still holds the new last name and the new address, the server holds the old ones and "Save" has the focus

#### Scenario: Escape during the request
- **WHEN** the request of "Save and send new links" runs and the organizer presses Escape
- **THEN** the dialog stays open and exactly one request goes out

### Requirement: Failure after the dialog before links stop
When the save fails and no field explains it, the dialog SHALL stay open, show the text that "Text of a failed action" of `user-interface` gives, in a region with `role="alert"` and put the focus on the pressed button. When the server refuses a field, the dialog SHALL close and the form SHALL show the refusal as after every save.

#### Scenario: Server fails
- **WHEN** the organizer presses "Save without sending" and the server answers with status 500
- **THEN** the dialog shows the error and "Save without sending" is enabled and has the focus

#### Scenario: Address taken meanwhile
- **WHEN** another member got the new address while the dialog was open and the organizer presses "Save and send new links"
- **THEN** the dialog closes, the field "Mail address" names the conflict and has the focus

### Requirement: Check of the names of a member in the client
The form of a member SHALL refuse, before it sends anything, an empty first or last name and a first or last name of more than 100 characters or with a control character. Each refusal SHALL show the message that the form shows when the server refuses the field for that reason.

#### Scenario: Empty last name
- **WHEN** an organizer saves a new member with a first name and a mail address and no last name
- **THEN** Adunata sends no request and the field "Last name", in German "Nachname", has `aria-invalid="true"` and the focus and shows "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: First name that is too long
- **WHEN** an organizer saves a member whose first name has 101 characters
- **THEN** Adunata sends no request and the field "First name", in German "Vorname", shows "This is too long.", in German "Das ist zu lang."

#### Scenario: Control character in a name
- **WHEN** an organizer saves a member whose first name holds the character U+0007
- **THEN** Adunata sends no request and the field "First name" shows "This value is not valid.", in German "Dieser Wert ist ungültig."

### Requirement: Check of the mail address of a member in the client
The form of a member SHALL refuse, before it sends anything, an empty mail address, a mail address of more than 254 characters and a mail address that has no at sign with text on both sides. Each refusal SHALL show the message that the form shows when the server refuses the address for that reason. Every other rule of a mail address SHALL stay as the other requirements of this capability state it.

#### Scenario: Address without an at sign
- **WHEN** an organizer saves a member with the mail address `clara.example.org`
- **THEN** Adunata sends no request and the field shows "This mail address is incomplete. Enter an address such as name@example.org.", in German "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein."

#### Scenario: Address that only the server can judge
- **WHEN** an organizer saves a member with a mail address that has an at sign with text on both sides and that the server refuses with the code `invalid`
- **THEN** the form has sent the request and the field shows "This mail address is incomplete. Enter an address such as name@example.org."

### Requirement: Refused language of a member
When the server refuses the language of a member with the code `invalid`, the form SHALL show "This language is not available. Choose another one.", in German "Diese Sprache gibt es hier nicht. Wähle eine andere.", at the field "Language of mail", in German "Sprache der Mails", which gets `aria-invalid="true"` and the focus.

#### Scenario: Language refused
- **WHEN** an organizer saves a member and the server refuses the language with the code `invalid`
- **THEN** the field "Language of mail" has `aria-invalid="true"` and the focus and shows the text, and every value stays

### Requirement: Return to the member list
When an organizer returns from the form of a member or of a new member to the member list, the list SHALL show the search, the filter "Show", in German "Anzeigen", the chips of the group "Sections", in German "Register", and the page it had when the organizer left it.

#### Scenario: Cancel
- **WHEN** an organizer turns on the chip "Alto" with the id 3, sets "Show" to "Active", in German "Aktive", searches for "an", turns to page 2, opens a member from the list and presses "Cancel", in German "Abbrechen"
- **THEN** the search field reads "an", "Active" is chosen, the chip "Alto" is on, the list shows page 2 and the search parameter `sections` of the address reads `3`

#### Scenario: Back to an entry with other chips
- **WHEN** an organizer opens a member from `/members`, presses "Cancel", turns on the chip "Alto", searches for "an" and goes back in the browser twice, over the form to the first entry of the member list
- **THEN** no chip is on, as the address of that entry says, the search field reads "an" and the list shows page 1

#### Scenario: Chip disappears with its last member
- **WHEN** an organizer on page 2 of the chips "Alto" and "No section", in German "Ohne Register", deletes the only member without a section and page 2 still exists afterwards
- **THEN** the chip "Alto" is on, the chip "No section" is gone and the list shows page 2

#### Scenario: Chip appears again
- **WHEN** the chip "No section", in German "Ohne Register", disappeared this way and the organizer then adds a member without a section
- **THEN** the member list shows the chip "No section" turned off, the chip "Alto" is on, the search parameter `sections` of the address reads `3` and the list shows page 2

#### Scenario: Return after a failed load
- **WHEN** an organizer opens the member list at an address, its load fails, and the organizer chooses "Add member", in German "Mitglied hinzufügen", and presses "Cancel", in German "Abbrechen"
- **THEN** the search parameter `sections` of the address reads as it did before "Add member", also when it was missing and an earlier member list had chips on

### Requirement: Ways to return to the member list
"Return to the member list" SHALL hold for "Cancel", in German "Abbrechen", "Save", in German "Speichern", the deletion of the member, the link "Members", in German "Mitglieder", in the breadcrumbs, Back in the browser and the link "To the members", in German "Zu den Mitgliedern", after the member no longer exists.

#### Scenario: Save
- **WHEN** an organizer with the chip "Alto" on, "Show" set to "Active", in German "Aktive", the search "an" and page 2 open changes the language of a member and presses "Save", in German "Speichern"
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

#### Scenario: Member gone before the form opens
- **WHEN** an organizer with the chip "Alto" on and the search "an" opens the form of a member who does not exist anymore and presses "To the members" on the page for a missing record
- **THEN** the chip "Alto" is on and the search field reads "an"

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

### Requirement: Address without the chip that is gone
Once an up-to-date member list shows no chip "No section", in German "Ohne Register", its address SHALL lose the value `none` of the search parameter `sections` and keep every other value. This SHALL replace the entry of the history, send no request for members, organizers or sections, keep the page of the list and leave the focus where it is. When the chip appears again, it SHALL be off until the organizer or an address chooses it.

#### Scenario: Chip disappears on the open list
- **WHEN** an organizer has page 2 of `/members?sections=3,none` open, another organizer deletes the only member without a section, the list reloads and page 2 still exists
- **THEN** the search parameter `sections` of the address reads `3`, the chip of the section with the id 3 is on, the list shows page 2, the history holds as many entries as before, the focus is where it was and Adunata sends no further request `GET /api/members`

#### Scenario: Chip appears again on the open list
- **WHEN** the chip disappeared this way, another organizer adds a member without a section and the list reloads
- **THEN** the chip "No section 1", in German "Ohne Register 1", is off, the search parameter `sections` of the address reads `3` and the list still shows page 2

#### Scenario: Load fails after the chip disappeared
- **WHEN** an organizer on page 2 of `/members?sections=3,none` deletes the only member without a section, a later load of the open list fails so that the page shows no list, and the organizer chooses "Add member", in German "Mitglied hinzufügen", and saves a member without a section while the server answers again
- **THEN** the member list opens with the chip "No section 1", in German "Ohne Register 1", off, the search parameter `sections` of the address reads `3` and the list shows page 2

#### Scenario: Deletion with only this chip on
- **WHEN** an organizer turns on only "No section", in German "Ohne Register", opens the only member without a section and deletes the member
- **THEN** the member list opens, its address is `/members`, no chip is on, the alert about the deletion is shown and has the focus

#### Scenario: Section assigned with only this chip on
- **WHEN** an organizer turns on only "No section", in German "Ohne Register", opens the only member without a section, assigns a section and saves
- **THEN** the member list opens, its address is `/members` and no chip is on

#### Scenario: Chip appears again after the return
- **WHEN** the list returned to `/members` this way, the organizer turned to page 2, and a reload brings a member without a section
- **THEN** the chip "No section 1", in German "Ohne Register 1", is off, the address is `/members` and the list still shows page 2

#### Scenario: Link while every member has a section
- **WHEN** an organizer opens `/members?sections=none` while every member has a section
- **THEN** the address becomes `/members`, no chip is on and the list shows every member

#### Scenario: Other page loads meanwhile
- **WHEN** an organizer on `/members?sections=none` chooses "Gatherings", in German "Treffen", in the header, and the chip "No section", in German "Ohne Register", disappears by a reload before the gathering list shows
- **THEN** the gathering list opens

### Requirement: Address while the member list may be out of date
While the members or sections reload, and after their last reload has failed, the address of the member list SHALL keep the value `none` of the search parameter `sections`, also without the chip "No section", in German "Ohne Register", because the members shown may be out of date.

#### Scenario: Reload brings the chip on the way back
- **WHEN** an organizer steps back to `/members?sections=none` in the browser, the list still shows members who all have a section, and the reload then brings a member without a section
- **THEN** the search parameter `sections` of the address reads `none` during the reload and after it, and the chip "No section 1", in German "Ohne Register 1", is on

#### Scenario: Reload fails on the way back
- **WHEN** an organizer steps back to `/members?sections=none` in the browser, the list still shows members who all have a section, the reload fails and a later "Try again", in German "Erneut versuchen", brings a member without a section
- **THEN** the search parameter `sections` of the address still reads `none`, and the chip "No section 1", in German "Ohne Register 1", is on

### Requirement: Sheet music form of a member
The sheet music form of a member SHALL be paper, digital or not specified, and never both. It SHALL hold for every project. A member SHALL start as not specified until an organizer chooses a form.

#### Scenario: Existing members get no guessed form
- **WHEN** an instance whose members were stored without a sheet music form is updated and starts
- **THEN** `GET /api/members` returns `"sheetMusicForm": null` for each member

#### Scenario: Store a form
- **WHEN** an organizer adds or changes a member with `"sheetMusicForm": "paper"`
- **THEN** Adunata stores the form and returns `"sheetMusicForm": "paper"`

#### Scenario: Request without a form
- **WHEN** an organizer adds or changes a member and the request holds no key `sheetMusicForm` or holds `null`
- **THEN** Adunata stores the member with the form not specified

#### Scenario: Unknown form
- **WHEN** an organizer adds or changes a member with `"sheetMusicForm": "both"`
- **THEN** Adunata answers with status 422 and stores nothing

### Requirement: Visibility of the sheet music form
Only organizers SHALL see the sheet music form of a member. The data the server sends for a personal link or a link to a project and every mail SHALL never hold it.

#### Scenario: Personal link
- **WHEN** a member with the form digital opens the response page through a personal link
- **THEN** the data the server sends for the link holds no key `sheetMusicForm`

#### Scenario: Attendees behind a personal link
- **WHEN** a member opens a personal link whose page names other attendees, and these have a sheet music form
- **THEN** the data of the attendees holds no key `sheetMusicForm`

#### Scenario: Link to a project
- **WHEN** a member of the line-up with the form digital opens the link to the project
- **THEN** the data the server sends for the link holds no key `sheetMusicForm`

### Requirement: Sheet music in the form of a member
The form of a new and of an existing member SHALL offer the select "Sheet music", in German "Notenform", after the section or, without the field for the section, after the language. Its options SHALL be "Not specified", "Paper" and "Digital", in German "Keine Angabe", "Papier" and "Digital", in this order. The select SHALL carry no hint and no mark as optional.

#### Scenario: New member
- **WHEN** an organizer opens the form of a new member
- **THEN** the select "Sheet music" shows "Not specified"

#### Scenario: Choose a form
- **WHEN** an organizer chooses "Digital" on the form of a member and saves
- **THEN** the member has the form digital, and the form of the member shows "Digital" when it opens again

#### Scenario: Remove the form
- **WHEN** an organizer chooses "Not specified" on the form of a member on paper and saves
- **THEN** the form of the member is not specified

#### Scenario: No sections
- **WHEN** no section exists and an organizer opens the form of a member
- **THEN** the select "Sheet music" follows the language
