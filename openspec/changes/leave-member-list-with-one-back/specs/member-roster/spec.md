## ADDED Requirements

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
