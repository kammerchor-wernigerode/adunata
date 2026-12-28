# Proposal

## Why

No document tells a person who finds a vulnerability how to report it in private. An operator cannot read which versions of PostgreSQL and which browsers Adunata supports, and no test shows that the server works with a PostgreSQL older than 17.

## What Changes

- A new `SECURITY.md` names the private vulnerability reporting of GitHub as the way to report a vulnerability and says which releases get a fix.
- The operating documentation says that the newest minor version gets fixes as a patch release. It says today that the newest release gets them and that a fix can arrive with a minor release. The second part stays as the exception it is.
- The installation guide names PostgreSQL 15 and newer as supported and says what holds for an older version.
- The installation guide names the browsers that Adunata supports, the rule "Baseline Widely Available" and the oldest versions that the client is built for.
- The guide to releases says when the oldest supported version of PostgreSQL rises and what to change then.
- The checks run the integration tests of the server with PostgreSQL 15 too.
- The settings page saves the addresses of the legal pages and the sign-in page accepts an address with an international domain in every browser version that the guide names. Both fail today in Chrome and Edge before 120 and in Safari before 17.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: New requirements for reporting a vulnerability, for the supported versions of PostgreSQL and for the supported browsers. "Documented meaning of a version" names the newest minor version as the one that gets fixes.

## Impact

- Documentation: `SECURITY.md`, `README.md`, `CONTRIBUTING.md`, `docs/operating/installation.md`, `docs/maintenance/` and section 8 of `docs/arc42/`.
- Checks: one more check in `flake.nix`, which the target `integration` contains, and `SECURITY.md` in `.github/scripts/ci-paths.mjs`.
- Client: the check of an address in the settings form and on the sign-in page.
- No change to the code of the server, to the API or to the workflows. PostgreSQL 15 from nixpkgs becomes one more tool for tests. It is under the PostgreSQL license, which the OSI approves.
