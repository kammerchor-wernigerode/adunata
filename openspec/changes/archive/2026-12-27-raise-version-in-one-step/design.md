# Design

## Context

See `proposal.md` for the motivation.

Where the version of the project stands today:

|Place|Kind|Follows through|
|-|-|-|
|`server/Cargo.toml`, `[package] version`|The one source, written by hand|A person|
|`client/package.json`, `version`|Copy, written by hand|A person|
|`server/Cargo.lock`, entry `adunata`|Copy, written by Cargo|`cargo update --workspace`|
|`client/openapi.json`, `info.version`|Copy, written by the server|`cargo run -- openapi`|
|Header of each file under `client/src/api/generated/`|Copy, written by Orval|`pnpm run generate`|
|`flake.nix`, `adunata --version`, annotation of the image|Derived from the source|Nothing to do|
|18 member crates|`0.0.0`, read by nobody|Nothing to do|
|`docs/operating/installation.md`|Example tags `v0.1.0` and `v0.2.0`|No check|

- Four places read `[package] version` of `server/Cargo.toml`. They are `flake.nix`, which also writes a manifest with that table for `dev/next_schema.py`, `.github/scripts/release-check-version.sh`, `.github/scripts/release-predecessor.mjs` and `dev/next_schema.py`.
- The flake check `projectVersion` and `release-check-version.sh` compare `server/Cargo.toml`, `server/Cargo.lock` and `client/package.json`. Nothing else reads the version of `client/package.json`. The contract check fails when `client/openapi.json` or the generated code is out of date.
- `.github/scripts/semver.mjs` exports `parse` and `compare`. `factory/checks.sh` and the flake run every `.github/scripts/*.test.mjs`.
- `python3 dev/next_schema.py` fails while a migration waits for a release that the version has reached. `.github/scripts/release-predecessor.mjs` refuses a raise whose migrations, settings or `nix/previous-release.json` do not fit. Its checks read commits and tags and its command `raise` compares the versions of two commits.
- The crates already inherit `edition`, `license` and `publish` from `[workspace.package]`.
- The generator of the client deletes the folder of the generated code before it writes.
- No release exists and every version is `0.0.0`.
- The change `state-version-promise` is merged. "Choose the version" in `docs/maintenance/releases.md` gives the form of the version and the rule for the year.

## Goals / Non-Goals

**Goals:**

- One command between the decision for a version and a branch that passes the checks.
- Fewer places that hold the version.
- The rule for the year in code, so that nobody has to remember it.

**Non-Goals:**

- No choice of the version by a tool. The maintainer names `minor`, `patch` or a version.
- No commit, no push, no tag and no pull request by the script.
- No workflow that runs the script. It can follow once the script has proved itself.
- No move of a migration that waits. The move also changes a test and may be a rename, so `dev/next_schema.py` keeps naming it and a person does it.
- No write of `nix/previous-release.json`. Its tag exists only after the release.
- No third-party tool for the raise.
- The meaning of the parts of a version and the rule for the year. `docs/maintenance/releases.md` holds them since the change `state-version-promise` and this change links them.

## Decisions

### A script of the project raises the version

`.github/scripts/release-raise.mjs` takes one argument and works in this order:

1. It stops if `git status --porcelain` prints anything, which covers untracked files, or if a tool is missing. It needs Cargo, pnpm, Python 3.11 or newer, `client/node_modules` and `client/dist`, because the server embeds the built client. The development shell of the flake provides the tools and the script needs no Nix.
2. It reads the version, computes the new one and prints both. It stops if the new one is not higher.
3. It fetches the tags and `main` of `origin`, lets the tags of `origin` replace outdated local ones and stops if that fails. The checks read tags and without the tags of the remote they would find no earlier release and pass.
4. It runs every check of `release-predecessor.mjs` for the new version and the commit `HEAD`, before it edits anything. These are the checks of the migrations, of the settings, of the released migrations and of `nix/previous-release.json`. A refusal names what stands against the raise, and a warning of the comparison of settings shows here too.
5. It writes the new version to `server/Cargo.toml` and runs `cargo update --workspace` in `server/`.
6. It writes `client/openapi.json` only after the server command succeeded, then runs the generator of the client.
7. It runs `python3 dev/next_schema.py` last. If a migration now has to move, it prints that message as its last output and ends with a failure status. The edits stay, because the maintainer moves or renames the migration on top of them.

`release-predecessor.mjs` gains a command that runs every check for a version and a commit. The script and `raise` both use it, so a check that a later change adds runs in both.

A refusal in the first four steps leaves the tree unchanged. A failure in step 5 or 6 leaves edited files. The script started from a clean tree, so it prints the command that takes them back, which is `git restore` for the tracked files and `git clean` for the folder of the generated code. It has no code that restores files.

The script lives next to `semver.mjs`, because it imports it and because the tests of that folder already run. A pure function computes the version from the old one, the argument and the year. The test covers that function without a repository. It covers the refusals for the work tree, for `main` and for the tags against a temporary clone with a local `origin`.

Alternative: an existing tool such as `cargo-release`, `knope` or `bump-my-version`. Rejected, because none knows the rule for the year, the generators, `nix/previous-release.json` or the migrations that wait. It would replace one edit and one Cargo command and add a dependency and a configuration.

Alternative: derive the version from the tag at build time. Rejected, because the workflow `release` publishes the bytes that CI built before the tag existed, and a pure evaluation of the flake needs the version in a file.

This is tooling for releases and needs neither a section of the architecture documentation nor a record.

### The date decides the year, an explicit version overrules it

|Argument|New version|
|-|-|
|`minor`, current year above the first part|`<current year>.0.0`|
|`minor`, otherwise|Minor version plus one, patch version 0|
|`patch`|Patch version plus one|
|A version|That version, if it is higher and its first part is the year of the current version, the current year or the year after it|

The script takes the year from the clock of the machine in UTC. Around the turn of the year the maintainer names the version. The limit for the first part of an explicit version catches a typo such as `2072.0.0`, which no later release could take back, because every version has to rise.

`minor` and `patch` refuse to start from a pre-release, because the next version is then either another pre-release or the stable release, and only the maintainer knows which. The stable release after a pre-release keeps its version, also in the next year, as "Choose the version" says. The explicit version allows that, because the year of the current version is accepted unless it is 0. The first raise from `0.0.0` works with `minor`, because every year is above 0.

Alternative: arguments such as `rc` and `final`. Rejected, because they would have to guess between the next pre-release and the stable release, and the explicit version is as short.

Alternative: always an explicit version for the first release of a year. Rejected, because the rule is a statement about the date and a script can apply it.

The rule for the year has its home in the release guide. This decision only says how a script applies it. It needs no record.

### Member crates inherit the version of the workspace

`[workspace.package]` of `server/Cargo.toml` holds `version`. The package `adunata` and the 18 member crates say `version.workspace = true`. `server/Cargo.toml` still holds the one version of the project, as [ADR 0021](../../../../docs/decisions/0021-published-artifacts-their-tags-and-the-project-version.md) says, so that record stays as it is.

The four readers read `workspace.package.version`. `release-predecessor.mjs` compares the base and the head of a pull request, so it accepts the old table for a commit that has no version in the new one. Only the pull request of this change needs that, and it raises nothing. One test covers the old form. A task files an issue that removes the second form once this change is merged. `release-check-version.sh` reads a tagged commit and its first parent, and both hold the new table at the first raise, so it needs no second form. `flake.nix` writes the manifest for `dev/next_schema.py` with the new table.

Alternative: leave the member crates at `0.0.0`. Rejected, because a crate should not name a version of its own that means nothing.

Alternative: drop `version` from the member crates. Rejected, because Cargo then assumes `0.0.0` and nothing ties the crates to the project.

The cut of the workspace does not change, so the building block view stays as it is. This is the layout of manifests and needs neither a section nor a record.

### The client names no version

`client/package.json` loses its field `version`. The flake check `projectVersion` and `release-check-version.sh` then compare `server/Cargo.toml` with `server/Cargo.lock` only, and the script edits one file by hand.

The builder first proves that `pnpm run build`, `pnpm run lint` and the SBOM of the client in the flake work without the field. If one of them needs it, the field stays, the script edits it as a second file and the builder reports the reason.

Alternative: keep the copy. Rejected as the first choice, because a copy that exists only to be compared is one more place to forget.

The field is metadata of a package that nobody publishes, so this needs no record.

### The generated code names no version

`client/orval.config.ts` sets `override.header` of both outputs to a function that returns the lines that say who generated the file and that nobody edits it. Orval 8.53.0 takes `false` or a function there and falls back to its own header for any other value. The title and the version of the API document are gone from the header. A raise then changes `client/openapi.json` and no generated file. The contract check stays as it is.

Alternative: no header at all. Rejected, because the line that forbids edits helps a reader who opens such a file.

This configures a generator of the development setup and needs no record.

### The installation guide names a placeholder

`docs/operating/installation.md` names `v<version>` where it names `v0.1.0` and `v0.2.0` today, and tells the reader to take the tag from the list of releases. The row of the image tags that reads "`<version>`, such as `0.1.0`" loses its example. The requirement "Documented release on NixOS" still holds, because the example names the tag of a release in the input and the text says which one. A placeholder fails when someone copies it, and a real tag would install an old release.

Alternative: a real version that the script raises. Rejected, because the guide would then be one more place that follows the version.

This is the wording of a guide and needs no record.

### `nix/previous-release.json` stays a pull request of its own

The pull request right after a stable minor release lets CI run the tests of that release from the next commit on. The script only runs the existing check of the file before it edits anything.

Alternative: a file that the next raise writes. Rejected, because every commit between the release and the raise would have run the tests of an older release, and a broken return would show only at the raise.

This keeps the process of the release guide as it is and needs no record.

### Affected sections of the architecture documentation

None. The change touches tooling for releases, the layout of manifests and guides. The [glossary](../../../../docs/arc42/12-glossary.md) holds no version of the project.

## Risks / Trade-offs

- A new copy of the version in a file that the script does not know stays unnoticed. The checks `projectVersion` and `contract` name the copies that exist today. A new copy needs a line in the script and in a check.
- The clock decides around the turn of the year. The script prints the version before it edits, and the pull request shows it again.
- `server/Cargo.lock` names the new version for all 19 packages after a raise. The diff of a raise grows by 18 lines and loses the generated files.
- A migration that waits for a minor version of the old year becomes due with the first raise of the new year. If no release holds its expand migration yet, it has to be renamed and not moved, because the move would end the way back too early. `dev/next_schema.py` names both ways, the script ends with a failure status and the guide names the case for the first raise of a year.
- The script needs a network for the tags and a built client. A maintainer without either cannot raise.
- The SBOM of the client may need the field `version`. The decision above says what happens then.

## Migration Plan

1. Move the version to `[workspace.package]`, let the crates inherit it and adapt the four readers in one commit, so that every commit builds.
2. Remove the version of the client and adapt the two checks, if the proof allows it.
3. Change the header and regenerate the client code.
4. Add the command that runs every check, then the script and its test.
5. Rewrite "Publish a release" in `docs/maintenance/releases.md` and put the placeholder into the installation guide.

The change merges after `state-version-promise` and before the first release.
