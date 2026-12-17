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

#### Scenario: Reset with a section the page does not have
- **WHEN** an organizer opens `/members?sections=999`, where 999 names no section, searches for "xyz" so that no member matches and chooses "Reset search and filters", in German "Suche und Filter zurücksetzen"
- **THEN** the address of the page is `/members`, the search field is empty, the list shows every member and Adunata sends no new request `GET /api/members`

#### Scenario: Failure while loading
- **WHEN** the request for the member list fails
- **THEN** the page shows an alert of the kind error in place of the list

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
