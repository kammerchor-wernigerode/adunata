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
- **WHEN** an organizer adds a member with the `sectionId` of the section "Alt"
- **THEN** Adunata stores the member with the section "Alt" and returns that `sectionId`

#### Scenario: Unknown section
- **WHEN** an organizer adds or changes a member with a `sectionId` that names no section
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `sectionId` and stores nothing

#### Scenario: Personal link holds no section
- **WHEN** a member of the section "Alt" opens the response page through a personal link
- **THEN** the data the server sends for the link holds no key `sectionId` and does not contain the text "Alt"

## ADDED Requirements

### Requirement: Section in the form of a member
The form of a new and of an existing member SHALL offer the select "Register" after the language. Its first option SHALL be "Kein Register" and the sections SHALL follow in their order. The hint "Nur Organisatoren sehen das Register." SHALL describe the select. While no section exists, the form SHALL hide the field and save the member without a section. When the server refuses the section with the code `invalid`, the field SHALL say "Dieses Register gibt es nicht mehr. Wähle ein anderes." The English texts SHALL be "Section", "No section", "Only organizers see the section." and "This section no longer exists. Choose another one."

#### Scenario: Choose a section
- **WHEN** the sections are Sopran, Alt, Tenor and Bass and an organizer opens the form of a member
- **THEN** the select "Register" follows the language with the options "Kein Register", "Sopran", "Alt", "Tenor" and "Bass", is described by "Nur Organisatoren sehen das Register." and saving with "Alt" chosen stores the member in Alt

#### Scenario: Remove the section
- **WHEN** an organizer chooses "Kein Register" on the form of a member of Alt and saves
- **THEN** the member has no section

#### Scenario: No sections
- **WHEN** no section exists and an organizer opens the form of a new member
- **THEN** the form shows no field "Register"

#### Scenario: Section deleted meanwhile
- **WHEN** an organizer saves a member with a section that another organizer deleted after the form loaded
- **THEN** the field "Register" shows "Dieses Register gibt es nicht mehr. Wähle ein anderes." and the member keeps its stored section

### Requirement: Section in the member list
Each row of the member list SHALL show the name of the member's section as plain text in the soft text colour, never as a label. In a wide container it SHALL stand between name and mail address. In a narrow container it SHALL stand before the mail address on the second line. A member without a section SHALL show nothing there.

#### Scenario: Member with a section
- **WHEN** the member list shows Anna Bergmann of the section Alt
- **THEN** her row shows "Alt" as plain text between her name and her mail address, without the style of a badge

#### Scenario: Member without a section
- **WHEN** the member list shows a member without a section
- **THEN** the row shows name and mail address with no text for a section and no empty separator

#### Scenario: Narrow container
- **WHEN** the member list is shown at 390 px
- **THEN** the second line of the row of a member of Alt reads "Alt" before the mail address
