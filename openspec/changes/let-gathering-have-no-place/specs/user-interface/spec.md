# Spec Delta

## MODIFIED Requirements

### Requirement: Page about one gathering
A page or a mail about one gathering SHALL show, in this order, the place of the gathering in italics, its title and its day strip. For a gathering without a place the italic line SHALL stay and read as "Place that follows" of `gatherings` and "Head of the overview" of `responses` say. The response page, the overview of a gathering and the mails about a gathering are such pages. The form of a gathering SHALL instead show title and places as fields and the day strip of the chosen days below the fields of the first and the last day.

#### Scenario: Response page
- **WHEN** a member opens the personal link of a gathering at Kloster Drübeck in March 2027
- **THEN** the first section shows "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", in italics, then the title of the gathering and then its day strip

#### Scenario: Cancelled gathering
- **WHEN** a member opens the personal link of a cancelled gathering
- **THEN** the page still shows the place, the title and the day strip, with a dashed edge on the strip

#### Scenario: Form of a gathering
- **WHEN** an organizer edits a gathering of 3 days
- **THEN** the form shows no italic line of the place, and the day strip with three cells stands below the fields of the first and the last day

### Requirement: Mark of an optional field
In a form that refuses at least one empty field, the label of every field that the form accepts empty SHALL end in "(optional)", in German "(freiwillig)". The label of a required field SHALL carry no mark. A checkbox, a group of choices with a preselected value, a list with an entry for no choice and a day or time that starts with a value SHALL carry no mark. A form whose fields may all stay empty, such as the settings, SHALL carry no mark.

#### Scenario: Optional field of a project
- **WHEN** an organizer opens the form of a new project
- **THEN** the label of the description reads "Description (optional)", in German "Beschreibung (freiwillig)", and the label of the name reads "Name"

#### Scenario: Optional fields of a gathering
- **WHEN** an organizer opens the form of a new gathering
- **THEN** the labels of the places, of the description and of the deadline for responses end in "(optional)", in German "(freiwillig)", and the labels of the title and the days do not

#### Scenario: List with an entry for no choice
- **WHEN** an organizer opens the form of a member
- **THEN** the label of the list of sections carries no "(optional)"

#### Scenario: Form without a required field
- **WHEN** an organizer opens the settings
- **THEN** no label carries "(optional)"

#### Scenario: Checkbox
- **WHEN** an organizer opens the form of a member
- **THEN** the label of the checkbox for an active member carries no "(optional)"

### Requirement: Required state of a field
Every field that a form refuses when it is empty SHALL carry `aria-required="true"` and SHALL NOT carry the attribute `required`. A button that opens a calendar SHALL carry neither, because the role of a button allows no `aria-required`. The day and the time of an arrival or a departure may stay empty only together, so each of the two SHALL carry `aria-required="true"` while the other holds a value. An empty required field SHALL NOT be exposed as invalid before the first submit.

#### Scenario: Required field
- **WHEN** an organizer opens the form of a new member
- **THEN** the fields "First name", "Last name" and the field of the mail address have `aria-required="true"`, no attribute `required` and no `aria-invalid`

#### Scenario: Optional field
- **WHEN** an organizer opens the form of a new project
- **THEN** the field of the description has no `aria-required`

#### Scenario: Places of a gathering
- **WHEN** an organizer opens the form of a new gathering
- **THEN** the input of the places has no `aria-required`, and the title has `aria-required="true"`
