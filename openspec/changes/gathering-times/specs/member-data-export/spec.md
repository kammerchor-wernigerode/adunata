# Spec Delta

## MODIFIED Requirements

### Requirement: Values in the export
A key whose value is not stored SHALL be present with `null`. An instant SHALL be written in UTC as in RFC 3339, such as `2027-02-20T08:30:00Z`. Arrival and departure SHALL be the wall-clock time at the place of the gathering, without a time zone, such as `2027-03-14T18:00`. A gathering SHALL be written as an object with `id`, `title`, `firstDay` and `lastDay`, and a project as an object with `id` and `name`.

#### Scenario: Missing value
- **WHEN** an organizer exports a member without a section
- **THEN** the file holds `"section": null` in `member`

#### Scenario: Arrival
- **WHEN** a member stated an arrival on 14 March 2027 at 18:00 at the gathering "Rehearsal weekend"
- **THEN** the response holds `"arrival": "2027-03-14T18:00"` and its invitation holds the title "Rehearsal weekend" with both days
