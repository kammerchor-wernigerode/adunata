## ADDED Requirements

### Requirement: Name of the staffing block
The staffing block SHALL carry the accessible name "Staffing", in German "Besetzung", as a region in every state: folded and open in a narrow container and open in a wide one. The number of sections SHALL be no part of the name. The trigger of the fold SHALL keep the number of sections in its text while the block is folded.

#### Scenario: Folded in a narrow container
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 13 sections
- **THEN** the page has a region named exactly "Staffing", in German "Besetzung", and its trigger reads "Staffing" with "13 sections", in German "13 Register"

#### Scenario: Open in a narrow and in a wide container
- **WHEN** the organizer unfolds the block at 390 px and then opens the overview at 1280 px
- **THEN** in both states the page has a region named exactly "Staffing", in German "Besetzung"
