# Spec Delta

## MODIFIED Requirements

### Requirement: Mail server configuration
Adunata SHALL send mail through an SMTP server that the operator configures with host, port, sender address, optional credentials and an optional name for `EHLO`. It SHALL require an encrypted connection to the mail server unless the operator explicitly allows an unencrypted one.

#### Scenario: Send through the configured server
- **WHEN** Adunata sends a mail
- **THEN** it delivers the mail to the configured SMTP server with the configured sender address

#### Scenario: Server offers no encryption
- **WHEN** the configured mail server does not support an encrypted connection and the operator has not allowed an unencrypted one
- **THEN** Adunata does not send the mail and logs the reason

## ADDED Requirements

### Requirement: Name in EHLO
Adunata SHALL send the name that `hello-name` in the table `smtp` holds in every `EHLO`, also in the one after STARTTLS. It SHALL send an IPv6 address in its canonical form. Without the setting it SHALL send the host name of the system as it is, or `[127.0.0.1]` when it cannot read that name.

#### Scenario: Name set
- **WHEN** the operator set `ADNT_SMTP_HELLO_NAME` to `adunata.example.org` and Adunata sends a mail
- **THEN** the mail server receives `EHLO adunata.example.org`

#### Scenario: Address literal set
- **WHEN** the operator set `ADNT_SMTP_HELLO_NAME` to `[IPv6:2001:db8::1]` and Adunata sends a mail
- **THEN** the mail server receives `EHLO [IPv6:2001:db8::1]`

#### Scenario: Name not set
- **WHEN** no source sets `smtp.hello-name`, the host name of the system is `server` and Adunata sends a mail
- **THEN** the mail server receives `EHLO server`

#### Scenario: Upgrade with STARTTLS
- **WHEN** the operator set a name and the connection upgrades with STARTTLS
- **THEN** the `EHLO` after the upgrade holds the same name as the one before it
