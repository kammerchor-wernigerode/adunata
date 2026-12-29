# instance-configuration Specification

## Purpose

Defines how operators configure an Adunata instance and how the service checks that configuration before it starts.

## Requirements

### Requirement: Configuration from the environment
Adunata SHALL read its configuration from environment variables and, if the operator names one, from a configuration file. The settings that the capability instance-settings calls changeable SHALL also come from the database. Every setting SHALL have a documented name. Every setting without a safe default SHALL be required.

#### Scenario: Start with all required settings
- **WHEN** an operator sets every required environment variable to a valid value
- **THEN** Adunata starts with that configuration

### Requirement: Settings files of a development build
A development build SHALL also read the files `.env.local` and `.env` in its working directory. Each of them SHALL be a source below the configuration file. `.env.local` SHALL win over `.env`. A release build SHALL never read either file. A missing file SHALL count as empty. An empty value in a file SHALL count as unset. A malformed line SHALL stop the start with a message that names the file and the line number.

#### Scenario: Release build ignores settings files
- **WHEN** a release build starts in a directory that holds a `.env` file with a database URL
- **AND** neither the environment nor a configuration file sets a database URL
- **THEN** Adunata exits with a non-zero status and a message that names `ADNT_DATABASE_URL` as missing

#### Scenario: Development build starts without settings in the environment
- **WHEN** a development build starts in a directory whose `.env` sets every required setting
- **AND** neither the environment nor a configuration file sets any of them
- **THEN** Adunata starts with the settings from `.env`

#### Scenario: Development build in a directory without settings files
- **WHEN** a development build starts in a directory without `.env` and without `.env.local`
- **AND** neither the environment nor a configuration file sets a public base URL
- **THEN** Adunata exits with a non-zero status and a message that names `ADNT_HTTP_PUBLIC_URL` as missing

#### Scenario: Malformed line in a settings file
- **WHEN** `.env.local` of a development build holds the line `export ADNT_SMTP_PORT=1025`
- **THEN** Adunata exits with a non-zero status and a message that names `.env.local` and the line number

#### Scenario: Local file overrides the shared file
- **WHEN** `.env` sets the listen address to port 8080 and `.env.local` sets it to port 18010
- **THEN** a development build listens on port 18010

#### Scenario: Configuration file overrides both settings files
- **WHEN** `.env.local` of a development build sets the mail server host to `localhost`
- **AND** the configuration file named with `--config` sets it to `mail.example.org`
- **THEN** Adunata sends mail through `mail.example.org`

#### Scenario: Environment overrides both files
- **WHEN** `.env.local` sets the listen address to port 18010 and the environment sets it to port 9000
- **THEN** a development build listens on port 9000

### Requirement: Secrets from files
Adunata SHALL accept each secret, such as the database password or the mail server password, either as a plain value or as the path to a file that holds the value. Both SHALL be possible in the environment and in the configuration file. A relative path SHALL resolve against the working directory. Adunata SHALL never require a secret to appear in a command line and SHALL never print a secret value.

#### Scenario: Read a secret from a file
- **WHEN** an operator sets the variable for the database password file to a readable file
- **THEN** Adunata uses the content of that file as the database password

#### Scenario: Secret as a plain value
- **WHEN** an operator sets `ADNT_SMTP_PASSWORD` and no file for the mail server password
- **THEN** Adunata signs in to the mail server with that value

#### Scenario: Secret file unreadable
- **WHEN** a configured secret file does not exist or cannot be read
- **THEN** Adunata refuses to start with a message that names the setting but not any secret value

### Requirement: Precedence of secrets
The environment SHALL win over the configuration file for secrets too. When one source sets both the plain value and the file of the same secret, Adunata SHALL refuse to start and name both settings. A secret file that is empty SHALL mean no secret and SHALL NOT fall back to the configuration file. A password from these settings SHALL win over a password in the database URL, whatever source each comes from.

#### Scenario: Both forms in one source
- **WHEN** the environment sets both `ADNT_DATABASE_PASSWORD` and `ADNT_DATABASE_PASSWORD_FILE`
- **THEN** Adunata exits with a non-zero status and a message that names both settings but no secret value

#### Scenario: Environment wins over the configuration file
- **WHEN** the environment sets `ADNT_DATABASE_PASSWORD`
- **AND** the configuration file sets `password-file` in the table `database` to a readable file
- **THEN** Adunata uses the value from the environment as the database password

#### Scenario: Empty secret file
- **WHEN** the environment sets `ADNT_DATABASE_PASSWORD_FILE` to an empty file
- **AND** the configuration file sets `password` in the table `database`
- **THEN** Adunata connects to the database without a password

### Requirement: Validation before start
Adunata SHALL validate the whole configuration before it opens a port or touches the database. It SHALL report every invalid or missing setting at once and exit with a non-zero status.

#### Scenario: Several settings missing
- **WHEN** an operator starts Adunata without the public base URL and without the mail server host
- **THEN** Adunata exits with a non-zero status and a message that names both settings

#### Scenario: Malformed value
- **WHEN** the public base URL is not an absolute HTTP or HTTPS URL
- **THEN** Adunata exits with a message that names the setting and the expected format

### Requirement: Public base URL
Adunata SHALL build every link it sends by mail from the configured public base URL. It SHALL accept a URL with HTTP or HTTPS for every host and SHALL log no warning about HTTP.

#### Scenario: Link in a mail
- **WHEN** Adunata sends a mail that contains a link to the instance
- **THEN** the link starts with the configured public base URL

#### Scenario: HTTP on a host other than localhost
- **WHEN** an operator starts Adunata with the public base URL `http://adunata.example.org:8080`
- **THEN** Adunata starts, logs no warning about the URL and sends mails whose links start with `http://adunata.example.org:8080`

#### Scenario: Other scheme
- **WHEN** an operator starts Adunata with the public base URL `ftp://adunata.example.org`
- **THEN** Adunata exits with a message that names the setting and the expected format

#### Scenario: Port that does not exist
- **WHEN** an operator starts Adunata with the public base URL `http://adunata.example.org:80800`
- **THEN** Adunata exits with a message that names the setting and the expected format

#### Scenario: IPv6 address in its long form
- **WHEN** the public base URL is `http://[fd00:0:0:0:0:0:0:1]:8080` and somebody requests a sign-in link on the page at `http://[fd00::1]:8080`
- **THEN** Adunata accepts the request

### Requirement: Time zone of the instance
The operator SHALL set the time zone of the instance as an IANA name. Adunata SHALL refuse to start without it, with a name it does not know or with a name that the capability `gatherings` does not accept for a time of a gathering.

#### Scenario: Unknown time zone
- **WHEN** an operator starts Adunata with the time zone `Europe/Wernigerode`
- **THEN** Adunata names the setting as invalid among all other problems and exits before it touches the database

#### Scenario: Time zone without a city
- **WHEN** an operator starts Adunata with the time zone `CET`
- **THEN** Adunata names the setting as invalid and exits before it touches the database

### Requirement: Privacy notice and imprint
The operator SHALL be able to set the address of a privacy notice and of an imprint. Adunata SHALL link each one that is set on every page and in the invitation, reminder, cancellation and sign-in mails. In a mail the links SHALL form the same footer after the content, in the HTML part inside the surface. Each link SHALL carry the label "Privacy notice", in German "Datenschutzerklärung", or "Imprint", in German "Impressum", in the language of the recipient.

#### Scenario: Both addresses set
- **WHEN** the operator set both addresses and a member opens the response page
- **THEN** the page links the privacy notice and the imprint

#### Scenario: Same footer in every mail
- **WHEN** the operator set both addresses and Adunata queues an invitation mail, a reminder mail, a cancellation mail and a sign-in mail to recipients whose language is English
- **THEN** the HTML part of each mail ends its content with the same footer, which links "Privacy notice" to the address of the privacy notice and "Imprint" to the address of the imprint
- **AND** the plain text part of each mail ends with the same lines "Privacy notice: <address>" and "Imprint: <address>" after a line "--"

#### Scenario: Only one address set
- **WHEN** the operator set only the address of the imprint and Adunata queues a mail
- **THEN** the footer of the mail links the imprint and not the privacy notice

#### Scenario: No address set
- **WHEN** the operator set neither address
- **THEN** pages and mails show no such links and a mail has no footer

### Requirement: Configuration file
Adunata SHALL read an optional configuration file in TOML when the operator names it through the command-line option `--config` or the environment variable `ADNT_CONFIG_FILE`. The option SHALL win over the variable. An empty value SHALL count as not set. Without a name, Adunata SHALL read no configuration file.

#### Scenario: Start from a configuration file
- **WHEN** an operator starts Adunata with `--config /etc/adunata/adunata.toml`
- **AND** that file sets every required setting
- **THEN** Adunata starts with the settings from the file

#### Scenario: Option wins over variable
- **WHEN** `ADNT_CONFIG_FILE` names one file and `--config` names another
- **THEN** Adunata reads only the file that `--config` names

### Requirement: Environment over configuration file
A variable set in the environment SHALL win over the same setting in the configuration file.

#### Scenario: Environment overrides the file
- **WHEN** the configuration file sets `listen-address` in the table `http` to `127.0.0.1:8080`
- **AND** the environment sets `ADNT_HTTP_LISTEN_ADDRESS` to `127.0.0.1:9000`
- **THEN** Adunata listens on `127.0.0.1:9000`

### Requirement: Absent configuration file
Without a named file, Adunata SHALL take every setting from the environment and the changeable ones also from the database.

#### Scenario: No file named
- **WHEN** an operator names no configuration file or sets `ADNT_CONFIG_FILE` to an empty value
- **THEN** Adunata reads no configuration file and takes every setting of the start only from the environment

### Requirement: Unusable configuration file
When the named file cannot be read or parsed, Adunata SHALL refuse to start and report only that problem. The message SHALL name the file and, for a parse error whose position the parser reports, the line and the column. It SHALL NOT contain the content of the line.

#### Scenario: Named file missing
- **WHEN** `ADNT_CONFIG_FILE` names a file that does not exist
- **THEN** Adunata exits with a non-zero status and a message that names the file
- **AND** the message names no missing setting

#### Scenario: Parse error in a line with a secret
- **WHEN** the configuration file holds the line `password = pa$$word` without quotes in the table `database`
- **THEN** Adunata exits with a non-zero status and a message that names the file, the line and the column
- **AND** neither the message nor the log contains `pa$$word`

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

### Requirement: Names of the environment variables
The name of the environment variable of a setting SHALL be `ADNT_`, the table, `_` and the key, in upper case with each `-` replaced by `_`.

#### Scenario: Name of the variable
- **WHEN** an operator looks up the variable for `organizer-mail` in the table `bootstrap`
- **THEN** its name is `ADNT_BOOTSTRAP_ORGANIZER_MAIL`

### Requirement: TLS to the database
Adunata SHALL take the TLS mode of the database connection from the parameter `sslmode` or its alias `ssl-mode` of the database URL and default to `prefer`. With `verify-ca` or `verify-full` it SHALL check the certificate of the database against the trust store of the host and the authority in the file that `sslrootcert` names, and with `verify-full` also the host name.

#### Scenario: Verified connection with an own authority
- **WHEN** the database URL sets `sslmode=verify-full` and `sslrootcert` to a file with the authority that signed the certificate of the database
- **AND** the certificate names the host of the URL
- **THEN** Adunata connects over TLS and starts

#### Scenario: Verified connection with the trust store of the host
- **WHEN** the database URL sets `sslmode=verify-full` and no `sslrootcert`
- **AND** the trust store of the host holds the authority of the certificate of the database
- **THEN** Adunata connects over TLS and starts

#### Scenario: Authority checked without the host name
- **WHEN** the database URL sets `sslmode=verify-ca` and `sslrootcert` to the authority of the certificate
- **AND** the certificate does not name the host of the URL
- **THEN** Adunata connects over TLS and starts

#### Scenario: Certificate from an unknown authority
- **WHEN** the database URL sets `sslmode=verify-full`
- **AND** neither the trust store of the host nor the file in `sslrootcert` holds the authority of the certificate of the database
- **THEN** Adunata refuses to connect and exits with status 1

#### Scenario: Host name does not match
- **WHEN** the database URL sets `sslmode=verify-full`
- **AND** the certificate of the database does not name the host of the URL
- **THEN** Adunata refuses to connect and exits with status 1

#### Scenario: Server without TLS
- **WHEN** the database URL sets `sslmode=require` or stricter
- **AND** the server does not offer TLS
- **THEN** Adunata refuses to connect and exits with status 1

#### Scenario: URL without TLS parameters
- **WHEN** the database URL sets neither `sslmode` nor `ssl-mode`
- **THEN** Adunata connects over TLS without a check if the server offers TLS and without TLS otherwise

#### Scenario: Unix socket
- **WHEN** the database URL points to a Unix socket and sets neither `sslmode` nor `ssl-mode`
- **THEN** Adunata connects without TLS

### Requirement: Parameters of the database URL
Adunata SHALL check the query of the database URL together with the other settings, before it touches the database. A parameter that Adunata does not support SHALL be a problem that names the parameter but not its value. A file named by `sslrootcert` or its aliases `ssl-root-cert` and `ssl-ca` that does not exist or cannot be read SHALL be a problem that names the parameter and the path. Each variable in the environment whose name starts with `PGSSL` SHALL be a problem that names the variable.

#### Scenario: Authority file missing
- **WHEN** the database URL sets `sslrootcert` to a path where no readable file exists
- **THEN** Adunata names `sslrootcert` and the path among all other problems and exits as with an invalid configuration before it touches the database

#### Scenario: Authority file missing under an alias
- **WHEN** the database URL sets `sslmode=verify-full` and `ssl-ca` to a path where no readable file exists
- **THEN** Adunata names `ssl-ca` and the path among all other problems and exits as with an invalid configuration before it touches the database

#### Scenario: Unsupported parameter
- **WHEN** the database URL sets `sslpassword=s3cret`
- **THEN** Adunata names `sslpassword` as unsupported, never prints `s3cret` and exits as with an invalid configuration

#### Scenario: Variable of libpq set
- **WHEN** the environment sets `PGSSLCERT`
- **THEN** Adunata names `PGSSLCERT` among all other problems and exits as with an invalid configuration before it touches the database

#### Scenario: Variable of libpq that sqlx ignores
- **WHEN** the environment sets `PGSSLCRL`
- **THEN** Adunata names `PGSSLCRL` among all other problems and exits as with an invalid configuration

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
The commands `healthcheck`, `grant-organizer` and `config` SHALL accept both settings.

#### Scenario: Both commands accept the settings
- **WHEN** an operator runs `healthcheck`, `grant-organizer` or `config` with both settings present
- **THEN** the command accepts them

### Requirement: The option dev alone
The option `--dev` alone SHALL change nothing, SHALL apply no guard to the public URL or the listen address and SHALL be independent of `--local`.

#### Scenario: No guard from the option
- **WHEN** an operator starts `serve --dev` without the confinement settings
- **THEN** the option changes nothing and applies no guard to the public URL or the listen address

#### Scenario: Independent of local mode
- **WHEN** an operator starts `serve --dev` with or without `--local`
- **THEN** the option behaves the same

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

### Requirement: Refused contact mail address
Adunata SHALL refuse to start with status 78 when the setting of the contact mail address holds no valid mail address or an address with characters outside ASCII before the at sign, and report it together with every other problem.

#### Scenario: Invalid address
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=not an address`
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_CONTACT_MAIL` among all other problems

#### Scenario: Characters outside ASCII before the at sign
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=büro@example.org`
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_CONTACT_MAIL`

### Requirement: Name of the ensemble
The operator SHALL be able to set the name of the ensemble through the setting `name` in the table `ensemble`, whose variable is `ADNT_ENSEMBLE_NAME`. The setting SHALL be optional. Adunata SHALL trim spaces at both ends of the value and SHALL treat an empty value as not set. No setting SHALL override `sender` in the table `mail`.

#### Scenario: Name not set
- **WHEN** `ADNT_ENSEMBLE_NAME` is unset, the database holds no name and the configuration file sets no name or sets `name` in the table `ensemble` to an empty string
- **THEN** Adunata starts and the body of `GET /api/legal-links` has no field `ensembleName`

#### Scenario: Name from the configuration file
- **WHEN** `ADNT_ENSEMBLE_NAME` is unset and the configuration file sets `name = "Vocal Ensemble Lindenhall"` in the table `ensemble`
- **THEN** `GET /api/legal-links` returns `ensembleName` as `Vocal Ensemble Lindenhall`

### Requirement: Name of the ensemble on the public route
The route `GET /api/legal-links` SHALL return the name of the ensemble as `ensembleName` without a sign-in when it is set and omit the field when it is not.

#### Scenario: Name set
- **WHEN** an operator starts Adunata with `ADNT_ENSEMBLE_NAME=Vocal Ensemble Lindenhall`
- **THEN** `GET /api/legal-links` without a session answers with status 200 and a body whose `ensembleName` is `Vocal Ensemble Lindenhall`

### Requirement: Limits of the name of the ensemble
Adunata SHALL refuse to start with status 78 when the name of the ensemble, after it trims spaces at both ends, is longer than 60 characters or holds a control character, such as a line break. It SHALL report the problem together with every other problem.

#### Scenario: Name too long
- **WHEN** an operator starts Adunata with a name of 61 characters
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_ENSEMBLE_NAME` among all other problems

#### Scenario: Name with a line break
- **WHEN** the configuration file sets `name = "Lindenhall\nBcc: x@example.org"` in the table `ensemble`
- **THEN** Adunata exits with status 78 with a message that names `ADNT_ENSEMBLE_NAME`

#### Scenario: Longest name
- **WHEN** an operator starts Adunata with a name of exactly 60 characters
- **THEN** Adunata starts and `GET /api/legal-links` returns the whole name as `ensembleName`

### Requirement: Control characters in the names of the first organizer
When the mail address of the first organizer is set, Adunata SHALL refuse to start with status 78 before it touches the database when the first or the last name of the first organizer, after it trims whitespace at both ends, holds a control character, which is every character of the Unicode category Cc, such as a tab or a line break. Its message SHALL name the setting together with every other problem. A name that is empty after trimming SHALL stay reported as required with the mail address.

#### Scenario: Tab in the first name
- **WHEN** an operator starts Adunata with `ADNT_BOOTSTRAP_ORGANIZER_MAIL=ada@example.org`, `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` set to "Ada", a tab and "Augusta", `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME=Lovelace` and without the public base URL
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` and the public base URL

#### Scenario: Line break in the last name
- **WHEN** the configuration file sets `organizer-mail = "ada@example.org"`, `organizer-first-name = "Ada"` and `organizer-last-name = "Love\nlace"` in the table `bootstrap`
- **THEN** Adunata exits with status 78 with a message that names `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME`

#### Scenario: Line break at the end is trimmed
- **WHEN** an operator starts Adunata with the mail address of the first organizer, the first name "Ada" and the last name "Lovelace" followed by a line feed
- **THEN** Adunata starts and creates the first organizer with the last name "Lovelace"

#### Scenario: Empty name stays required
- **WHEN** an operator starts Adunata with the mail address of the first organizer, the first name "Ada" and a last name of only spaces
- **THEN** Adunata exits with a message that `ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME` is required when `ADNT_BOOTSTRAP_ORGANIZER_MAIL` is set

#### Scenario: Names without a mail address
- **WHEN** an operator starts Adunata without `ADNT_BOOTSTRAP_ORGANIZER_MAIL` and with `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME` set to "Ada", a tab and "Augusta"
- **THEN** Adunata ignores the names as before and reports no problem for them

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

### Requirement: Contact mail address in mail
Adunata SHALL use the contact mail address of the instance as the address for answers to its mails, as the capability `mail-delivery` requires. The configuration reference SHALL say that answers to a mail go to this address and that only organizers should read it.

#### Scenario: Operator reads the configuration reference
- **WHEN** an operator reads the row of `ADNT_CONTACT_MAIL` in `docs/operating/configuration.md`
- **THEN** it says that answers to a mail of Adunata go to this address, that only organizers should read it, because an answer can quote a personal link, and that the page of an invalid personal link shows it publicly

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

### Requirement: Values of the name for EHLO
`ADNT_SMTP_HELLO_NAME` SHALL take a domain name in ASCII or an address literal. A domain name SHALL have at most 253 characters. Its labels SHALL have 1 to 63 letters, digits and hyphens, with no hyphen at either end, and the last label SHALL not consist of digits alone. An address literal SHALL be an IPv4 address in square brackets or an IPv6 address after `IPv6:` in square brackets. Adunata SHALL refuse to start with any other value.

#### Scenario: Accepted values
- **WHEN** an operator sets `ADNT_SMTP_HELLO_NAME` to `adunata.example.org`, `server`, `xn--bcher-kva.example`, `[192.0.2.1]` or `[IPv6:2001:db8::1]`
- **THEN** Adunata accepts the configuration

#### Scenario: Space or line break
- **WHEN** the value holds a space, a tab or a line break at its start, inside it or at its end, such as `adunata.example.org` followed by a line break
- **THEN** Adunata exits with status 78 before it touches the database, and its message names `ADNT_SMTP_HELLO_NAME` and the expected format but not the value

#### Scenario: Malformed domain name
- **WHEN** the value is `adunata..example.org`, `adunata.example.org.`, `-adunata.example.org`, `my_server.example.org` or `bücher.example`, has a label of 64 characters or has 254 characters
- **THEN** Adunata reports `ADNT_SMTP_HELLO_NAME` as malformed

#### Scenario: Address without its literal form
- **WHEN** the value is `192.0.2.1`, `2001:db8::1`, `[2001:db8::1]` or `[adunata.example.org]`
- **THEN** Adunata reports `ADNT_SMTP_HELLO_NAME` as malformed

#### Scenario: Refused value in the configuration file
- **WHEN** the configuration file sets `hello-name` in the table `smtp` to `my server`
- **THEN** Adunata reports `ADNT_SMTP_HELLO_NAME` as malformed

#### Scenario: Empty value
- **WHEN** `ADNT_SMTP_HELLO_NAME` is empty and no other source sets the name
- **THEN** Adunata starts as without the setting

### Requirement: Types of values in the configuration file
A key SHALL take a string, an integer or, where a setting is a switch, a boolean. A password or a username SHALL take only a string. An empty string SHALL count as not set. Adunata SHALL refuse to start when a value has a type the setting does not take, and its message SHALL name the file and the key but not the value.

#### Scenario: Unsupported type
- **WHEN** the configuration file sets `port` in the table `smtp` to `true`
- **THEN** Adunata exits with a non-zero status and a message that names the key `smtp.port`

#### Scenario: Password as a number
- **WHEN** the configuration file sets `password` in the table `database` to the bare number `0x1F`
- **THEN** Adunata exits with a non-zero status and a message that names the key `database.password`

#### Scenario: Empty string
- **WHEN** the configuration file sets `privacy-url` in the table `legal` to an empty string
- **THEN** Adunata starts without a link to a privacy notice

#### Scenario: Switch as a boolean
- **WHEN** the configuration file sets `confine = true` and `confine-to = "test@example.org"` in the table `mail` and an operator starts `serve --dev`
- **THEN** Adunata starts with mail confinement on

#### Scenario: Array
- **WHEN** the configuration file sets `host` in the table `smtp` to an array of strings
- **THEN** Adunata exits with a non-zero status and a message that names the key `smtp.host`
