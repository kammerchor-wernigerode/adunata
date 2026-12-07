## ADDED Requirements

### Requirement: Name of the ensemble
The operator SHALL be able to set the name of the ensemble through the setting `name` in the table `ensemble`, whose variable is `ADNT_ENSEMBLE_NAME`. The setting SHALL be optional. Adunata SHALL trim spaces at both ends of the value and SHALL treat an empty value as not set. No setting SHALL override `sender` in the table `mail`.

#### Scenario: Name not set
- **WHEN** neither the environment nor the configuration file sets the name, or the configuration file sets `name` in the table `ensemble` to an empty string
- **THEN** Adunata starts and the body of `GET /api/legal-links` has no field `ensembleName`

#### Scenario: Name from the configuration file
- **WHEN** the configuration file sets `name = "Vocal Ensemble Lindenhall"` in the table `ensemble`
- **THEN** `GET /api/legal-links` returns `ensembleName` as `Vocal Ensemble Lindenhall`

### Requirement: Name of the ensemble on the public route
The route `GET /api/legal-links` SHALL return the name of the ensemble as `ensembleName` without a sign-in when it is set and omit the field when it is not.

#### Scenario: Name set
- **WHEN** an operator starts Adunata with `ADNT_ENSEMBLE_NAME=Vocal Ensemble Lindenhall`
- **THEN** `GET /api/legal-links` without a session answers with status 200 and a body whose `ensembleName` is `Vocal Ensemble Lindenhall`

### Requirement: Limits of the name of the ensemble
Adunata SHALL refuse to start with status 78 when the name of the ensemble is longer than 60 characters or holds a control character, such as a line break. It SHALL report the problem together with every other problem.

#### Scenario: Name too long
- **WHEN** an operator starts Adunata with a name of 61 characters
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_ENSEMBLE_NAME` among all other problems

#### Scenario: Name with a line break
- **WHEN** the configuration file sets `name = "Lindenhall\nBcc: x@example.org"` in the table `ensemble`
- **THEN** Adunata exits with status 78 with a message that names `ADNT_ENSEMBLE_NAME`

#### Scenario: Longest name
- **WHEN** an operator starts Adunata with a name of exactly 60 characters
- **THEN** Adunata starts and `GET /api/legal-links` returns the whole name as `ensembleName`

## MODIFIED Requirements

### Requirement: Tables of the configuration file
The configuration file SHALL group its settings in fixed tables. Each setting SHALL have exactly one key in kebab-case in exactly one table, as the operating documentation lists. The file SHALL accept no other spelling of a key. The tables SHALL be `http`, `database`, `smtp`, `mail`, `localization`, `retention`, `legal`, `contact`, `ensemble` and `bootstrap`. Adunata SHALL refuse to start when a table or key is unknown, and its message SHALL name the file and the key.

#### Scenario: Unknown key
- **WHEN** the configuration file holds the key `host` in the table `smpt`
- **THEN** Adunata exits with a non-zero status and a message that names the file and the key `smpt.host`

#### Scenario: Key at the wrong place
- **WHEN** the configuration file sets `smtp-host` at the top
- **THEN** Adunata exits with a non-zero status and a message that names the key `smtp-host`

#### Scenario: Other spelling of a key
- **WHEN** the configuration file sets `public_url` in the table `http`
- **THEN** Adunata exits with a non-zero status and a message that names the key `http.public_url`

#### Scenario: Table of the ensemble
- **WHEN** the configuration file sets `name` in the table `ensemble`
- **THEN** Adunata accepts the key
