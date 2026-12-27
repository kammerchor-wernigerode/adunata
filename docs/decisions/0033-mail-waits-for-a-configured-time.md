# ADR 0033: Mail waits for a configured time

## Context

[ADR 0006](0006-outbox-for-mail.md) ends the retries of a mail after a configurable number of attempts. With its default of 8 a mail fails about 21 minutes after it was queued. Mail servers of ensembles are down for an evening or a night at times, and a failed mail loses its content, see [ADR 0013](0013-mail-loses-its-content-once-its-delivery-ends.md).

An operator thinks of an outage in hours. The number of attempts says how long a mail waits only to someone who adds up the delays.

A longer wait has a cost. A personal link stays in the database while its mail waits. A mail that the mail server refuses for good shows its failure only after the whole wait.

A reply of the mail server does not say which part of the mail it refuses. A 5xx reply can concern the recipient, the sender, the sign-in or a quota of the account.

## Decision

We will end the retries of a mail once a configured number of hours has passed since it was queued, 24 by default. The delays of ADR 0006 stay, and the last attempt happens at the limit.

We will end the retries at once only when Adunata cannot build the mail or its recipient address. Every reply of the mail server keeps the mail waiting.

We considered a higher default for the number of attempts, which keeps the arithmetic with the operator. We considered ending early on a 5xx reply, which would fail every waiting mail at its first attempt while the mail server refuses the sender or the account.

## Status

Accepted. Supersedes the limit by attempts of [ADR 0006](0006-outbox-for-mail.md). For a mail with an expiry, [ADR 0034](0034-mail-can-expire.md) supersedes the statements that the last attempt happens at the limit, that only an attempt ends the wait and that a mail gets one attempt at a late start. It also supersedes the consequence that a sign-in mail can arrive after its link has expired.

## Consequences

A mail survives an outage of an evening and a night with the default settings.

A personal link can stay in the database for the configured hours while the mail server is down, and longer while Adunata does not run, because only an attempt ends the wait.

A mail to a mailbox that the mail server refuses for good waits the whole time before organizers see the warning. The log names the reply code at each attempt.

The time counts while Adunata does not run. A mail that waited longer than the limit at a start gets one attempt.

An older mail can arrive after a newer one about the same gathering, because each mail keeps its own pause and the mail that has been due longest goes first. After a long outage a member may read a reminder first and then the invitation, whose link the reminder replaced.

A sign-in mail can arrive after its link has expired.
