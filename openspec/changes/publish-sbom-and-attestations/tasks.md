# Tasks

## 1. SBOM of the build

- [x] 1.1 Let the plugin `third-party-notices` in `client/vite.config.ts` write names and versions of the bundled packages, of `stylesheetPackages` and of `bundlerPackages` to `node_modules/.bundled-packages.json`. Verify that after `pnpm run build` the file names `react`, `tailwindcss`, `vite` and `rolldown` and not `vitest`, and that `client/dist` holds no new file.
- [x] 1.2 Write `dev/sbom.py`, which merges the JSON of `cargo about`, the output of `pnpm sbom`, the bundled packages and optionally the packages of the image into one CycloneDX 1.6 document as design.md describes. Verify with `dev/test_sbom.py`, run by `python3 -m unittest discover --start-directory dev --pattern 'test_*.py'`: scope of a bundled development dependency, of an unbundled production dependency and of a scoped package such as `@radix-ui/react-dialog`, failure for a bundled package that pnpm does not list, `+` in a version encoded in the package URL, a bundled package whose URL pnpm writes with a plain `+`, several licenses as identifiers, and the same bytes for the same components in another order.
- [x] 1.3 Build the SBOM of the archive and the SBOM of the image in `flake.nix` from `cargo about --format json` for the one target, `pnpm sbom --lockfile-only --sbom-spec-version 1.6` and `imagePackages`. Verify on Linux or with a Linux builder that `react` is `required`, `vitest` is `excluded`, `sqlx-mysql` is missing and only the SBOM of the image lists `glibc`.
- [x] 1.4 Put `sbom.cdx.json` next to `licenses.txt` in `release` and `imageNotices`, add `adunata-<system>.cdx.json` and its `.sha256` to `releaseArchive` and export the package `imageSbom`. Verify that the SBOM in the archive equals the file next to it, and extend the subtest "Image ships the notices of its system packages" in `nix/test.nix` with the SBOM.
- [x] 1.5 Add the check `sbom` to the target `build` on Linux, which validates both documents with `cyclonedx-python-lib`, and cover the license of that tool with the check `toolLicenses`. The commit names the license and the reason. Verify that the check passes and that it fails for a document with an unknown component type.
- [x] 1.6 Describe the SBOM, its sources and the new check in `CONTRIBUTING.md`, in the section on third-party notices and the table of targets. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Attestations

- [x] 2.1 Upload `image-<system>.cdx.json` with the image in the job `build` of `ci.yaml`. Verify that the job `e2e` still finds `image-<system>.tar.gz` at the same path.
- [x] 2.2 Attest provenance and SBOM of both archives and both manifests in the job `index` of `publish.yaml`, between the steps "Images per architecture" and "Index", with the two permissions and the pinned actions of design.md. Verify with the check `workflows`, and by reading that every new step has the condition `steps.need.outputs.publish == 'true'`.
- [x] 2.3 Verify the attestations in the job `check` of `release.yaml` with `attestations: read`, compare each attested SBOM with the one inside the archive or the image and collect the checksums of archives and SBOMs in `SHA256SUMS`. Each failure names the artifact and the kind of attestation. Verify with the check `workflows`, and by running the collection of checksums against a built `releaseArchive`, where `sha256sum --check` reports `OK` for archive and SBOM.
- [x] 2.4 Describe the steps in `docs/maintenance/ci.md` and `docs/maintenance/releases.md`, including the new reasons for a stop, that a commit from before the attestations cannot become a release and which commit the provenance names. Verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Operators and architecture

- [x] 3.1 Describe in `docs/operating/installation.md` how to verify an image by the digest of its architecture and an archive with `gh attestation verify`, with repository, signer workflow and source ref, where the SBOM is and what its scopes mean. Name the SBOM files in the text on `SHA256SUMS` and in the section on license notices. Verify the command that reads the digest from the index against `ghcr.io/kammerchor-wernigerode/adunata:nightly` and the flags against `gh attestation verify --help`.
- [x] 3.2 Write the record from the draft in design.md as `docs/decisions/0032-sbom-and-attestations-for-published-artifacts.md`, or under the next free number, and update sections 4, 7 and 9 of `docs/arc42/` as design.md lists. Verify that `python3 dev/markdown_links.py` prints nothing.

## Workflow follow-up

- After the merge, a maintainer checks that the run of `publish` attested four artifacts and verifies them with the commands of the installation guide. The trial run before the next release is the first run of the verification in `release`.
