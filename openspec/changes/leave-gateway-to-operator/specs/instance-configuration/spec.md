# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Values in the configuration file
**Reason**: No setting takes a list any more, so the scenario about an empty list of proxies has no subject.
**Migration**: The requirement "Types of values in the configuration file" replaces it and keeps the rest.

### Requirement: Trusted proxies
**Reason**: Adunata needed the network address of a client only to limit sign-in requests per network address. That limit is a task of a gateway and is gone.
**Migration**: Remove `trusted-proxies` from the table `http` of the configuration file, `ADNT_HTTP_TRUSTED_PROXIES` from the environment and `services.adunata.http.trustedProxies` from the NixOS configuration. An operator who wants a limit per network address sets it in the reverse proxy.
