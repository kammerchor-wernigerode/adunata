# Proposal

## Why

A maintainer raises the version by hand in two files and then runs three commands that make three more places follow. `docs/maintenance/releases.md` lists the steps, and a forgotten one fails a check only after the push. The form `YEAR.MINOR.PATCH`, which the change `state-version-promise` defines, adds a rule for the year that a person has to remember once a year.

## What Changes

- A script raises the version in one step. A maintainer runs it on a branch with `minor`, `patch` or an explicit version such as `2027.0.0-rc.1`. It shows the version it computed, runs the checks that can refuse the raise, edits the manifest and runs the generators. It commits nothing, pushes nothing and creates no tag.
- For `minor`, the script takes the current year as first part and the minor version 0 if the year is higher than the first part of the version. Otherwise it raises the minor version by one. `patch` keeps the year. An explicit version overrules both, and a pre-release and the stable release after it are always explicit.
- The crates of the workspace inherit the version from `[workspace.package]` in `server/Cargo.toml`. The four readers of the version read it there.
- `client/package.json` names no version, if the build and the SBOM of the client work without it. Nothing reads the field except the two checks that compare it.
- The code that Orval generates carries a header without the version of the API document, so a raise no longer changes every generated file.
- The installation guide names `v<version>` where it names an example tag today.
- `nix/previous-release.json` stays a pull request of its own after a stable minor release. The script checks the file before it edits anything.

No tool and no workflow chooses the version or starts a release. A workflow that runs the script and opens the pull request can follow later without a change to the script.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The change sets `skip_specs: true`, because no requirement changes. A release still names one version in its tag, its image and the output of `adunata --version`, and the release process still refuses a tag that differs from the files.

## Impact

- New: `.github/scripts/release-raise.mjs` and its test.
- `server/Cargo.toml`, the `Cargo.toml` of each of the 18 member crates and `server/Cargo.lock`.
- The readers of the version: `flake.nix`, `.github/scripts/release-check-version.sh`, `.github/scripts/release-predecessor.mjs` and `dev/next_schema.py`, each with its tests.
- `client/package.json`, `client/orval.config.ts` and every file under `client/src/api/generated/`.
- `docs/maintenance/releases.md`, `docs/operating/installation.md` and `CONTRIBUTING.md`.
- No new dependency. The script uses Node and `.github/scripts/semver.mjs`, which the checks already run.
- No change to what the server or the client does.
- The change merges after `state-version-promise`.
