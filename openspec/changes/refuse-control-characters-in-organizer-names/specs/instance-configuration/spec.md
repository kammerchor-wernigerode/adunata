## ADDED Requirements

### Requirement: Control characters in the names of the first organizer
When the mail address of the first organizer is set, Adunata SHALL refuse to start with status 78 before it touches the database when the first name or the last name of the first organizer, after it trims spaces at both ends, holds a control character, which is every character of the Unicode category Cc, such as a tab or a line break. Its message SHALL name the setting together with every other problem. A name that is empty after trimming SHALL stay reported as required with the mail address.

#### Scenario: Tab in the first name
- **WHEN** an operator starts Adunata with `ADNT_BOOTSTRAP_ORGANIZER_MAIL=ada@example.org`, `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` set to "Ada", a tab and "Augusta", `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME=Lovelace` and without the public base URL
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` and the public base URL

#### Scenario: Line break in the last name
- **WHEN** the configuration file sets `organizer-mail = "ada@example.org"`, `organizer-first-name = "Ada"` and `organizer-last-name = "Love\nlace"` in the table `bootstrap`
- **THEN** Adunata exits with status 78 with a message that names `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME`

#### Scenario: Line break at the end is trimmed
- **WHEN** an operator starts Adunata with the mail address of the first organizer, the first name "Ada" and the last name "Lovelace" followed by a line feed
- **THEN** Adunata starts and creates the first organizer with the last name "Lovelace"

#### Scenario: Empty name stays required
- **WHEN** an operator starts Adunata with the mail address of the first organizer, the first name "Ada" and a last name of only spaces
- **THEN** Adunata exits with a message that `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME` is required when `ADNT_BOOTSTRAP_ORGANIZER_MAIL` is set

#### Scenario: Names without a mail address
- **WHEN** an operator starts Adunata without `ADNT_BOOTSTRAP_ORGANIZER_MAIL` and with `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` set to "Ada", a tab and "Augusta"
- **THEN** Adunata ignores the names as before and reports no problem for them
