# Spec Delta

## MODIFIED Requirements

### Requirement: Settings the API returns
The API SHALL return the changeable settings and `http.public-url`, `localization.time-zone`, `mail.sender`, `mail.retry-hours`, `smtp.host`, `smtp.port`, `smtp.encryption` and `smtp.username`. For the password of the mail server it SHALL return only whether one is set. It SHALL return nothing of the tables `database` and `bootstrap`, of `http.listen-address` and of mail confinement.

#### Scenario: Password of the mail server
- **WHEN** the operator set `ADNT_SMTP_PASSWORD_FILE` to a file with a password and an organizer reads the settings
- **THEN** the answer says that a password is set and holds neither the password nor the path of the file

#### Scenario: Settings the page leaves out
- **WHEN** an organizer reads the settings of an instance with mail confinement
- **THEN** the answer names neither the database, the first organizer, the listen address nor the redirect address

#### Scenario: Hours a mail waits
- **WHEN** the operator set `ADNT_MAIL_RETRY_HOURS` to `48` and an organizer reads the settings
- **THEN** the answer holds `mail.retry-hours` with the value `48` and no `mail.max-attempts`

### Requirement: One line for each printed setting
The command SHALL print a control character in a value, such as a line break, as a space, both in the list and when it reads a single setting. It SHALL leave out line breaks at the end of a value. So each setting takes at most one line.

#### Scenario: Value of several lines
- **WHEN** the environment sets `smtp.username` to two words with a line break between them
- **THEN** the list holds both words in the one line of `smtp.username`
- **AND** `adunata config smtp.username` prints both words as one line
