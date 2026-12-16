## MODIFIED Requirements

### Requirement: Sections reach the edge on a narrow screen
A section SHALL run from edge to edge of the screen, without side edges and without rounded corners, while its page is narrower than the reading width on a page of that width, or narrower than a list needs for columns on a page of the listing width. A band in the page colour SHALL separate two such sections. On a wider page a section SHALL be a card. Controls that act on a list, such as search, filters and sorting, SHALL stand on the page colour and be filled with it. The same controls inside a form SHALL keep the surface colour.

#### Scenario: Phone
- **WHEN** a member opens the response page on a phone 390 px wide
- **THEN** each section spans the whole width, has no rounded corners and keeps its content 1rem from the edge

#### Scenario: Reading page between phone and desktop
- **WHEN** someone opens a page of the reading width on a screen 600 px wide
- **THEN** each section is a card with four edges

#### Scenario: Controls of the member list
- **WHEN** an organizer opens the member list in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the trigger "More filters" and each of the chips "All", "Active" and "Inactive" and the section chips that is not chosen have the computed background colour of the page, and a chosen chip shows the selected surface

#### Scenario: Controls of the overview of a gathering
- **WHEN** an organizer opens the overview of a gathering in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the status chips, the trigger "More filters", each chip of sections, beds and cars that is not chosen and the selects "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", have the computed background colour of the page

#### Scenario: Order of the list of gatherings
- **WHEN** an organizer opens the list of gatherings in light and in dark colours
- **THEN** the chip "By project" or "By date", in German "Nach Projekt" or "Nach Datum", that is not chosen has the computed background colour of the page and the chosen one shows the selected surface

#### Scenario: Same controls inside a form
- **WHEN** an organizer opens the page "Edit line-up" of a gathering
- **THEN** its search field and its chips that are not chosen have the computed background colour of a card, not of the page

#### Scenario: Edge and forced colours stay
- **WHEN** the operating system forces its own colours and an organizer opens the member list
- **THEN** the search field, the chips and the trigger "More filters" still show their edge of 1 px, and a chosen chip its edge of 3 px in the colour of the system for a selection
