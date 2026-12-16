## ADDED Requirements

### Requirement: Control characters in the title and the places
Adunata SHALL refuse a gathering whose title or one of whose places, after trimming, holds a control character, a character of the Unicode category Cc. It SHALL answer with status 422 and the code `invalid` at the field `title` or `places` and store nothing. At the title `required` and `tooLong` SHALL come first. At the places `required`, `tooMany` and `tooLong` SHALL come first, and `invalid` SHALL come before `comma` and `duplicate`.

#### Scenario: NUL in the title
- **WHEN** an organizer creates a gathering with the title "Probe" followed by U+0000 and "wochenende"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `title` and stores no gathering

#### Scenario: Line break inside the title
- **WHEN** an organizer changes the title of a gathering to "Probe" followed by a line feed and "Konzert"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `title` and keeps the old title

#### Scenario: Control character in a place
- **WHEN** an organizer stores the places "Köln" and "Düssel" followed by U+007F and "dorf"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `places` and stores nothing

#### Scenario: Line break at the end of a place is trimmed
- **WHEN** an organizer stores the place "Köln" followed by a line feed
- **THEN** Adunata stores the place "Köln"

#### Scenario: Message at the field of the places
- **WHEN** the server refuses the places with the code `invalid`
- **THEN** the field of the places shows "This value is not valid.", in German "Dieser Wert ist ungültig.", with the error edge

### Requirement: Control characters in the description of a gathering
Adunata SHALL refuse a gathering whose description, after trimming, holds a control character other than line feed U+000A, carriage return U+000D and tab U+0009. It SHALL answer with status 422 and the code `invalid` at the field `description` and store nothing. The code `tooLong` SHALL take precedence. Stored descriptions SHALL stay as they are.

#### Scenario: Line breaks and tabs are kept
- **WHEN** an organizer saves a gathering whose description is "Ablauf:" followed by a carriage return, a line feed, a tab and "Einsingen"
- **THEN** Adunata stores the description with the carriage return, the line feed and the tab

#### Scenario: NUL in the description
- **WHEN** an organizer saves a gathering whose description holds U+0000 between two words
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `description`

#### Scenario: Escape character in the description
- **WHEN** an organizer saves a gathering whose description holds U+001B between two words
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `description`
