# Proposal

## Why

Adunata deletes expired personal data at its start and once an hour, but its log mentions only failures. An operator who has to show that data goes on time, or who changed a period, cannot see when a deletion ran and what it deleted.

## What Changes

- After a run that deleted or cleared at least one row, Adunata writes one log entry at the level `info` with the number of rows per kind.
- A run that deleted nothing writes the same entry with zeros at the level `debug`, so the default log stays silent.
- When one part of a run fails, the entry holds the numbers of the other part only. The error entries of today stay.
- The entry holds numbers and no name, address, identifier or text.
- The guide to personal data names the message and its fields.

A page or setting that shows the last run, a setting for the log level, other periods and another interval are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: new requirements for the log entry of a deletion of expired data, what its numbers count, its level and its content when a part of the run fails.

## Impact

- `server/src/main.rs`, `server/src/access.rs` and `server/src/participation.rs`
- The use cases for expired data in `server/access/application` and `server/participation/application`, with the ports and stores they call
- The removal of messages in `server/delivery/application`
- `docs/operating/personal-data.md`, `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/10-quality-requirements.md`
- No change to the database schema, the API, the client, the settings or the dependencies
