## MODIFIED Requirements

### Requirement: Primary colour
The primary colour SHALL be the only colour of controls. It SHALL mark the main action, a chosen option, the current entry of the navigation, presence, the sign of an accepted invitation and the bar that runs down while a deletion can be withdrawn. The selected surface SHALL derive from the primary colour.

#### Scenario: Main action
- **WHEN** a page offers a main action
- **THEN** exactly one button of the view is filled with the primary colour
- **AND** each control of a list in the sense of the requirement "Controls of a list on the page colour", such as search, filters such as the trigger "More filters", in German "Weitere Filter", and sorting, has the colour that this requirement gives it and an edge
- **AND** every other button that is no control of a list in the sense of that requirement has the surface colour and an edge, including the buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list

#### Scenario: Brand colour of an instance
- **WHEN** the value of the primary role changes
- **THEN** the main action, chosen options, the current entry of the navigation, presence bars, the sign of an accepted invitation and the bar of a deletion that can be withdrawn follow it, and no other value needs a change

### Requirement: Controls of a list on the page colour
Controls that act on a list, such as search, filters and sorting, SHALL stand on the page colour and be filled with it, also while they are disabled. The same controls inside a form SHALL keep the surface colour. The buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list are no such controls and SHALL keep the surface colour and an edge.

#### Scenario: Controls of the member list
- **WHEN** an organizer opens the member list in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the trigger "More filters" and each of the chips "All", "Active" and "Inactive" and the section chips that is not chosen have the computed background colour of the page, and a chosen chip shows the selected surface

#### Scenario: Controls of the overview of a gathering
- **WHEN** an organizer opens the overview of a gathering in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the status chips, the trigger "More filters", each chip of sections, beds and cars that is not chosen and the selects "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", have the computed background colour of the page

#### Scenario: Disabled trigger during a deletion
- **WHEN** an organizer opens the page of a gathering at 390 px, clicks "Delete gathering", in German "Treffen löschen", and pauses the time of the withdraw period
- **THEN** the trigger "More filters", in German "Weitere Filter", is disabled and has the computed background colour of the page in light and in dark colours

#### Scenario: Order of the list of gatherings
- **WHEN** an organizer opens the list of gatherings in light and in dark colours
- **THEN** the chip "By project" or "By date", in German "Nach Projekt" or "Nach Datum", that is not chosen has the computed background colour of the page and the chosen one shows the selected surface

#### Scenario: Same controls inside a form
- **WHEN** an organizer opens the page "Edit line-up", in German "Mitwirkende bearbeiten", of a project at `/projects/:id/line-up`
- **THEN** its search field and its chips that are not chosen have the computed background colour of a card, not of the page

#### Scenario: Paging buttons on the surface colour
- **WHEN** an organizer opens the second page of a member list longer than one page in light and in dark colours
- **THEN** the buttons "Previous" and "Next", in German "Zurück" and "Weiter", have the computed background colour of a card and an edge of 1 px

#### Scenario: Edge and forced colours stay
- **WHEN** the operating system forces its own colours and an organizer opens the member list
- **THEN** the search field, the chips and the trigger "More filters" still show their edge of 1 px, and a chosen chip its edge of 3 px in the colour of the system for a selection
