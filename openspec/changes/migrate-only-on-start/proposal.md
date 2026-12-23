# Proposal

## Why

Every command that opens the database also migrates it. An operator who runs `grant-organizer` of a newer release while an older release still serves requests changes the schema under the running server, and the older release then refuses its next start. A command meant for recovery must not have that effect.

## What Changes

- Only `serve` applies migrations. Its behaviour stays the same.
- **BREAKING**: `grant-organizer` no longer creates or migrates the schema. Against a database that is behind the release, including an empty one, it changes nothing, names both versions, tells the operator to start the server of this release first and exits with status 65.
- Against a database that is ahead of the release, `grant-organizer` keeps refusing as `serve` does, with the same message and status 65.
- The rule holds for every later command that only uses the database.
- The installation guide says that an update starts the server first and runs other commands after it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: only the start migrates the database, and a command that only uses the database checks the schema and refuses one that does not match.

## Impact

- `server/src/database.rs` and `server/src/main.rs` with their tests
- `docs/operating/installation.md` and the section on persistence and migrations in `docs/arc42/08-cross-cutting-concepts.md`
- No new dependency, migration, setting or exit status. The API, the client, the NixOS module, the image and the example unit stay as they are, because they all call `serve`.
