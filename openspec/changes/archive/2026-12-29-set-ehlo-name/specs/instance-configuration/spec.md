# Spec Delta

## ADDED Requirements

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
