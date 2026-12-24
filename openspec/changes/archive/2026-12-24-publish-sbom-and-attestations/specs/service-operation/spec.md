# Spec Delta

## ADDED Requirements

### Requirement: SBOM of each artifact
Each OCI image per architecture and each release archive SHALL have one SBOM in CycloneDX as JSON that the build of the artifact produces. It SHALL name Adunata with its version and list each third-party crate compiled into the server for the target of the build and each client package that `client/pnpm-lock.yaml` resolves for the client, including transitive and peer dependencies. Tools of the build, such as compilers and pnpm, SHALL NOT be listed.

#### Scenario: Crates of the server
- **WHEN** an operator reads the SBOM of an artifact
- **THEN** it lists each third-party crate that `licenses.txt` of the same artifact names and that is compiled for the target of the build, with its version and package URL

#### Scenario: Crate that is not compiled
- **WHEN** `server/Cargo.lock` holds a crate that no enabled feature compiles for the target, such as `sqlx-mysql`
- **THEN** the SBOM does not list it

#### Scenario: Packages of the client
- **WHEN** an operator compares the SBOM with the packages of the client in `client/pnpm-lock.yaml`
- **THEN** the SBOM lists each of them with its version and package URL, and it does not list pnpm

#### Scenario: Schema
- **WHEN** the build produces an SBOM that violates the JSON schema of its CycloneDX version
- **THEN** the checks of the build fail

#### Scenario: Same input
- **WHEN** the same commit is built twice for the same architecture
- **THEN** both SBOMs are byte for byte the same

### Requirement: Role of a client package in the SBOM
The SBOM SHALL tell for each client package whether it is part of the bundle that browsers load. A package in the bundle SHALL have the scope `required` and every other package, which only build and test use or whose code the bundle leaves out, the scope `excluded`.

#### Scenario: Package in the bundle
- **WHEN** an operator looks up `react` in the SBOM
- **THEN** its scope is `required`

#### Scenario: Tool for build and test
- **WHEN** an operator looks up `vitest` in the SBOM
- **THEN** its scope is `excluded`

#### Scenario: Development dependency that reaches the browser
- **WHEN** a package is a development dependency but reaches the browser through the stylesheet, such as `tailwindcss`
- **THEN** its scope is `required`

#### Scenario: Runtime code of the bundler
- **WHEN** the bundler adds runtime code of its own to the bundle, as `vite` and `rolldown` do
- **THEN** the scope of its package is `required`

### Requirement: System packages in the SBOM of the image
The SBOM of an OCI image SHALL list each package from nixpkgs in the runtime closure of the image with its version. The SBOM of a release archive SHALL list none, because the distribution provides glibc and libgcc_s.

#### Scenario: Read the SBOM of the image
- **WHEN** an operator reads the SBOM of the image
- **THEN** it lists the packages that have a directory with license texts in `/share/licenses`, such as glibc and the CA bundle

#### Scenario: New package in the image
- **WHEN** a package from nixpkgs enters the runtime closure of the image without an entry in its SBOM
- **THEN** the checks of the build fail and name the package

### Requirement: Places of the SBOM
The release archive SHALL contain its SBOM as `sbom.cdx.json` next to `licenses.txt`, and the OCI image SHALL contain its own as `/share/licenses/sbom.cdx.json`. A release SHALL hold the SBOM of each archive as `adunata-<system>.cdx.json`, with the same bytes as the file in the archive.

#### Scenario: SBOM of a downloaded archive
- **WHEN** an operator downloads `adunata-x86_64-linux.tar.gz` and `adunata-x86_64-linux.cdx.json` of a release and unpacks the archive
- **THEN** `sbom.cdx.json` from the archive equals the downloaded SBOM

#### Scenario: SBOM of an image
- **WHEN** an operator copies the license directory out of the OCI image as the operating guide describes
- **THEN** it contains `sbom.cdx.json`

### Requirement: Attestations of published artifacts
For each commit that gets an index `sha-<commit>`, signed attestations SHALL exist for the build provenance and for the SBOM of both release archives and of both image manifests, bound to the digest of each artifact. They SHALL exist before the index does. The attested SBOM SHALL equal the SBOM inside the artifact.

#### Scenario: Verify an archive
- **WHEN** an operator verifies a release archive as the operating guide describes
- **THEN** the verification succeeds and names the workflow of this repository that published the archive

#### Scenario: Verify an image
- **WHEN** an operator verifies the manifest of a version for their architecture as the operating guide describes
- **THEN** the verification succeeds, although the index of the version is another one than the index of the commit

#### Scenario: Replaced archive
- **WHEN** someone replaces an archive and `SHA256SUMS` of a release and an operator verifies that archive
- **THEN** the verification fails

#### Scenario: Attestation fails
- **WHEN** an attestation of a commit cannot be created
- **THEN** the commit gets no index and `nightly` stays where it is

### Requirement: Verified attestations before a release
A release SHALL publish nothing until the build provenance and the SBOM of both archives and both image manifests are verified as attested by the workflow `publish` on `main` of this repository. A check of a tag without publishing SHALL verify them too.

#### Scenario: Attestation missing
- **WHEN** someone pushes a tag on a commit for which one of these attestations does not exist
- **THEN** nothing is published and the release workflow names the artifact and the kind of attestation

#### Scenario: Attested SBOM differs
- **WHEN** the attested SBOM of an archive or an image differs from the SBOM inside it, or the SBOM file next to an archive differs from the SBOM in the archive
- **THEN** nothing is published and the release workflow names the archive or the image

#### Scenario: Check without publishing
- **WHEN** a maintainer starts the release workflow by hand for a commit that meets every other condition of a release
- **THEN** it verifies the same attestations and publishes nothing

## MODIFIED Requirements

### Requirement: Releases
A release SHALL publish, under the version of the project, exactly the image and the archives that passed every check for its commit, without building them again. It SHALL attach the archives of both architectures and the SBOM of each archive with their SHA-256 checksums. Its version SHALL be the same in its tag, in the tags and the annotation `org.opencontainers.image.version` of its image and in the output of `adunata --version`.

#### Scenario: Version of a release
- **WHEN** an operator installs the release `v1.2.0` and runs `adunata --version`
- **THEN** the command prints version `1.2.0`

#### Scenario: Checksums of a release
- **WHEN** an operator downloads the archives of a release
- **THEN** the release holds a file `SHA256SUMS` with the SHA-256 checksum of each archive and of the SBOM of each archive

#### Scenario: Tag does not match the version
- **WHEN** someone pushes the tag `v1.2.0` on a commit whose project version is not `1.2.0`
- **THEN** nothing is published and the release workflow names the mismatch

#### Scenario: Tag on a commit that does not raise the version
- **WHEN** someone pushes a tag on a commit whose version is not higher than the version of its first parent
- **THEN** nothing is published and the release workflow names the reason

#### Scenario: Tag outside main
- **WHEN** someone pushes a tag on a commit that is not on `main`
- **THEN** nothing is published and the release workflow names the reason

#### Scenario: Tag on a commit without passed checks
- **WHEN** someone pushes a tag on a commit for which no run of all checks passed
- **THEN** nothing is published and the release workflow names the missing run

#### Scenario: Artifacts expired
- **WHEN** someone pushes a tag on a commit whose verified archives are no longer kept
- **THEN** nothing is published and the release workflow says that a new commit that raises the version is needed
