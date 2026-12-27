# Design

## Context

See `proposal.md` for the motivation. Four facts of the code shape the approach.

- The message of the outbox decides in `attempt_failed` whether an attempt was the last one. It compares its count of attempts with a maximum that the binary passes in. It already holds `queued_at`, and the use case already reads the time of the database.
- The mailer turns an error into a `DeliveryFailure` that holds only a text for the log. The use case sees `Err` and nothing of its kind.
- The error of `lettre` returns the reply code of the mail server through `status()`. It does not say which command the mail server refused. A 5xx reply to the greeting, to the sign-in, to the sender or to the recipient looks the same.
- The binary logs every failed attempt in `deliver_due` from the `Attempt` that the use case returns, before it reads whether the outbox stored the attempt. The `Attempt` does not say whether the message still waits.

## Goals / Non-Goals

**Goals:**

- The message decides the end of its wait from a duration and from whether Adunata could build the mail.
- No type of `lettre` reaches the application or the domain.
- The outbox keeps its columns, so the change needs no migration.

**Non-Goals:**

- An early end for a reply of the mail server.
- A limit of its own for one kind of mail, such as the sign-in mail. Issue #587 covers it.
- A notice for a mail that still waits.
- A change of the delays between attempts.
- A warning at start-up about the removed setting.
- A limit that leaves out the time in which Adunata did not run.

## Decisions

### The message ends its wait by time

`attempt_failed` takes the duration a mail may wait in place of the maximum of attempts. The message fails when the time since `queued_at` has reached that duration. Otherwise the next attempt follows after the usual delay, but no later than `queued_at` plus the duration. The mail then fails at the limit and not up to one hour after it, so the configuration reference can name one number. The count of attempts stays a record.

The time counts from `queued_at` on the clock of the database, also while Adunata is down. A mail that waited longer than the limit when Adunata starts, for example after a restore of an old backup, gets one attempt. A limit that counts only the time Adunata ran would need a new column. The guides to configuration and to backup name the rule.

Rejected: a higher default of `mail.max-attempts`. An operator would still compute the hours from the delays. Rejected: both limits side by side. Two settings for one question need a rule for which one wins.

Record: needed, because the decision changes what [ADR 0006](../../../../docs/decisions/0006-outbox-for-mail.md) says about the end of the retries. The draft is below.

### Only a mail that Adunata cannot build ends early

`DeliveryFailure` becomes a struct with the text for the log and a flag that says that no later attempt can succeed. The mailer sets the flag for `invalid recipient` and for `invalid message`, the two failures that arise before it contacts the mail server. The use case passes the flag to `attempt_failed`, which then fails the message at once.

Every reply of the mail server keeps the mail waiting, a 5xx reply too. Adunata cannot tell a refused recipient from a refused sender, a denied relay or a quota, because `lettre` names no command. One such reply for the whole server would fail every due mail at its first attempt and delete its content. Mail servers of ensembles are often shared hosting accounts, which accept a foreign recipient and bounce later, so an early end would rarely show a mistyped address anyway.

Rejected: an early end for every 5xx reply other than those of the sign-in. It loses a whole batch when the mail server refuses the sender. Rejected: an early end for an enhanced status code of the class 5.1. It reads the reply text and does nothing for a mail server without enhanced codes.

Record: not needed as a record of its own. The [mail concept](../../../../docs/arc42/08-cross-cutting-concepts.md) of the cross-cutting concepts documents how a failed delivery is treated, and the new record names the early end as part of the limit.

### The log names the reply code and the last attempt

The kind of a refusal holds the reply code, as in `permanent rejection 550` and `temporary rejection 451`. An operator can then tell a wrong password from a refused sender while the mail waits. The [logging concept](../../../../docs/arc42/08-cross-cutting-concepts.md#logging) keeps the text of a reply out of the log, because it often repeats the recipient. The three digits hold no personal data.

`Attempt` gets a field that says whether the message failed for good. It is true only when the message failed and the outbox stored it. `deliver_due` writes `mail failed for good` at the level `error` for such an attempt and `mail delivery failed` at the level `warn` for every other failed one, with the same fields. An attempt that could not be stored leaves the mail waiting, so it never writes the entry of the last attempt.

Record: not needed. The logging concept and the mail concept hold it.

### The setting is replaced without a transition

`mail.retry-hours` takes the place of `mail.max-attempts` in the configuration, the list of shown settings, the NixOS module, the settings page and both catalogs. The configuration treats the old names as it treats every unknown name today. A file that still holds `max-attempts` stops the start with the message for an unknown key. The variable `ADNT_MAIL_MAX_ATTEMPTS` is ignored without a message. The NixOS option `mail.maxAttempts` fails at evaluation. Adunata gives no guarantee of compatibility before its first stable release, so the change adds no alias and no special case.

The upper limit of 168 hours is one week. A longer wait keeps personal links in the database for longer than an outage plausibly lasts.

Record: not needed. The setting is a value in the [configuration reference](../../../../docs/operating/configuration.md).

### Affected arc42 sections

|Section|Change|
|-|-|
|[Solution strategy](../../../../docs/arc42/04-solution-strategy.md)|The row "Mail" says that the task retries for a configured time and links the new record next to ADR 0006.|
|[Cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md), mail|The paragraph about a failed delivery names the limit by time, the early end for a mail that Adunata cannot build, the reply code in the kind of failure and the two log entries.|
|[Architecture decisions](../../../../docs/arc42/09-architecture-decisions.md)|The table gets a row for the new record, and the row of ADR 0006 reads "Accepted, partly superseded".|
|[Quality requirements](../../../../docs/arc42/10-quality-requirements.md)|The scenario "Mail server outage" speaks of an outage of hours and names the test that proves the wait.|

The building block view and the glossary stay as they are. Both speak of the last attempt and of a mail that failed for good without naming a number.

### Draft of the decision record

File `docs/decisions/0033-mail-waits-for-a-configured-time.md`. It changes the limit of [ADR 0006](../../../../docs/decisions/0006-outbox-for-mail.md), which stays accepted for the outbox itself and gets a note in its status that links this record.

> # ADR 0033: Mail waits for a configured time
>
> ## Context
>
> ADR 0006 ends the retries of a mail after a configurable number of attempts. With its default of 8 a mail fails about 21 minutes after it was queued. Mail servers of ensembles are down for an evening or a night at times, and a failed mail loses its content, see ADR 0013.
>
> An operator thinks of an outage in hours. The number of attempts says how long a mail waits only to someone who adds up the delays.
>
> A longer wait has a cost. A personal link stays in the database while its mail waits. A mail that the mail server refuses for good shows its failure only after the whole wait.
>
> A reply of the mail server does not say which part of the mail it refuses. A 5xx reply can concern the recipient, the sender, the sign-in or a quota of the account.
>
> ## Decision
>
> We will end the retries of a mail once a configured number of hours has passed since it was queued, 24 by default. The delays of ADR 0006 stay, and the last attempt happens at the limit.
>
> We will end the retries at once only when Adunata cannot build the mail or its recipient address. Every reply of the mail server keeps the mail waiting.
>
> We considered a higher default for the number of attempts, which keeps the arithmetic with the operator. We considered ending early on a 5xx reply, which would fail every waiting mail at its first attempt while the mail server refuses the sender or the account.
>
> ## Status
>
> Accepted. Replaces the limit by attempts of ADR 0006.
>
> ## Consequences
>
> A mail survives an outage of an evening and a night with the default settings.
>
> A personal link can stay in the database for the configured hours while the mail server is down, and longer while Adunata does not run, because only an attempt ends the wait.
>
> A mail to a mailbox that the mail server refuses for good waits the whole time before organizers see the warning. The log names the reply code at each attempt.
>
> The time counts while Adunata does not run. A mail that waited longer than the limit at a start gets one attempt.
>
> An older mail can arrive after a newer one about the same gathering, because each mail keeps its own pause and the mail that has been due longest goes first. After a long outage a member may read a reminder first and then the invitation, whose link the reminder replaced.
>
> A sign-in mail can arrive after its link has expired.

## Risks / Trade-offs

- An organizer who mistyped an address on a mail server that refuses it sees the warning only after the wait, 24 hours by default. → Accepted in favour of never losing a batch. The log names the reply code from the first attempt. A notice for a waiting mail is a later change.
- A wrong password at the mail server repeats as a warning every hour for the whole wait. → The kind `permanent rejection 535` names the cause, and the configuration reference explains it.
- A restore of a backup older than the limit gives each waiting mail one attempt. → The guide to backup says so.
- A reminder, a resent invitation or a cancellation does not withdraw the older mail that still waits, so the older one can arrive last, with a link that no longer works. The order could already change before, within minutes. → Not solved here. A withdrawal needs requirements of its own for invitations and projects.
- A sign-in mail can arrive hours late with an expired link. → Issue #587.
- An operator who set `max-attempts` in a configuration file gets an instance that does not start after the update, and one who set `ADNT_MAIL_MAX_ATTEMPTS` gets the default of 24 hours without a message. → The message for the file names the key. The guide to installation already asks operators to compare their settings with the configuration reference at an update.

## Migration Plan

An operator removes `max-attempts`, `ADNT_MAIL_MAX_ATTEMPTS` or `mail.maxAttempts` and sets the new setting only where the default of 24 hours does not fit. Mail that waits in the outbox at the update follows the new limit from its time of queueing.

A return to the previous version needs `retry-hours` removed from the configuration file and no change of data. The previous version fails a mail that already has 8 or more attempts at its next failed attempt.
