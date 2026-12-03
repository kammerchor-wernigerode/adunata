## MODIFIED Requirements

### Requirement: Header
The header SHALL stand on the page colour and show the name of the product in the serif typeface. The navigation of organizers SHALL show the entries "Treffen", "Mitglieder" and "Einstellungen" in this order. The current entry of the navigation SHALL have the weight 600 and an underline of 2 px in the primary colour. The entries SHALL wrap to a further line before they leave the screen.

#### Scenario: Current entry
- **WHEN** an organizer is on the list of members
- **THEN** the entry for members is heavier than the others and underlined in the primary colour

#### Scenario: Settings entry
- **WHEN** an organizer is on the list of sections, on the form of a new section or on the form of an existing section
- **THEN** the entry "Einstellungen" follows the entry for members and is the current entry
