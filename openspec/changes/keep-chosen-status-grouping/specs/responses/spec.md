# Spec Delta

## MODIFIED Requirements

### Requirement: Grouping of the overview
The select "Group by", in German "Gruppieren nach", SHALL offer "Status", "Section", in German "Register", and "Nothing", in German "Nichts", and offer "Section" only while a section exists. Until the organizer chooses, "Section" SHALL be chosen while a section exists and "Status" otherwise. A choice SHALL hold while the page is open, also after a fetch, and Adunata SHALL not remember it. Picking the option already shown SHALL count too, except in a native select, which does not report it.

#### Scenario: Opened with sections
- **WHEN** an organizer opens the overview of a gathering that invited 3 members of "Alto" while the ensemble has the section "Alto"
- **THEN** "Group by" shows "Section", in German "Register", a heading of level 2 reads "Alto (3)" above their rows and no heading names a status

#### Scenario: Groups
- **WHEN** an organizer opens the overview of a gathering with 5 accepted members while the ensemble has no section
- **THEN** "Group by" shows "Status" and a heading of level 2 reads "Accepted (5)", in German "Zugesagt (5)", above their rows

#### Scenario: Without groups
- **WHEN** the organizer chooses "Nothing", in German "Nichts", in "Group by"
- **THEN** the list shows every row in one list without headings

#### Scenario: Choice outlasts a fetch
- **WHEN** a section exists, the organizer chooses "Status" and the overview is fetched again, for example after a reminder
- **THEN** "Group by" still shows "Status" and the rows are grouped by status

#### Scenario: Status chosen while already shown
- **WHEN** the ensemble has no section, an organizer with a mouse or a keyboard opens the list of "Group by" and picks "Status", which it already shows, and the overview is fetched again after someone added the first section
- **THEN** "Group by" still shows "Status", offers "Section", in German "Register", and the rows are grouped by status

#### Scenario: First section appears without a choice
- **WHEN** the ensemble has no section, the organizer leaves "Group by" alone or closes its list with Escape, and the overview is fetched again after someone added the first section
- **THEN** "Group by" shows "Section", in German "Register", and the rows are grouped by section

#### Scenario: Status chosen in a native select
- **WHEN** the ensemble has no section, an organizer on a device with a coarse primary pointer chooses "Nothing", in German "Nichts", and then "Status" in "Group by", and the overview is fetched again after someone added the first section
- **THEN** "Group by" still shows "Status" and the rows are grouped by status

#### Scenario: Choice ends with the visit
- **WHEN** a section exists, the organizer chooses "Status" and then reloads the page, or leaves it and opens the overview again
- **THEN** "Group by" shows "Section", in German "Register", and the rows are grouped by section

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** "Group by" offers only "Status" and "Nothing", in German "Nichts"

#### Scenario: Last section disappears
- **WHEN** "Section" is chosen and the overview is fetched again after the last section was deleted
- **THEN** "Group by" shows "Status" and the rows are grouped by status
