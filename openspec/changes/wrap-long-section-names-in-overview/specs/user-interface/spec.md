# Spec Delta

## MODIFIED Requirements

### Requirement: Corner radius of controls and cards
A control SHALL have a corner radius of 0.5rem, a card exactly 0.75rem, and a chip or a tag a fully rounded end. A chip whose label takes more than one line SHALL have a corner radius of 1.3rem instead, so that no line of its label crosses its edge. An entry of the places field SHALL have a corner radius of 0.4rem instead. The preview below the field "Projects" of the form of a gathering SHALL have an edge in the text colour and the corner radius of a control.

#### Scenario: Entry of the places field
- **WHEN** someone reads `client/src/routes/_organizer/gatherings/-components/PlacesField.tsx`
- **THEN** an entry of the field has the class `rounded-md`, which the theme resolves to 0.4rem

#### Scenario: Edge of the preview of the projects
- **WHEN** the form of a gathering shows the preview below the field "Projects" in the light and in the dark colour scheme
- **THEN** the preview has an edge of 1 px in the text colour of that scheme and no alert colour

#### Scenario: Chip with a label of several lines
- **WHEN** a chip shows the name of a section of 100 letters without a space on several lines at 320 px
- **THEN** its corners have a radius of 1.3rem and every line of the name stands inside its edge

### Requirement: Chips
A chip SHALL be a rounded control that filters a list, with the corners that "Corner radius of controls and cards" describes. A chosen chip SHALL show the selected surface, an edge in the primary colour and a check mark before its label. The check mark SHALL keep its size beside a label of several lines. Chips of which exactly one is chosen SHALL form a radio group. Chips that switch on and off independently SHALL each report whether they are pressed. A screen reader SHALL not read the check mark.

#### Scenario: Filter by one status
- **WHEN** an organizer chooses the chip of a status
- **THEN** the chip shows a check mark and the chip chosen before loses it

#### Scenario: Name of a chip
- **WHEN** a screen reader reads a chosen chip labelled "All 14"
- **THEN** it reads "All 14" and that the chip is chosen

#### Scenario: Chosen chip with a label of several lines
- **WHEN** an organizer filters the overview by a section named 100 times the letter W at 320 px, with its chip or with its button in the staffing block
- **THEN** the check mark before the name is 0.875rem wide, as beside a label of one line
