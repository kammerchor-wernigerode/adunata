# Spec Delta

## MODIFIED Requirements

### Requirement: Grouping of the overview
The select "Group by", in German "Gruppieren nach", SHALL offer "Status", "Section", in German "Register", and "Nothing", in German "Nichts", and offer "Section" only while a section exists. Until the organizer chooses a grouping, "Section" SHALL be chosen while a section exists and "Status" otherwise. A choice SHALL hold while the page is open, also when the overview is fetched again. Adunata SHALL not remember it.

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

#### Scenario: Choice ends with the visit
- **WHEN** a section exists, the organizer chooses "Status" and then reloads the page, or leaves it and opens the overview again
- **THEN** "Group by" shows "Section", in German "Register", and the rows are grouped by section

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** "Group by" offers only "Status" and "Nothing", in German "Nichts"

#### Scenario: Last section disappears
- **WHEN** "Section" is chosen and the overview is fetched again after the last section was deleted
- **THEN** "Group by" shows "Status" and the rows are grouped by status

### Requirement: Section of a row in the overview
A row of the overview SHALL show the section of its member. In a wide container the section SHALL stand in a column between name and status. In a narrow container it SHALL stand on a line of its own below name and status. A member without a section SHALL show nothing there. While no section exists or while the rows are grouped by section, the rows SHALL have no such column or line.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px, chooses "Status" in "Group by" and Clara belongs to "Alto"
- **THEN** her row shows "Alto" between her name and her status

#### Scenario: Narrow container with 13 sections
- **WHEN** an organizer opens the overview at 390 px and at 1280 px with the text enlarged to 200 % and chooses "Status" in "Group by" while the ensemble has 13 sections, and again with 4 sections
- **THEN** every row shows the section of its member, and the page scrolls only vertically

#### Scenario: Grouped by section
- **WHEN** "Section" is chosen in "Group by" and Clara belongs to "Alto"
- **THEN** her row under the heading "Alto (3)" shows no section

#### Scenario: Controls at enlarged text
- **WHEN** an organizer opens the overview at 390 px with the text enlarged to 200 %
- **THEN** "Sort by" and "Group by" are complete and the page scrolls only vertically

### Requirement: Long section names in the overview
The overview SHALL show a section name of 100 characters without a space whole wherever it names the section, and the name SHALL wrap inside its place. That covers the button in the staffing block, the chip of the group "Sections", in German "Register", the count above the list, the heading of a group and the row of a member. At 320 px, at 390 px with text at 200 % and at 1280 px the page SHALL scroll only vertically.

#### Scenario: Button and chip on a narrow screen
- **WHEN** a gathering without a project invited one member of a section named 100 times the letter W, and an organizer opens its overview at 320 px and at 390 px with the text enlarged to 200 %, with "More filters", in German "Weitere Filter", closed and again with it open
- **THEN** the button in the staffing block and, once "More filters" is open, the chip each show all 100 letters inside their own edges and inside the screen, and `document.documentElement.scrollWidth` is not larger than its `clientWidth`

#### Scenario: Button and chip on a wide screen
- **WHEN** an organizer opens the same overview at 1280 px
- **THEN** the button in the staffing block shows all 100 letters inside its column and does not reach into the sentence beside it, the chip shows all 100 letters inside its own edges, and `document.documentElement.scrollWidth` is not larger than its `clientWidth`

#### Scenario: Filter of the section is on
- **WHEN** the organizer presses the name of that section in the staffing block and views the overview at each of the three sizes
- **THEN** the button and the chip with their check marks and the count above the list show the whole name, and the page scrolls only vertically

#### Scenario: Grouped by section
- **WHEN** the organizer leaves "Group by", in German "Gruppieren nach", on "Section", in German "Register", and views the overview at each of the three sizes
- **THEN** the heading of the group shows the whole name followed by "(1)", and the page scrolls only vertically

#### Scenario: Row of a member
- **WHEN** an organizer opens the same overview at each of the three sizes and chooses "Status" in "Group by", in German "Gruppieren nach"
- **THEN** the row of the member shows all 100 letters of the section name inside the screen, and the page scrolls only vertically
