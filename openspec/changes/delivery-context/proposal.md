# Proposal

## Why

Delivery is the supplier of Participation and Access on the context map, and its code is still the module `mail.rs` of the binary. It reads the table of Roster when it sends, and its table names invitations and projects, which belong to Participation. Moving Delivery before Participation lets Participation move once, against the interface that stays.

## What Changes

- Delivery gets the crates `delivery-domain`, `delivery-application` and `delivery-adapters` in `server/delivery/` and the schema `delivery` with the table `messages`.
- A message is finished when a sender queues it. It carries the address and the name of its recipient, so Delivery reads no table of Roster.
- Roster raises a new domain event when the name or the address of a member changes. Delivery receives it and corrects the messages of that member that still wait. A waiting mail therefore still goes to the new address, as it does today.
- A message carries one reference that its sender chooses and Delivery never reads. It replaces the columns for the invitation and the project. A sender withdraws, releases or removes its messages by reference.
- The foreign keys from the outbox to invitations and to projects go. The old code of Participation removes its mails through a use case of Delivery wherever a cascade removed them until now.
- The frame of a mail and the building blocks of its content, such as heading, button and muted text, belong to the domain of Delivery, because their colours and classes form one layout. A sender writes its content with them.
- The rule for the next attempt and for the final failure moves from SQL into the domain of Delivery.
- The adapter for the mail with the sign-in link moves from the binary into `access-adapters` and calls the use case of Delivery.
- A view `mail_outbox` in the old schema shows the messages under the old column names for the joins of the old code of Participation and for its tests, until Participation moves.
- The architecture documentation records the cut, closes the open points of Delivery and sets its state to done.

No answer of the API and no mail changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail-delivery`: a new requirement states that a mail that waits follows a change of the name or address of its member. The code does this today. The scenario "Change the mail address" of `member-roster` says only that future mail goes to the new address, and no requirement names a mail that already waits. This change replaces the mechanism behind it.

## Impact

- New crates under `server/delivery/`, a new migration, `server/Cargo.toml`, `.idea/adunata.iml`.
- `server/src/mail.rs` goes. `server/src/delivery.rs` holds the wiring, the timer of the delivery and the transitional bridge for the old code. `access.rs`, `roster.rs`, `planning.rs`, `api.rs`, `main.rs`, `invitations.rs`, `project_links.rs`, `line_ups.rs`, `joins.rs`, `responses.rs` and `gatherings.rs` change where they queue, withdraw or build a mail.
- `roster-domain` and `roster-application` get the new event. `access-adapters` gets the adapter for the sign-in mail and depends on `delivery-application`.
- `dev/structure.py` learns that a notified context implements the port of the context that raises the event, and that the view `mail_outbox` belongs to Delivery.
- `docs/arc42/` sections 5, 8, 9, 10, 11 and 12 and a new record that supersedes two sentences of ADR 0013.
- The capability `gatherings` names the columns `invitation_id` and `project_id` of the outbox in five scenarios. They hold through the view. The change that moves Participation rewords them.
- `client/e2e/project.e2e.ts` writes its failed mail into the new table.
- Three more crates lengthen the build. The pull request reports the duration of the checks, as the scenario "Duration of the build" asks.
