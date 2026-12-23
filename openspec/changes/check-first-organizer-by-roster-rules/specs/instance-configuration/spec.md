# Spec Delta

## ADDED Requirements

### Requirement: Length of the names of the first organizer
When the mail address of the first organizer is set, Adunata SHALL refuse to start with status 78 before it touches the database when the first or the last name of the first organizer has more than 100 characters after it trims whitespace at both ends. Its message SHALL name the setting and the limit but not the value, together with every other problem.

#### Scenario: First name of 101 characters
- **WHEN** an operator starts Adunata with `ADNT_BOOTSTRAP_ORGANIZER_MAIL=ada@example.org`, `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` set to 101 letters, `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME=Lovelace` and without the public base URL
- **THEN** Adunata exits with status 78 before it touches the database, with messages that name `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` with the limit of 100 characters and the public base URL
- **AND** no message holds the first name

#### Scenario: Last name of 101 characters
- **WHEN** an operator starts Adunata with the mail address of the first organizer, the first name "Ada" and a last name of 101 letters
- **THEN** Adunata exits with status 78 with a message that names `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME` and the limit of 100 characters

#### Scenario: Names of exactly 100 characters
- **WHEN** the configuration holds the mail address of the first organizer and both names consist of 100 times the letter "ü" with a space at both ends
- **THEN** Adunata accepts the configuration and takes both names without the spaces

#### Scenario: Long name without a mail address
- **WHEN** the configuration holds a first name of 101 letters and no mail address of the first organizer
- **THEN** Adunata ignores the name and reports no problem for it

### Requirement: Length of the mail address of the first organizer
Adunata SHALL refuse to start with status 78 before it touches the database when the mail address of the first organizer has more than 254 characters. Its message SHALL name the setting and the limit but not the value, together with every other problem.

#### Scenario: Mail address of 255 characters
- **WHEN** an operator starts Adunata with both names of the first organizer and `ADNT_BOOTSTRAP_ORGANIZER_MAIL` set to an otherwise valid address of 255 characters
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_BOOTSTRAP_ORGANIZER_MAIL` and the limit of 254 characters
- **AND** no message holds the address

#### Scenario: Mail address of 254 characters
- **WHEN** the configuration holds both names of the first organizer and a valid mail address of 254 characters
- **THEN** Adunata accepts the configuration and takes the address unchanged
