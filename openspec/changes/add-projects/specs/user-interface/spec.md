## MODIFIED Requirements

### Requirement: Navigation in the header
The navigation of organizers SHALL show the entries "Gatherings", "Members" and "Settings", in German "Treffen", "Mitglieder" and "Einstellungen", in this order. The current entry of the navigation SHALL have the weight 600 and an underline of 2 px in the primary colour. On every page under `/projects` the entry "Gatherings" SHALL be the current entry, with the same look and the same `aria-current` as on a page under `/gatherings`. The entries SHALL wrap to a further line before they leave the screen.

#### Scenario: Current entry
- **WHEN** an organizer is on the list of members
- **THEN** the entry for members is heavier than the others and underlined in the primary colour

#### Scenario: Settings entry
- **WHEN** an organizer is on the list of sections, on the form of a new section or on the form of an existing section
- **THEN** the entry "Settings", in German "Einstellungen", follows the entry for members and is the current entry

#### Scenario: Gatherings entry on pages of a project
- **WHEN** an organizer is on the form of a new project, on the page of a project or on the form of an existing project
- **THEN** the entry "Gatherings", in German "Treffen", has `aria-current="page"` and no other entry has it
