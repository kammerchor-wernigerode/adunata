# Proposal

## Why

A release already starts on a newer schema that still supports it. But a release that renames, splits or removes something still has to do it in one step, which ends the support of every older release at once. An operator therefore gets the way back only for updates without such a change. The first stable release promises a way back by one minor release, so destructive changes need a second step that waits for the next minor release, and a check has to prove that the promise holds.

## What Changes

- A contract migration removes an old shape. It names the minor release from which it runs and waits in a folder that no release embeds. The build fails if it still waits in the release that it names. It never runs in a patch release, and a step to a higher major version counts as one minor step.
- All patch releases of a minor release run the same migrations. A release with another migration raises the minor version, and the release workflow refuses it otherwise. An operator can therefore return to any patch release of the previous minor release.
- A destructive change follows expand and contract. The expand migration adds the new shape, copies the rows and keeps both shapes equal. The contributing guide says how for each kind of change, and the frequent ones have a pattern that every build tests.
- From the first stable release on, only a contract migration ends the support of older releases.
- From the first stable release on, a new table that points to a table of the older release, such as the members, deletes its rows with them until the next minor release, and a new reference in an existing table becomes empty. An older release can then still delete them.
- A check runs the integration tests of the previous minor release against the schema of `HEAD` and fails the build if they fail. Until a stable release exists, it runs the tests of `HEAD` with every waiting contract migration applied.
- The release workflow refuses a release if that check does not use the first release of the newest stable minor version.
- The operating guide says how far back an operator can go and what stays until the newer release runs again. The guide to personal data names the data that does not expire meanwhile, also the data that a newer release no longer uses.

A value that a newer release stores in an existing column and that the older release cannot read stays outside the rule. Such a feature gets a new column.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: Contract migrations wait for their minor release, all patch releases run the same migrations, a stable release works for one minor release back, and the operating guide and the release process follow.

## Impact

- `dev/next_schema.py` with its tests, which checks the waiting migrations and writes the schema for the checks
- The place of 45 existing tests in `server/src/database.rs`, `server/src/main.rs` and `server/src/config_command.rs`
- `flake.nix` with two checks in the target `integration`, of which one adds about a minute to a build and the other compiles the previous release once per minor release
- `.github/scripts/release-predecessor.mjs` with its tests, the workflow `release` with two more conditions and the workflow `CI`, which checks them in the pull request that raises the version
- SQL files with the patterns and their integration test in `server/`
- `CONTRIBUTING.md`, `docs/arc42/`, `docs/operating/installation.md`, `docs/operating/personal-data.md`, `docs/maintenance/releases.md` and `docs/maintenance/ci.md`
- No migration, no change of the server's production code, the API, the client, the settings or the dependencies
