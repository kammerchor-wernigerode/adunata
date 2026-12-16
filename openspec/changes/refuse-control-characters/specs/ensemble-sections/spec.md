## ADDED Requirements

### Requirement: Control characters in the name of a section
Adunata SHALL refuse a section whose name, after trimming, holds a control character, which is every character of the Unicode category Cc (U+0000 to U+001F, U+007F and U+0080 to U+009F). It SHALL answer with status 422 and the code `invalid` at the field `name` and store nothing. The codes `required` and `tooLong` SHALL take precedence. Stored names SHALL stay as they are.

#### Scenario: NUL in the name
- **WHEN** an organizer saves a section named "Al" followed by U+0000 and "t"
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"name","code":"invalid"}]}` and stores no section

#### Scenario: Line break inside the name
- **WHEN** an organizer renames a section to "Alt" followed by a line feed and "Tenor"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `name` and keeps the old name

#### Scenario: Line break at the end is trimmed
- **WHEN** an organizer saves a section named "Alt" followed by a line feed
- **THEN** Adunata stores the section with the name "Alt"

#### Scenario: Format character stays allowed
- **WHEN** an organizer saves a section whose name holds a zero width joiner U+200D
- **THEN** Adunata stores the section

### Requirement: Message for an invalid name of a section
When the server refuses the name of a section with the code `invalid`, the form SHALL show "This value is not valid.", in German "Dieser Wert ist ungültig.", at the field "Name", which gets `aria-invalid="true"` and the focus.

#### Scenario: Invalid name
- **WHEN** an organizer saves a section and the server refuses the name with the code `invalid`
- **THEN** the field "Name" has `aria-invalid="true"`, has the focus and shows "This value is not valid.", in German "Dieser Wert ist ungültig."
