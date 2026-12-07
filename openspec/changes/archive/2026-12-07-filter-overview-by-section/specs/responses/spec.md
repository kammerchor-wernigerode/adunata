## ADDED Requirements

### Requirement: Sections in the overview data
The overview of a gathering for organizers SHALL carry, for each row, the section of the member, or none, and the sections of the ensemble in their order. The response page, the personal link and the list of attendees SHALL carry no section.

#### Scenario: Organizer reads the overview
- **WHEN** an organizer requests the overview of a gathering that invited Clara of the section "Alto" and Ben without a section
- **THEN** the row of Clara names the section "Alto", the row of Ben names none and the overview lists every section in the order of the sections

#### Scenario: Member opens the personal link
- **WHEN** Clara of the section "Alto" opens her personal link and the list of attendees
- **THEN** neither response holds a section

### Requirement: Section filters of the overview
While at least one section exists, the further filters of the overview SHALL offer the group "Sections", in German "Register", with one chip per section in the order of the sections. Each chip SHALL name the section and the number of its invited members, such as "Alto 3", where the name is the one the organizers gave the section. While an invited member has no section, the chip "No section N", in German "Ohne Register N", SHALL follow last. The chips SHALL switch on and off on their own.

#### Scenario: Chips wrap
- **WHEN** the chips of the group "Sections", in German "Register", wrap onto more than one line
- **THEN** the label of the group stays beside their first line

#### Scenario: Chips of the sections
- **WHEN** an organizer opens the overview of a gathering that invited 3 members of "Alto", 2 of "Bass" and 1 without a section, with the sections in the order "Alto", "Bass", "Tenor"
- **THEN** the group "Sections", in German "Register", shows "Alto 3", "Bass 2", "Tenor 0" and "No section 1", in German "Ohne Register 1", in this order

#### Scenario: Filter by section
- **WHEN** the organizer turns on "Alto" and "Pending", in German "Offen"
- **THEN** the list shows only the pending members of "Alto"

#### Scenario: Two sections
- **WHEN** the organizer turns on "Alto" and "Bass"
- **THEN** the list shows the members of both sections

#### Scenario: Every invited member has a section
- **WHEN** an organizer opens the overview of a gathering whose invited members all have a section
- **THEN** the group shows no chip "No section", in German "Ohne Register"

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** the filters show no group "Sections", in German "Register", and no row shows a section

### Requirement: Section of a row in the overview
A row of the overview SHALL show the section of its member. In a wide container the section SHALL stand in a column between name and status. In a narrow container it SHALL stand on a line of its own below name and status. A member without a section SHALL show nothing there. While no section exists, the rows SHALL have no such column or line.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px and Clara belongs to "Alto"
- **THEN** her row shows "Alto" between her name and her status

#### Scenario: Narrow container with 13 sections
- **WHEN** an organizer opens the overview at 390 px and at 1280 px with the text enlarged to 200 % while the ensemble has 13 sections, and again with 4 sections
- **THEN** every row shows the section of its member, and the page scrolls only vertically

## MODIFIED Requirements

### Requirement: Further filters of the overview
In a narrow container the groups "Sections", in German "Register", "Beds", in German "Betten", and "Car", in German "Auto", SHALL sit in a disclosure "More filters", in German "Weitere Filter", with a visible triangle that names the active filters, such as "(1 active)", in German "(1 aktiv)". In a wide container they SHALL stand open without a head that collapses them.

#### Scenario: Narrow page
- **WHEN** an organizer turns on "Needs beds", in German "Braucht Betten", in a container narrower than 48rem
- **THEN** the disclosure reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)"

#### Scenario: Section chip in a narrow page
- **WHEN** an organizer turns on "Alto" and "Needs beds", in German "Braucht Betten", in a container narrower than 48rem
- **THEN** the disclosure reads "More filters (2 active)", in German "Weitere Filter (2 aktiv)"

### Requirement: Count of the overview list
Above the list the overview SHALL name, in a live region, how many rows it shows and which filters and search apply, chosen sections included. Without filter and search it SHALL read "14 invitations", in German "14 Einladungen". With them it SHALL read, for example, "3 of 14 invitations: Accepted, Needs beds, search “Ann”", in German "3 von 14 Einladungen: Zusagen, Braucht Betten, Suche „Ann“". Resetting the filters SHALL clear the chosen sections too.

#### Scenario: Filtered
- **WHEN** an organizer chooses "Accepted", in German "Zusagen", of 14 invitations with 5 accepted
- **THEN** the count reads "5 of 14 invitations: Accepted", in German "5 von 14 Einladungen: Zusagen"

#### Scenario: Filtered by section
- **WHEN** an organizer turns on "Alto" of 14 invitations with 3 members of "Alto"
- **THEN** the count reads "3 of 14 invitations: Alto", in German "3 von 14 Einladungen: Alto"

#### Scenario: Reset
- **WHEN** the organizer resets the filters after turning on "Alto"
- **THEN** no section chip is on and the count reads "14 invitations", in German "14 Einladungen"
