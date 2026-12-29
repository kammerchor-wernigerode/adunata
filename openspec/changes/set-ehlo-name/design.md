# Design

## Context

See proposal.md for the motivation. `transport` in `server/delivery/adapters/src/mailer.rs` builds the transport of lettre from `SmtpServer` and never calls `hello_name`. lettre then uses `ClientId::default()`, which its feature `hostname` turns into the host name of the system. `load_smtp` in `server/src/configuration.rs` reads the settings of the mail server into `Smtp`, and `server_of` in `server/src/delivery.rs` maps that to `SmtpServer`.

Every setting stands in `SETTINGS`. The names of the variables, the keys of the file and the output of `adunata config` derive from that list. A test compares it with the table of the configuration reference, and `dev/test_nixos_module.py` compares the table with the module.

## Goals / Non-Goals

**Goals:**

- A value that reaches lettre is always valid, because lettre writes it into the command unchecked.

**Non-Goals:**

- A new default, such as the host of the public URL
- The domain in the header `Message-ID`
- Other settings for the mail server
- The setting in the API or on the page Settings

## Decisions

### Names of the setting

The setting is `smtp.hello-name`, `ADNT_SMTP_HELLO_NAME` and `services.adunata.smtp.helloName`. The names follow the pattern of the existing settings and the name in lettre. `ehlo-name` was the alternative and has no advantage that outweighs the match with the library.

### The configuration parses the value into `ClientId`

`Smtp` and `SmtpServer` each get `hello_name: Option<ClientId>`. `load_smtp` parses the value with the helper `parse`, so a refusal arrives together with all other problems and never repeats the value. `configuration.rs` already holds types of lettre for mail addresses. A `String` checked in one place and wrapped in another was rejected, because the type would not show that the check happened.

`transport` calls `hello_name` only when the value is present. The default stays with lettre, so nothing changes for an instance without the setting. lettre keeps one name per transport and sends it again after STARTTLS.

### Strict rule for a domain name

A small function checks the grammar of RFC 5321 [1] with the limits of DNS, as the delta of `instance-configuration` lists them. These points are choices:

- A single label is accepted, because the name of a server is valid for some relays and is what Adunata often sends today.
- A name outside ASCII is refused and not converted. `EHLO` comes before the mail server can announce SMTPUTF8. The operator enters the form with `xn--`, and Adunata sends a domain name exactly as the setting holds it.
- A name whose last label holds only digits is refused, because it is almost always an IP address without brackets.
- The tag `IPv6:` is matched without regard to case, as RFC 5321 defines it. Other tagged literals are refused, because `ClientId` cannot hold them.
- An IPv6 address goes out in its canonical form, because `ClientId` holds the parsed address and not its text. `[ipv6:2001:0DB8::0001]` becomes `EHLO [IPv6:2001:db8::1]`, while `adunata config` shows the value as the operator wrote it. Both name the same address, and the configuration reference says so.

The parser of `lettre::Address` was rejected as the check, because it accepts domains outside ASCII. `url::Host` was rejected, because it rewrites a domain name.

[1]: https://www.rfc-editor.org/rfc/rfc5321#section-4.1.2

### No log line and no entry on the page

Adunata does not log the name at the start. `adunata config --list` already shows the value and its source, and no other setting is logged. Without the setting `adunata config smtp.hello-name` prints nothing, because `default_of` holds only fixed defaults. The reference says in the column Meaning which name Adunata then sends, and its column Default stays empty.

The API and the page Settings keep their list from the capability `instance-settings`, because the name concerns only the operator.

### Tests

The tests of `server/src/delivery.rs` already run a small mail server on a socket. A test with such a server records the line `EHLO` with the setting and without it. For the case without the setting it expects `ClientId::default()` and also that this is not `[127.0.0.1]`, so losing the feature `hostname` fails the test. No test covers the second `EHLO` after STARTTLS, because that needs a server with TLS and a certificate only to test lettre.

### Architecture documentation

Section 8 of arc42, "Mail delivery" in `docs/arc42/08-cross-cutting-concepts.md`, gets a short paragraph. It says that the operator can name the instance towards the mail server and why Adunata does not take the host of the public URL. It links to the configuration reference, which states the default. No other section changes.

No decision needs a record. Section 8 holds the name towards the mail server, the configuration reference holds the setting and its values, and no existing record changes.

## Risks / Trade-offs

- [A relay accepts a name that Adunata refuses, such as one with an underscore] → RFC 5321 does not allow such a name, and without the setting Adunata still sends the host name of the system unchecked.
- [A wrong but valid name makes the relay refuse every mail] → The mails wait in the outbox, the log names the reply code and the operator corrects the setting.
