## ADDED Requirements

### Requirement: Staffing block of the overview
While at least one section exists, the overview SHALL show the section "Staffing", in German "Besetzung", between the summary and the search field. The block SHALL have one row per section in the order of the sections. While an invited member has no section, a last row "No section", in German "Ohne Register", SHALL follow. While no section exists, the overview SHALL show no block.

#### Scenario: Rows in order
- **WHEN** an organizer opens the overview of a gathering that invited 3 members of "Alto", 2 of "Bass" and 1 without a section, with the sections in the order "Alto", "Bass", "Tenor"
- **THEN** the block "Staffing", in German "Besetzung", stands between the summary and the search field and shows the rows "Alto", "Bass", "Tenor" and "No section", in German "Ohne Register", in this order

#### Scenario: Every invited member has a section
- **WHEN** every invited member of the gathering has a section
- **THEN** the block shows no row "No section", in German "Ohne Register"

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** the page shows no block "Staffing", in German "Besetzung"


### Requirement: Legend of the staffing block
Below its heading the staffing block SHALL show the line "One box for each invited member, in groups of five.", in German "Ein Kästchen für jedes eingeladene Mitglied, in Fünfergruppen.", in the soft text colour, and a legend of the four boxes with the words "Accepted", in German "Zugesagt", "Tentative", in German "Vorläufig", "Declined", in German "Abgesagt", and "Pending", in German "Offen". Screen readers SHALL skip the legend.

#### Scenario: Legend
- **WHEN** a screen reader reads the block
- **THEN** it skips the legend, because the legend carries `aria-hidden="true"`

### Requirement: Boxes of a staffing row
A row of the staffing block SHALL show one box for each invited member of its section, in groups of five, in the order accepted, tentative, declined and pending. An accepted box SHALL be filled with the primary colour, a tentative box hatched diagonally, a declined box striped vertically like the declined segment of the tally bar and a pending box empty with the edge of a control.

#### Scenario: Order and groups
- **WHEN** a section has 3 accepted, 2 tentative, 2 declined and 5 pending invited members
- **THEN** its row shows 12 boxes, 3 filled, 2 hatched, 2 striped and 5 empty, in groups of five, five and two

#### Scenario: Sections compare by size
- **WHEN** a section has 10 invited members and another has 1, all accepted
- **THEN** the first row shows 10 boxes and the second 1 box of the same size

#### Scenario: Large section
- **WHEN** a section has 30 invited members and an organizer opens the overview at 390 px
- **THEN** the row shows 30 boxes in 6 groups and the page scrolls only vertically

### Requirement: Size and contrast of staffing boxes
A box of the staffing block SHALL be 0.625rem wide in a container narrower than 48rem and 0.75rem wide in a wider one. Screen readers SHALL skip the boxes. Each box SHALL reach a contrast of at least 3:1 against the surface behind it in both colour schemes, and in forced colours the boxes SHALL use `CanvasText` and keep their shapes.

#### Scenario: Contrast
- **WHEN** the end-to-end test of contrast measures the boxes of each status in light and dark
- **THEN** each box reaches at least 3:1 against the surface behind it

### Requirement: Sentence of a staffing row
Each row of the staffing block SHALL carry a sentence that names its counts and is the same at every width, such as "3 of 12 accepted, 2 tentative, 2 declined, 5 pending", in German "3 von 12 zugesagt, 2 vorläufig, 2 abgesagt, 5 offen". A part with zero members SHALL be left out, except the first. A section without an invited member SHALL read "nobody invited", in German "niemand eingeladen", and show no box.

#### Scenario: Every part
- **WHEN** a section has 3 accepted, 2 tentative, 2 declined and 5 pending invited members
- **THEN** its sentence reads "3 of 12 accepted, 2 tentative, 2 declined, 5 pending", in German "3 von 12 zugesagt, 2 vorläufig, 2 abgesagt, 5 offen"

#### Scenario: Parts with zero
- **WHEN** a section has 0 accepted, 0 tentative, 1 declined and 3 pending invited members
- **THEN** its sentence reads "0 of 4 accepted, 1 declined, 3 pending", in German "0 von 4 zugesagt, 1 abgesagt, 3 offen"

#### Scenario: Nobody invited
- **WHEN** a section has no invited member
- **THEN** its row reads "nobody invited", in German "niemand eingeladen", and shows no box

### Requirement: Counts of a staffing row match the chips
The counts of a section in the staffing block SHALL equal the number on its chip in the filter group "Sections", in German "Register".

#### Scenario: Same numbers as the chip
- **WHEN** the chip of "Alto" reads "Alto 12"
- **THEN** the sentence of the row "Alto" names 12 as the total

### Requirement: Filtering by the name of a staffing row
The name of a section in the staffing block SHALL be a button that switches the filter of that section on and off and leaves every other filter and the search as they are. While the filter of the section is on, the button SHALL show a check mark that screen readers skip and SHALL report that it is pressed. Its accessible name SHALL be the name of the section followed by "filter list", such as "Alto, filter list", in German "Alt, Liste filtern".

#### Scenario: Name switches the filter on
- **WHEN** an organizer presses the name "Alto" in the block of 14 invitations with 3 members of "Alto"
- **THEN** the chip "Alto 3" is on, the button reports that it is pressed and shows a check mark, the focus stands on the count, which reads "3 of 14 invitations: Alto", in German "3 von 14 Einladungen: Alto", and the count is in view

#### Scenario: Name switches the filter off
- **WHEN** the organizer presses the name "Alto" again
- **THEN** the chip "Alto" is off and the button reports that it is not pressed

### Requirement: Filtering by the pending members of a staffing row
The pending part of the sentence of a staffing row SHALL be a button while the section has a pending member, with the accessible name such as "5 pending, Alto, filter list", in German "5 offen, Alt, Liste filtern". It SHALL set the section filter to this section alone and the status filter to "Pending", in German "Offen", and leave the search and the other filter groups as they are.

#### Scenario: Pending members of a section
- **WHEN** "Bass" is on, the search holds "an", and the organizer presses "5 pending", in German "5 offen", in the row "Alto"
- **THEN** only the chip "Alto" of the group "Sections", in German "Register", is on, the status chip "Pending", in German "Offen", is chosen, the search still holds "an" and the focus stands on the count

#### Scenario: No pending member
- **WHEN** a section has no pending member
- **THEN** its sentence holds no button for pending members

### Requirement: Focus after filtering from the staffing block
After either button of the staffing block the focus SHALL move to the count above the list and the list SHALL scroll into view. The row "No section", in German "Ohne Register", SHALL act on the chip "No section" in the same way as the row of a section acts on its chip.

#### Scenario: Focus on the count
- **WHEN** an organizer presses the name "Alto" or the pending part of its row
- **THEN** the focus stands on the count above the list and the count is in view

#### Scenario: Row without a section
- **WHEN** an organizer presses the name "No section", in German "Ohne Register", in the block
- **THEN** the chip "No section" is on and the focus stands on the count

### Requirement: Layout of the staffing block
In a container narrower than 48rem, name and sentence of a row SHALL share a line when both fit, otherwise the sentence SHALL move below the name, and the boxes SHALL stand below them over the whole width. In a container of at least 48rem, name, sentence and boxes SHALL stand in three columns. No name of a section SHALL break inside a word.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px
- **THEN** each row shows name, sentence and boxes side by side in three columns

#### Scenario: Enlarged text
- **WHEN** an organizer opens the overview at 390 px with the text enlarged to 200 % while the ensemble has 13 sections, and again with 4 sections
- **THEN** no section name breaks inside a word and the page scrolls only vertically

### Requirement: Folding the staffing block
In a container narrower than 48rem the staffing block SHALL fold. Its heading SHALL then be a disclosure with a visible triangle and, while folded, name the number of sections next to the heading, such as "13 sections", in German "13 Register", where the row "No section" does not count. Without a remembered choice it SHALL open unfolded with up to 6 sections and folded with more.

#### Scenario: Many sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 13 sections
- **THEN** the block is folded and its heading reads "Staffing", in German "Besetzung", with "13 sections", in German "13 Register"

#### Scenario: Few sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 4 sections and a member has no section
- **THEN** the block is unfolded

### Requirement: Staffing block in a wide container
In a container of at least 48rem the staffing block SHALL always stand open without a control that folds it. The fold SHALL follow the width of the container while the page is open.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px while the ensemble has 13 sections
- **THEN** the block is open and has no control that folds it

#### Scenario: Width changes
- **WHEN** the block is folded at 390 px and the window widens to 1280 px
- **THEN** the block stands open without a control that folds it

### Requirement: Remembered fold of the staffing block
The device SHALL remember whether an organizer folded or unfolded the staffing block. The remembered choice SHALL hold for every gathering and SHALL win over the rule of 6 sections. Only a press on the heading SHALL store a choice, and opening the page SHALL store nothing.

#### Scenario: Unfolded once
- **WHEN** an organizer unfolds the block of a gathering at 390 px while the ensemble has 13 sections, then opens the overview of another gathering
- **THEN** the block of the other gathering opens unfolded

#### Scenario: Opening stores nothing
- **WHEN** an organizer opens the overview at 390 px without pressing the heading
- **THEN** the device holds no stored choice for the block
