# ADR 0034: Mail can expire

## Context

[ADR 0033](0033-mail-waits-for-a-configured-time.md) lets every mail wait for the same configured time, 24 hours by default. An invitation, a reminder and a cancellation stay useful after hours. A sign-in link works for one hour, so its mail can arrive when the link no longer works, once for each request made during an outage.

Delivery makes every attempt and knows no sending context. Only the sender knows how long its mail is useful.

## Decision

We will let a mail carry an expiry, which its sender sets when it queues the mail. From that time on Delivery makes no attempt and marks the mail as failed. The earlier of the expiry and the configured time ends the wait.

Access sets the expiry of a sign-in mail to the end of its link. No other mail has one.

We considered that Access withdraws the mail in its hourly run. A mail with an expired link could then still go out for up to an hour, and the mail would need a reference that no page uses.

## Status

Accepted. Supersedes three statements of [ADR 0033](0033-mail-waits-for-a-configured-time.md) for a mail with an expiry, that its last attempt happens at the end of the configured time, that only an attempt ends its wait and that it gets one attempt at a late start. It also supersedes the consequence that a sign-in mail can arrive after its link has expired.

## Consequences

After an outage an organizer receives no sign-in mail whose link expired before the attempt, and has to request a new link.

The mail with its link leaves the database when Delivery next reaches it after the expiry. That is usually at the expiry itself. It is later when older mail is due first or when Adunata does not run then.

The next look at a mail after a failed attempt is no later than its expiry, and at the expiry there is no attempt. A mail server that works again in the last part of the hour can therefore come too late for a sign-in mail whose link still works.

No page shows that a sign-in mail failed. The log names it.

The expiry comes from the clock of Adunata and the check uses the clock of the database. If the two differ, a mail expires earlier or later than its link by the difference.

An attempt that starts shortly before the expiry can deliver the mail after it.
