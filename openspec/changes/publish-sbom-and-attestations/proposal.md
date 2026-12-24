# Proposal

## Why

An operator cannot ask a tool what a published image or release archive contains and cannot prove where it was built. The notices in each artifact are text for people, and `SHA256SUMS` proves nothing once someone can replace the archive, because the same person can replace the checksum.

## What Changes

- The build writes one SBOM in CycloneDX as JSON for each image per architecture and for each release archive.
- Each artifact carries its SBOM next to its license notices. A release also holds the SBOM of each archive as a file of its own, covered by `SHA256SUMS`.
- The workflow `publish` attests the build provenance and the SBOM of both archives and of both image manifests before it publishes the index of the commit.
- The workflow `release` verifies these attestations before it publishes anything under a version and stops when one is missing or does not match.
- The notices of the client also cover Vite and rolldown, whose runtime code is in the bundle.
- The guides say how an operator verifies an image and an archive and how a maintainer reads the new steps.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: gains requirements for the content and the places of the SBOM, for the attestations and for their verification before a release. The requirement for releases names the SBOM files and their checksums.

## Impact

- Build: `flake.nix`, `client/vite.config.ts` and a new script `dev/sbom.py` with its tests
- Workflows: `ci.yaml`, `publish.yaml` with the permissions `id-token: write` and `attestations: write`, and `release.yaml` with `attestations: read`
- Dependencies: the actions `actions/attest-build-provenance` and `actions/attest-sbom`, both under MIT, and `cyclonedx-python-lib` from nixpkgs under Apache-2.0 for a check of the build. Server and client gain no dependency.
- Documentation: the installation guide, the guides for releases and CI, `CONTRIBUTING.md`, the deployment view and a new decision record
- A commit that was published before this change has no attestations, so it can no longer become a release.
