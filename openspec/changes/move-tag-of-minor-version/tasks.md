# Tasks

## 1. Move the tag

- [x] 1.1 Add the command `highest-patch <year.minor> <version>...` to `.github/scripts/semver.mjs`, which prints the highest stable version of that minor version or nothing, and name it in the usage. Add a test to `semver.test.mjs` with `2027.1` next to `2027.10.0`, a pre-release and a minor version without a stable release. Verify that `node --test .github/scripts/semver.test.mjs` passes.
- [x] 1.2 Let `.github/scripts/release-check-version.sh` write the output `minor` with year and minor version, also for a version with a pre-release part such as `2027.1.0-rc.1`. Hand it on in the outputs of the job `check` in `.github/workflows/release.yaml`. Verify by running the line for both forms of a version.
- [x] 1.3 Add `.github/scripts/release-move-minor.sh` after the pattern of `release-move-latest.sh`, as design.md describes. Verify with stand-ins for `gh` and `skopeo` on the `PATH`, outside the repository, that it creates a missing tag, moves the tag to a higher patch release, copies nothing in a repeated run and names the release on which the tag stays in a run for a lower one.
- [x] 1.4 Add the job `minor` to `.github/workflows/release.yaml` with `needs: [check, publish]`, a condition that skips a pre-release, a concurrency group with the minor version and only the permissions `contents: read` and `packages: write`. Verify that a trial run still ends after `check`, because `publish` is skipped, and that zizmor reports nothing in the target `lint`.

## 2. Guides

- [x] 2.1 Extend the table of tags under "Container" in `docs/operating/installation.md` with the tag of a minor version and the purpose of each tag, and say that this tag gets no more fixes once a newer minor version is out. Verify against the scenarios of "Documented choice of an image tag".
- [x] 2.2 Tell the tag of a full version and the tag of a minor version apart under "Updates" in the same guide, in the paragraph on `latest` under "What a version promises" and in the steps for the container. Verify against the scenario "Update of the container" and that no sentence still says that every version tag has to be changed for an update.
- [x] 2.3 Name the job `minor` in the table of jobs in `docs/maintenance/releases.md` and the new tag wherever the text says that a pre-release leaves `latest` alone. Verify against the scenario "Read which tags a release moves".
- [x] 2.4 Say under "Choose the version" in the same guide that a fix of the runtime is a patch release, made by a pull request that updates `flake.lock`, unless `main` holds the update already, and raises the version. Say in the table that "a newer glibc" means the one that the archive needs from the host. Verify against the scenario "Read how to publish a fix of the runtime".

## 3. Decision record and architecture documentation

- [x] 3.1 Write the record drafted in design.md under the next free number in `docs/decisions/` after `_decision_template.md`, and link to it from the status of ADR 0021. Verify that both records link to each other and that ADR 0021 changes only in its status.
- [x] 3.2 Add the record to the table in `docs/arc42/09-architecture-decisions.md` and link to it next to ADR 0021 in `docs/arc42/07-deployment-view.md`. Verify that `python3 dev/markdown_links.py` prints nothing.
