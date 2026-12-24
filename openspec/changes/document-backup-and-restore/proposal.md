# Proposal

## Why

The guides for operators describe no backup and no restore. An operator who loses a host or a database has no tested way to get the instance back.

## What Changes

- A new guide `docs/operating/backup.md` says what belongs to a backup, how an operator backs up an instance and how they restore it, for NixOS, the container and the release binary.
- The guide says that mail that waited at the time of the backup goes out again after a restore and that a backup needs the same protection as the database.
- The section about updates in the installation guide says what a failed migration leaves behind and links to the guide for the way back to an older release. It asks for no backup, because an update must keep the data intact without one.
- The NixOS VM test backs up an instance with the commands of the guide, restores the backup into an empty database and starts the instance on it.
- The risk about the missing description leaves the architecture documentation.

Server and client do not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: new requirements for a documented backup, a documented restore, the mail that waits in a backup and an update that needs no backup.

## Impact

- Documentation: `docs/operating/backup.md` (new), `docs/operating/installation.md`, `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/11-risks-and-technical-debt.md` and `README.md`
- Tests: `nix/test.nix`, which makes the VM test a little longer
- No change to code, API, settings, database schema or dependencies
