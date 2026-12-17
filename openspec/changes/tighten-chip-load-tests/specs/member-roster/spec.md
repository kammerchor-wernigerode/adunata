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
