# Design

## Context

See proposal.md for the motivation. These facts shape the approach:

- `ci.yaml` builds the artifacts with Nix and uploads them. `publish.yaml` runs after it, pushes both image manifests and then creates the index `sha-<commit>`. When the index exists already, it changes nothing. The digests of the manifests are known only there.
- `release.yaml` promotes these bytes. It creates a new index for the version, but the manifests per architecture keep their digests.
- `flake.nix` already knows what the artifacts contain. `crateNotices` runs `cargo about`, the plugin `third-party-notices` in `client/vite.config.ts` knows the packages in the bundle, and `imagePackages` lists the packages from nixpkgs in the image. The check `imageClosure` fails when that list differs from the closure.
- A build in the sandbox of Nix has no network and no access to the Nix daemon.

### Trial of the tools

Each candidate ran against the lock files of this repository in the versions of the pinned nixpkgs.

|Part|Candidate|Result|
|-|-|-|
|Closure|`sbomnix` 1.10.0|Fails in the sandbox, because it asks the Nix daemon. Outside it, a store path yields packages without licenses and without the metadata of nixpkgs.|
|Crates|`cargo cyclonedx` 0.5.10|Lists crates that are never compiled, such as `sqlx-mysql`, `sqlx-sqlite` and `libsqlite3-sys`, because it reads the feature resolution of `cargo metadata`. A scanner would report their vulnerabilities. It also writes one file per crate of the workspace and paths of the build directory.|
|Crates|`cargo auditable` 0.7.7|Not run against the server. It embeds its list in the binary, so it changes the published binary, and another tool has to turn the list into CycloneDX.|
|Crates|`cargo about` 0.9.0, in the flake already|`--format json --target <triple>` lists 216 third-party crates, exactly those that `cargo tree` resolves for normal dependencies on Linux.|
|Client|`pnpm sbom` of pnpm 12.29.0, in the flake already|Lists all 680 packages of the client in `pnpm-lock.yaml` and leaves out only pnpm and its platform binaries. Runs in the sandbox with `--lockfile-only`. It tells development from production dependencies, which is not the same as the bundle.|
|Client|`cdxgen` 13.7.0|Not run, because `pnpm sbom` covers the lock file without a new tool.|
|Validation|`cyclonedx-cli` 0.32.0|Needs .NET and did not build on the development machine.|
|Validation|`cyclonedx-python-lib` 11.12.0|Validates against the bundled schema without network, accepted a merged SBOM of the trial and rejected a broken one.|

The merged SBOM of the trial was about 600 kB, or 85 kB compressed. The scanner `grype` read it.

## Goals / Non-Goals

**Goals:**

- The SBOM comes from the same sources as the notices, so the two cannot drift apart.
- An index in the registry means that all attestations of its artifacts exist.

**Non-Goals:**

- A scan of the SBOM for vulnerabilities in CI
- A graph of the dependencies. The SBOM is a list.
- Components for the Rust standard library and for the code copied from shadcn. Neither is a crate or a package that a lock file resolves. The notices cover both, and the installation guide names the gap.
- Licenses of the client packages. `pnpm sbom --lockfile-only` reads no manifests and the lock file holds no licenses. The notices name the license of each bundled package, and the installation guide names the gap.
- An SBOM for the NixOS module, which builds on the host of the operator
- An SBOM or an attestation for the index, for the tags that exist already or for the product site
- Attestations in the registry next to the image

## Decisions

### Existing tools and one script

`cargo about` lists the crates, `pnpm sbom` the client packages and `imagePackages` the packages of the image. `dev/sbom.py` merges them with the standard library of Python into one CycloneDX 1.6 document. It lives in `dev/`, so the check `scriptTests` and `factory/checks.sh` run its tests. The table above gives the reasons against the other tools.

- **Crates:** the output of `cargo about` for the one target of the build. This is the set of `licenses.txt`: crates compiled into the server, including procedural macros and without build dependencies, which are tools of the build like compilers. The crates of the workspace are Adunata itself, which the SBOM names once in `metadata.component`. Listed on their own, names such as `web` and `kernel` would match foreign crates on crates.io.
- **Client packages:** the output of `pnpm sbom --lockfile-only`, with the scope from the next decision.
- **Image packages:** name, version, licenses and, where nixpkgs names one, the CPE from `package.meta`, for scanners to match. The libraries of GCC get the runtime library exception in `imagePackages`, because nixpkgs leaves it out. The entries `gcc` and `xgcc` are two outputs of one package, so only `gcc` names the CPE and a scanner reports an advisory once. The package URL has the form `pkg:nix/<name>@<version>`. `imagePackages` stays the one list, so `imageClosure` proves the SBOM complete too.

A package URL encodes `+` in a version as `%2B`, as in `toml 1.2.3+spec-1.1.0`. The URLs of the client packages stay as pnpm writes them. `dev/sbom.py` decodes them before it compares them with the bundle, because pnpm may leave `+` as it is. A plain license of an image package is an SPDX identifier, which the schema checks, and only a license with an exception or an operator is an expression. The license of a crate is always an expression, as `cargo about` reports it, and the schema does not check the identifiers in it. The license of Adunata comes from `server/Cargo.toml`, like its version.

### Scope of a client package from the bundle

`tailwindcss` and `shadcn` are development dependencies and still reach the browser, while many production dependencies leave no code in the bundle. The flag of pnpm would therefore be wrong in both directions. The plugin `third-party-notices` already has the exact list, the bundled packages plus `stylesheetPackages`. Vite and rolldown also add runtime code to the bundle, in virtual modules that the license list of Vite skips. `client/notices.json` names both under `bundlerPackages`, so the notices and the list cover them. An integration test fails when a virtual module of the bundle whose ID starts with the name of a package and a slash, such as `vite/preload-helper.js`, comes from a package without a notice. It does not see a virtual module with another form of ID. The notice of rolldown includes its `THIRD-PARTY-LICENSE`, because that file holds the notice of esbuild, whose helpers those in the runtime of rolldown resemble. A build into `client/dist` also writes their names and versions to `client/node_modules/.bundled-packages.json`, where Git ignores them and the server does not embed them. `dev/sbom.py` gives these packages the scope `required` and every other one `excluded`. It fails when a bundled package is missing from the output of pnpm.

### Reproducible document

The archive and the image contain the SBOM, so it must not change between two builds. `dev/sbom.py` writes no timestamp, sorts the components and derives `serialNumber` as a UUID of version 5 from the content. `actions/attest-sbom` refuses a CycloneDX file without `serialNumber`.

### Two documents per architecture

The SBOM of the image is the one of the archive plus the packages of the image. The archive has none of them, because it uses glibc and libgcc_s of the distribution. The file next to the archives of a release is the SBOM of the archive. The SBOM of the image is in the image and in its attestation. A second file per architecture in the release would invite an operator to read the wrong one.

The check `sbom` in the target `build` runs `dev/validate_sbom.py`, which validates both documents against the schema with `cyclonedx-python-lib`. It runs on Linux, like `imageClosure`.

### Handover from CI

`releaseArchive` also contains `adunata-<system>.cdx.json` and `adunata-<system>.cdx.json.sha256`. The checksum is a file of its own, because `publish.yaml` reads the first field of `adunata-<system>.tar.gz.sha256` as the checksum of the archive. The flake exports the SBOM of the image as the package `imageSbom`, and the job `build` uploads it as `image-<system>.cdx.json` in the artifact of the image.

### Attestations before the index

The job `index` attests between the push of the manifests and the creation of the index. A run that fails in between leaves no index, so a new run starts over and attests again. A second attestation for the same digest does no harm. In the other order, a failure would leave an index without attestations, which later runs skip.

The job gains `id-token: write` and `attestations: write` and nothing else. It uses `actions/attest-build-provenance` v4.2.2 and `actions/attest-sbom` v4.1.0, pinned by commit, with the digest that the registry reports for each manifest. The attestations go to GitHub and not to the registry, where they would add untagged entries to the package.

### What the provenance proves

The signature proves that `publish.yaml` on `main` of this repository published the bytes. The commit in the provenance is the head of `main` when `publish` started, because a run by `workflow_run` always carries that commit. It can be newer than the commit that was built. The annotations `org.opencontainers.image.revision` and `ci-run` of the index name the built commit, and `release.yaml` checks them already. So no command and no guide compares the commit of the provenance.

### Verification in the release workflow

The job `check` runs `gh attestation verify` for both archives and both manifests of the index, once per predicate type `https://slsa.dev/provenance/v1` and `https://cyclonedx.org/bom`. It requires this repository, the signer workflow `publish.yaml` and the source ref `refs/heads/main`. It also compares each attested SBOM with the one inside the archive or the image, and the file next to an archive with the one inside. It reads the SBOM of an image with `docker create` and `docker cp`, which start nothing, so the runner needs no emulation for `arm64`. It accepts a match with any verified attestation, because a repeated run leaves several. The job gains `attestations: read`. The job `publish` needs `check`, so nothing is written before.

### Guide for operators

`gh attestation verify` on a tag looks for an attestation of the index, which has none. The guide therefore reads the digest of the manifest for the architecture from the index first, verifies that digest and tells the operator to run the image by it. It says that `gh` needs a sign-in to GitHub.

### Records and arc42

The SBOM and the attestations add to the published artifacts of ADR 0021, so they change the content of an existing record and get one, drafted below. The choice of tools and the order of steps in the workflows are build and CI and get neither a record nor a section.

|Section|Change|
|-|-|
|4 Solution strategy|The row "Build and deployment" says that each published artifact has an SBOM and attestations and links the record.|
|7 Deployment view|The paragraph on the artifacts names where the SBOM is and links the record.|
|9 Architecture decisions|A row for the record|

### Draft of ADR 0032: SBOM and attestations for published artifacts

**Context.** Each artifact holds the notices of its dependencies as text for people. No scanner reads them, and the image has no package database that a scanner could read instead. A release holds checksums next to its archives, and whoever replaces an archive can replace them too. A release puts the manifests per architecture under a new index.

**Decision.** We will give each image per architecture and each release archive one SBOM in CycloneDX as JSON, which the build produces from the sources of the notices. The artifact carries it next to its notices, and a release holds the one of each archive as a file. We will attest the build provenance and the SBOM on the digest of each archive and of each image manifest before the index of the commit exists. A release publishes only artifacts whose attestations it has verified. This adds to the artifacts of ADR 0021 and supersedes no record.

**Status.** Accepted

**Consequences.** Operators can scan an artifact and prove which workflow published it. The index of an image has no attestation, so an operator verifies the manifest of an architecture. Verification depends on GitHub and Sigstore. A commit without attestations cannot become a release. Whoever controls the workflow `publish` on `main` can still attest anything.

## Risks / Trade-offs

- [No pull request can run `publish.yaml` or the verification in `release.yaml`, because both need a push to `main`] → zizmor checks the workflows. After the merge, a maintainer looks at the run of `publish` and runs the verify commands of the guide against its artifacts. The verification in `release.yaml` first runs in the trial run before the next release, because the workflow stops earlier for a commit that does not raise the version. The trial run publishes nothing.
- [`actions/attest-sbom` is deprecated in favor of `actions/attest`] → The issue names it, and it still works as a wrapper around `actions/attest`. A move changes only the name of the action, since the inputs are the same.
- [Sigstore or the API of GitHub is down] → `publish` fails before the index. A new run within a day finishes the work, as for every other failure of `publish`.
- [A scanner that ignores the scope reports tools for build and test] → The guide explains the scope.
- [An update of pnpm or `cargo about` changes its output] → The check `sbom` and the failure on a missing bundled package stop the build.

## Migration Plan

Nothing to migrate. The first push to `main` that builds Adunata gets attestations. An earlier commit cannot become a release any more, so a release needs a commit after this change. A revert of the change restores the former behavior, and attestations that exist stay valid.
