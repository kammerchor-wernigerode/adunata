## ADDED Requirements

### Requirement: Control characters in the names of a member
Adunata SHALL refuse a member whose first name or last name, after trimming, holds a control character, which is every character of the Unicode category Cc (U+0000 to U+001F, U+007F and U+0080 to U+009F). It SHALL answer with status 422 and the code `invalid` at the field `firstName` or `lastName` and store nothing. The codes `required` and `tooLong` SHALL take precedence. Stored names SHALL stay as they are.

#### Scenario: NUL in the first name
- **WHEN** an organizer adds a member whose first name is "An" followed by U+0000 and "na"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `firstName` and stores no member

#### Scenario: Escape character in the last name
- **WHEN** an organizer changes a member's last name to "Mül" followed by U+001B and "ler"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `lastName` and keeps the old last name

#### Scenario: Line break at the end is trimmed
- **WHEN** an organizer adds a member whose last name is "Müller" followed by a line feed
- **THEN** Adunata stores the member with the last name "Müller"

### Requirement: Mail address with a NUL
Adunata SHALL refuse a mail address of a member that holds U+0000 with status 422 and the code `invalid` at the field `mail`, as its validation of mail addresses already does, and SHALL never answer such a value with status 500.

#### Scenario: NUL in the mail address
- **WHEN** an organizer adds a member with the mail address "an" followed by U+0000 and "na@example.org"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail` and stores no member

### Requirement: Message for an invalid name of a member
When the server refuses the first name or the last name with the code `invalid`, the form of a member SHALL show "This value is not valid.", in German "Dieser Wert ist ungültig.", at that field.

#### Scenario: Invalid first name
- **WHEN** an organizer saves a member and the server refuses the first name with the code `invalid`
- **THEN** the field "First name" has `aria-invalid="true"` and shows "This value is not valid.", in German "Dieser Wert ist ungültig."
