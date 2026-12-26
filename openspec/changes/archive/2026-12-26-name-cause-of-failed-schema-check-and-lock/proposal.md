# Proposal

## Why

Two messages of the start name the wrong cause. A missing privilege on the table of applied migrations reads as an unreachable database, and a lock timeout while another instance migrates reads as a failed migration. An operator then looks at the network or at a migration that never ran.

## What Changes

- If the database answers the query for the schema version with an error, `serve` and the commands that only check the schema report a failed check of the database schema. They no longer say that the database is unreachable.
- Such an error gets the exit statuses of the other queries of the check. A missing privilege still exits with 1. A table of applied migrations without the column `version` exits with 65 instead of 1.
- If `serve` fails to take the lock for migrations, the message names the lock and says that no migration ran. The exit status stays the same.
- A lost connection during the query for the schema version still reads as an unreachable database.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: a new requirement says which cause the log names when the check of the schema or the lock for migrations fails.

## Impact

- `server/src/database.rs`: the variants of `StartupError`, `refuse_newer_schema`, `migrate_as_one` and the tests.
- `docs/arc42/08-cross-cutting-concepts.md`: the section on persistence and migrations.
- No change to the API, the schema, the dependencies or the operator documentation.
