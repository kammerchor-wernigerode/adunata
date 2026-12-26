# Design

## Context

See [proposal.md](proposal.md) for the motivation. All code is in `server/src/database.rs`.

- `refuse_newer_schema` wraps every error of `applied_version` in `StartupError::Unreachable`. `migrate_as_one` calls it for `serve` and `connect_to_current_schema` calls it for `grant-organizer` and `config`.
- `applied_migrations` reads the same table right after it and wraps its errors in `StartupError::SchemaCheck`, whose status comes from `migration_exit_status`.
- `migrate_as_one` wraps an error of `lock_migrations` in `StartupError::Migration`. Its status also comes from `migration_exit_status`.
- `MigrateError::Execute` puts `while executing migrations: ` before its cause. The `Display` of `SchemaCheck` leaves this prefix out.

## Goals / Non-Goals

**Goals:**

- Both messages name the real cause, for `serve` and for the commands that only check the schema.

**Non-Goals:**

- Errors while the pool connects, such as a wrong password, keep the message `the database is unreachable: …`.
- The other queries of the check keep reporting a lost connection as a failed check, with status 75.
- Adunata still sets no limit for the wait for the lock.

## Decisions

### Only a failed connection is unreachable

`refuse_newer_schema` keeps `StartupError::Unreachable` for the causes `Cause::Io` and `Cause::Pool` and turns every other error into `StartupError::SchemaCheck`. A small function from `sqlx::Error` to `StartupError` holds this rule, so that a unit test can reach the causes that a database cannot produce on demand. The enum `Cause` already sorts the errors this way.

Alternative: test only for `as_database_error()`. It would call a database unreachable whose answer Adunata cannot decode, for example a column `version` of another type. The status is 1 either way.

If PostgreSQL ends the session with an error of its own, such as `57P01` at a shutdown, it did answer. The message then names a failed check with that error and the status is 75, as for the other queries. This is intended, because the issue asks that no error that the database returns to this query reads as an unreachable database, and the error itself names the shutdown. An error that is neither an answer of the database nor one of the two causes, such as a violation of the protocol, also reads as a failed check and gives 1.

### An error of the query gets the statuses of the schema check

The issue leaves the status open. `SchemaCheck` gives 75 for a temporary error, 65 for one that violates the data or the schema and 1 otherwise. A missing privilege keeps 1. A missing column `version` changes from 1 to 65, as a missing column `checksum` already does. A restart cures neither, and 65 keeps systemd from trying.

Alternative: keep status 1 for every error of this query. Two queries of the same table would then give the same broken table two statuses.

### The lock gets a variant of its own

A new variant `StartupError::MigrationLock(MigrateError)` displays `the lock for migrations could not be taken and no migration ran: {cause}`. It leaves out the prefix of `MigrateError::Execute` the way `SchemaCheck` does, through one shared helper. Its status comes from `migration_exit_status`, so every status stays as it is. An error of the queries that try the lock before the wait counts as an error of the lock too, because no migration ran there either. A lock timeout (`55P03`) gives 1, and a lost connection or a `statement_timeout` (`57014`) gives 75.

Alternative: report it as `SchemaCheck`. The check has not begun at that point, and the message would not tell the operator to look at another instance.

### Tests provoke the errors through connection options

Both errors are reproducible in PostgreSQL 17 without a role or a setting that outlives the test. The test user needs only the right to create databases, as `CONTRIBUTING.md` says. The test revokes the rights on the table from this user, who owns it. A superuser bypasses privileges, so for one the option `role=pg_monitor` gives the session a predefined role without rights on the table. Any other user may not take that role and keeps its own. The option `lock_timeout` limits only the session under test, while another connection holds the lock until the test ends. The outcome does not depend on how long the limit is. No other way leads to `55P03` here, because sqlx waits with `pg_advisory_lock`, and only `lock_timeout` ends that wait with this error.

### Documentation

- Affected section of arc42: [Persistence and migrations](../../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) in section 8. It gains the distinction between a failed connection, a failed check and a lock that was not taken.
- No decision needs a record, because this section holds the subject of all of them and none changes an existing record.
- `docs/operating/installation.md` stays as it is. Its table of statuses already covers a missing privilege with 1 and data that does not fit with 65. Its section on updates already says that `lock_timeout` ends the wait and names neither message.

## Risks / Trade-offs

- [An operator's script matches the old text or expects status 1 for a table without the column `version`] → Accepted. Such a table is broken by hand, and the new status matches the documented meaning of 65.
