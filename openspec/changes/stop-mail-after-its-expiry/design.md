# Design

## Context

See `proposal.md` for the motivation. These facts of the code shape the approach.

- `deliver_next_message` in `server/delivery/application/src/deliver.rs` reads the time of the database, loads the next due message under a lock, sends it and stores the result in one transaction. It is the only place that calls the mailer.
- The message ends its wait in `attempt_failed` in `server/delivery/domain/src/message.rs`. That function runs only after an attempt, so today only an attempt ends a wait.
- `store` in `server/delivery/adapters/src/message_store.rs` clears recipient and content of every message that no longer waits. The binary logs `mail failed for good` from the `Attempt` that the use case returns.
- `SignInLink::issued` already computes the end of the link, and `request_sign_in_link` hands only the person and the secret to the port `SignInMail`.
- Access takes the time from the host of Adunata, and Delivery takes it from the database.

The change builds on `retry-mail-for-hours`, which is merged and not archived. Its delta for "Retry of failed deliveries" is newer than `openspec/specs/mail-delivery/spec.md`, and the delta of this change starts from it. Archive `retry-mail-for-hours` first.

## Goals / Non-Goals

**Goals:**

- Delivery stays free of any knowledge about sign-in links. It knows only a time.
- An expired mail takes the same way out of the outbox as every failed mail.

**Non-Goals:**

- Withdrawing a waiting mail that a newer one replaces, which is issue #590.
- A page that shows whether a sign-in mail waits or failed.
- An expiry for any mail other than the sign-in mail.
- A setting for the expiry.

## Decisions

### The message holds its expiry

`NewMessage` and `Message` get the field `expires_at`, an optional time. `queue_message_in` passes it to the port `MessageRepository::insert`, and the outbox stores it in the new nullable column `expires_at` of `delivery.messages`. Only the insert writes it. The column keeps its value after the delivery ends, as the other times of a delivery record do.

Rejected in the issue: a withdrawal by the hourly run of Access. A mail with an expired link could still go out for up to an hour, and the mail would need a reference that no page uses. Rejected: a duration in place of a time. Access would have to subtract the time since it issued the link, and the column would need the time of queueing to mean anything.

Record: needed, because the decision changes what [ADR 0033](../../../docs/decisions/0033-mail-waits-for-a-configured-time.md) says about the end of the wait. The draft is below.

### Delivery checks the expiry before each attempt

The message gets a function that marks it as failed when it waits and the given time is at or after its expiry. It leaves the count of attempts alone and says whether it did so. `deliver_next_message` calls it after loading the message, with a time that it reads after the load. Otherwise a slow load could cross the expiry, and an attempt would start after it. The clock of Delivery therefore reads `clock_timestamp()`, because `now()` returns the start of the transaction however late it is called. For an expired message it skips the mailer and returns an `Attempt` whose outcome is a `DeliveryFailure` of the kind `expired`. Storing, committing and logging then follow the existing path. The end of a sign-in link is exclusive in the same way, because `redeem` refuses a link at its end.

`attempt_failed` plans the next look at the message no later than its expiry. The check then finds the mail expired, so the outbox drops the link when the background task reaches the mail and not up to one hour later. The task handles one mail at a time and takes the mail that has been due longest first, so older due mail can delay this. The end of the hours in `mail.retry-hours` stays an attempt. If both fall on the same moment, the expiry wins.

Rejected: a condition in the query for due messages. It would hide expired messages from the task and need a second job that fails them. Rejected: failing the mail already at the attempt after which no other fits before the expiry. The log would then name a connection error where the expiry ended the wait, and the issue asks for a kind of its own.

Record: not needed as a record of its own. The [mail concept](../../../docs/arc42/08-cross-cutting-concepts.md) documents it.

### The log uses the existing entry with the kind `expired`

`deliver_due` in `server/src/delivery.rs` needs no change. It writes `mail failed for good` with `outbox_id`, `attempt` and `failure`. For an expired mail `attempt` holds the number of attempts whose result the outbox stored, which is 0 when there is none. An attempt whose result it could not store is not counted, as for every other mail. The kind is `expired` and not a word about links, because Delivery knows none. If the outbox cannot store the failure, the entry is `mail delivery failed` with the kind `expired`, the mail keeps waiting and the next pass checks it again without sending it.

Record: not needed. The mail concept and the [configuration reference](../../../docs/operating/configuration.md#failed-deliveries) hold it.

### Access hands over the end of the link

The port `SignInMail::send` takes the end of the link as a `SystemTime`. `request_sign_in_link` keeps the issued link and passes its `ends_at`, so the life of a link stays defined once in the domain of Access. The adapter `SignInMails` converts the time for Delivery. The link that local mode writes at start-up has no mail and does not change.

Record: not needed. It is a parameter of an existing port.

### The migration keeps older releases running

Migration `0028` adds the nullable column without a default. An older release ignores it and inserts mail without an expiry, which the newer release accepts. The oldest schema version stays 27, so the test `each_new_migration_decides_which_releases_still_run` expects the pair 28 and 27. If another migration takes the number first, use the next free one.

A sign-in mail that waits during the update has no expiry and follows the old rule. Filling the column would need Delivery to recognise a sign-in mail, which it cannot. `configuration.md` and `backup.md` name this exception, because a backup of an older release can bring such a mail back.

Record: not needed. [CONTRIBUTING.md](../../../CONTRIBUTING.md#migrations) holds the rules for migrations.

### Affected arc42 sections

|Section|Change|
|-|-|
|[Solution strategy](../../../docs/arc42/04-solution-strategy.md)|The row "Mail" says that a mail can expire earlier and links the new record.|
|[Building block view](../../../docs/arc42/05-building-block-view.md)|The sentence about the aggregate of Delivery names the expiry among the rules of the message.|
|[Cross-cutting concepts](../../../docs/arc42/08-cross-cutting-concepts.md), mail|The paragraph about the wait names the expiry, who sets it and that only Delivery can enforce it. The paragraph about the log says that an expired mail has a kind of its own.|
|[Architecture decisions](../../../docs/arc42/09-architecture-decisions.md)|The table gets a row for the new record, and the row of ADR 0033 reads "Accepted, partly superseded".|
|[Glossary](../../../docs/arc42/12-glossary.md)|The entry "Message" says that a message can carry an expiry.|

### Draft of the decision record

File `docs/decisions/0034-mail-can-expire.md`. ADR 0033 stays accepted for the configured time and gets a note in its status that links this record. If another record takes the number first, use the next free one.

> # ADR 0034: Mail can expire
>
> ## Context
>
> ADR 0033 lets every mail wait for the same configured time, 24 hours by default. An invitation, a reminder and a cancellation stay useful after hours. A sign-in link works for one hour, so its mail can arrive when the link no longer works, once for each request made during an outage.
>
> Delivery makes every attempt and knows no sending context. Only the sender knows how long its mail is useful.
>
> ## Decision
>
> We will let a mail carry an expiry, which its sender sets when it queues the mail. From that time on Delivery makes no attempt and marks the mail as failed. The earlier of the expiry and the configured time ends the wait.
>
> Access sets the expiry of a sign-in mail to the end of its link. No other mail has one.
>
> We considered that Access withdraws the mail in its hourly run. A mail with an expired link could then still go out for up to an hour, and the mail would need a reference that no page uses.
>
> ## Status
>
> Accepted. Supersedes three statements of ADR 0033 for a mail with an expiry, that its last attempt happens at the end of the configured time, that only an attempt ends its wait and that it gets one attempt at a late start. It also supersedes the consequence that a sign-in mail can arrive after its link has expired.
>
> ## Consequences
>
> After an outage an organizer receives no sign-in mail whose link expired before the attempt, and has to request a new link.
>
> The mail with its link leaves the database when Delivery next reaches it after the expiry. That is usually at the expiry itself. It is later when older mail is due first or when Adunata does not run then.
>
> The next look at a mail after a failed attempt is no later than its expiry, and at the expiry there is no attempt. A mail server that works again in the last part of the hour can therefore come too late for a sign-in mail whose link still works.
>
> No page shows that a sign-in mail failed. The log names it.
>
> The expiry comes from the clock of Adunata and the check uses the clock of the database. If the two differ, a mail expires earlier or later than its link by the difference.
>
> An attempt that starts shortly before the expiry can deliver the mail after it.

## Risks / Trade-offs

- The clocks of Adunata and of the database can differ on separate hosts. → Accepted. The difference is small on hosts with synchronised clocks, and the sign-in itself still refuses an expired link. A database clock an hour or more ahead expires every sign-in mail before its first attempt, so `configuration.md` names this cause of `expired`.
- The last part of the hour has no attempt, because the next one would come after the expiry. With attempts that fail at once, the last one happens about 43 minutes after the request. → Accepted. The organizer requests a new link, and `configuration.md` says so. A further attempt shortly before the expiry would need a rule of its own for the plan of attempts.
- A link can stop working before it expires, when its organizer loses the role or is deactivated. Its mail still waits until the expiry. → Accepted for this change, because the mail did so before. The expiry follows only the time of the link.
- An attempt that starts shortly before the expiry, or a mail server that queues the mail itself, can deliver the mail after the link expired. → Accepted. Adunata has no influence once the attempt runs, and the page of the link offers a new one.
- Each request during a long outage leaves an entry at the level `error`. → Wanted, because each is a mail whose acceptance the outbox does not hold. The mail server may still have accepted it, after an attempt that timed out or when Adunata stopped or lost the database before it stored the result. `configuration.md` says so. The limit of links per address bounds the number.

## Migration Plan

The migration runs at the start of the new release. An operator has nothing to do. After a return to an older release, sign-in mails wait for the configured hours again, also those that carry an expiry, because that release does not read the column. `configuration.md` and `personal-data.md` say so.
