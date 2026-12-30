# Spec Delta

## ADDED Requirements

### Requirement: Label and select of sorting and grouping
On the overview, "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", SHALL each form a pair of a label and its select. The select SHALL stand right of its label on the same line while both fit on one line.

#### Scenario: Room for one pair with text at 200 %
- **WHEN** an organizer with the client in English opens the overview at 390 px with the text enlarged to 200 % and "Name" chosen in "Sort by" and "Section" in "Group by"
- **THEN** the select of "Sort by" stands right of its label, because both fit on one line, and the select of "Group by" stands below its label, because they do not

### Requirement: Arrangement of the pairs of sorting and grouping
On a page narrower than 34rem the pairs of "Sort by" and "Group by" SHALL stand below each other, "Sort by" first and "Group by" 1rem below it, and selects that stand right of their labels SHALL start at the same left edge where each line has room for the wider of the two labels and the select of the line. On a wider page both pairs SHALL share one line while they fit.

#### Scenario: Phone in portrait format
- **WHEN** an organizer opens the overview at 320 px and at 390 px with text at 100 %, once with the client in English and once in German
- **THEN** "Sort by" stands on the first line with its select right of it, "Group by" 1rem below it on the second line with its select right of it, and both selects have the same left edge within 1 px

#### Scenario: Other choice on a phone
- **WHEN** an organizer at 390 px chooses "Arrival", in German "Anreise", in "Sort by" and "Nothing", in German "Nichts", in "Group by"
- **THEN** each select stays right of its label and both selects have the same left edge within 1 px

#### Scenario: Wide page
- **WHEN** an organizer opens the overview at 1280 px with text at 100 %, once with the client in English and once in German
- **THEN** the label "Sort by", its select, the label "Group by" and its select stand on one line in this order

### Requirement: Select below its label without enough room
Where a label "Sort by" or "Group by" and its select do not fit on one line, the select SHALL stand directly below its own label, and both SHALL start at the left edge of the pair. With text up to 200 % label and select SHALL be complete. With larger text a label wider than the page SHALL wrap, and a select MAY shorten its value. Neither SHALL reach beyond the edge of the page.

#### Scenario: Text at 200 % on a phone
- **WHEN** an organizer with the client in German opens the overview at 320 px and at 390 px with the text enlarged to 200 %
- **THEN** from top to bottom the page shows "Sort by", in German "Sortieren nach", its select, "Group by", in German "Gruppieren nach", and its select, all four have the same left edge within 1 px, none is cut off, none reaches beyond the edge of the page and at 390 px the page scrolls only vertically

#### Scenario: Label wider than the page
- **WHEN** an organizer with the client in German opens the overview at 320 px with the text enlarged to 250 % and to 300 %
- **THEN** the labels "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", wrap and are complete, and no label and no select reaches beyond the edge of the page

### Requirement: Skeleton of sorting and grouping
The skeleton of the overview SHALL show the bars for "Sort by" and "Group by" and their selects in two pairs, below each other on a page narrower than 34rem and on one line on a wider page. On a page narrower than 34rem the bars of the selects SHALL stand where the selects with the choices of the first visit replace them, in every text size, if the ensemble had sections when this browser last showed an overview and has some now, or had none and has none.

#### Scenario: Skeleton on a phone and on a wide page
- **WHEN** the skeleton of the responses shows at 390 px and at 1280 px with text at 100 %
- **THEN** at 390 px the two pairs stand below each other, each with the bar of the select right of the bar of the label and both bars of the selects at the same left edge, and at 1280 px all four bars stand on one line

#### Scenario: Overview replaces its skeleton on a phone
- **WHEN** the overview of an ensemble with sections, which this browser has shown before, replaces its skeleton at 390 px with text at 100 % and at 200 %, each once with the client in English and once in German
- **THEN** both selects start at the left edge of their bars and at the same height below the first label, each within 1 px
