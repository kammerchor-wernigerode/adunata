# Spec Delta

## MODIFIED Requirements

### Requirement: Member record in the export
`member` SHALL hold `id`, `firstName`, `lastName`, `mail`, `language`, `active`, `section`, `sheetMusicForm` and `createdAt`. `section` SHALL be an object with `id` and `name`. `sheetMusicForm` SHALL be `paper`, `digital` or `null`.

#### Scenario: Member with a section
- **WHEN** an organizer exports a member of the section "Alto"
- **THEN** `member` holds the names, the mail address, the language, the time of creation and a `section` with the name "Alto"

#### Scenario: Member with a sheet music form
- **WHEN** an organizer exports a member who uses digital sheet music
- **THEN** `member` holds `"sheetMusicForm": "digital"`

#### Scenario: Member without a sheet music form
- **WHEN** an organizer exports a member whose sheet music form is not specified
- **THEN** `member` holds `"sheetMusicForm": null`
