## MODIFIED Requirements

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

#### Scenario: Sign-in pages
- **WHEN** someone without a session sees the request, the sent state, the confirmation or the expired link of the sign-in page
- **THEN** the main heading stands inside the only section of the page

#### Scenario: Error page without navigation
- **WHEN** a page without navigation fails to load
- **THEN** the heading "Die Seite lädt gerade nicht" stands inside the only section of the error page

#### Scenario: Error page with navigation
- **WHEN** a page of a signed-in organizer fails to load
- **THEN** the heading "Die Seite lädt gerade nicht" stands on the page colour above the section with the text and the button

## ADDED Requirements

### Requirement: Page that does not load
A page whose data does not load SHALL show the heading "Die Seite lädt gerade nicht", the text "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal." and the button "Erneut versuchen", which loads the page again. Other failures SHALL keep their own texts.

#### Scenario: Server unreachable
- **WHEN** someone opens a page while the server does not answer
- **THEN** the page shows the heading, the text and the button "Erneut versuchen", and a screen reader announces the text

#### Scenario: Retry succeeds
- **WHEN** the server answers again and someone presses "Erneut versuchen"
- **THEN** the page that failed shows its content

#### Scenario: English
- **WHEN** a page fails to load in the English interface
- **THEN** the heading, the text and the button are English
