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

### Requirement: Typefaces
Headings, the place of a gathering and the numbers of the day strip and of a tally SHALL use the serif typeface. The sub-heading "Upcoming" on the page of a project SHALL use the sans-serif typeface. Every other text SHALL use the sans-serif typeface. The place of a gathering SHALL be italic.

#### Scenario: Place of a gathering
- **WHEN** a member opens the response page
- **THEN** the place of the gathering is set in the italic serif typeface

#### Scenario: Sub-heading on the page of a project
- **WHEN** an organizer opens the page of a project with an upcoming gathering
- **THEN** the heading "Upcoming" is set in the sans-serif typeface at the weight 600, while the heading "Gatherings" above it is set in the serif typeface at the weight 650

### Requirement: Type
Body text SHALL have the weight 400, buttons, links and names 500, and labels, headings of fields, the sub-heading "Upcoming" on the page of a project and the main action 600. Other headings SHALL have the weight 650. No text SHALL be heavier than 650, except in a mail: there the heading and the numbers of the day strip SHALL use Georgia, the serif font of the device, at the weight 700, because it has no weight between 400 and 700.

#### Scenario: Bold markup
- **WHEN** a text marks a word as strong
- **THEN** the word has the weight 600

#### Scenario: Heading of a mail
- **WHEN** someone reads the HTML part of an invitation mail
- **THEN** its heading and the numbers of its day strip are set in Georgia at the weight 700, and no other text of the mail is heavier than 600
