# Proposal

## Why

A sign-in link works for one hour, but its mail waits up to 24 hours for the mail server with the default settings. After an outage an organizer receives one sign-in mail for each request made during the outage, and none of the links works. Issue #587 holds the findings and the decisions.

## What Changes

- A mail can carry an expiry, a time from which on Adunata no longer sends it. The action sets it when it queues the mail, and the outbox stores it.
- The sign-in mail expires when its link does. Every other mail has no expiry and behaves as before.
- From its expiry on, Adunata makes no attempt for a mail, marks it as failed and deletes its recipient and content. This also holds when the expiry passed while Adunata did not run.
- The earlier of the expiry and the end of the hours in `mail.retry-hours` ends the wait.
- The log names such a mail with `mail failed for good` and the kind of failure `expired`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail-delivery`: A mail can expire. The requirement on retries names the expiry as an earlier end of the wait, and new requirements describe the expiry and its log entry.
- `organizer-access`: The sign-in mail expires with its link. The requirement on the sign-in counts the hour of the link from the request, as the code does, and no longer from the sending of the mail.

## Impact

- Delivery: `message.rs` in `server/delivery/domain/src/`, `deliver.rs`, `messages.rs`, `ports.rs` and `testing.rs` in `server/delivery/application/src/` and `server/delivery/adapters/src/message_store.rs`.
- Access: `sign_in.rs`, `ports.rs` and `testing.rs` in `server/access/application/src/` and `server/access/adapters/src/sign_in_mail.rs`.
- Every place that builds a `NewMessage` names that the mail has no expiry, which concerns `server/participation/adapters/src/letters.rs` and tests in `server/src/`.
- Database: one migration adds a nullable column to `delivery.messages`. Older releases still run on the new schema.
- Documentation: `configuration.md`, `backup.md` and `personal-data.md` in `docs/operating/`, sections 4, 5, 8, 9 and 12 of `docs/arc42/`, a new decision record and a note in ADR 0033.
- No new setting, no new dependency and no change of the API or the client.
