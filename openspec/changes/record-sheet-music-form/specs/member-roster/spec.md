# Spec Delta

## ADDED Requirements

### Requirement: Sheet music form of a member
The sheet music form of a member SHALL be paper, digital or not specified, and never both. It SHALL hold for every project. A member SHALL start as not specified until an organizer chooses a form.

#### Scenario: Existing members get no guessed form
- **WHEN** an instance with members starts with this change for the first time
- **THEN** `GET /api/members` returns `"sheetMusicForm": null` for each member

#### Scenario: Store a form
- **WHEN** an organizer adds or changes a member with `"sheetMusicForm": "paper"`
- **THEN** Adunata stores the form and returns `"sheetMusicForm": "paper"`

#### Scenario: Request without a form
- **WHEN** an organizer adds or changes a member and the request holds no key `sheetMusicForm` or holds `null`
- **THEN** Adunata stores the member with the form not specified

#### Scenario: Unknown form
- **WHEN** an organizer adds or changes a member with `"sheetMusicForm": "both"`
- **THEN** Adunata answers with status 422 and stores nothing

### Requirement: Visibility of the sheet music form
Only organizers SHALL see the sheet music form of a member. The data the server sends for a personal link or a link to a project and every mail SHALL never hold it.

#### Scenario: Personal link
- **WHEN** a member with the form digital opens the response page through a personal link
- **THEN** the data the server sends for the link holds no key `sheetMusicForm`

#### Scenario: Attendees behind a personal link
- **WHEN** a member opens a personal link whose page names other attendees, and these have a sheet music form
- **THEN** the data of the attendees holds no key `sheetMusicForm`

#### Scenario: Link to a project
- **WHEN** a member of the line-up with the form digital opens the link to the project
- **THEN** the data the server sends for the link holds no key `sheetMusicForm`

### Requirement: Sheet music in the form of a member
The form of a new and of an existing member SHALL offer the select "Sheet music", in German "Notenform", after the section or, without the field for the section, after the language. Its options SHALL be "Not specified", "Paper" and "Digital", in German "Keine Angabe", "Papier" and "Digital", in this order. The select SHALL carry no hint and no mark as optional.

#### Scenario: New member
- **WHEN** an organizer opens the form of a new member
- **THEN** the select "Sheet music" shows "Not specified"

#### Scenario: Choose a form
- **WHEN** an organizer chooses "Digital" on the form of a member and saves
- **THEN** the member has the form digital, and the form of the member shows "Digital" when it opens again

#### Scenario: Remove the form
- **WHEN** an organizer chooses "Not specified" on the form of a member on paper and saves
- **THEN** the form of the member is not specified

#### Scenario: No sections
- **WHEN** no section exists and an organizer opens the form of a member
- **THEN** the select "Sheet music" follows the language

## MODIFIED Requirements

### Requirement: Member data
A member SHALL have a first name, a last name, a mail address, a language, an active flag, one section or none and a sheet music form or none. The mail address SHALL be unique among members, ignoring case. Adunata SHALL store no other personal data about a member. Only organizers SHALL see the section of a member. The response page, the data the server sends for a personal link and every mail SHALL never hold it.

#### Scenario: Add a member
- **WHEN** an organizer adds a member with first name, last name, mail address and language
- **THEN** Adunata stores the member as active

#### Scenario: Duplicate address
- **WHEN** an organizer adds a member whose mail address differs from an existing one only in case
- **THEN** Adunata rejects the member and names the conflicting address

#### Scenario: Existing members after the update
- **WHEN** an instance with members starts with this change for the first time
- **THEN** every member has no section and `GET /api/members` returns `"sectionId": null` for each

#### Scenario: Add a member with a section
- **WHEN** an organizer adds a member with the `sectionId` of the section "Alto"
- **THEN** Adunata stores the member with the section "Alto" and returns that `sectionId`

#### Scenario: Unknown section
- **WHEN** an organizer adds or changes a member with a `sectionId` that names no section
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `sectionId` and stores nothing

#### Scenario: Personal link holds no section
- **WHEN** a member of the section "Alto" opens the response page through a personal link
- **THEN** the data the server sends for the link holds no key `sectionId` and does not contain the text "Alto"
