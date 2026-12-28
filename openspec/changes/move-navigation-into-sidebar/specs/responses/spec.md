## MODIFIED Requirements

### Requirement: Further filters of the overview
In a container narrower than 44rem the groups "Sections", in German "Register", "Beds", in German "Betten", and "Car", in German "Auto", SHALL sit in a disclosure "More filters", in German "Weitere Filter", whose trigger is a button with the edge of a control and a chevron and names the active filters, such as "(1 active)", in German "(1 aktiv)". In a container of at least 44rem they SHALL stand open without a head that collapses them.

#### Scenario: Narrow page
- **WHEN** an organizer turns on "Needs beds", in German "Braucht Betten", in a container narrower than 44rem
- **THEN** the disclosure reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)"

#### Scenario: Section chip in a narrow page
- **WHEN** an organizer turns on "Alto" and "Needs beds", in German "Braucht Betten", in a container narrower than 44rem
- **THEN** the disclosure reads "More filters (2 active)", in German "Weitere Filter (2 aktiv)"

#### Scenario: Beside the sidebar
- **WHEN** an organizer opens the overview at 992 px
- **THEN** the groups stand open and the page shows no disclosure "More filters", in German "Weitere Filter"

### Requirement: Size and contrast of staffing boxes
A box of the staffing block SHALL be 0.625rem wide in a container narrower than 44rem and 0.75rem wide in a wider one. Screen readers SHALL skip the boxes. Each box SHALL reach a contrast of at least 3:1 against the surface behind it in both colour schemes, and in forced colours the boxes SHALL use `CanvasText` and keep their shapes.

#### Scenario: Contrast
- **WHEN** the end-to-end test of contrast measures the boxes of each status in light and dark
- **THEN** each box reaches at least 3:1 against the surface behind it

### Requirement: Layout of the staffing block
In a container narrower than 44rem, name and sentence of a row SHALL share a line when both fit, otherwise the sentence SHALL move below the name, and the boxes SHALL stand below them over the whole width. In a container of at least 44rem, name, sentence and boxes SHALL stand in three columns. The name of a section SHALL break inside a word only where the word is wider than the room for the name.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px
- **THEN** each row shows name, sentence and boxes side by side in three columns

#### Scenario: Enlarged text
- **WHEN** an organizer opens the overview at 390 px with the text enlarged to 200 % while the ensemble has 13 sections whose names consist of words that each fit on a line of their own, and again with 4 such sections
- **THEN** no section name breaks inside a word and the page scrolls only vertically

### Requirement: Folding the staffing block
In a container narrower than 44rem the staffing block SHALL fold. Its heading SHALL then be a disclosure whose trigger is a button with the edge of a control and a chevron and, while folded, name the number of sections next to the heading, such as "13 sections", in German "13 Register", where the row "No section" does not count. Without a remembered choice it SHALL open unfolded with up to 6 sections and folded with more.

#### Scenario: Many sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 13 sections
- **THEN** the block is folded and its heading reads "Staffing", in German "Besetzung", with "13 sections", in German "13 Register"

#### Scenario: Few sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 4 sections and a member has no section
- **THEN** the block is unfolded

### Requirement: Staffing block in a wide container
In a container of at least 44rem the staffing block SHALL always stand open without a control that folds it. The width of the container SHALL count with padding and edges of its card. The fold SHALL follow the width of the container while the page is open.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px while the ensemble has 13 sections
- **THEN** the block is open and has no control that folds it

#### Scenario: Width changes
- **WHEN** the block is folded at 390 px and the window widens to 1280 px
- **THEN** the block stands open without a control that folds it

#### Scenario: Beside the sidebar
- **WHEN** an organizer opens the overview at 992 px while the ensemble has 13 sections
- **THEN** the block is open in three columns and has no control that folds it
