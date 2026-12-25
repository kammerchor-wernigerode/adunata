# Spec Delta

## MODIFIED Requirements

### Requirement: Configuration from the environment
Adunata SHALL read its configuration from environment variables and, if the operator names one, from a configuration file. The settings that the capability instance-settings calls changeable SHALL also come from the database. Every setting SHALL have a documented name. Every setting without a safe default SHALL be required.

#### Scenario: Start with all required settings
- **WHEN** an operator sets every required environment variable to a valid value
- **THEN** Adunata starts with that configuration

### Requirement: Absent configuration file
Without a named file, Adunata SHALL take every setting from the environment and the changeable ones also from the database.

#### Scenario: No file named
- **WHEN** an operator names no configuration file or sets `ADNT_CONFIG_FILE` to an empty value
- **THEN** Adunata reads no configuration file and takes every setting of the start only from the environment

### Requirement: Contact mail address
The operator SHALL be able to set one contact mail address of the instance through the setting `mail` in the table `contact`, whose variable is `ADNT_CONTACT_MAIL`. The setting SHALL be optional. The route `GET /api/legal-links` SHALL return the address as `contactMail` without a sign-in when it is set and omit the field when it is not.

#### Scenario: Address set
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=orga@example.org`
- **THEN** `GET /api/legal-links` without a session answers with status 200 and a body whose `contactMail` is `orga@example.org`

#### Scenario: Address not set
- **WHEN** the database holds no contact mail address and neither the environment nor the configuration file sets one, or the configuration file sets `mail` in the table `contact` to an empty string
- **THEN** Adunata starts and the body of `GET /api/legal-links` has no field `contactMail`

#### Scenario: International domain
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=orga@bücher.example`
- **THEN** `GET /api/legal-links` returns `contactMail` as `orga@bücher.example`

#### Scenario: Address from the configuration file
- **WHEN** the configuration file sets `mail = "orga@example.org"` in the table `contact`
- **THEN** `GET /api/legal-links` returns `contactMail` as `orga@example.org`

### Requirement: Name of the ensemble
The operator SHALL be able to set the name of the ensemble through the setting `name` in the table `ensemble`, whose variable is `ADNT_ENSEMBLE_NAME`. The setting SHALL be optional. Adunata SHALL trim spaces at both ends of the value and SHALL treat an empty value as not set. No setting SHALL override `sender` in the table `mail`.

#### Scenario: Name not set
- **WHEN** `ADNT_ENSEMBLE_NAME` is unset, the database holds no name and the configuration file sets no name or sets `name` in the table `ensemble` to an empty string
- **THEN** Adunata starts and the body of `GET /api/legal-links` has no field `ensembleName`

#### Scenario: Name from the configuration file
- **WHEN** `ADNT_ENSEMBLE_NAME` is unset and the configuration file sets `name = "Vocal Ensemble Lindenhall"` in the table `ensemble`
- **THEN** `GET /api/legal-links` returns `ensembleName` as `Vocal Ensemble Lindenhall`

### Requirement: Confinement settings for other commands
The commands `healthcheck`, `grant-organizer` and `config` SHALL accept both settings.

#### Scenario: Both commands accept the settings
- **WHEN** an operator runs `healthcheck`, `grant-organizer` or `config` with both settings present
- **THEN** the command accepts them
