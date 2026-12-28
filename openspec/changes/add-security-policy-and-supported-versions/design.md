# Design

## Context

See proposal.md for the motivation. `testServices` in `flake.nix` starts PostgreSQL from `tools.postgresql_17` for `serverIntegrationTests` and for the tests on the schema of a newer release. `compose.yaml` runs 17 and the VM test runs the default of nixpkgs. The job `build` of CI builds the target `integration` on `x86_64-linux` and `aarch64-linux`, and `factory/checks.sh` builds it locally.

The pinned nixpkgs holds `postgresql_15`. The whole check `serverIntegrationTests` passed with it on the base of this change without a change to the server.

`client/vite.config.ts` sets no build target. Private vulnerability reporting is on in the repository on GitHub, but `docs/maintenance/repository-settings.md` does not list it.

## Goals / Non-Goals

**Goals:**

- A reader finds the way to report a vulnerability, the releases that get a fix and the supported versions, each in one place.
- A query that PostgreSQL 15 does not know fails the checks.

**Non-Goals:**

- No end-to-end tests in other browsers than Chromium.
- No check in Adunata that refuses an older version of PostgreSQL.
- No Browserslist configuration and no build target in `client/vite.config.ts`.
- No other version of PostgreSQL in `compose.yaml`, in the example of the installation guide or in the VM test.

## Decisions

### The issue settles what is supported

- Only the newest minor version of Adunata gets a fix for a vulnerability, as a patch release.
- Adunata supports PostgreSQL 15 and newer. A version that the PostgreSQL project no longer supports is not supported by Adunata either.
- An older version of PostgreSQL may work. The guide says that it is not tested and not supported.
- CI runs the integration tests of the server with PostgreSQL 15 too, the oldest supported version.
- Adunata supports the current versions of Firefox, Chrome, Safari and Edge, on desktop and on phones. The guide names the rule "Baseline Widely Available", which the build follows.
- The client does not use Browserslist, because nothing in the build would read it.

### A fix can still need a minor release

Releases come from `main`, and `docs/maintenance/releases.md` refuses a patch release once `main` holds a new migration or a changed setting. A fix is therefore a patch release of the newest minor version whenever `main` allows one. Otherwise it arrives with the next minor release, which is then the newest minor version. The installation guide names this exception, as it does today. Promising a patch release in every case was the alternative. It would need release branches, which section 8 of the architecture documentation rejects.

### `SECURITY.md` stays short and links

`SECURITY.md` lies in the root, where GitHub shows it under "Security". It links to `https://github.com/kammerchor-wernigerode/adunata/security/advisories/new`, asks not to open a public issue and says that only the newest minor version gets a fix. With which release the fix arrives, with the exception above, stays in the installation guide, which it links. Repeating that rule was the alternative, but two copies can contradict each other after a change. It promises no time for an answer and names no mail address, because the issue decides neither.

### One section holds the supported versions

`docs/operating/installation.md` gets the section "Requirements" before "NixOS", with PostgreSQL and the browsers. It applies to every way to install, so no way repeats it. The section "NixOS" only adds that NixOS derives the version of the local PostgreSQL from `system.stateVersion` and links back. A guide of its own was the alternative, but an operator needs these facts before the installation.

### The guide names the higher limit of Tailwind CSS

|Source|Chrome and Edge|Firefox|Safari, also on iOS|
|-|-|-|-|
|Vite 8.4.4, default target "Baseline Widely Available"|111|114|16.4|
|Tailwind CSS 4, as its documentation says|111|128|16.4|

The versions of Vite come from the installed package. Those of Tailwind CSS come from its [documentation](https://tailwindcss.com/docs/compatibility). Tailwind CSS needs the newer Firefox, so the guide names Chrome and Edge 111, Firefox 128 and Safari 16.4. The guide says that these are the oldest versions the client is built for, that support covers the current ones and that the automated tests run in Chromium only.

Vite and Tailwind CSS cover syntax and styles but add no missing function of the browser. The bundle of the client was searched for functions that are newer than these versions. The settings page called `URL.canParse`, which Chrome and Edge have from 120 and Safari from 17 on, so saving an address of a legal page failed without a message. The sign-in page called it for a domain with letters outside ASCII, so a person with such an address got no link. Both pages now use one helper in `client/src/lib/` that parses the address with `new URL`. Raising the versions in the guide was the alternative. It would shut out browsers for one function that has an equal replacement.

Vite fixes its versions for each of its major versions. `docs/maintenance/dependency-updates.md` therefore says to compare the numbers in the guide after a new major version of Vite or Tailwind CSS. An update of another library in the bundle can bring a call of a newer function too, so the guide names that case and points to the release notes of the library. A check that searches the bundle was the alternative. It would need a list of functions that someone keeps current, and it would report calls that a library guards.

### PostgreSQL 15 runs in a check of the flake

`serverIntegrationTests` gets a sibling, `oldestPostgresqlTests`, with the same commands and `postgresql_15`. It belongs to `integrationChecks`, so CI runs it on both architectures and `factory/checks.sh` runs it locally, without a new job or step. It reuses the compiled tests, so it adds the run of the tests and no compilation. `testServices` takes the package of PostgreSQL as an argument, so both checks share the setup. The derivation keeps a name that starts with `adunata`, which the cache of CI looks for.

A job of CI with a service container was the alternative. It would compile the tests a second time outside Nix and would not run locally. Replacing 17 by 15 was the other one. It would leave the version of the example and of development without these tests. The tests on the schema of a newer release stay on 17, because they check migrations against code and not versions of PostgreSQL. A waiting migration therefore runs on PostgreSQL 15 only once it moves to `server/migrations/`, which `CONTRIBUTING.md` says. No release holds it before that.

### The oldest version rises with a minor release

Support for a version ends on the day the PostgreSQL project ends it, and the installation guide names that day for the oldest version. The first minor release of Adunata after that day raises the oldest version in the guide and in the check. A patch release never raises it, because it needs no action from an operator. For version 15 that day is 2027-11-11. The release notes name the raise under "Before you update". `docs/maintenance/releases.md` holds this rule and the places to change and links to the installation guide for the version and the date. No check reminds a maintainer of the raise, so the steps to publish a release name it too and link to the rule. The pull request that raises the version adds an OpenSpec change with a delta, and the main spec follows when that change is archived.

### A change to `SECURITY.md` alone starts only the quick checks

No build reads the file, so it joins `pathsWithoutBuild`. The existing tests of `plan-ci.mjs` cover the rule, so the entry needs no test.

### Architecture documentation

Section 8, "Versions", changes its sentence about fixes, links to the installation guide for the release that brings a fix and gains the rules for the oldest PostgreSQL and for browsers with their reasons and rejected alternatives. It links to the installation guide for the numbers. Section 8, "Testing", says that the level "Server integration" and the level "Adapter" also run on the oldest supported version of PostgreSQL. No other section changes.

No decision needs a record. Support of versions has its place in section 8, and ADR 0004 stays as it is, because PostgreSQL remains the only database. The check of the flake is tooling for tests.

## Risks / Trade-offs

- [The target `integration` takes longer] → The tests of the server ran in about one minute with PostgreSQL 15 on a laptop, and nothing compiles again.
- [nixpkgs drops PostgreSQL 15 after its end] → The update of `flake.lock` then fails its checks. The guide to releases says what to raise.
- [The numbers of the browsers age] → The guide to dependency updates names the moment to compare them.
