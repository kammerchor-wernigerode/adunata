## ADDED Requirements

### Requirement: Page about one gathering
A page or a mail about one gathering SHALL show, in this order, the place of the gathering in italics, its title and its day strip. The response page, the overview of a gathering, the form of a gathering and the mails about a gathering are such pages.

#### Scenario: Response page
- **WHEN** a member opens the personal link of a gathering at Kloster Drübeck in March 2027
- **THEN** the first section shows "Kloster Drübeck, März 2027" in italics, then the title of the gathering and then its day strip

#### Scenario: Cancelled gathering
- **WHEN** a member opens the personal link of a cancelled gathering
- **THEN** the page still shows the place, the title and the day strip, with a dashed edge on the strip

### Requirement: Place of the main heading
A page without navigation SHALL carry its main heading inside its first section. A page with navigation SHALL carry its main heading on the page colour above its first section.

#### Scenario: Response page
- **WHEN** a member opens the response page
- **THEN** the main heading stands inside the first section and no heading stands on the page colour above it

#### Scenario: Invalid link
- **WHEN** someone opens a personal link that is not valid
- **THEN** the heading "Dieser Link ist nicht gültig" stands inside the only section of the page

#### Scenario: Page of an organizer
- **WHEN** an organizer opens the page of one invitation
- **THEN** the main heading stands on the page colour above the first section
