# Spec Delta

## ADDED Requirements

### Requirement: Changes still to hear in the export
`changesToHear` SHALL hold one entry for each gathering whose changed days, times or places no mail told the member yet, as the capability `gathering-changes` keeps them. Each SHALL hold `gathering` as an invitation holds it and `heard` with the first day, the last day, the start and end time with their time zones and the places that the member heard last. `mailWaits` SHALL say whether a mail about the change waits. A member without such a gathering SHALL get an empty list.

#### Scenario: Change saved without a mail
- **WHEN** an organizer moved the gathering "Rehearsal weekend" from 12 March 2027 to 19 March 2027 without a mail and exports a member who was invited before
- **THEN** `changesToHear` holds one entry with the gathering "Rehearsal weekend" and a first day of `2027-03-12` in `heard`

#### Scenario: Member who declined while a mail waits
- **WHEN** Ben declined, an organizer moves the gathering with a mail and exports Ben one minute later
- **THEN** `mailWaits` is true, because Ben gets the mail if he takes the decline back before it leaves

#### Scenario: Nothing to hear
- **WHEN** an organizer exports a member whom a mail told every change of every gathering
- **THEN** `changesToHear` is an empty list

## MODIFIED Requirements

### Requirement: Export of one member
`GET /api/members/{id}/export` SHALL answer an organizer with one JSON file that holds the data Adunata stores about this member, whether the member is active or not. The export SHALL change nothing.

#### Scenario: Export
- **WHEN** an organizer requests the export of a member
- **THEN** Adunata answers with status 200, the content type `application/json` and one JSON object with exactly the keys `member`, `invitations`, `projects`, `changesToHear`, `mails` and `organizer`

#### Scenario: Inactive member
- **WHEN** an organizer requests the export of an inactive member with a response to a past gathering
- **THEN** the file holds the member with `"active": false` and the response

#### Scenario: Member without further data
- **WHEN** an organizer requests the export of a member who was just added
- **THEN** `invitations`, `projects`, `changesToHear` and `mails` are empty lists and `organizer` is `{"role": false, "signInLinks": [], "sessions": []}`

#### Scenario: Unknown member
- **WHEN** an organizer requests the export of an id that no member has
- **THEN** Adunata answers with status 404 and sends no file
