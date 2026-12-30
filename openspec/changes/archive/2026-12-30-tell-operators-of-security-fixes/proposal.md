# Proposal

## Why

The installation guide says with which release a security fix arrives, but not how an operator notices that release. A scanner on the host does not help, because it does not see the crates and npm packages inside the binary, and the release notes are not required to name a fixed vulnerability.

## What Changes

- The section "Updates" of the installation guide tells operators to watch the releases of the repository on GitHub and says that the release notes name each fixed vulnerability.
- The section "SBOM" of the installation guide shows how to check the SBOM of the installed version for known vulnerabilities, with a command to copy.
- The guide to releases asks maintainers to name each vulnerability that a release fixes and says where the text goes for a minor release and for a patch release.

Server, client and workflows stay as they are. A notice in Adunata about new releases, a scan that the project runs for operators and security advisories on GitHub for vulnerabilities in the project's own code are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: adds requirements for how operators learn of a release, how they check the SBOM and which vulnerabilities the release notes name. The requirement on release notes leaves room for that text in the notes of a patch release.

## Impact

- `docs/operating/installation.md`, sections "Updates" and "SBOM"
- `docs/maintenance/releases.md`, section "Publish a release"
- No code, API, dependency or workflow
