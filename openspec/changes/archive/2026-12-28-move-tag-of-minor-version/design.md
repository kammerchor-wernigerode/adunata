# Design

## Context

See proposal.md for the motivation. In `.github/workflows/release.yaml` the job `publish` tags the image with the full version and makes the release public. The job `latest` then runs `.github/scripts/release-move-latest.sh`. It lists the public stable releases, takes the highest with `semver.mjs highest-stable`, compares it with the annotation `org.opencontainers.image.version` of `latest` and copies the index with `skopeo copy --all --preserve-digests`. It works from the state of the registry and the releases, so a repeated run does no harm.

GitHub keeps at most one waiting run per concurrency group and cancels an older waiting one. For `latest` that is harmless, because each run looks at all releases.

The change `add-security-policy-and-supported-versions` is merged and not archived. Its delta of "Documented meaning of a version" is newer than the main spec.

## Goals / Non-Goals

**Goals:**

- An operator who follows `2027.0` gets each patch release of that minor version and no minor release.

**Non-Goals:**

- No job that notices a vulnerability in the runtime of a released image. Issue #507 covers it.
- No release branches and no fixes for an earlier minor version.
- No other behavior of `latest`, `nightly`, `sha-<commit>` or the tag with the full version.
- No other tag in the examples of the installation guide, which use `latest`.

## Decisions

### The issue settles the tags

- A fix of the runtime is a patch release. A new commit updates `flake.lock` and raises the version, for example to `2027.0.1`. Each version then has one digest per architecture, and `adunata --version` names it.
- A tag with year and minor version, such as `2027.0`, points to the newest patch release of that minor version.
- A tag with the full version never moves.
- No tag names the year alone.

### A pre-release leaves the tag alone

The issue leaves this free. The tag follows only stable releases, as `latest` does, because an operator who follows it expects releases that need no action. `2027.1.0-rc.1` therefore creates no tag `2027.1`.

### A job of its own moves the tag

The issue leaves this free too. The new job `minor` runs after `publish`, next to `latest`, and skips a pre-release. Its concurrency group holds the minor version, such as `release-minor-2027.0`. A run that GitHub cancels in this group is replaced by one for the same minor version, which finds the highest patch release of both.

Moving the tag in the job `latest` was the alternative. All releases share its group, so a waiting run for `2027.0.2` could be cancelled by one for `2027.1.0`, and `2027.0` would stay behind. Avoiding that means going through every minor version in each run. A failure at one tag would also hold up the other.

`release-check-version.sh` writes the minor version as the output `minor` next to `version`, and the job `check` hands it on, because an expression of GitHub cannot cut a string.

### The tag follows the public releases

The script `release-move-minor.sh` follows `release-move-latest.sh`. It takes the highest public stable release of the minor version, copies its index if the tag names another version and says so when that release is higher than the one of the run. So a late or repeated run never moves the tag back behind a public release. It does not call `gh release edit`, because only `latest` has a mark on GitHub.

`semver.mjs` gets the command `highest-patch <year.minor> <version>...`, which reuses `highestStable`. The selection sits there and not in the shell script, because `2027.1` must not match `2027.10.0` and a unit test can hold that.

### The installation guide sorts tags by purpose

The table of tags under "Container" gets the row `<year>.<minor>` and a column that says for whom a tag suits. The guide warns that the tag of a minor version gets no fixes once a newer minor version is out, because only the newest one gets them. Without that sentence an operator could stay on `2027.0` and believe that fixes still arrive.

"Documented meaning of a version" stays as it is. Its sentence that an operator who wants to read "Before you update" first runs a version tag holds for both kinds of version tag. The new scenarios live in a requirement of their own, so the archive of the two changes works in either order.

### A fix of the runtime does not count as a newer need of the host

The table in `docs/maintenance/releases.md` lists "a newer glibc" as a reason for a minor release. It means the glibc that the release archive needs from the host. The glibc inside the image comes with the image and needs no action. The guide says so, because the two otherwise contradict each other.

### Architecture documentation and record

Section 7 links to ADR 0021 for the tags and also links to the new record. Section 9 lists the record. Section 8, "Versions", stays as it is, because what a patch release promises does not change.

The new tag needs a record, because it adds to the decision of an existing record, ADR 0021. The job and its concurrency group are tooling of CI and need neither a record nor a section. The draft below takes the next free number, which is 0035 today.

#### Draft: ADR 0035, Image tag for each minor version

Context: ADR 0021 names `latest` as the only tag of a release that moves. A fix of the runtime in the image, such as glibc or the CA certificates, needs a new image. `latest` brings it, but also brings minor releases that may need an action. A tag with the full version brings neither.

Decision: We will publish a tag with year and minor version, such as `2027.0`, that names the highest stable release of that minor version. A pre-release neither moves nor creates it. A tag with the full version never moves. No tag names the year alone, because the year promises nothing and such a tag would bring minor releases as `latest` does. A fix of the runtime is a patch release with a version of its own. Publishing a rebuilt image under an existing version was rejected, because one version would then name several digests.

Status: Accepted. It adds to the tags of ADR 0021 and supersedes no record.

Consequences: An operator gets patch releases by pulling the same tag again and decides when to take a minor release. The tag of an earlier minor version stays and gets no more fixes once a newer minor version is out, so its followers have to change the tag. A pull can bring another image under the same tag, so whoever needs a fixed image uses the full version or a digest. A fix of the runtime costs a release.

ADR 0021 stays accepted, and its status links to the new record.

## Risks / Trade-offs

- [The job runs for real only at a release] → It uses the calls of `release-move-latest.sh`, and a unit test holds the selection. The first pre-release skips it, so the first stable release is its first run. A failed job can run again on its own, because it needs only the public release and its image.
- [A maintainer deletes a public release that a tag names] → The tag moves at the next release of that minor version, as `latest` does at the next release. This change adds nothing for it.
- [An operator stays on the tag of an old minor version] → The installation guide says that it gets no fixes.
