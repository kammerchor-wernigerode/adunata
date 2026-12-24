# Proposal

## Why

The release archive holds the file `LICENSE`, the OCI image does not. The image carries the notices of its dependencies in `/share/licenses`, but whoever receives it finds no license text of Adunata itself. No check notices the gap.

## What Changes

- The OCI image holds the license text of Adunata as `/share/licenses/LICENSE`, next to the notices of its dependencies.
- The installation test of the image fails when that file is missing or differs from the `LICENSE` of the release archive.
- The operating guide and the deployment view name the license of Adunata among the content of `/share/licenses`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: The requirement "Third-party notices in the OCI image" also demands the license text of Adunata.

## Impact

- `flake.nix`: the derivation `imageNotices`
- `nix/test.nix`: the checks of the image
- `docs/operating/installation.md` and `docs/arc42/07-deployment-view.md`
- No change to the server, the client, the release archive or any dependency
