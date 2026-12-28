# Spec Delta

## ADDED Requirements

### Requirement: Invisible characters in the mail addresses of the configuration
Adunata SHALL refuse to start with status 78 before it touches the database when a mail address in `ADNT_MAIL_SENDER`, `ADNT_BOOTSTRAP_ORGANIZER_MAIL`, `ADNT_CONTACT_MAIL` or, while confinement is on, `ADNT_MAIL_CONFINE_TO` holds an invisible character, as the capability member-roster defines it. Its message SHALL be the one for an invalid address of that setting and SHALL not hold the value. The rule SHALL not apply to the display name of the sender.

#### Scenario: Every setting and every position
- **WHEN** one of these settings holds an otherwise valid address with U+200B before the address, before the at sign, inside the domain or at the end
- **THEN** Adunata reports the setting as malformed together with every other problem and does not repeat the address

#### Scenario: Sender with a display name
- **WHEN** `ADNT_MAIL_SENDER` is `Vocal Ensemble <adunata@example.org>`
- **THEN** Adunata accepts it with the display name `Vocal Ensemble`

#### Scenario: Invisible character in the address of a named sender
- **WHEN** `ADNT_MAIL_SENDER` is `Adunata <adunata@exam`, U+00AD and `ple.org>`
- **THEN** Adunata reports `ADNT_MAIL_SENDER` as malformed

#### Scenario: White space in the address of a named sender
- **WHEN** `ADNT_MAIL_SENDER` is `Adunata <adunata@example.org>` with a space or a tab after the at sign
- **THEN** Adunata reports `ADNT_MAIL_SENDER` as malformed

#### Scenario: White space around the setting of the sender
- **WHEN** `ADNT_MAIL_SENDER` is `Vocal Ensemble <adunata@example.org>` with a space before and after it
- **THEN** Adunata accepts it, because the space does not belong to the address

#### Scenario: Letters outside ASCII
- **WHEN** `ADNT_BOOTSTRAP_ORGANIZER_MAIL` is `ädä@exämple.org` and `ADNT_CONTACT_MAIL` is `orga@bücher.example`
- **THEN** Adunata accepts both

### Requirement: Signs outside ASCII in the mail addresses of the configuration
Adunata SHALL refuse a mail address of these settings in the same way when it holds a character outside ASCII before the at sign that is neither a letter nor a digit.

#### Scenario: Typographic quote in the address of the sender
- **WHEN** `ADNT_MAIL_SENDER` is `Adunata <„adunata@example.org>`
- **THEN** Adunata reports `ADNT_MAIL_SENDER` as malformed
