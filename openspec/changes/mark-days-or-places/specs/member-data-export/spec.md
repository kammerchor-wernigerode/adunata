# Spec Delta

## MODIFIED Requirements

### Requirement: Changes still to hear in the export
`changesToHear` SHALL hold one entry for each gathering whose changed days, times, places or marks no mail told the member yet, as the capability `gathering-changes` keeps them. Each SHALL hold `gathering` as an invitation holds it and `heard` with the first day, the last day, the start and end time with their time zones, the places and the marks `daysProbable` and `placesProbable` that the member heard last. `mailWaits` SHALL say whether a mail about the change waits. A member without such a gathering SHALL get an empty list.

#### Scenario: Change saved without a mail
- **WHEN** an organizer moved the gathering "Rehearsal weekend" from 12 March 2027 to 19 March 2027 without a mail and exports a member who was invited before
- **THEN** `changesToHear` holds one entry with the gathering "Rehearsal weekend" and a first day of `2027-03-12` in `heard`

#### Scenario: Member who declined while a mail waits
- **WHEN** Ben declined, an organizer moves the gathering with a mail and exports Ben one minute later
- **THEN** `mailWaits` is true, because Ben gets the mail if he takes the decline back before it leaves

#### Scenario: Nothing to hear
- **WHEN** an organizer exports a member whom a mail told every change of every gathering
- **THEN** `changesToHear` is an empty list

#### Scenario: Mark cleared without a mail
- **WHEN** an organizer clears the mark of the places of a gathering without a mail and exports a member who was invited before
- **THEN** `heard` holds `"placesProbable": true` and `"daysProbable": false`
