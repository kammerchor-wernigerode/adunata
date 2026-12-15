## MODIFIED Requirements

### Requirement: Edges and corners
An edge SHALL be 1 px wide. A control SHALL have an edge in the colour for controls, and a separator or a card an edge in the separator colour. A button that opens and closes content, such as the trigger of a fold, SHALL have the edge of a control. A trigger of a fold that forms the head of its card, namely a year of past gatherings or past projects in the gathering list, "More upcoming gatherings ({count})" and "Past and cancelled ({count})" on the page of a project and "Past ({count})" on the personal page of a project, SHALL instead share each edge the card already draws, so that exactly one line of 1 px bounds it on each side, and SHALL keep its own edge in the colour for controls on a side where the card has none. A separator SHALL stay visible while the operating system forces its own colours. A control SHALL have a corner radius of 0.5rem, a card exactly 0.75rem, and a chip or a tag a fully rounded end. An entry of the places field SHALL have a corner radius of 0.4rem instead. The preview below the field "Projects" of the form of a gathering SHALL have an edge in the text colour and the corner radius of a control. Two edges SHALL be wider: a field with an error has 2 px, and a chosen option has 3 px while the operating system forces its own colours.

#### Scenario: Chosen option under forced colours
- **WHEN** the operating system forces its own colours and an option is chosen
- **THEN** the option has an edge of 3 px in the highlight colour of the system and the other options have 1 px

#### Scenario: Entry of the places field
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/-components/PlacesField.tsx`
- **THEN** an entry of the field has the class `rounded-md`, which the theme resolves to 0.4rem

#### Scenario: Edge of the preview of the projects
- **WHEN** the form of a gathering shows the preview below the field "Projects" in the light and in the dark colour scheme
- **THEN** the preview has an edge of 1 px in the text colour of that scheme and no alert colour

#### Scenario: Trigger of a fold
- **WHEN** someone reads every `CollapsibleTrigger` in `client/src/routes/` and opens a page with one of them, such as the year of past gatherings in the gathering list, in the light and in the dark colour scheme and while the operating system forces its own colours
- **THEN** no button inside a `CollapsibleTrigger` has the variant `ghost`, and the trigger shows an edge of 1 px in the colour for controls, or in the colour of the system while it forces its own colours, or for a trigger that forms the head of its card the edge of the card on that side

#### Scenario: Separator of the preselection under forced colours
- **WHEN** the operating system forces its own colours and the choice of members to invite shows its preselection with projects and with sections
- **THEN** each separator between the groups of the preselection is visible as a line of 1 px


#### Scenario: Trigger that spans its card on a wide screen
- **WHEN** an organizer opens the gathering list with a past year, the page of a project with past gatherings and a member opens the personal link of a project with past gatherings, each at 1280 px, in the light and in the dark colour scheme, folded and open
- **THEN** the trigger of the year, of "Past and cancelled ({count})" and of "Past ({count})" shows exactly one line of 1 px on its left, its right, its top and its bottom, and no two lines stand side by side

#### Scenario: Trigger that spans its card on a phone
- **WHEN** the same pages open at 390 px, where their cards run from edge to edge without side edges
- **THEN** each of the three triggers shows exactly one line of 1 px on its left, its right, its top and its bottom, where the lines on the left and the right are its own edge in the colour for controls

#### Scenario: Trigger that spans its card under forced colours
- **WHEN** the operating system forces its own colours and the same pages open at 1280 px and at 390 px
- **THEN** each of the three triggers is bounded on every side by a visible line of 1 px

## ADDED Requirements

### Requirement: Side column of the overview summary
While its page is at least as wide as a list needs for columns, the summary of the overview of a gathering SHALL stand in two columns. The side column with beds, cars and rides SHALL take at most 40 % of the width of the summary and never more than the named width of the side column, and the left column SHALL take the rest. The share SHALL be a name defined in the one place that defines the named widths.

#### Scenario: Between phone and desktop
- **WHEN** an organizer opens the overview of a gathering at 704 px and at 768 px
- **THEN** the side column is at most 40 % of the width of the grid of the summary, and the left column is within 1rem of the width that the former ratio `1.4fr 1fr` gives for the same grid and gap, which is about 22rem at 704 px and 24rem at 768 px

#### Scenario: Desktop
- **WHEN** an organizer opens the overview of a gathering at 1280 px
- **THEN** the side column is at most 40 % of the width of the grid and at most 26rem wide

#### Scenario: Named share
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewSummary.tsx`
- **THEN** it states neither the share nor a width as a number, and the share is a variable defined in the `@theme` block of `client/src/index.css`

### Requirement: Action bar follows its section
A bar at the bottom of a section SHALL run from edge to edge of the screen exactly when its section does. The width below which a section runs from edge to edge SHALL be stated once per page width, and every block that follows that width SHALL take it from there.

#### Scenario: Bar on a phone and on a desktop
- **WHEN** someone opens a page with a bar at the bottom of its section, such as the line-up of a project on the listing width and the form of a section on the reading width, at 390 px and at 1280 px
- **THEN** the left and the right edge of the bar line up with those of its section within 1 px and the page scrolls only vertically

#### Scenario: One breakpoint per page width
- **WHEN** someone reads `client/src/components/Section.tsx`, `client/src/components/ActionBar.tsx`, `YearBox.tsx`, `MoreGatherings.tsx` and `PastGatherings.tsx`
- **THEN** none of them names the container variant `@max-reading/page` or `@max-columns/page`, each takes its classes per page width from `client/src/hooks/usePageWidth.ts`, and a unit test fails when the classes of one page width in that file use two different breakpoints
