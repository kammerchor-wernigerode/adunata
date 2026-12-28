# ADR 0031: Message carries the name of its recipient and one reference

## Context

[ADR 0013](0013-mail-loses-its-content-once-its-delivery-ends.md) stores the bare address of a recipient and lets Delivery take the display name from the member at the time of sending. It references the member and the invitation of a mail with nullable columns.

Both tie the outbox to tables of Roster and of Participation. In the target architecture Delivery is a context of its own, which knows no sender and reads no table of another context, as [ownership of tables](../arc42/08-cross-cutting-concepts.md#ownership-of-tables) says.

A mail that waits while the mail server is down must still go to an address that an organizer corrected in the meantime.

## Decision

We will store the address and the name of the recipient in the message. An event of Roster corrects both while the message waits.

We will give a message one reference that its sender chooses and Delivery does not read, in place of a column per kind of sender.

We keep the column for the recipient member and its foreign key without a cascade.

We will clear the name with the rest of the content in the statement that ends the delivery.

We considered a port through which Delivery asks Roster for the address at the time of sending. Every delivery would then depend on a second context. We also considered a key that Delivery returns when a message is queued. Every sender would then keep a table of these keys.

## Status

Accepted. It supersedes three sentences of [ADR 0013](0013-mail-loses-its-content-once-its-delivery-ends.md), the one about the display name, the one about the nullable columns for member and invitation and the one about deleting the mail of a member through the foreign key. The rest of ADR 0013 holds. [ADR 0038](0038-share-lock-on-members-before-mail-is-queued.md) supersedes the consequence that a mail queued while the address of its member changes keeps the old address.

## Consequences

Delivery reads no table of another context.

The name of a recipient exists a second time while a mail waits. It is gone once the delivery ends.

A sender that deletes its data removes its messages by a call, because no foreign key does it.

A mail that is being queued in the same moment in which the address of its member changes keeps the old address.
