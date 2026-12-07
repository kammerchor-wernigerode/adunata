## ADDED Requirements

### Requirement: Contact mail address
The operator SHALL be able to set one contact mail address of the instance through the setting `mail` in the table `contact`, whose variable is `ADNT_CONTACT_MAIL`. The setting SHALL be optional. Adunata SHALL refuse to start with status 78 when the setting holds no valid mail address, and report it together with every other problem. The route `GET /api/legal-links` SHALL return the address as `contactMail` without a sign-in when it is set and omit the field when it is not.

#### Scenario: Address set
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=orga@example.org`
- **THEN** `GET /api/legal-links` without a session answers with status 200 and a body whose `contactMail` is `orga@example.org`

#### Scenario: Address not set
- **WHEN** neither the environment nor the configuration file sets the contact mail address, or the configuration file sets `mail` in the table `contact` to an empty string
- **THEN** Adunata starts and the body of `GET /api/legal-links` has no field `contactMail`

#### Scenario: Invalid address
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=not an address`
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_CONTACT_MAIL` among all other problems

#### Scenario: Address from the configuration file
- **WHEN** the configuration file sets `mail = "orga@example.org"` in the table `contact`
- **THEN** `GET /api/legal-links` returns `contactMail` as `orga@example.org`

## MODIFIED Requirements

### Requirement: Tables of the configuration file
The configuration file SHALL group its settings in fixed tables. Each setting SHALL have exactly one key in kebab-case in exactly one table, as the operating documentation lists. The file SHALL accept no other spelling of a key. The tables SHALL be `http`, `database`, `smtp`, `mail`, `localization`, `retention`, `legal`, `contact` and `bootstrap`. Adunata SHALL refuse to start when a table or key is unknown, and its message SHALL name the file and the key.

#### Scenario: Unknown key
- **WHEN** the configuration file holds the key `host` in the table `smpt`
- **THEN** Adunata exits with a non-zero status and a message that names the file and the key `smpt.host`

#### Scenario: Key at the wrong place
- **WHEN** the configuration file sets `smtp-host` at the top
- **THEN** Adunata exits with a non-zero status and a message that names the key `smtp-host`

#### Scenario: Other spelling of a key
- **WHEN** the configuration file sets `public_url` in the table `http`
- **THEN** Adunata exits with a non-zero status and a message that names the key `http.public_url`
