# ADR 0038: Share lock on members before mail is queued

## Context

[ADR 0031](0031-message-carries-name-of-recipient-and-one-reference.md) stores the address and the name of the recipient in the message, and an event of Roster corrects both while the message waits. It accepts that a mail keeps the old address when it is queued in the same moment in which the address changes. Neither transaction sees the other one until it commits, so the correction misses the new message.

A personal link can then reach a mailbox that the organizer just replaced.

## Decision

We will lock the members that a mail about a gathering or a project addresses with a share lock, before any other lock of the action, and read their address in the same step. A change of the address then waits for the action and corrects its mail.

The concept for [concurrency](../arc42/08-cross-cutting-concepts.md#concurrency) holds the place of this lock in the order of locks and the alternatives that were rejected.

## Status

Accepted. It supersedes the consequence of [ADR 0031](0031-message-carries-name-of-recipient-and-one-reference.md) that a mail queued while the address of its member changes keeps the old address. The rest of ADR 0031 holds.

## Consequences

A mail about a gathering or a project that waits in the outbox carries the current address and name of its recipient, also when both were saved while the mail was queued.

A save of a member waits for every running action that mails this member. Such an action can itself wait for a delivery in flight. The same holds for a save of a section that adds or removes this member and for the deletion of the section of this member.

A member who is added while a notification or a reminder waits gets no mail from it. The organizer can send again.

A deletion of a gathering locks the members a cancellation would reach, also when it sends no mail. A save of one of them then waits for the deletion.

A cancellation or a deletion of a gathering locks its recipients again when a further one arrives while it waits.

A mail whose delivery has started before the change is saved can still go to the old address.

The sign-in mail does not take part in this decision, because Access queues it.
