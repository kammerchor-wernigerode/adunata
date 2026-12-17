## ADDED Requirements

### Requirement: Control characters in the name of a project
Adunata SHALL refuse a project whose name, after trimming, holds a control character, which is every character of the Unicode category Cc (U+0000 to U+001F, U+007F and U+0080 to U+009F). It SHALL answer with status 422 and the code `invalid` at the field `name` and store nothing. The codes `required` and `tooLong` SHALL take precedence. The form SHALL show "This value is not valid.", in German "Dieser Wert ist ungültig.", at the field.

#### Scenario: Line break inside the name
- **WHEN** an organizer saves the project "Weihnachts" followed by a line feed and "oratorium"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `name` and stores nothing

#### Scenario: NUL in the name
- **WHEN** an organizer saves a project whose name holds U+0000
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `name`

#### Scenario: Line break at the end is trimmed
- **WHEN** an organizer saves the project "Passion" followed by a line feed
- **THEN** Adunata stores the project with the name "Passion"

#### Scenario: Message at the field
- **WHEN** the server refuses the name of a project with the code `invalid`
- **THEN** the field "Name" has `aria-invalid="true"` and shows "This value is not valid.", in German "Dieser Wert ist ungültig."

### Requirement: Control characters in the description of a project
Adunata SHALL refuse a project whose description, after trimming, holds a control character other than line feed U+000A, carriage return U+000D and tab U+0009. It SHALL answer with status 422 and the code `invalid` at the field `description` and store nothing. The code `tooLong` SHALL take precedence. Stored descriptions SHALL stay as they are.

#### Scenario: Line breaks and tabs are kept
- **WHEN** an organizer saves a project whose description holds a carriage return, a line feed and a tab between words
- **THEN** Adunata stores the description with them

#### Scenario: Control character other than a line break
- **WHEN** an organizer saves a project whose description holds U+0007 between two words
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `description`
