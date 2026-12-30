# Spec Delta

## ADDED Requirements

### Requirement: Documented notice of a release
The installation guide SHALL tell operators how they learn of a new release, also of one that fixes a vulnerability.

#### Scenario: Learn of a release with a security fix
- **WHEN** an operator reads the section about updates in the installation guide
- **THEN** it tells the operator to watch the releases of the repository on GitHub and names the choices "Watch", "Custom" and "Releases"
- **AND** it says that the release notes name each vulnerability that the release fixes and that the mail about a patch release can lack them

#### Scenario: Start from the security policy
- **WHEN** an operator follows the link to the updates from `SECURITY.md`
- **THEN** it leads to that section, and `SECURITY.md` does not repeat how to watch the releases

### Requirement: Documented check of the SBOM
The installation guide SHALL show how an operator checks the SBOM of the installed version for known vulnerabilities, with a complete command for a scanner. It SHALL say what the check does not cover.

#### Scenario: Check the installed version
- **WHEN** an operator runs the command from the section about the SBOM on the SBOM file of a release
- **THEN** the scanner reads the crates and the packages of the client from the file and reports their known vulnerabilities

#### Scenario: Find the SBOM of the installed version
- **WHEN** an operator with the release archive, the container or the NixOS module reads that section
- **THEN** it says where the SBOM of the installed version is
- **AND** it says that the SBOM has to be the one of the version that runs and not of the newest one
- **AND** for the container it gives a command that copies the file out of the container that runs and replaces the file of an earlier check

#### Scenario: Scanner on the host
- **WHEN** an operator who scans the host reads that section
- **THEN** it says that such a scan does not replace the check, because it does not see the crates and npm packages inside the binary

#### Scenario: System packages of the image
- **WHEN** an operator with the container reads that section
- **THEN** it says that the scanner of the command skips the system packages of the image, so a result without a finding says nothing about them

#### Scenario: Finding in a package that does not reach the browser
- **WHEN** the scanner reports a package with the scope `excluded`
- **THEN** the section says that the package is not part of the client that browsers load and that a scanner can report it nevertheless
- **AND** it says how to find the scope of the reported version, also for a package whose name starts with `@`

#### Scenario: Check that failed
- **WHEN** the scanner of the command exits with a status other than 0 and 1
- **THEN** the section says that the check failed and says nothing about vulnerabilities

### Requirement: Release notes name fixed vulnerabilities
The release notes SHALL name each vulnerability known to the project that the release fixes, in Adunata or in a dependency that ships with it. The guide to releases SHALL say so and say how a maintainer adds the text to a minor release and to a patch release.

#### Scenario: Fix in a dependency
- **WHEN** a release updates a dependency that ships and the update fixes a known vulnerability
- **THEN** its release notes name the dependency and the identifier of the vulnerability

#### Scenario: Old version left in a build tool
- **WHEN** a release ships a fixed version of a client package and its SBOM still lists the vulnerable version with the scope `excluded`
- **THEN** the guide to releases tells the maintainer to name the vulnerability as fixed

#### Scenario: Patch in nixpkgs without a new version
- **WHEN** a release brings a revision of nixpkgs that patches a vulnerability in a system package of the image and keeps its version
- **THEN** the guide to releases leads the maintainer to the commit that names the vulnerability

#### Scenario: Fix outside the SBOM
- **WHEN** a release brings a version of the Rust standard library or of the code copied from shadcn that fixes a known vulnerability
- **THEN** its release notes name it, and the guide to releases says where a maintainer finds the advisories

#### Scenario: Update that stops short of the fix
- **WHEN** a release updates a dependency to a version that the vulnerability still affects
- **THEN** the guide to releases tells the maintainer not to name the vulnerability as fixed

#### Scenario: Fix in Adunata
- **WHEN** a release fixes a vulnerability in the code of Adunata that has no identifier
- **THEN** its release notes say in a sentence what the vulnerability allowed

#### Scenario: Minor release
- **WHEN** a maintainer reads in the guide to releases how to publish a minor release that fixes a vulnerability
- **THEN** it says that the text goes into the message of the tag

#### Scenario: Patch release
- **WHEN** a maintainer reads in the guide to releases how to publish a patch release that fixes a vulnerability
- **THEN** it says to add the text to the notes of the release on GitHub right after the release is published

#### Scenario: Stable release after a pre-release
- **WHEN** a pre-release fixed a vulnerability of the stable release before it and the stable release of the same version follows
- **THEN** the notes of the stable release name the vulnerability too

#### Scenario: First stable release
- **WHEN** a maintainer publishes the first stable release, which only pre-releases precede
- **THEN** the guide to releases says to compare it with the pre-release before it

#### Scenario: Release without a fixed vulnerability
- **WHEN** a release fixes no known vulnerability
- **THEN** its release notes need no text about vulnerabilities

## MODIFIED Requirements

### Requirement: Release notes name what needs action
The release notes of a minor release, also of a pre-release with the patch version 0, SHALL start with the section "Before you update". The section SHALL name every action that the update needs from an operator or say that it needs none. It SHALL name what the release deprecates and the release from which that is gone. The release process SHALL refuse such a release without that text. The release notes of a patch release SHALL NOT hold that section.

#### Scenario: Release that removes a setting
- **WHEN** a maintainer publishes `v2027.2.0`, which removes a setting
- **THEN** its release notes start with "Before you update" and name the setting and what to do

#### Scenario: Release that deprecates a setting
- **WHEN** a maintainer publishes `v2027.2.0`, which deprecates a setting
- **THEN** its release notes name the setting under "Before you update", what replaces it and the release from which it is gone

#### Scenario: Release without an action
- **WHEN** a maintainer publishes `v2027.2.0`, which needs no action
- **THEN** its release notes start with "Before you update" and say that the update needs no action

#### Scenario: Missing text
- **WHEN** a maintainer tags `v2027.2.0` and gives no text for that section
- **THEN** nothing is published and the message says how to give the text

#### Scenario: Tag without a message of its own
- **WHEN** a maintainer pushes `v2027.2.0` as a tag that carries no message of its own
- **THEN** nothing is published, and the message of the commit does not become the text

#### Scenario: Signed tag
- **WHEN** a maintainer pushes `v2027.2.0` as a signed tag with a message
- **THEN** the release notes hold the message and not the signature

#### Scenario: Pre-release
- **WHEN** a maintainer tags `v2027.2.0-rc.1` and gives no text
- **THEN** nothing is published and the message says how to give the text

#### Scenario: Patch release
- **WHEN** a maintainer tags `v2027.2.1`, with or without a message
- **THEN** the release is published, and the release process puts only the generated part into its release notes
- **AND** a maintainer can add the fixed vulnerabilities to them afterwards

#### Scenario: Second attempt after a draft
- **WHEN** a run left a draft of the release and a maintainer pushes the tag again with another text
- **THEN** the published release holds the text of the tag that was pushed last
