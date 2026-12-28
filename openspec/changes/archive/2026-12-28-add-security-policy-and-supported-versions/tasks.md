# Tasks

## 1. Tests with PostgreSQL 15

- [x] 1.1 Add `postgresql_15` to `toolsOf` in `flake.nix`, let `testServices` take the package of PostgreSQL and add the check `oldestPostgresqlTests` to `integrationChecks`, with the commands of `serverIntegrationTests`. Name the PostgreSQL license in the commit. Verify that `nix build .#checks.<system>.oldestPostgresqlTests` passes and that its tests run against PostgreSQL 15, for example with `nix derivation show`, while `serverIntegrationTests` still uses 17.
- [x] 1.2 Describe the check in the row `integration` of the targets and in the list of checks that only Nix runs in `CONTRIBUTING.md` and under "Build and end-to-end tests" in `docs/maintenance/ci.md`. Verify that both name the check and that a run without Nix does not claim it.

## 2. Security policy

- [x] 2.1 Write `SECURITY.md` in the root with the link to the private report, the request not to open a public issue and the version that gets a fix, linked for the release that brings it to "What a version promises" in the installation guide. Add it to the table "Documentation" in `README.md`. Verify against the scenarios of "Private report of a vulnerability" and with `python3 dev/markdown_links.py`.
- [x] 2.2 Add private vulnerability reporting to the table in `docs/maintenance/repository-settings.md`. Verify that the row names where the setting is.
- [x] 2.3 Add `SECURITY.md` to `pathsWithoutBuild` in `.github/scripts/ci-paths.mjs`. Verify that `node --test .github/scripts/plan-ci.test.mjs` passes.

## 3. Guides for operators

- [x] 3.1 Compare the oldest browsers in `design.md` with the default target of the installed Vite and with the compatibility page of Tailwind CSS, and look for another dependency in the bundle of the client that documents a higher limit. If a number differs, correct the table in `design.md`.
- [x] 3.2 Add the section "Requirements" before "NixOS" in `docs/operating/installation.md` with the supported versions of PostgreSQL and the browsers. Verify against the scenarios of "Supported versions of PostgreSQL" and "Supported browsers".
- [x] 3.3 Change the sentences about fixes under "What a version promises" in the same guide. Verify against the scenario "Read which releases get fixes" and that `SECURITY.md` links there instead of repeating the rule.

## 4. Guides for maintainers

- [x] 4.1 Say under "Choose the version" in `docs/maintenance/releases.md` when the oldest supported version of PostgreSQL rises and which places to change, which are the installation guide, the check and the package in `flake.nix` and the requirements of `service-operation` through the delta of an OpenSpec change. Link to the installation guide for the version and the date. Name the raise in the steps under "Publish a release" too, with a link to the rule. Verify against the scenario "Read when the version rises".
- [x] 4.2 Say in `docs/maintenance/dependency-updates.md` that a new major version of Vite or Tailwind CSS can raise the oldest browsers, that an update of another library in the bundle can do so too and that the numbers in the installation guide follow. Verify that the text links to the section "Requirements".

## 5. Architecture documentation

- [x] 5.1 Update "Versions" in `docs/arc42/08-cross-cutting-concepts.md` with the releases that get fixes and the rules for PostgreSQL and browsers with their reasons and rejected alternatives, and link to the installation guide for the numbers. Verify that no sentence there still says that only the newest release gets fixes.
- [x] 5.2 Say in the table of "Testing" in the same file that the levels "Adapter" and "Server integration" also run on the oldest supported version of PostgreSQL. Verify that the text names no command and no job.

## 6. Browsers that the guide names

- [x] 6.1 Replace `URL.canParse` in `client/src/routes/_organizer/settings/-components/settingValues.ts` with a check that the oldest browsers in the guide know, with a regression test. Verify that a search of the built bundle finds no other function that is newer than these browsers.
- [x] 6.2 Replace `URL.canParse` in `client/src/routes/sign-in/-components/RequestSignIn.tsx` too, with a helper in `client/src/lib/` that both pages use and a regression test.

## 7. Limits that the guides name

- [x] 7.1 Say in the installation guide when support for PostgreSQL 15 ends and, under "NixOS", how to get a supported version for the local database. Verify against the scenarios of "Supported versions of PostgreSQL".
- [x] 7.2 Say under "Migrations that wait" in `CONTRIBUTING.md` when a waiting migration runs on the oldest supported version of PostgreSQL.
