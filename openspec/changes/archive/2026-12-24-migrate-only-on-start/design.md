# Design

## Context

See [proposal.md](proposal.md) for the motivation. `database::connect` in `server/src/database.rs` opens the pool, refuses a database that is ahead and runs `MIGRATOR`. The function `connect` in `server/src/main.rs` wraps it, logs a `StartupError` and exits with its status. `serve` and `grant_organizer` both call that wrapper. The tests of the server also build their databases with `database::connect`.

`MIGRATOR.run` does more than migrate. It also refuses a history that does not belong to the build, such as an applied migration with other content. `grant-organizer` gets that check from it today and must keep it.

## Goals / Non-Goals

**Goals:**

- A command that only uses the database issues no statement that changes the schema, not even one that creates the table of the migrations.
- The name of the function that opens the database says whether it migrates, so the next command picks the right one.

**Non-Goals:**

- Detecting a server that runs at the same time or locking it out.
- A command that only migrates or an option that lets `grant-organizer` migrate.
- Changing `serve`, `healthcheck` or `openapi`.

## Decisions

### Two ways to open the database

`server/src/database.rs` offers `connect_and_migrate`, which is today's `connect` under a new name, and `connect_to_current_schema`, which only checks. Both share the code that opens the pool and the check for a database that is ahead, so message and status of that case stay equal. `serve` and the tests use the first and `grant-organizer` uses the second.

A flag on `connect` was the alternative. A call with `true` or `false` does not say what it does. A check inside `grant-organizer` alone would leave the next command with the same mistake.

This needs no record, because the section on persistence and migrations in `docs/arc42/08-cross-cutting-concepts.md` holds the subject.

### The check compares the whole history and only reads

The check first refuses a database that is ahead, as `serve` does. It treats a missing table `_sqlx_migrations` as version 0, with nothing applied. Otherwise it reads the applied migrations and compares them with `MIGRATOR`. The trait `sqlx::migrate::Migrate` offers `dirty_version` and `list_applied_migrations` for that. Both only read.

|History|Error|
|-|-|
|A migration failed halfway|`StartupError::Migration` with `MigrateError::Dirty`|
|An applied migration is unknown to the build|`StartupError::Migration` with `MigrateError::VersionMissing`|
|An applied migration has another checksum|`StartupError::Migration` with `MigrateError::VersionMismatch`|
|A migration of the build is not applied|New `StartupError::SchemaTooOld { database, required }`|

The rows apply in this order, because starting the server does not cure the first three. All four exit with 65. `database` is the newest version up to which every migration of the build is applied, and 0 when there is none. It therefore stays below `required` even when a migration in the middle is missing.

Comparing only the newest version was the alternative. It would let `grant-organizer` work on a database whose applied migrations have other content, which it refuses today.

This needs no record, because the same section of `docs/arc42/08-cross-cutting-concepts.md` holds the subject.

### Status 65 for a database behind the release

[ADR 0019](../../../../docs/decisions/0019-exit-statuses-from-sysexits-for-a-failed-start.md) defines 65 as data in the database that does not fit the build, which is exactly this case. Status 75 would tell a supervisor that waiting helps, but only starting the server does. The meaning of the status stays, so the change alters no record and needs none.

The message reads: "the database schema has version {database}, but this release needs version {required}. Start the server of this release first, which migrates the database, and then run this command again."

### No installation loses its first schema

The NixOS module, the example unit and the image call `serve`, and `serve` creates the first organizer from the bootstrap settings. Nothing calls `grant-organizer` before the first start, so an empty database counts as behind and gets no exception. This needs no record, because it follows from the first decision.

### `grant_organizer` returns its exit status

`grant_organizer` in `server/src/main.rs` ends the process itself today, so no test can call it on a refused database. It returns `Result<(), i32>` instead, takes the database options, the applicant and the participation settings and leaves the exit to `main`. The integration tests in `server/src/main.rs` then check the status and the unchanged database through the function that the command runs. The startup tests in `server/tests/startup.rs` stay without a database. This is no architecture and needs no record.

### Architecture documentation

Only section 8 changes. [Persistence and migrations](../../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) says that only the start migrates, that every other command that uses the database checks the schema and changes nothing when it does not match, and why: a command must not change the schema under a running older release.

## Risks / Trade-offs

- [An operator used `grant-organizer` to prepare a fresh database] → The message names the step that helps, and the installation guide says so too.
- [The server migrates while the command checks] → Each migration commits on its own, so the command sees a database that is behind and refuses. The operator runs it again once the server is ready.
- [A newer release migrates between the check and the grant] → The command holds no lock, so this short window stays, as it does today. The grant runs in one transaction and either succeeds or changes nothing.
