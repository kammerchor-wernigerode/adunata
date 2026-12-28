## MODIFIED Requirements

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
