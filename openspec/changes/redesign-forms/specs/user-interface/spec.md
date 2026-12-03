## MODIFIED Requirements

### Requirement: Page about one gathering
A page or a mail about one gathering SHALL show, in this order, the place of the gathering in italics, its title and its day strip. The response page, the overview of a gathering and the mails about a gathering are such pages. The form of a gathering SHALL instead show title and places as fields and the day strip of the chosen days below the fields of the first and the last day.

#### Scenario: Response page
- **WHEN** a member opens the personal link of a gathering at Kloster Drübeck in March 2027
- **THEN** the first section shows "Kloster Drübeck, März 2027" in italics, then the title of the gathering and then its day strip

#### Scenario: Cancelled gathering
- **WHEN** a member opens the personal link of a cancelled gathering
- **THEN** the page still shows the place, the title and the day strip, with a dashed edge on the strip

#### Scenario: Form of a gathering
- **WHEN** an organizer edits a gathering of 3 days
- **THEN** the form shows no italic line of the place, and the day strip with three cells stands below the fields of the first and the last day

## ADDED Requirements

### Requirement: Withdraw instead of confirm
No dialog or second step SHALL ask "Are you sure?" before a deletion. The button of the deletion SHALL instead turn into a button that withdraws it for a period, and the deletion SHALL happen only when the period ends. The button SHALL keep the neutral look of a button in both states.

#### Scenario: No question
- **WHEN** an organizer presses a button that deletes something
- **THEN** no dialog and no question appear, and the same place offers to withdraw the deletion

#### Scenario: Neutral button
- **WHEN** a button of a deletion shows either of its states
- **THEN** it has the look of a button with the variant `outline` and no warning colour

### Requirement: Refused save
A form SHALL show a refused save that no field explains as an `Alert` of the kind error. The alert SHALL stand in a region with `role="alert"` that exists before the failure. A field that the server marks SHALL carry `aria-invalid` and an edge of 2 px in the error colour.

#### Scenario: Server fails
- **WHEN** an organizer saves a member and the server answers with status 500
- **THEN** an error alert with its sign appears inside a region with `role="alert"` that was in the page before the save

#### Scenario: Invalid field
- **WHEN** the server refuses the mail address of a member
- **THEN** the field of the mail address has `aria-invalid="true"` and an edge of 2 px

### Requirement: Form while it saves
A form SHALL lock every field and button while a save runs. After a save that keeps the form open, the form SHALL show the values the server reports.

#### Scenario: Locked fields
- **WHEN** a save of a gathering or a member runs
- **THEN** every field and every button of the form is disabled until the server answers
