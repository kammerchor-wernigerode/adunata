# Spec Delta

## ADDED Requirements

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
- **WHEN** the organizer chooses "Section", in German "Register", in "Group by", in German "Gruppieren nach", and views the overview at each of the three sizes
- **THEN** the heading of the group shows the whole name followed by "(1)", and the page scrolls only vertically

#### Scenario: Row of a member
- **WHEN** an organizer opens the same overview at each of the three sizes and leaves "Group by", in German "Gruppieren nach", on "Status"
- **THEN** the row of the member shows all 100 letters of the section name inside the screen, and the page scrolls only vertically

## MODIFIED Requirements

### Requirement: Layout of the staffing block
In a container narrower than 48rem, name and sentence of a row SHALL share a line when both fit, otherwise the sentence SHALL move below the name, and the boxes SHALL stand below them over the whole width. In a container of at least 48rem, name, sentence and boxes SHALL stand in three columns. The name of a section SHALL break inside a word only where the word is wider than the room for the name.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px
- **THEN** each row shows name, sentence and boxes side by side in three columns

#### Scenario: Enlarged text
- **WHEN** an organizer opens the overview at 390 px with the text enlarged to 200 % while the ensemble has 13 sections whose names consist of words that each fit on a line of their own, and again with 4 such sections
- **THEN** no section name breaks inside a word and the page scrolls only vertically
