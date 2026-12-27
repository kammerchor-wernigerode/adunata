# Tasks

## 1. Version of the workspace

- [x] 1.1 Move `version` to `[workspace.package]` of `server/Cargo.toml`, set `version.workspace = true` in the package `adunata` and in each of the 18 member crates and run `cargo update --workspace` in `server/`. Verify that `cargo metadata --no-deps` names the same version for all 19 packages and that `cargo build --locked` passes.
- [ ] 1.2 Let `flake.nix` read the version from `workspace.package` and write the manifest for `dev/next_schema.py` with that table. Let `dev/next_schema.py` read it there. Adapt `dev/test_next_schema.py`. Verify that `python3 dev/test_next_schema.py` passes and that the flake checks `projectVersion` and `nextReleaseSchema` evaluate, through `factory/checks.sh`.
- [x] 1.3 Let `.github/scripts/release-check-version.sh` and `.github/scripts/release-predecessor.mjs` read `workspace.package.version`. Let only `release-predecessor.mjs` fall back to `[package] version` for a commit without it, as `design.md` describes, with one case for the old form in `.github/scripts/release-predecessor.test.mjs`. Verify that `node --test .github/scripts/*.test.mjs` passes.
- [ ] 1.4 File a GitHub issue that removes the fallback to `[package] version` and its test once this change is merged. Verify that the issue names the file and the reason.
- [ ] 1.5 Name `[workspace.package]` as the place of the version in `docs/maintenance/releases.md` and wherever `CONTRIBUTING.md` names the table. Verify with `grep` that no guide still names `[package] version` or "the package `adunata`" as the place to raise.

## 2. Client without a version

- [ ] 2.1 Remove `version` from `client/package.json` on a scratch commit and verify that `pnpm run build` and `pnpm run lint` pass without a warning and that the SBOM of the client builds in the flake and passes `python3 dev/validate_sbom.py` as the checks run it. If one of them needs the field, keep it, report the reason and skip 2.2.
- [ ] 2.2 Let the flake check `projectVersion` and `.github/scripts/release-check-version.sh` compare `server/Cargo.toml` with `server/Cargo.lock` only, and change the texts in `docs/maintenance/releases.md` that speak of three files. Verify through `factory/checks.sh` that `projectVersion` passes and fails for a lock file with another version.

## 3. Generated code without a version

- [ ] 3.1 Set `override.header` of both outputs in `client/orval.config.ts` to a function that returns the lines without title and version, as `design.md` describes, and regenerate the client code. Verify that no file under `client/src/api/generated/` names "OpenAPI spec version", that each still says who generated it and that `pnpm run check:generated`, `pnpm run build` and `pnpm run lint` pass without a warning.
- [ ] 3.2 Change `info.version` in a copy of `client/openapi.json`, regenerate and verify that no generated file differs. Restore the file afterwards.

## 4. Script that raises the version

- [ ] 4.1 Add a command to `.github/scripts/release-predecessor.mjs` that runs every check for a version and a commit, which are the checks of the migrations, of the settings, of the released migrations and of `nix/previous-release.json`. Let `raise` use it and add a case to its test. Verify that `node --test .github/scripts/*.test.mjs` passes.
- [ ] 4.2 Add the function that computes the new version from the old one, the argument and the year to `.github/scripts/release-raise.mjs`, with tests in `.github/scripts/release-raise.test.mjs` for each row of the table in `design.md`, for `minor` in a new year, for `patch` in a new year, for `0.0.0`, for a start from a pre-release, for an explicit pre-release, for the stable release after a pre-release of the year before, for a version that is not higher, for an explicit version whose first part is neither the year of the current version nor the current year nor the year after it and for an argument that is no version. Verify that `node --test .github/scripts/*.test.mjs` passes.
- [ ] 4.3 Add the steps of the script in the order of `design.md`: the clean tree and the tools, the version, the fetch of the tags, the checks for `HEAD`, the edit of `server/Cargo.toml`, `cargo update --workspace`, `client/openapi.json` only after the server command succeeded, the generator and `python3 dev/next_schema.py` last with a failure status if a migration has to move. Verify on a scratch branch that `node .github/scripts/release-raise.mjs minor` leaves a tree in which `factory/checks.sh` passes and in which only the manifest, `server/Cargo.lock` and `client/openapi.json` differ.
- [ ] 4.4 Verify on the scratch branch that a refusal before the first edit leaves the tree unchanged. Use an untracked file, a changed file, a version that is not higher and a patch version without the tag of its first release. Verify that a failure in step 5 or 6 prints the command that takes the edits back and that the command does so. Discard the scratch branch afterwards.

## 5. Guides

- [ ] 5.1 Rewrite step 1 of "Publish a release" in `docs/maintenance/releases.md` so that it gives the command with its three kinds of argument, says what the script needs on the machine, links "Choose the version" for the rule of the year without repeating it and says what stays for a person, which is the move or the rename of a migration that waits, with the case of the first raise of a year, and the removal of the paragraph on schema changes before the first stable release. Keep the pull request for `nix/previous-release.json` as it is. Verify that each command of the section runs as written.
- [ ] 5.2 Replace `v0.1.0` and `v0.2.0` in `docs/operating/installation.md` by `v<version>`, drop the example from the row of the image tags that reads "`<version>`, such as `0.1.0`" and say that the list of releases names the tag. Verify the text against the requirement "Documented release on NixOS" and with `python3 dev/markdown_links.py`, which prints nothing.
- [ ] 5.3 Point the section "API contract" of `CONTRIBUTING.md` to the script for the case of a raise, so that nobody regenerates by hand for it. Verify with `python3 dev/markdown_links.py` that it prints nothing.

## 6. Integration

- [ ] 6.1 Run `factory/checks.sh` in the root of the checkout and verify that it passes.
- [ ] 6.2 Run `openspec validate raise-version-in-one-step --strict` and verify that it passes.
