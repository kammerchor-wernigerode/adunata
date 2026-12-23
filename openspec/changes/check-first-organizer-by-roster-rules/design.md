# Design

## Context

See proposal.md for the motivation. `load_first_organizer` in `server/src/configuration.rs` checks the names with `roster_application::holds_control_character` and the mail address with the parser of `lettre`. `PersonName::new` and `MailAddress::new` in `server/roster/domain/src/member.rs` hold the full rule. They trim, count characters and return a `Refusal` of `Required`, `TooLong` or `Invalid`. `roster_application` already exports both types and `Refusal`, and the binary already depends on it.

## Goals / Non-Goals

**Goals:**

- One rule for a name and a mail address of a member, which the configuration calls.

**Non-Goals:**

- The arguments of the command `grant-organizer`. They are no settings.
- `exit_status_of` in `server/src/main.rs`. Status 1 stays right for a failure that is no setting.
- `ADNT_CONTACT_MAIL`, `ADNT_MAIL_SENDER` and `ADNT_ENSEMBLE_NAME`. They never become part of a member.

## Decisions

### The configuration calls the constructors of Roster

`load_first_organizer` builds a `PersonName` for each name and a `MailAddress` for the mail address and turns each `Refusal` into a problem. A check of the length next to the existing one was the alternative. It would copy the rule, and the next change of the rule would open the same gap again.

|Refusal|Name|Mail address|
|-|-|-|
|`Required`|`RequiredWith` as today|`Malformed` as today|
|`TooLong`|`TooLong`|`TooLong`|
|`Invalid`|`Malformed` with "a name without control characters" as today|`Malformed` as today|

A name that is not set counts as an empty one, so one match covers both. `FirstOrganizer` keeps its fields of type `String`. The names come from the constructor and are therefore trimmed.

### The mail address passes both checks

The parser of `lettre` stays, because it refuses addresses that Roster accepts, and a mail to them could not be sent. It keeps reading the value as it is set, so an address with a space at one end stays a problem. The rule of Roster runs first. An address that is too long then always gets the message about its length, also when the parser would refuse it.

### A problem of its own for the length

`Problem` gains the variant `TooLong` with the setting and the limit. Its message is "`<setting>` must have at most `<limit>` characters". The limit comes from Roster as `PersonName::MAX_LENGTH` and `MailAddress::MAX_LENGTH`, which replace the private constants `MAX_NAME_LENGTH` and `MAX_MAIL_LENGTH`. The alternative was the variant `Malformed` with a fixed text. Such a text either repeats the number or leaves the operator without it.

### The re-export for control characters goes away

`load_first_organizer` is the only user of `holds_control_character` outside the domain of Roster. `roster_domain` and `roster_application` stop exporting it. The function stays inside the domain.

### Documentation

- Section 8 of `docs/arc42/`, "Configuration", gains the concept that the binary checks the names and the mail address of the first organizer by the rules of the domain of Roster, because they become a member, and that the address must also pass the mail parser that delivery uses. The paragraph on the text fields of the HTTP API links to that section for the names of the first organizer instead of repeating the rule.
- `docs/operating/configuration.md` names the limits in the rows of the three settings and says that the mail address must also be one to which mail delivery can send. `docs/operating/installation.md` says that the check at every start covers the mail address and the length too.
- No decision needs a record. Section 8 holds the subject, and no existing record changes.

## Risks / Trade-offs

- [An instance with an active organizer and a value that is too long started until now and stops after the update] → The message names the setting and the limit, and the installation guide says that the check runs at every start. The names behave the same way for control characters.
- [`grant-organizer` and `healthcheck` load the same configuration and refuse it too] → This is how they treat every invalid setting.
