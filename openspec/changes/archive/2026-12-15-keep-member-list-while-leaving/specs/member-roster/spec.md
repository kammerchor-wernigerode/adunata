## ADDED Requirements

### Requirement: Member list while another page loads
While an organizer leaves the member list for another page and that page still loads, the member list SHALL show and announce what it showed before. Its chosen chips of the group "Sections", in German "Register", its page of the paging, its visible count, its status region and the alert after deleting a member SHALL stay as they are until the other page is shown.

#### Scenario: Filtered page while another page loads
- **WHEN** an organizer on page 2 of the section "Alto" with 30 members chooses "Gatherings", in German "Treffen", in the header and the request for the gatherings has not answered yet
- **THEN** the chip "Alto 30" is still on, the list still shows members 26 to 30 of Alto, the visible count and the status region of the member count still read "26 to 30 of 30 members", in German "26 bis 30 von 30 Mitgliedern", and the paging still marks page 2

#### Scenario: Alert while another page loads
- **WHEN** the member list shows "Anna Bergmann was deleted.", in German "Anna Bergmann ist gelöscht.", and the organizer chooses "Gatherings", in German "Treffen", in the header while the request for the gatherings has not answered yet
- **THEN** the member list still shows the alert

#### Scenario: Other page shown
- **WHEN** the request for the gatherings answers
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

## MODIFIED Requirements

### Requirement: Disclosure of the section filter
In a container narrower than 48rem the group "Sections", in German "Register", SHALL sit in a disclosure "More filters", in German "Weitere Filter", that names the number of chosen chips, such as "(1 active)", in German "(1 aktiv)". In a wider container the group SHALL stand open without a head that collapses it. In a wide container the label "Sections", in German "Register", SHALL stand beside the first line of its chips. The disclosure SHALL open when a later address of the open member list chooses a chip while none was chosen.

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

#### Scenario: Later address chooses a chip
- **WHEN** an organizer has `/members` open in a container narrower than 48rem with the disclosure closed and the address changes to `/members?sections=none`, as by Forward in the browser
- **THEN** the disclosure is open, reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)", and the chip "No section", in German "Ohne Register", is on

### Requirement: Section filter in the address
The chosen chips of the group "Sections", in German "Register", SHALL be part of the address of the member list in the search parameter `sections`. A link SHALL be able to choose chips with a comma-separated list of section ids and `none` for "No section". Without a chosen chip the address SHALL be `/members`. A value that names no chip on the page SHALL not filter and SHALL not count as chosen. Chips chosen one after another SHALL add up, also while the check of the session of the organizer pages has not answered yet.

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

#### Scenario: Two chips while the session check runs
- **WHEN** an organizer turns on "Alto" with the id 3 and then "Bass" with the id 5 while the request for the session has not answered yet
- **THEN** both chips are on, and once the session answers both chips are still on and the search parameter `sections` of the address reads `3,5`
