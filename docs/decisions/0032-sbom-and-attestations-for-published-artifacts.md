# ADR 0032: SBOM and attestations for published artifacts

## Context

Each artifact holds the notices of its dependencies as text for people, as [ADR 0017](0017-third-party-notices-in-every-artifact.md) says. No scanner reads them, and the image has no package database that a scanner could read instead.

A release holds checksums next to its archives. Whoever replaces an archive can replace them too.

A release puts the manifests per architecture under a new index, as [ADR 0021](0021-published-artifacts-their-tags-and-the-project-version.md) describes.

## Decision

We will give each image per architecture and each release archive one SBOM in CycloneDX as JSON, which the build produces from the sources of the notices. The artifact carries it next to its notices, and a release holds the one of each archive as a file.

We will attest the build provenance and the SBOM on the digest of each archive and of each image manifest before the index of the commit exists. A release publishes only artifacts whose attestations it has verified.

## Status

Accepted. It adds to the artifacts of [ADR 0021](0021-published-artifacts-their-tags-and-the-project-version.md) and supersedes no record.

## Consequences

Operators can scan an artifact and prove which workflow published it.

The index of an image has no attestation, so an operator verifies the manifest of an architecture.

Verification depends on GitHub and Sigstore.

A commit without attestations cannot become a release.

Whoever controls the workflow `publish` on `main` can still attest anything.
