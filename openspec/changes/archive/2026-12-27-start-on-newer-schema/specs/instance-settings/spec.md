# Spec Delta

## MODIFIED Requirements

### Requirement: Configuration and database of the command
Every form of the command SHALL read the same environment and configuration file as `serve`. It SHALL exit with 78 when that configuration is invalid, with 65 when the schema check of other commands in the capability service-operation fails and with 75 when the connection to the database fails for a temporary reason, as `grant-organizer` does. It SHALL exit with 65 when it would print a value from the database that fails its check. It SHALL exit with 1 when it cannot write its output, unless the reader has closed it.

#### Scenario: Database behind or ahead of the release
- **WHEN** an operator runs any form of the command with valid arguments against a database that lacks migrations of the release or whose oldest schema version is above the newest migration of the release
- **THEN** it exits with status 65 and the message of `grant-organizer` and changes nothing

#### Scenario: Newer schema that supports the release
- **WHEN** an operator runs any form of the command with valid arguments against a database that a newer release migrated and that still supports this release
- **THEN** it works as on the schema of its own release

#### Scenario: Required setting missing
- **WHEN** an operator runs `adunata config --list` without `ADNT_SMTP_HOST` in any source
- **THEN** it exits with status 78 and names the setting
