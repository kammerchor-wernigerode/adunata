# Proposal

## Why

An update that fails halfway leaves the database between two releases. `serve` commits each pending migration on its own, so the migrations before the failed one stay applied. The new release does not start, and the release that ran before exits with status 65. The operator then needs a backup, although an update is meant to need none.

A start also waits silently and without a limit while another instance holds the lock for migrations. The operator sees a service that neither starts nor says why.

## What Changes

- `serve` applies all pending migrations of one start together or not at all. If one fails or the connection breaks off while they run, schema, data and history of migrations are as before the start.
- After a failed migration, the release that ran before starts on that database again without a restore.
- If the connection breaks off during the commit, the log says that the outcome is open and asks for another start of the new release. It does not claim a failed migration.
- An older release that waited while a newer one migrated refuses to start with the message that names both schema versions.
- While `serve` waits for the lock for migrations, it says so in the log. Adunata still sets no limit for the wait, and there is no setting for it.
- No migration may opt out of the transaction. A test fails for one that does.
- The installation guide and the architecture documentation describe the new behavior.

Exit statuses, the refusals of a newer or different history and the way back after an update that succeeded stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: The new requirement "Log entry while a start waits" covers the wait for the lock. "Database migration on start" demands that the pending migrations apply together or not at all and that an unconfirmed commit is reported as such. "Update without a backup" demands that the guide says so and no longer that earlier migrations stay applied.

## Impact

- `server/src/database.rs`: the start that migrates and its tests
- `docs/operating/installation.md`, section Updates
- `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/10-quality-requirements.md`
- `CONTRIBUTING.md`, a section for authors of migrations
- `crc` becomes a direct dependency of the server. sqlx already brings it, so the binary holds no new code
- No new migration, no change to API, client or settings
