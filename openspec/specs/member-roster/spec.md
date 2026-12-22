# member-roster Specification

## Purpose
Keeps the list of ensemble members that organizers invite, with only the data that invitations need.

## Requirements

### Requirement: Member data
A member SHALL have a first name, a last name, a mail address, a language, an active flag and one section or none. The mail address SHALL be unique among members, ignoring case. Adunata SHALL store no other personal data about a member. Only organizers SHALL see the section of a member. The response page, the data the server sends for a personal link and every mail SHALL never hold it.

#### Scenario: Add a member
- **WHEN** an organizer adds a member with first name, last name, mail address and language
- **THEN** Adunata stores the member as active

#### Scenario: Duplicate address
- **WHEN** an organizer adds a member whose mail address differs from an existing one only in case
- **THEN** Adunata rejects the member and names the conflicting address

#### Scenario: Existing members after the update
- **WHEN** an instance with members starts with this change for the first time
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

### Requirement: Withdraw period of a deletion
The form of the member SHALL send the deletion only after ten seconds in which the organizer can withdraw it. During those seconds the button "Delete member", in German "Mitglied löschen", SHALL read "Withdraw deletion", in German "Löschen widerrufen", with a number of seconds left that is hidden from screen readers and a bar in the primary colour that runs down. Next to it the button that stops the time SHALL stand, as "Pause button of the withdraw period" of the user interface describes.

#### Scenario: Withdraw
- **WHEN** the organizer presses "Withdraw deletion", in German "Löschen widerrufen", within the ten seconds
- **THEN** no request to delete goes out, the button reads "Delete member", in German "Mitglied löschen", again and the status says "Anna Bergmann stays.", in German "Anna Bergmann bleibt."

#### Scenario: Period ends
- **WHEN** ten seconds pass without a second press
- **THEN** the form sends the deletion and on success opens the member list with the alert "Anna Bergmann was deleted.", in German "Anna Bergmann ist gelöscht."

#### Scenario: Leave the page
- **WHEN** the organizer leaves the form within the ten seconds
- **THEN** no request to delete goes out and the member stays

#### Scenario: Refused deletion
- **WHEN** the server refuses the deletion after the ten seconds
- **THEN** the button reads "Delete member", in German "Mitglied löschen", again and the form shows an error alert with the reason

#### Scenario: Stop the time
- **WHEN** the organizer presses "Pause the time", in German "Zeit anhalten", during the ten seconds
- **THEN** no request to delete goes out until the organizer presses "Let the time run", in German "Zeit weiterlaufen lassen", and the rest of the seconds pass

### Requirement: Notice during the withdraw period
Below the button a warning alert with `role="status"` SHALL say that the member will be deleted shortly, that pressing the button again withdraws it and that the member list loads afterwards. While the time stands, its first sentence SHALL instead say that the member is not deleted while the time stands still, and the other sentences SHALL stay. It SHALL name no number of seconds and SHALL not be announced every second.

#### Scenario: Period to withdraw
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", on the form of Anna Bergmann
- **THEN** no request to delete goes out, the button has the accessible name "Withdraw deletion", in German "Löschen widerrufen", and a warning alert says "Anna Bergmann will be deleted shortly. Press the button again to withdraw it. The member list opens afterwards.", in German "Anna Bergmann wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Mitgliederliste."

#### Scenario: Time stands
- **WHEN** the organizer then presses "Pause the time", in German "Zeit anhalten"
- **THEN** the warning alert says "Anna Bergmann is not deleted while the time stands still. Press the button again to withdraw it. The member list opens afterwards.", in German "Anna Bergmann wird nicht gelöscht, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Mitgliederliste."

#### Scenario: Time runs again
- **WHEN** the organizer then presses "Let the time run", in German "Zeit weiterlaufen lassen"
- **THEN** the warning alert says "Anna Bergmann will be deleted shortly. Press the button again to withdraw it. The member list opens afterwards." again

### Requirement: Withdraw bar in forced colours and reduced motion
In forced colours the bar SHALL disappear. While the operating system asks for reduced motion, the bar SHALL not move and the number SHALL still count.

#### Scenario: Forced colours
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", while the page is shown in forced colours
- **THEN** the bar disappears

#### Scenario: Reduced motion
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", while the operating system asks for reduced motion
- **THEN** the bar does not move and the number still counts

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
- **THEN** the address of the page is `/members` without the name

#### Scenario: Reload
- **WHEN** an organizer opens `/members` from the navigation
- **THEN** the page shows no alert about a deletion

### Requirement: Hint of the active flag
The form of a member SHALL describe the checkbox "Active", in German "Aktiv", with the hint "Only active members receive invitations.", in German "Nur aktive Mitglieder bekommen Einladungen.". Active and organizer SHALL appear only when an organizer edits a member.

#### Scenario: Edit a member
- **WHEN** an organizer edits a member
- **THEN** the checkbox "Active", in German "Aktiv", is described by "Only active members receive invitations.", in German "Nur aktive Mitglieder bekommen Einladungen."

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

### Requirement: Disclosure opens for a later address
The disclosure SHALL open when a later address of the open member list chooses a chip while none was chosen.

#### Scenario: Later address chooses a chip
- **WHEN** an organizer has `/members` open in a container narrower than 48rem with the disclosure closed and the address changes to `/members?sections=none`, as by Forward in the browser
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
When "Members", in German "Mitglieder", in the header reloads the open member list and the load fails, Adunata SHALL load the members once and SHALL NOT start a second load after the failure. The repeated attempts the client makes within one load count as part of that load. The page SHALL name the failure with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.".

#### Scenario: Reload answered with an error status
- **WHEN** an organizer on `/members` chooses "Members" in the header and the server answers `GET /api/members` with status 500
- **THEN** exactly one more request `GET /api/members` goes out and the page shows "Something went wrong. Try again."

#### Scenario: Reload without an answer
- **WHEN** an organizer on `/members` chooses "Members" in the header and every request `GET /api/members` fails without an answer from the server
- **THEN** Adunata loads the members once, starts no second load after that load failed and the page shows "Something went wrong. Try again."

### Requirement: Back after deleting a member
After the deletion of a member the member list SHALL take the place of the form of the member in the history of the browser, so "Back" never opens the form of the deleted member. A save of the form SHALL keep adding the member list to the history as before.

#### Scenario: Back after the deletion
- **WHEN** an organizer opens the gathering list, then the member list, then the form of Anna Bergmann, deletes her and goes back in the browser from the member list that opens
- **THEN** the member list the organizer came from opens, the form of Anna Bergmann does not, and going back once more opens the gathering list

### Requirement: Long name in the texts of deleting a member
The sentence of consequence, the warning of the withdraw period and the message after a withdrawal of the deletion of a member SHALL wrap a name without spaces inside the page.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete member" on the form of a member whose last name has 100 characters without spaces, shown at 390 px with text at 200 %, and then "Withdraw deletion"
- **THEN** the sentence of consequence, the warning and then the message "<name> stays." show the whole name inside the page, each carries the class `wrap-anywhere`, and the page scrolls only vertically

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
After a save of the form of a member that ends with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer fills in the form of a new member, presses "Save" and the server answers `POST /api/members` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save" is enabled and has the focus

#### Scenario: Failed save of a change
- **WHEN** an organizer changes the first name in the form of an existing member, presses "Save" and the server answers `PUT /api/members/{id}` with status 500
- **THEN** the alert region shows "Something went wrong. Try again." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new member with 422 for the field "Mail address"
- **THEN** the field "Mail address" has the focus
