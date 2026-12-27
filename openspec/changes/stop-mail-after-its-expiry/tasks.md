# Tasks

## 1. Expiry in Delivery

- [x] 1.1 Add `expires_at` to `NewMessage` and `Message` in `server/delivery/domain/src/message.rs`, the function that fails an expired message without counting an attempt, and the cap of the next attempt in `attempt_failed`. Every existing place that builds a `NewMessage` sets none. Unit tests prove that a message is not expired right before its expiry and is expired exactly at it, that the count of attempts stays, that the next attempt is planned no later than the expiry, that the end of the longest wait still wins when it is earlier and that a message without an expiry never expires.
- [x] 1.2 Add the migration `server/migrations/0028_let_mail_expire.sql` with the nullable column `expires_at TIMESTAMPTZ` on `delivery.messages` and change the expected pair in `each_new_migration_decides_which_releases_still_run` in `server/src/database.rs` to 28 and 27. That test passes.
- [x] 1.3 Pass the expiry through `queue_message_in` and `MessageRepository::insert` and read it back in `server/delivery/adapters/src/message_store.rs`. The integration tests of 1.5 prove that the value reaches the outbox and comes back.
- [x] 1.4 Check the expiry in `deliver_next_message` in `server/delivery/application/src/deliver.rs` before the mailer is called and return the kind `expired`. Let the mock in `testing.rs` hold an expiry and record a call of the mailer. Tests prove that an expired message never reaches the mailer, is stored as failed and counts as failed for good with the number of attempts made, and that an expired message whose failure cannot be stored does not count as failed for good.
- [x] 1.5 Add integration tests in `server/src/delivery.rs`. A mail whose expiry has passed and a reachable Mailpit lead to no mail there, a failed message without content and the one entry `mail failed for good` at the level `ERROR` with the kind `expired` and the number of attempts, once without an earlier attempt and once after failed ones. A mail whose expiry is ahead is delivered.
- [x] 1.6 Update the documentation of Delivery. In `docs/operating/configuration.md` the section on failed deliveries says that a sign-in mail waits no longer than its link works, that an expired mail gets no attempt at a late start, that a higher `retry-hours` does not change this and what `expired` in `failure` means. It limits the sentences that only a mail Adunata cannot build fails earlier and that `attempt` is the number of the attempt accordingly. In `docs/operating/backup.md` the sentence on waiting mail says that an expired sign-in mail does not go out after a restore. In `docs/operating/personal-data.md` the row on the content of a mail names the earlier end for a sign-in mail, and the row on the delivery record names the stored expiry. `python3 dev/markdown_links.py` prints nothing.
- [x] 1.7 Update sections 4, 5, 8, 9 and 12 of `docs/arc42/` as `design.md` lists them, write `docs/decisions/0034-mail-can-expire.md` from the draft there with links to the records it names and add the note to the status of ADR 0033. `python3 dev/markdown_links.py` prints nothing.

## 2. Sign-in mail in Access

- [x] 2.1 Let `SignInMail::send` in `server/access/application/src/ports.rs` take the end of the link, pass `ends_at` of the issued link in `request_sign_in_link` and set it as the expiry in `server/access/adapters/src/sign_in_mail.rs`. The mock in `testing.rs` records the time, and a test in `sign_in.rs` proves that it is the end of the stored link.
- [x] 2.2 Add an integration test in `server/src/access.rs` that requests a link and proves that the expiry in the outbox equals the expiry of the stored link. Add an assertion to an existing integration test of an invitation that its mail has no expiry.

## 3. Integration

- [ ] 3.1 Run `factory/checks.sh` in the root of the checkout. It passes.
