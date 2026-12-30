# Spec Delta

## MODIFIED Requirements

### Requirement: Return to the member list
When an organizer returns from the form of a member or of a new member to the member list, the list SHALL show the search, the filter "Show", in German "Anzeigen", the chips of the group "Sections", in German "Register", and the page it had when the organizer left it. This SHALL hold for "Cancel", in German "Abbrechen", "Save", in German "Speichern", the deletion of the member, the link "Members", in German "Mitglieder", in the breadcrumbs Back in the browser and the link "To the members", in German "Zu den Mitgliedern", after the member no longer exists.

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
- **WHEN** an organizer with the chip "Alto" on and the search "an" opens the form of a member who does not exist anymore and presses "To the members" on the page for a missing record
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

### Requirement: One load on a failed reload of the member list
When "Members", in German "Mitglieder", in the header reloads the open member list and the load fails, Adunata SHALL load the members once and SHALL NOT start a second load after the failure. The list SHALL stay with the warning about the last state of `user-interface`.

#### Scenario: Reload answered with an error status
- **WHEN** an organizer on `/members` chooses "Members" in the header and the server answers `GET /api/members` with status 500
- **THEN** exactly one more request `GET /api/members` goes out, the list stays and the page shows "Adunata did not answer. You see the last state."

#### Scenario: Reload without an answer
- **WHEN** an organizer on `/members` chooses "Members" in the header and every request `GET /api/members` fails without an answer from the server
- **THEN** exactly one more request `GET /api/members` goes out, the list stays and the page shows "Adunata did not answer. You see the last state."
