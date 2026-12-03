## ADDED Requirements

### Requirement: Tally bar
A tally bar SHALL show the shares of accepted, tentative and declined invitations of a total as segments in this order, with a gap of 2 px between segments. Accepted SHALL be filled, tentative hatched diagonally and declined dashed vertically, so that the shape tells them apart without colour. The bar SHALL be hidden from screen readers, because text next to it carries the numbers.

#### Scenario: Shapes
- **WHEN** a tally bar shows 5 accepted, 2 tentative and 2 declined of 14
- **THEN** it shows a filled, a hatched and a dashed segment of 5/14, 2/14 and 2/14 of its width, separated by gaps

#### Scenario: Screen reader
- **WHEN** a screen reader reads a page with a tally bar
- **THEN** it skips the bar, because the bar carries `aria-hidden="true"`

### Requirement: Contrast of the tally bar
Each segment of a tally bar SHALL reach a contrast of at least 3:1 against its background in both colour schemes. In forced colours the segments SHALL use `CanvasText` and a hatched or dashed segment SHALL get an edge.

#### Scenario: Contrast
- **WHEN** the end-to-end test of contrast measures each segment in light and dark
- **THEN** each segment reaches at least 3:1 against the surface behind it

### Requirement: Search field
A search field SHALL show a magnifier or a visible label, an accessible name and a placeholder that reaches the contrast of muted text in both colour schemes. On a page with a pointer and a wide container it SHALL show the hint of its shortcut, "⌘ K" on macOS and "Strg K" in German or "Ctrl K" in English elsewhere. The shortcut SHALL focus the field. A screen reader SHALL not read the hint.

#### Scenario: Shortcut
- **WHEN** someone on Windows presses Ctrl and K on a page with a search field
- **THEN** the field has the focus and the browser does not open its own search

#### Scenario: Hint on macOS
- **WHEN** someone on macOS views a search field in a wide container
- **THEN** the field shows the hint "⌘ K"

### Requirement: Empty list after filter or search
A list that a filter or a search leaves empty SHALL name the cause, the search term and that filters apply, and offer one button that resets both. The message SHALL keep the inset of the rest of the page.

#### Scenario: Search finds nobody
- **WHEN** an organizer searches the overview for "xyz" and nobody matches
- **THEN** the list reads "Niemand passt auf die Suche „xyz“." and offers "Suche und Filter zurücksetzen"

#### Scenario: Reset
- **WHEN** the organizer chooses "Suche und Filter zurücksetzen"
- **THEN** the search is empty, every filter is off and the list shows every row

### Requirement: First line of a stacked row
A stacked row of a list SHALL show the name and the status on its first line. A status that does not fit SHALL wrap or move below the name and never leave the row.

#### Scenario: Long status at 200 %
- **WHEN** a row of a tentative member stacks at 390 px with the text enlarged to 200 %
- **THEN** the label "Vorläufig zugesagt" stays complete within the row and the page scrolls only vertically

### Requirement: Names and totals without stand-ins
No avatar or circle with initials SHALL stand in for or next to a name. No row of equally weighted number cards SHALL sum up a page. A page SHALL sum up with a count, a tally bar or sentences instead.

#### Scenario: Overview of a gathering
- **WHEN** an organizer opens the overview of a gathering
- **THEN** the page shows no initials and no grid of equal number cards
