# Proposal

## Why

A release refuses to start on a schema that a newer release migrated, even if the migration only added a column. The way back after an update therefore needs a backup. The first stable release has to be able to start on the schema of the release after it. The older release does the check, so a later patch would help only operators who install it before they update. So the check has to change before that release.

## What Changes

- The database holds the oldest schema version that still runs on it. A new migration creates the value.
- `serve` starts if its newest migration is not below that value. Applied migrations that it does not know no longer stop it.
- `serve` logs a warning when it starts on a newer schema.
- `serve` below that value still exits with status 65 and changes nothing. The message names the oldest schema version instead of the newest applied one.
- `grant-organizer`, `config` and every other command that uses the database follow the same rule.
- An applied migration whose content differs from the one in the release still stops the start and every command.
- A migration on which older releases would fail or lose data raises the value. This becomes a rule for contributors, and a test asks for the decision with each new migration.
- The operating guides say when an older release starts on a migrated database and what to do with settings that it does not know.

These parts of the way back are left to later changes: views and triggers that keep an old and a new shape equal, contract migrations that wait for a minor release and the check that runs the tests of the previous minor release against the current schema.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: The start and the schema check of other commands compare with the oldest schema version in the database. The documented update and restore follow.
- `instance-settings`: The command `config` works on a newer schema that still supports its release.

## Impact

- `server/src/database.rs` with its checks and messages, and tests there, in `server/src/main.rs` and in `server/src/config_command.rs`
- A new migration in `server/migrations/` with one table in the schema `configuration`
- `dev/structure.py`, which names the tables of the binary
- `docs/arc42/`, `docs/operating/installation.md`, `docs/operating/backup.md` and `CONTRIBUTING.md`
- No change of the API, the client, the settings or the dependencies
