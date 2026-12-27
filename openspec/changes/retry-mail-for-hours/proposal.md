# Proposal

## Why

A mail fails for good about 21 minutes after its first attempt, because the default of `mail.max-attempts` is 8 and the delays double from 10 seconds. An outage of the mail server over one evening loses every mail of that evening, and Adunata deletes the content of a failed mail. Issue #491 holds the findings and the decisions.

## What Changes

- **BREAKING** The setting `mail.retry-hours`, as `ADNT_MAIL_RETRY_HOURS` and as `services.adunata.mail.retryHours` in the NixOS module, replaces `mail.max-attempts`, `ADNT_MAIL_MAX_ATTEMPTS` and `mail.maxAttempts`. It takes a whole number from 1 to 168 and defaults to 24.
- A mail waits for the mail server until that many hours have passed since it was queued. The delays between attempts stay as they are. The last attempt happens at the limit.
- An attempt marks the mail as failed at once only when Adunata cannot build the mail or its recipient address. Every reply of the mail server keeps the mail waiting, because a 5xx reply does not say whether it concerns the recipient, the sender or the account.
- The attempt that marks a mail as failed writes the log entry `mail failed for good` at the level `error`. An attempt that Adunata repeats keeps the entry `mail delivery failed`. The kind of a refusal names the reply code of the mail server.
- The settings page shows the hours in place of the attempts per mail.
- The configuration reference says how long a mail waits and which failures end the wait early.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail-delivery`: The retry of failed deliveries ends by time and no longer by a number of attempts. A mail that Adunata cannot build ends it early. The log tells the last attempt from a repeated one and names the reply code. The scenario of a failed mail in "Content removed after delivery" no longer names a number of attempts.
- `instance-settings`: The API returns `mail.retry-hours` in place of `mail.max-attempts`, and the panel "Mails" shows the hours.

## Impact

- Delivery: `server/delivery/domain/src/message.rs`, `server/delivery/application/src/deliver.rs`, `ports.rs` and `testing.rs`, `server/delivery/adapters/src/mailer.rs`.
- Binary: `server/src/configuration.rs`, `server/src/settings.rs`, `server/src/delivery.rs`, `server/src/main.rs`, `server/locales/en.ftl` and `de.ftl`.
- Client: `client/src/routes/_organizer/settings/-components/tables.ts` and its integration test.
- NixOS module: `nix/module.nix`.
- Documentation: `docs/operating/configuration.md`, `installation.md`, `personal-data.md` and `backup.md`, the solution strategy, the cross-cutting concepts, the table of decisions and the quality requirements in `docs/arc42/`, a new decision record and a note in ADR 0006.
- No new dependency and no migration of the database. The outbox keeps its columns.
- An instance that sets `max-attempts` in its configuration file refuses to start until the key is removed, as for every unknown key. The variable `ADNT_MAIL_MAX_ATTEMPTS` has no effect any more.
