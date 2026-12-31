# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Hint of the active flag`
- TO: `### Requirement: Active and organizer in the form of a member`

## MODIFIED Requirements

### Requirement: Active and organizer in the form of a member
The checkboxes "Active", in German "Aktiv", and "Organizer", in German "Organisator", SHALL appear only when an organizer edits a member. They SHALL carry no hint and, while they have no error, no accessible description.

#### Scenario: Edit a member
- **WHEN** an organizer edits a member
- **THEN** the form shows the checkboxes "Active", in German "Aktiv", and "Organizer", in German "Organisator", without a hint below them and without `aria-describedby`

#### Scenario: New member
- **WHEN** an organizer opens the form of a new member
- **THEN** the form shows neither "Active" nor "Organizer"
