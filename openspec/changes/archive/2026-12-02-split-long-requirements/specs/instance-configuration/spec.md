## MODIFIED Requirements

### Requirement: Mail confinement settings
The setting `confine` in the table `mail` SHALL turn mail confinement on with `true` and leave it off with `false`. The setting `confine-to` in the table `mail` SHALL hold the redirect address. In the environment, `confine` SHALL take the strings `true` and `false`.

#### Scenario: Setting without the option
- **WHEN** an operator starts `serve` without `--dev` and with `ADNT_MAIL_CONFINE_TO=test@example.org`
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_MAIL_CONFINE_TO` and not `test@example.org`

#### Scenario: Switch off without the option
- **WHEN** an operator starts `serve` without `--dev` and with `ADNT_MAIL_CONFINE=false`
- **THEN** Adunata exits with status 78 with a message that names `ADNT_MAIL_CONFINE`

#### Scenario: Redirect address missing
- **WHEN** an operator starts `serve --dev` with `ADNT_MAIL_CONFINE=true` and without `ADNT_MAIL_CONFINE_TO`
- **THEN** Adunata exits with status 78 with a message that names `ADNT_MAIL_CONFINE_TO`

#### Scenario: Redirect address invalid
- **WHEN** an operator starts `serve --dev` with `ADNT_MAIL_CONFINE=true` and `ADNT_MAIL_CONFINE_TO=not an address`
- **THEN** Adunata exits with status 78 with a message that names `ADNT_MAIL_CONFINE_TO`

#### Scenario: Malformed switch
- **WHEN** an operator starts `serve --dev` with `ADNT_MAIL_CONFINE=yes`
- **THEN** Adunata exits with status 78 with a message that names `ADNT_MAIL_CONFINE` and the values `true` and `false`

#### Scenario: Option on a host other than localhost
- **WHEN** an operator starts `serve --dev` with the public URL `https://test.example.org` and without the confinement settings
- **THEN** Adunata starts and delivers mail to its recipients as `serve` does

#### Scenario: Healthcheck of a confined instance
- **WHEN** the settings hold `ADNT_MAIL_CONFINE=true` and `ADNT_MAIL_CONFINE_TO=test@example.org` and an operator runs `healthcheck` against a ready instance
- **THEN** `healthcheck` exits with 0

## ADDED Requirements

### Requirement: Mail confinement only with the option dev
Adunata SHALL accept either mail confinement setting only for `serve --dev`. `serve` without `--dev` SHALL refuse to start when either setting is present, even when `confine` is `false`, and its message SHALL name the setting but not its value.

#### Scenario: Setting present without the option
- **WHEN** an operator starts `serve` without `--dev` and one of the settings is present
- **THEN** Adunata refuses to start and the message names the setting but not its value

#### Scenario: Switch off without the option still refused
- **WHEN** an operator starts `serve` without `--dev` and `confine` is `false`
- **THEN** Adunata refuses to start

### Requirement: Redirect address required for confinement
`serve --dev` SHALL refuse to start when `confine` is `true` and `confine-to` is missing or no valid mail address.

#### Scenario: Confinement without a usable redirect address
- **WHEN** an operator starts `serve --dev` with `confine` set to `true` and `confine-to` missing or no valid mail address
- **THEN** Adunata refuses to start

### Requirement: Confinement settings for other commands
The commands `healthcheck` and `grant-organizer` SHALL accept both settings.

#### Scenario: Both commands accept the settings
- **WHEN** an operator runs `healthcheck` or `grant-organizer` with both settings present
- **THEN** the command accepts them

### Requirement: The option dev alone
The option `--dev` alone SHALL change nothing, SHALL apply no guard to the public URL or the listen address and SHALL be independent of `--local`.

#### Scenario: No guard from the option
- **WHEN** an operator starts `serve --dev` without the confinement settings
- **THEN** the option changes nothing and applies no guard to the public URL or the listen address

#### Scenario: Independent of local mode
- **WHEN** an operator starts `serve --dev` with or without `--local`
- **THEN** the option behaves the same
