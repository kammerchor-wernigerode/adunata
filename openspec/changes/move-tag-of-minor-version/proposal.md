# Proposal

## Why

A fix of a package of the runtime in the image, such as glibc or the CA certificates, reaches operators only as a new image. Today an operator gets it by changing the tag in their configuration or by following `latest`, which also brings minor releases that may need an action.

## What Changes

- The workflow `release` moves an image tag with year and minor version, such as `2027.0`, to the newest stable patch release of that minor version. The first stable release of a minor version creates the tag.
- A pre-release neither moves nor creates such a tag. The tag with the full version never moves, and no tag names the year alone.
- The installation guide says which tag an operator follows for which purpose and how an update works with the new tag.
- The guide to releases names the new tag and says that a fix of the runtime is a patch release.
- A new decision record adds the tag to those of ADR 0021.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: New requirements for the tag of a minor version, for the choice of a tag in the installation guide and for a fix of the runtime in the guide to releases. "Documented update steps" tells the tag with the full version and the tag of a minor version apart.

## Impact

- Release: `.github/workflows/release.yaml` and the scripts next to it in `.github/scripts/`. The change takes effect with the next release.
- Documentation: `docs/operating/installation.md`, `docs/maintenance/releases.md`, `docs/decisions/` and sections 7 and 9 of `docs/arc42/`.
- No change to server, client, image or flake and no new dependency.
