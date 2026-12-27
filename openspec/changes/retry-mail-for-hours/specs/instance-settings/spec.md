# Spec Delta

## MODIFIED Requirements

### Requirement: Settings the API returns
The API SHALL return the changeable settings and `http.public-url`, `localization.time-zone`, `mail.sender`, `mail.retry-hours`, `smtp.host`, `smtp.port`, `smtp.encryption` and `smtp.username`. For the password of the mail server it SHALL return only whether one is set. It SHALL return nothing of the tables `database` and `bootstrap`, of `http.listen-address`, of `http.trusted-proxies` and of mail confinement.

#### Scenario: Password of the mail server
- **WHEN** the operator set `ADNT_SMTP_PASSWORD_FILE` to a file with a password and an organizer reads the settings
- **THEN** the answer says that a password is set and holds neither the password nor the path of the file

#### Scenario: Settings the page leaves out
- **WHEN** an organizer reads the settings of an instance with mail confinement
- **THEN** the answer names neither the database, the first organizer, the listen address, the trusted proxies nor the redirect address

#### Scenario: Hours a mail waits
- **WHEN** the operator set `ADNT_MAIL_RETRY_HOURS` to `48` and an organizer reads the settings
- **THEN** the answer holds `mail.retry-hours` with the value `48` and no `mail.max-attempts`

### Requirement: Settings of the start on the page
The panel "Web address" SHALL show the public address. The panel "Mails" SHALL show the sender and, under "Hours until a mail fails", in German "Stunden, bis eine Mail scheitert", the hours a mail waits for the mail server. The panel "Mail server" SHALL show host, port, encryption, user name and password. Each SHALL be text and never a field.

#### Scenario: Mail server on the page
- **WHEN** the operator set the mail server `mail.example.org` with a user name and an organizer opens the page
- **THEN** the panel "Mail server" shows host, port, encryption and user name as text

#### Scenario: Hours on the page
- **WHEN** the operator set no `ADNT_MAIL_RETRY_HOURS` and an organizer opens the page
- **THEN** the panel "Mails" shows "Hours until a mail fails", in German "Stunden, bis eine Mail scheitert", with the value 24 as text
