# Design

## Context

See the proposal for the motivation. These facts shape the approach:

- `release-tag-notes.sh` puts the message of the tag of a minor release under the heading "Before you update". It ignores the message of a patch release, so the notes of a patch release start as the generated part alone.
- The notes of a published release stay editable, as `docs/maintenance/releases.md` says under "Correct a mistake".
- `osv-scanner` 2.7.0 reads the SBOM of a release with `osv-scanner scan source --lockfile <file>`. It recognizes the file by its name, so a copy has to keep the ending `.cdx.json`. It exits with status 0 without a finding and with status 1 with one. Other statuses mean that the scan failed, such as 128 for a file without packages. It ignores the scope of a package.
- In the SBOM of the image of `2027.0.0-rc.1`, `osv-scanner` skipped the 6 system packages with package URLs of the type `pkg:nix` and reported them only as filtered.
- `nix/test.nix` reads command blocks of the installation guide by heading and text and expects each exactly once.

## Goals / Non-Goals

**Goals:**

- Each fact has one home. The section "Updates" holds how to notice a release, the section "SBOM" holds the check and the guide to releases holds the work of the maintainer.

**Non-Goals:**

- A change to a workflow, a script or `SECURITY.md`, which links to "Updates" already.
- An explanation of how to install a scanner or run it on a schedule.
- Security advisories on GitHub for vulnerabilities in the project's own code, which the issue leaves open.

## Decisions

### Watch the releases on GitHub

The issue decides this. "Updates" names "Watch", "Custom" and "Releases". A mail or a notice in Adunata is out of scope.

No record, because this is a step for operators, whose home is `docs/operating/installation.md`.

### Show `osv-scanner` as the example

The section "SBOM" shows one command with `osv-scanner` on the file `adunata-x86_64-linux.cdx.json` and links to the scanner. It is an example, and any scanner that reads CycloneDX works. The section says where the SBOM of the installed version is:

- For the release archive, next to the archive in the release and as `sbom.cdx.json` in the archive.
- For the container, in the image. A command copies it out of the container that runs, because a tag can point to a newer image after a pull. It copies the single file, so it replaces the file of an earlier check. The commands under "Container" copy a directory, and a second run would leave the old file in place.
- For the NixOS module, which builds from source and has no SBOM of its own, in the release whose tag the flake input names. Its crates and client packages come from the same lock files.

Grype was considered. It matches the system packages of the image by their CPE, but ignores the patch suffix of nixpkgs. For glibc `2.44-79` it listed many vulnerabilities without saying whether nixpkgs has patched them. That gives an operator nothing to act on, so the guide names the limit of `osv-scanner` instead. Fixes of these packages arrive with a patch release.

No record, because the choice binds nobody and [ADR 0032](../../../../docs/decisions/0032-sbom-and-attestations-for-published-artifacts.md) already decides that an SBOM exists for scanners.

### Same heading in both kinds of release notes

The text gets the heading "Fixed vulnerabilities" of level 2. In a minor release it follows the body of "Before you update" in the message of the tag, and `--cleanup=whitespace` keeps the heading. In a patch release a maintainer puts it above the generated part right after the release is published.

A text for patch releases in the workflow was rejected. It would change the release process for a line that an edit adds.

No record, because releases are the subject of `docs/maintenance/releases.md`.

### What an entry names

An entry names the dependency and the identifier of the vulnerability with a link, or says in a sentence what a vulnerability in Adunata allowed. Only what ships counts, which is the crates in the binary, the client packages with the scope `required`, the system packages of the image, the Rust standard library and the code copied from shadcn. A stable release also names what its pre-releases fixed, because operators of stable releases do not read their notes. So a maintainer compares it with the stable release before it. The first stable release is compared with the pre-release before it.

A maintainer finds the entries for crates and client packages by scanning the SBOM of both releases with the command of the installation guide, to which the guide to releases links. The scanner ignores the scope, so only findings in crates and in client packages with the scope `required` count, matched by name and version. Otherwise a build tool that still pulls in the old version would hide a fix in the client. An entry is a finding that counts in the previous release and no longer in the new one, because an update can stop short of the fixed version. CI keeps the new SBOM with the archive of the commit. No scan covers the other three kinds. For them the maintainer compares the versions or the copied code and reads the advisories. nixpkgs can patch a system package without a new version, so the maintainer also compares the revisions of nixpkgs and reads the commits between them. The guide copies the SBOM of each image into a file of its own, because a second copy of the whole directory would leave the first SBOM in place. The guide names where to find them.

No record, for the same reason.

## Architecture documentation

No section of `docs/arc42/` changes. Section 8 "Versions" links to the installation guide for the release with which a fix arrives, and that stays true. Section 11 describes which parts no scan of the project covers, and this change adds no such scan.

## Risks / Trade-offs

- [The mail of GitHub about a patch release goes out before the text is in the notes] → The guide asks for the edit right after the release. The mail still announces the release, and its link leads to the current notes. "Updates" tells operators to read the notes on GitHub and not only in the mail.
- [A maintainer forgets the text, and no check notices] → The step stands in the procedure for publishing. A check would need to know which vulnerabilities a release fixes.
- [A later version of `osv-scanner` changes its command] → The guide shows one short command, so a fix is one line.
