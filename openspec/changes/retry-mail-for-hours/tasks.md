# Tasks

## 1. Limit by time in Delivery

- [x] 1.1 Change `attempt_failed` in `server/delivery/domain/src/message.rs` to take the duration a mail may wait and a flag for a failure that stays. Unit tests there prove that the message fails once the duration has passed since `queued_at`, that it waits before, that the next attempt is planned no later than the limit and that a failure that stays fails the message at its first attempt.
- [x] 1.2 Make `DeliveryFailure` in `server/delivery/application/src/ports.rs` hold the text for the log and the flag, give `Attempt` a field for a message that failed for good and was stored, and pass the duration through `deliver_next_message`. The tests in `deliver.rs` with the ports of `testing.rs` prove a message that waits, one that fails at the limit, one that fails early and one whose failure cannot be stored and therefore does not count as failed for good.
- [x] 1.3 In `server/delivery/adapters/src/mailer.rs` set the flag for `invalid recipient` and `invalid message` only, and put the reply code into the kind of a permanent and a temporary rejection. The function that names the kind of a rejection takes the reply code, so a unit test proves `permanent rejection 550` and `temporary rejection 451` without an error of `lettre`.

## 2. Setting, log and settings page

- [x] 2.1 Replace `mail.max-attempts` with `mail.retry-hours` in `server/src/configuration.rs`, `server/src/settings.rs` and `server/src/main.rs`, with the range 1 to 168 and the default 24. The tests of the configuration prove the default, that `0` and `169` are refused under the name `ADNT_MAIL_RETRY_HOURS` and that a file with `max-attempts` reports an unknown key.
- [x] 2.2 Pass the duration through `server/src/delivery.rs` and write `mail failed for good` at the level `error` for the attempt that fails a message. Integration tests there prove that a mail queued longer ago than the limit fails at its next failed attempt with that entry and without content, that a repeated attempt still writes `mail delivery failed`, and that a waiting mail with a recipient address that cannot be parsed fails at its first attempt. Adapt `retry_delays_grow` and the other tests that pass a number of attempts.
- [x] 2.3 Add an integration test in `server/src/delivery.rs` with a listener that answers the sign-in or the recipient with a 5xx reply. It proves that the mail keeps waiting and that the entry names the kind with the reply code and nothing else of the reply.
- [x] 2.4 Replace the key `settings-mail-attempts` with a key for "Hours until a mail fails", in German "Stunden, bis eine Mail scheitert", in `server/locales/en.ftl` and `de.ftl` and in `client/src/routes/_organizer/settings/-components/tables.ts`. The integration test of the settings page shows the row with the value of `mail.retry-hours`.
- [x] 2.5 Replace `maxAttempts` with `retryHours` in `nix/module.nix`, with the same range and default. The checks of `factory/checks.sh` pass.

## 3. Documentation

- [x] 3.1 Update the row of the setting in `docs/operating/configuration.md`. It says that a mail waits that many hours from the moment it was queued, 24 by default, that the time counts while Adunata does not run, that only a mail Adunata cannot build fails earlier and how the log names the last attempt and the reply code. Update the mention in `docs/operating/installation.md` and the two rows in `docs/operating/personal-data.md`. Say in `docs/operating/backup.md` that a mail which waited longer than the limit gets one attempt after a restore.
- [x] 3.2 Update the row "Mail" of `docs/arc42/04-solution-strategy.md`, the paragraph about a failed delivery in `docs/arc42/08-cross-cutting-concepts.md` and the scenario "Mail server outage" in `docs/arc42/10-quality-requirements.md`, as `design.md` lists them.
- [x] 3.3 Write `docs/decisions/0033-mail-waits-for-a-configured-time.md` from the draft in `design.md`, add the note to the status of ADR 0006 and update the table in `docs/arc42/09-architecture-decisions.md` with the new row and the status "Accepted, partly superseded" of ADR 0006. `python3 dev/markdown_links.py` prints nothing.

## 4. Integration

- [x] 4.1 Run `factory/checks.sh` in the root of the checkout. It passes.
