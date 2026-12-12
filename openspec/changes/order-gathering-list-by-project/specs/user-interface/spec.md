## MODIFIED Requirements

### Requirement: Typefaces
Headings, the place of a gathering and the numbers of the day strip and of a tally SHALL use the serif typeface. The sub-heading "Upcoming" on the page of a project and the sub-heading "Past" in the section "Without project" of the gathering list SHALL use the sans-serif typeface. Every other text SHALL use the sans-serif typeface. The place of a gathering SHALL be italic.

#### Scenario: Place of a gathering
- **WHEN** a member opens the response page
- **THEN** the place of the gathering is set in the italic serif typeface

#### Scenario: Sub-heading on the page of a project
- **WHEN** an organizer opens the page of a project with an upcoming gathering
- **THEN** the heading "Upcoming" is set in the sans-serif typeface at the weight 600, while the heading "Gatherings" above it is set in the serif typeface at the weight 650

#### Scenario: Sub-heading without a project
- **WHEN** an organizer opens the gathering list by project with a past gathering without a project
- **THEN** the heading "Past" in the section "Without project" is set in the sans-serif typeface at the weight 600, while the heading "Without project" above it and the head of each group of a project are set in the serif typeface at the weight 650

### Requirement: Type
Body text SHALL have the weight 400, buttons, links and names 500, and labels, headings of fields, the sub-heading "Upcoming" on the page of a project, the sub-heading "Past" in the section "Without project" of the gathering list and the main action 600. Other headings SHALL have the weight 650. No text SHALL be heavier than 650, except in a mail: there the heading and the numbers of the day strip SHALL use Georgia, the serif font of the device, at the weight 700, because it has no weight between 400 and 700.

#### Scenario: Bold markup
- **WHEN** a text marks a word as strong
- **THEN** the word has the weight 600

#### Scenario: Heading of a mail
- **WHEN** someone reads the HTML part of an invitation mail
- **THEN** its heading and the numbers of its day strip are set in Georgia at the weight 700, and no other text of the mail is heavier than 600
