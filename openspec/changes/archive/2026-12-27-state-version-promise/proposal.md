# Proposal

## Why

No document says what a version of Adunata promises to an operator, and a stable release starts such promises. The release process knows one rule today, that a patch release brings no migration. An operator cannot tell from a version whether an update needs a change to the instance, and an image behind the tag `latest` can bring such an update without a word.

## What Changes

- The version has the form `YEAR.MINOR.PATCH`, such as `2027.0.0`. The first part is a year and says nothing about compatibility. A minor release is a release with the patch version 0. It does what a major release does in Semantic Versioning.
- A patch release needs no action from the operator. It brings no migration and it keeps every setting, every option of the NixOS module, every command, every link in a mail and what the image, the archive and the host need. It may add an optional setting, a command or a feature.
- A minor release may need an action. Its release notes start with the section "Before you update", which a maintainer writes by hand.
- A minor release removes or renames a setting, an option of the NixOS module, a command or a link in a mail only after an earlier minor release deprecated it. What is deprecated keeps working, and the release notes name the release from which it is gone. The steps are those of an expand and a contract migration.
- A release that misses or refuses a setting of the environment, the configuration file or a secret file stops before it changes the database. The earlier release then starts again unchanged. The server checks the settings of the mail server before the migrations for that.
- The server logs a warning for a variable `ADNT_*` that it does not know. Today it ignores such a variable, so a renamed setting falls back to its default without a word.
- The release process refuses a patch release whose configuration reference removes or changes a setting, makes an optional one required or adds a required one. The checks of a pull request that raises the version do the same.
- The release process refuses a release that changes or lacks a migration of an earlier stable release.
- A check compares the configuration reference with the settings, the defaults and the required settings of the binary, because the comparison between two releases reads the reference.
- An update may skip any number of releases and leaves the same data as one update per release. Two rules for contributors keep that true. A release converts stored data only in a migration, and a released migration stays in every later release unchanged.
- The guides for operators say what a version promises, that only the newest release gets fixes, how a setting is retired, what the tag `latest` follows and how far a return reaches after an update across several minor releases.
- The guide for maintainers lists what forces a minor release and the questions that no check answers. It asks for a pre-release before the first stable release.

A feature in a patch release stays allowed, because releases come from `main` and the architecture documentation rejects release branches for patches.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: new requirements for the meaning of a version, for a patch release that needs no action, for a removal only after a deprecation, for a start that stops before the database changes, for the comparison of settings between releases, for released migrations that stay unchanged, for the configuration reference checked against the binary, for an update across several releases and for the release notes. The requirements about the documented return and the documented update steps change.
- `instance-configuration`: a new requirement for a variable with the prefix `ADNT_` that Adunata does not know.

## Impact

- `server/src/configuration.rs` and `server/src/main.rs` for the warning and for the order of the checks at the start, with their tests.
- `.github/scripts/release-predecessor.mjs` and its test, `.github/scripts/release-create-draft.sh`, `.github/scripts/ci-paths.mjs`, `.github/workflows/release.yaml` and `.github/workflows/ci.yaml`.
- A test of the server that compares `docs/operating/configuration.md` with the settings in `server/src/configuration.rs`.
- `docs/operating/installation.md`, `docs/operating/configuration.md`, `docs/maintenance/releases.md`, `docs/maintenance/ci.md`, `CONTRIBUTING.md`, `AGENTS.md`, `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/10-quality-requirements.md` and `docs/arc42/12-glossary.md`.
- No change to the client or the database.
- The files that hold the version and the way to raise them belong to the change `raise-version-in-one-step`, which merges after this one.
