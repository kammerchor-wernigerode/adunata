## MODIFIED Requirements

### Requirement: Edges and corners
An edge SHALL be 1 px wide. A control SHALL have an edge in the colour for controls, and a separator or a card an edge in the separator colour. A button that opens and closes content, such as the trigger of a fold, SHALL have the edge of a control, unless it forms the head of its card. A separator SHALL stay visible while the operating system forces its own colours. Two edges SHALL be wider: a field with an error has 2 px, and a chosen option has 3 px while the operating system forces its own colours.

#### Scenario: Chosen option under forced colours
- **WHEN** the operating system forces its own colours and an option is chosen
- **THEN** the option has an edge of 3 px in the highlight colour of the system and the other options have 1 px

#### Scenario: Trigger of a fold
- **WHEN** someone reads every `CollapsibleTrigger` in `client/src/routes/` and opens a page with one of them, such as the year of past gatherings in the gathering list, in the light and in the dark colour scheme and while the operating system forces its own colours
- **THEN** no button inside a `CollapsibleTrigger` has the variant `ghost`, and the trigger shows an edge of 1 px in the colour for controls, or in the colour of the system while it forces its own colours, or for a trigger that forms the head of its card the edge of the card on that side and, on a side where the card has none, its own edge in the separator colour

#### Scenario: Separator of the preselection under forced colours
- **WHEN** the operating system forces its own colours and the choice of members to invite shows its preselection with projects and with sections
- **THEN** each separator between the groups of the preselection is visible as a line of 1 px

### Requirement: Trigger that forms the head of a card
A trigger of a fold that forms the head of its card, namely a year of past gatherings or past projects in the gathering list, "More upcoming gatherings ({count})" and "Past and cancelled ({count})" on the page of a project and "Past ({count})" on the personal page of a project, SHALL share each edge the card draws instead of the edge of a control, so that exactly one line of 1 px bounds it on each side, and SHALL draw its own edge in the separator colour on a side where the card has none, so that all four lines have one colour.

#### Scenario: Trigger that spans its card on a wide screen
- **WHEN** an organizer opens the gathering list with a past year, the page of a project with five upcoming gatherings and the page of a project with past gatherings, and a member opens the personal link of a project with past gatherings, each at 1280 px, in the light and in the dark colour scheme, folded and open
- **THEN** the trigger of the year, of "More upcoming gatherings (2)", of "Past and cancelled ({count})" and of "Past ({count})" shows exactly one line of 1 px on its left, its right, its top and its bottom, no two lines stand side by side, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card between phone and desktop
- **WHEN** the same pages open at 600 px, where the cards of the gathering list and of the page of a project run from edge to edge and the card of the personal page of a project is a card with four edges
- **THEN** each of the four triggers shows exactly one line of 1 px on its left, its right, its top and its bottom, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card on a phone
- **WHEN** the same pages open at 390 px, where their cards run from edge to edge without side edges, in the light and in the dark colour scheme
- **THEN** each of the four triggers shows exactly one line of 1 px on its left, its right, its top and its bottom, where the lines on the left and the right are its own edge, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card under forced colours
- **WHEN** the operating system forces its own colours and the same pages open at 1280 px, at 600 px and at 390 px
- **THEN** each of the four triggers is bounded on every side by a visible line of 1 px

### Requirement: Focus indicator
A control that has keyboard focus SHALL show an outline of 2 px in the text colour with a gap of 2 px to the control. A control that spans its card, such as a trigger that forms the head of a card, SHALL draw the same outline inside itself instead, with its outer side 2 px inside the edge of the control and its corners following the corners of the card, so that the card shows the whole outline. The outline SHALL never share a line with the edge of a chosen option or of a field with an error.

#### Scenario: Focus on a chosen option
- **WHEN** a chosen option has keyboard focus
- **THEN** its edge in the primary colour and the outline in the text colour are two separate lines

#### Scenario: Focus on a trigger that forms the head of a card
- **WHEN** someone moves the keyboard focus with Tab onto the year of past gatherings in the gathering list, onto "More upcoming gatherings (2)" and "Past and cancelled ({count})" on the page of a project and onto "Past ({count})" on the personal page of a project, at 390 px, at 600 px and at 1280 px, in the light and in the dark colour scheme
- **THEN** the trigger matches `:focus-visible`, its computed outline is solid, 2 px wide and in its own text colour, its computed `outline-offset` is -4 px, the rectangle of the outline lies inside the card within the card's edges, and each corner of the trigger that is a corner of its card has the corner radius of the card

### Requirement: Side column of the overview summary
While its page is at least as wide as a list needs for columns, the summary of the overview of a gathering SHALL stand in two columns. The side column with beds, cars and rides SHALL take at most 40 % of the width of the summary and never more than the named width of the side column, and the left column SHALL take the rest. The share SHALL be a name defined in the one place that defines the named widths.

#### Scenario: Between phone and desktop
- **WHEN** an organizer opens the overview of a gathering at 704 px and at 768 px
- **THEN** the side column is at most 40 % of the width of the grid of the summary, and the left column is at least 21rem wide at 704 px and at least 23rem wide at 768 px

#### Scenario: Desktop
- **WHEN** an organizer opens the overview of a gathering at 1280 px
- **THEN** the side column is at most 40 % of the width of the grid and at most 26rem wide

#### Scenario: Named share
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewSummary.tsx`
- **THEN** it states neither the share nor a width as a number, and the share is a variable defined in the `@theme` block of `client/src/index.css`

### Requirement: Action bar follows its section
A bar at the bottom of a section, or right after the card it ends, SHALL run from edge to edge of the screen exactly when its section or that card does. The width below which a section runs from edge to edge SHALL be stated once per page width, and the section, the bar and the fold triggers that form the head of a card, `Section`, `ActionBar`, `YearBox`, `MoreGatherings` and `PastGatherings`, SHALL take it from there.

#### Scenario: Bar on a phone and on a desktop
- **WHEN** someone opens a page with a bar at the bottom of its section, such as the line-up of a project on the listing width, or a page with a bar after the card it ends, such as the form of a section on the reading width, at 390 px, at 600 px and at 1280 px
- **THEN** the left and the right edge of the bar each stand within 1 px of those of its section, or of the card it ends, and the page scrolls only vertically

#### Scenario: One breakpoint per page width
- **WHEN** someone reads `client/src/components/Section.tsx`, `client/src/components/ActionBar.tsx`, `YearBox.tsx`, `MoreGatherings.tsx` and `PastGatherings.tsx`
- **THEN** none of them names the container variant `@max-reading/page` or `@max-columns/page`, each takes its classes per page width from `client/src/hooks/usePageWidth.ts`, and a unit test fails when a class of the reading width in that file uses a variant other than `@max-reading/page:` or a class of the listing width a variant other than `@max-columns/page:`
