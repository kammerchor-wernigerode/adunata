# Spec Delta

## ADDED Requirements

### Requirement: Unknown variable with the prefix of Adunata
Adunata SHALL log one warning at the start for each environment variable whose name starts with `ADNT_` and that it does not read. The warning SHALL name the variable and never its value. Adunata SHALL then start as it does without that variable.

#### Scenario: Variable of a setting that a release removed
- **WHEN** an operator starts a release with `ADNT_RETENTION_COMMENT_DAYS` set and that release no longer knows this setting
- **THEN** the log holds one warning that names `ADNT_RETENTION_COMMENT_DAYS` and not its value
- **AND** Adunata starts and accepts requests

#### Scenario: Misspelled variable
- **WHEN** an operator sets `ADNT_SMTP_PORTT` and starts Adunata
- **THEN** the log holds one warning that names `ADNT_SMTP_PORTT`

#### Scenario: Variable that is no setting
- **WHEN** an operator sets `ADNT_CONFIG_FILE` or the variable of a secret file, such as `ADNT_SMTP_PASSWORD_FILE`
- **THEN** the log holds no such warning

#### Scenario: Variable of another program
- **WHEN** the environment holds a variable without the prefix `ADNT_`
- **THEN** the log holds no such warning

#### Scenario: Other commands
- **WHEN** an operator runs a command other than `serve` with an unknown variable `ADNT_*` set
- **THEN** the command writes the same warning and does its work
