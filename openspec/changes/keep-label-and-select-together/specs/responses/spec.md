# Spec Delta

## ADDED Requirements

### Requirement: Label and select of sorting and grouping
On the overview, "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", SHALL each form a pair of a label and its select. The select SHALL stand right of its label on the same line while both fit on one line. On a page narrower than 34rem the pairs SHALL stand below each other, "Sort by" first, and selects that stand right of their labels SHALL start at the same left edge. On a wider page both pairs SHALL share one line while they fit.

#### Scenario: Phone in portrait format
- **WHEN** an organizer opens the overview at 320 px and at 390 px with text at 100 %, once with the client in English and once in German
- **THEN** "Sort by" stands on the first line with its select right of it, "Group by" on the second line with its select right of it, and both selects have the same left edge within 1 px

#### Scenario: Other choice on a phone
- **WHEN** an organizer at 390 px chooses "Arrival", in German "Anreise", in "Sort by" and "Nothing", in German "Nichts", in "Group by"
- **THEN** each select stays right of its label and both selects have the same left edge within 1 px

#### Scenario: Wide page
- **WHEN** an organizer opens the overview at 1280 px with text at 100 %, once with the client in English and once in German
- **THEN** the label "Sort by", its select, the label "Group by" and its select stand on one line in this order

### Requirement: Select below its label without enough room
Where a label "Sort by" or "Group by" and its select do not fit on one line, the select SHALL stand directly below its own label, and both SHALL start at the left edge of the pair. Label and select SHALL be complete, and neither SHALL reach beyond the edge of the page.

#### Scenario: Text at 200 % on a phone
- **WHEN** an organizer with the client in German opens the overview at 320 px and at 390 px with the text enlarged to 200 %
- **THEN** from top to bottom the page shows "Sortieren nach", in English "Sort by", its select, "Gruppieren nach", in English "Group by", and its select, all four have the same left edge within 1 px, none is cut off, none reaches beyond the edge of the page and at 390 px the page scrolls only vertically

### Requirement: Skeleton of sorting and grouping
The skeleton of the overview SHALL show the bars for "Sort by" and "Group by" and their selects in two pairs, below each other on a page narrower than 34rem and on one line on a wider page.

#### Scenario: Skeleton on a phone and on a wide page
- **WHEN** the skeleton of the responses shows at 390 px and at 1280 px with text at 100 %
- **THEN** at 390 px the two pairs stand below each other, each with the bar of the select right of the bar of the label and both bars of the selects at the same left edge, and at 1280 px all four bars stand on one line
