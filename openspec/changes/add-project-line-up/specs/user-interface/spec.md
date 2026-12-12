## MODIFIED Requirements

### Requirement: Type
Body text SHALL have the weight 400, buttons, links and names 500, and labels, headings of fields, the sub-heading "Upcoming" on the page of a project and the main action 600. The names in the rows of the page "Edit line-up" SHALL have the weight 400. Other headings SHALL have the weight 650. No text SHALL be heavier than 650, except in a mail: there the heading and the numbers of the day strip SHALL use Georgia, the serif font of the device, at the weight 700, because it has no weight between 400 and 700.

#### Scenario: Bold markup
- **WHEN** a text marks a word as strong
- **THEN** the word has the weight 600

#### Scenario: Heading of a mail
- **WHEN** someone reads the HTML part of an invitation mail
- **THEN** its heading and the numbers of its day strip are set in Georgia at the weight 700, and no other text of the mail is heavier than 600

#### Scenario: Names on the page "Edit line-up"
- **WHEN** an organizer opens the page "Edit line-up"
- **THEN** the name in each row has the weight 400
