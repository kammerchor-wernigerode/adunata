## MODIFIED Requirements

### Requirement: Member list
Adunata SHALL show organizers the members sorted by last name, with a filter for active and inactive members and a search by name or mail address. Each row SHALL show on its first line the name as a link with the labels "Inaktiv" and "Organisator" where they apply, then the mail address and the copy button. The search SHALL be the shared search field. The member count SHALL announce the result of a search in a status region only once typing has paused for 500 ms, while its visible text follows every key press.

#### Scenario: Search
- **WHEN** an organizer searches for part of a last name
- **THEN** the list shows only members whose name or mail address contains that text, ignoring case

#### Scenario: Row of an inactive organizer
- **WHEN** the list shows an inactive member who is an organizer
- **THEN** the first line of the row shows the name, "Inaktiv" with a dashed edge and "Organisator", with a gap between name and label at 390 px

#### Scenario: Count with a filter
- **WHEN** the filter "Aktive" is on and 40 members are active
- **THEN** the count reads "1 bis 25 von 40 aktiven Mitgliedern"

#### Scenario: Empty after search
- **WHEN** an organizer searches for "xyz" and no member matches
- **THEN** the list reads "Kein Mitglied passt auf die Suche „xyz“." and offers "Suche und Filter zurücksetzen", which clears the search, sets the filter to "Alle" and shows page 1

#### Scenario: Visible count while typing
- **WHEN** an organizer types "Lov" into the search field one key at a time
- **THEN** the visible count shows the range of the matching members after each key press

#### Scenario: Announce a search once typing pauses
- **WHEN** an organizer types "Lov" into the search field with less than 500 ms between key presses
- **THEN** the status region of the member count keeps its previous text until 500 ms after the last key press and then reads the range of the members matching "Lov"

#### Scenario: Announce a filter change
- **WHEN** an organizer chooses the filter "Aktive" and 40 members are active
- **THEN** the status region of the member count reads "1 bis 25 von 40 aktiven Mitgliedern" without waiting for a pause

#### Scenario: Failure while loading
- **WHEN** the request for the member list fails
- **THEN** the page shows an alert of the kind error in place of the list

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
- **THEN** the status region of the member count still reads "1 bis 3 von 3 Mitgliedern"
