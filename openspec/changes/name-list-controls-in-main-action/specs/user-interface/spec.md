## MODIFIED Requirements

### Requirement: Primary colour
The primary colour SHALL be the only colour of controls. It SHALL mark the main action, a chosen option, the current entry of the navigation, presence, the sign of an accepted invitation and the bar that runs down while a deletion can be withdrawn. The selected surface SHALL derive from the primary colour.

#### Scenario: Main action
- **WHEN** a page offers a main action
- **THEN** exactly one button of the view is filled with the primary colour, the controls of a list that the requirement "Controls of a list on the page colour" names, so search, filters such as the trigger "More filters", in German "Weitere Filter", and sorting, have the page colour and an edge, and every other button has the surface colour and an edge, including the buttons "Previous" and "Next" that turn the pages of a list

#### Scenario: Brand colour of an instance
- **WHEN** the value of the primary role changes
- **THEN** the main action, chosen options, the current entry of the navigation, presence bars, the sign of an accepted invitation and the bar of a deletion that can be withdrawn follow it, and no other value needs a change
