## MODIFIED Requirements

### Requirement: Member data
A member SHALL have a first name, a last name, a mail address, a language, an active flag and one section or none. The mail address SHALL be unique among members, ignoring case. Adunata SHALL store no other personal data about a member. Only organizers SHALL see the section of a member. The response page, the data the server sends for a personal link and every mail SHALL never hold it.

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

## ADDED Requirements

### Requirement: Section in the form of a member
The form of a new and of an existing member SHALL offer the select "Section" after the language. Its first option SHALL be "No section" and the sections SHALL follow in their order. The hint "Only organizers see the section." SHALL describe the select. While no section exists, the form SHALL hide the field and save the member without a section. When the server refuses the section with the code `invalid`, the field SHALL say "This section no longer exists. Choose another one."

#### Scenario: German texts
- **WHEN** the language of the organizer is German and the form of a member is open
- **THEN** the select reads "Register", its first option "Kein Register" and its hint "Nur Organisatoren sehen das Register."
- **AND** a refused section reads "Dieses Register gibt es nicht mehr. Wähle ein anderes."

#### Scenario: Choose a section
- **WHEN** the sections are Soprano, Alto, Tenor and Bass and an organizer opens the form of a member
- **THEN** the select "Section" follows the language with the options "No section", "Soprano", "Alto", "Tenor" and "Bass", is described by "Only organizers see the section." and saving with "Alto" chosen stores the member in Alto

#### Scenario: Remove the section
- **WHEN** an organizer chooses "No section" on the form of a member of Alto and saves
- **THEN** the member has no section

#### Scenario: No sections
- **WHEN** no section exists and an organizer opens the form of a new member
- **THEN** the form shows no field "Section"

#### Scenario: Section deleted meanwhile
- **WHEN** an organizer saves a member with a section that another organizer deleted after the form loaded
- **THEN** the field "Section" shows "This section no longer exists. Choose another one." and the member keeps its stored section

### Requirement: Section in the member list
Each row of the member list SHALL show the name of the member's section as plain text in the soft text colour, never as a label. In a wide container it SHALL stand between name and mail address. In a narrow container it SHALL stand before the mail address on the second line. A member without a section SHALL show nothing there.

#### Scenario: Member with a section
- **WHEN** the member list shows Anna Bergmann of the section Alto
- **THEN** her row shows "Alto" as plain text between her name and her mail address, without the style of a badge

#### Scenario: Member without a section
- **WHEN** the member list shows a member without a section
- **THEN** the row shows name and mail address with no text for a section and no empty separator

#### Scenario: Narrow container
- **WHEN** the member list is shown at 390 px
- **THEN** the second line of the row of a member of Alto reads "Alto" before the mail address
