# Spec Delta

## MODIFIED Requirements

### Requirement: List "Members" in the form of a section
The list SHALL be a `fieldset` with the legend "Members", in German "Mitglieder", and no hint. It SHALL name every member, active or not, in the order of `GET /api/members`, without paging. While no member exists, the form SHALL show no list.

#### Scenario: Open the form of a section
- **WHEN** an organizer opens the form of Alto while 97 members exist, 24 of them in Alto
- **THEN** below the field "Name" the fieldset "Members" shows its legend, the search, the choice "Show", the status line and no hint, and 97 rows, the 24 members of Alto ticked and no other row ticked

#### Scenario: New section
- **WHEN** an organizer opens the form of a new section while members exist
- **THEN** the list "Members" shows every member and no row is ticked

#### Scenario: No member
- **WHEN** an organizer opens the form of a section while no member exists
- **THEN** the form shows no fieldset "Members"

### Requirement: Cards of the form of a section
The field "Name" SHALL stand in a card of its own. The legend, the search, the choice "Show" and the status line of the list "Members" SHALL stand on the page colour below it, and the rows in a card below them that ends with the bar. While the form shows no list, the bar SHALL end the card of the field "Name".

#### Scenario: Cards of the form
- **WHEN** an organizer opens the form of a section while members exist
- **THEN** the field "Name" stands in a card of its own, the legend, the search, the choice "Show" and the status line of the list "Members" stand on the page colour below it and the rows stand in a card below them that ends with the bar

#### Scenario: Form without a list
- **WHEN** an organizer opens the form of a section while the form shows no list
- **THEN** the bar ends the card of the field "Name"
