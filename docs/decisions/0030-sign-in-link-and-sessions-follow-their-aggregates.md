# ADR 0030: Sign-in link and sessions follow their aggregates

## Context

[ADR 0010](0010-sign-in-by-mail-link.md) says that the request of the button redeems a sign-in link in one `UPDATE` statement. It also says that revoking the role ends a session at its next request without extra bookkeeping. Both sentences describe code in which rules and SQL share one module.

In the target architecture a rule lives in the domain, and a repository loads an aggregate for a change and locks it, as the concept for [concurrency](../arc42/08-cross-cutting-concepts.md#concurrency) says. One conditional statement keeps the rule that a link works once in SQL, where only a test with PostgreSQL reaches it.

A session that only the check of each request keeps harmless stays in the database when its member loses the role. It works again when the role returns within 14 days, although the organizer who revoked the role expects that it ended.

## Decision

We will redeem a sign-in link by loading it with a lock, letting the aggregate decide whether it works and storing it as used.

We will delete the unused sign-in links and the sessions of a member in the transaction in which the member loses the role, by a revocation or by a deactivation. The links go first. A sign-in that holds a link then ends before the sessions go, so its session goes too.

The check of a session still reads the role and the active state on every request.

We considered keeping the statement of ADR 0010 with a second copy of the rule in the domain, and an instant in the role that marks older sessions as ended.

## Status

Accepted. It supersedes two sentences of [ADR 0010](0010-sign-in-by-mail-link.md), the one about the single `UPDATE` statement and the one about ending a session without extra bookkeeping.

## Consequences

The rule that a link works once is tested without PostgreSQL.

Two clicks on one link wait for each other instead of racing in one statement. The second one finds a used link.

A role that returns starts without a session, so the organizer signs in again.

A loss of the role costs two more statements.
