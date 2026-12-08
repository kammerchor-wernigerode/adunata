## MODIFIED Requirements

### Requirement: View of the overview
The overview SHALL sort its rows by name or by arrival, with a select "Sort by", in German "Sortieren nach", whose options are "Name" and "Arrival", in German "Anreise". Sorting by arrival SHALL put members without an arrival last and break ties by name. The select "Group by", in German "Gruppieren nach", SHALL offer "Status", "Section", in German "Register", and "Nothing", in German "Nichts", and offer "Section" only while a section exists. When the page opens, "Status" and sorting by name are chosen. Inside a group the rows SHALL follow "Sort by".

#### Scenario: Groups
- **WHEN** an organizer opens the overview of a gathering with 5 accepted members
- **THEN** "Group by" shows "Status" and a heading of level 2 reads "Accepted (5)", in German "Zugesagt (5)", above their rows

#### Scenario: Without groups
- **WHEN** the organizer chooses "Nothing", in German "Nichts", in "Group by"
- **THEN** the list shows every row in one list without headings

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** "Group by" offers only "Status" and "Nothing", in German "Nichts"

#### Scenario: Last section disappears
- **WHEN** "Section" is chosen and the overview is fetched again after the last section was deleted
- **THEN** "Group by" shows "Status" and the rows are grouped by status

### Requirement: Section of a row in the overview
A row of the overview SHALL show the section of its member. In a wide container the section SHALL stand in a column between name and status. In a narrow container it SHALL stand on a line of its own below name and status. A member without a section SHALL show nothing there. While no section exists or while the rows are grouped by section, the rows SHALL have no such column or line.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px and Clara belongs to "Alto"
- **THEN** her row shows "Alto" between her name and her status

#### Scenario: Narrow container with 13 sections
- **WHEN** an organizer opens the overview at 390 px and at 1280 px with the text enlarged to 200 % while the ensemble has 13 sections, and again with 4 sections
- **THEN** every row shows the section of its member, and the page scrolls only vertically

#### Scenario: Grouped by section
- **WHEN** the organizer chooses "Section" in "Group by" and Clara belongs to "Alto"
- **THEN** her row under the heading "Alto (3)" shows no section

#### Scenario: Controls at enlarged text
- **WHEN** an organizer opens the overview at 390 px with the text enlarged to 200 %
- **THEN** "Sort by" and "Group by" are complete and the page scrolls only vertically

### Requirement: Columns of the CSV file
The file SHALL have the columns last name, first name, section, status, arrival, departure, beds needed, beds offered, free seats, seats needed and comment, in this order, also while the ensemble has no section. Each cell SHALL hold one plain value. The section cell SHALL hold the name of the section of the member and be empty for a member without one. Grouping on the page SHALL not change the order of the rows in the file.

#### Scenario: Member needs beds
- **WHEN** Anna Becker of the section "Alto" accepted, arrives on 14 March 2027 at 18:00, leaves on 16 March 2027 at 15:00, needs 2 beds, has no car and commented "vegan"
- **THEN** her row in English reads `Becker,Anna,Alto,Accepted,2027-03-14 18:00,2027-03-16 15:00,2,,,,vegan`

#### Scenario: Pending invitation
- **WHEN** a member has not answered
- **THEN** the row holds the names, the section, the status Pending and empty cells otherwise

#### Scenario: Member without a section
- **WHEN** a member has no section
- **THEN** the third cell of the row is empty

#### Scenario: Ensemble without sections
- **WHEN** an organizer downloads the file while the ensemble has no section
- **THEN** the heading row still has the column for the section and every section cell is empty

#### Scenario: Section name that looks like a formula
- **WHEN** organizers named a section `=Alto`
- **THEN** its cell reads `'=Alto`

### Requirement: Language of the CSV file
The column headings and the status values of the file SHALL be in the language that the request names, which the client sets to the language of its interface. For a missing or unsupported language the file SHALL be in English.

#### Scenario: German interface
- **WHEN** an organizer with a German interface downloads the file
- **THEN** the heading row reads `Nachname,Vorname,Register,Status,Ankunft,Abreise,Betten gesucht,Betten angeboten,Freie Plätze,Plätze gesucht,Kommentar` and an accepted invitation has the status `Zugesagt`

#### Scenario: English interface
- **WHEN** an organizer with an English interface downloads the file
- **THEN** the heading row reads `Last name,First name,Section,Status,Arrival,Departure,Beds needed,Beds offered,Free seats,Seats needed,Comment`

#### Scenario: Unsupported language
- **WHEN** the request names the language `fr`
- **THEN** the headings and statuses are in English

## ADDED Requirements

### Requirement: Groups of sections in the overview
While "Section" is chosen in "Group by", the overview SHALL group the shown rows under `h2` headings such as "Alto (3)" in the order of the sections, with the name the organizers gave each section, and the group "No section (1)", in German "Ohne Register (1)", last. A heading SHALL count the rows shown under it. A section without a shown row SHALL get no heading.

#### Scenario: Grouped by section
- **WHEN** an organizer chooses "Section" for a gathering that invited 3 members of "Alto", 2 of "Bass" and 1 without a section, with the sections in the order "Alto", "Bass", "Tenor"
- **THEN** the headings read "Alto (3)", "Bass (2)" and "No section (1)", in German "Ohne Register (1)", in this order, and no heading names "Tenor"

#### Scenario: Same number as the chip
- **WHEN** no search and no filter applies while the rows are grouped by section
- **THEN** each heading shows the number of the chip of its section in the group "Sections", in German "Register"

#### Scenario: Filtered while grouped
- **WHEN** the organizer turns on "Accepted", in German "Zusagen", while 2 of the 3 members of "Alto" accepted
- **THEN** the heading reads "Alto (2)"
