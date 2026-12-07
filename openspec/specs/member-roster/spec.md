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
The form of the member SHALL send the deletion only after ten seconds in which the organizer can withdraw it. During those seconds the button "Delete member", in German "Mitglied löschen", SHALL read "Withdraw deletion", in German "Löschen widerrufen", with a number of seconds left that is hidden from screen readers and a bar in the primary colour that runs down.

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

### Requirement: Notice during the withdraw period
Below the button a warning alert with `role="status"` SHALL say that the member will be deleted shortly, that pressing the button again withdraws it and that the member list loads afterwards. It SHALL name no number of seconds and SHALL not be announced every second. In forced colours the bar SHALL disappear. While the operating system asks for reduced motion, the bar SHALL not move and the number SHALL still count.

#### Scenario: Period to withdraw
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", on the form of Anna Bergmann
- **THEN** no request to delete goes out, the button has the accessible name "Withdraw deletion", in German "Löschen widerrufen", and a warning alert says "Anna Bergmann will be deleted shortly. Press the button again to withdraw it. The member list opens afterwards.", in German "Anna Bergmann wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Mitgliederliste."

### Requirement: Member list
Adunata SHALL show organizers the members sorted by last name, with a filter for active and inactive members and a search by name or mail address. Each row SHALL show on its first line the name as a link with the labels "Inactive", in German "Inaktiv", and "Organizer", in German "Organisator", where they apply, then the mail address and the copy button. The search SHALL be the shared search field.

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
- **THEN** the list reads "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“.", and offers "Reset search and filters", in German "Suche und Filter zurücksetzen", which clears the search, sets the filter to "All", in German "Alle", and shows page 1

#### Scenario: Failure while loading
- **WHEN** the request for the member list fails
- **THEN** the page shows an alert of the kind error in place of the list

### Requirement: Announcement of the member count
The member count SHALL announce the result of a search in a status region only once typing has paused for 500 ms, while its visible text follows every key press.

#### Scenario: Visible count while typing
- **WHEN** an organizer types "Lov" into the search field one key at a time
- **THEN** the visible count shows the range of the matching members after each key press

#### Scenario: Announce a search once typing pauses
- **WHEN** an organizer types "Lov" into the search field with less than 500 ms between key presses
- **THEN** the status region of the member count keeps its previous text until 500 ms after the last key press and then reads the range of the members matching "Lov"

#### Scenario: Announce a filter change
- **WHEN** an organizer chooses the filter "Active", in German "Aktive", and 40 members are active
- **THEN** the status region of the member count reads "1 to 25 of 40 active members", in German "1 bis 25 von 40 aktiven Mitgliedern", without waiting for a pause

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
The member list SHALL show 25 members per page of the filtered and sorted members, as "Paging of a list" and "Focus after a turn of the page" describe. Search and filter SHALL return to the first page.

#### Scenario: Next page
- **WHEN** an organizer on page 1 of 97 members scrolled down chooses "Next", in German "Weiter"
- **THEN** the list shows members 26 to 50, the window is scrolled to the top and the focus is on the count "26 to 50 of 97 members", in German "26 bis 50 von 97 Mitgliedern"

#### Scenario: Search returns to page 1
- **WHEN** an organizer on page 3 types into the search field
- **THEN** the list shows the first page of the matching members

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
The form of a new and of an existing member SHALL offer the select "Section" after the language. Its first option SHALL be "No section" and the sections SHALL follow in their order. The hint "Only organizers see the section." SHALL describe the select. While no section exists, the form SHALL hide the field and save the member without a section. When the server refuses the section with the code `invalid`, the field SHALL say "This section no longer exists. Choose another one."

#### Scenario: German texts
- **WHEN** the language of the organizer is German and the form of a member is open
- **THEN** the select reads "Section", in German "Register", its first option "No section", in German "Kein Register", and its hint "Only organizers see the section.", in German "Nur Organisatoren sehen das Register."
- **AND** a refused section reads "This section no longer exists. Choose another one.", in German "Dieses Register gibt es nicht mehr. Wähle ein anderes."

#### Scenario: Choose a section
- **WHEN** the sections are Soprano, Alto, Tenor and Bass and an organizer opens the form of a member
- **THEN** the select "Section" follows the language with the options "No section", "Soprano", "Alto", "Tenor" and "Bass", is described by "Only organizers see the section." and saving with "Alto" chosen stores the member in Alto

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
