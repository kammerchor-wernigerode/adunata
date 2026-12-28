# Spec Delta

## ADDED Requirements

### Requirement: Tag of a minor version
The image tag `<year>.<minor>` SHALL name the release with the highest version among the public releases of that minor version without a pre-release part. The first such release SHALL create it. No image tag SHALL name the year alone.

#### Scenario: First stable release of a minor version
- **WHEN** the release `2027.1.0` is published and no tag `2027.1` exists
- **THEN** `2027.1` names the index of `2027.1.0` with the same digest
- **AND** `2027.0` stays where it was

#### Scenario: Patch release
- **WHEN** `2027.0` names `2027.0.0` and the release `2027.0.1` is published
- **THEN** `2027.0` names `2027.0.1`
- **AND** the tag `2027.0.0` still names the same digest as before

#### Scenario: Patch release of an older minor version
- **WHEN** `latest` and `2027.1` name `2027.1.0` and the release `2027.0.2` is published
- **THEN** `2027.0` names `2027.0.2`
- **AND** `2027.1` and `latest` still name `2027.1.0`

#### Scenario: Lower patch release published late
- **WHEN** `2027.0` names `2027.0.2` and the release workflow runs for `2027.0.1`, for the first time or again
- **THEN** `2027.0` still names `2027.0.2` and the workflow says that the tag stays there

#### Scenario: Minor versions with the same first digit
- **WHEN** `2027.10.0` is public and the release `2027.1.1` is published
- **THEN** `2027.1` names `2027.1.1` and `2027.10` still names `2027.10.0`

#### Scenario: Pre-release
- **WHEN** the release `2027.1.0-rc.1` is published and no stable release of that minor version exists
- **THEN** no tag `2027.1` exists

#### Scenario: Releases of two minor versions at the same time
- **WHEN** the release workflow runs for `2027.0.2` and for `2027.1.0` at the same time
- **THEN** neither run cancels the move of the other one's tag

### Requirement: Documented choice of an image tag
The installation guide SHALL say which image tag an operator follows for which purpose.

#### Scenario: Compare the tags
- **WHEN** an operator reads the table of image tags in the installation guide
- **THEN** it says that the tag of a full version never moves
- **AND** it says that the tag of a minor version, such as `2027.0`, brings each patch release, which needs no action, and no minor release
- **AND** it says that `latest` also brings minor releases, which may need an action
- **AND** it says that `nightly` suits test instances and not production

#### Scenario: Read what the tag of a minor version misses
- **WHEN** an operator reads in the installation guide about the tag of a minor version
- **THEN** it says that the tag gets no more fixes once a newer minor version is out and that the operator then reads "Before you update" and changes the tag

### Requirement: Documented fix of the runtime
The guide to releases SHALL say that a fix of a package of the runtime in the image is a patch release with a version of its own.

#### Scenario: Read how to publish a fix of the runtime
- **WHEN** a maintainer reads in the guide to releases how to publish a fix of glibc or of the CA certificates in the image
- **THEN** it says that a new commit updates `flake.lock` and raises the patch version, and that nobody publishes another image under an existing version
- **AND** it says that a newer glibc inside the image needs no minor release, unlike a newer glibc that the release archive needs from the host

#### Scenario: Read which tags a release moves
- **WHEN** a maintainer reads the table of jobs in the guide to releases
- **THEN** it names the job that moves the tag of the minor version
- **AND** the guide says that a pre-release leaves this tag and `latest` alone

## MODIFIED Requirements

### Requirement: Documented update steps
The operating documentation SHALL give the steps of an update for each supported way to install Adunata. The steps SHALL keep the settings and the secrets of the instance.

#### Scenario: Update on NixOS
- **WHEN** an operator with the NixOS module reads the section about updates in the installation guide
- **THEN** it gives the commands that update the flake input of Adunata and rebuild the system
- **AND** it says that an input without a tag follows the newest commit on `main` and how to select a release

#### Scenario: Update of the container
- **WHEN** an operator with the container reads that section
- **THEN** it gives the commands that pull the image and recreate the container of Adunata
- **AND** it says that an operator who runs the tag of a full version first changes `image` in the Compose file
- **AND** it says that the commands alone bring the newest patch release to an operator who runs the tag of a minor version, and that this operator changes `image` to move to another minor version
- **AND** it says that an update by a tag that moves, such as `latest` or the tag of a minor version, does not verify the image, and links to the steps that verify a digest
- **AND** it says how to update a container that runs without Compose

#### Scenario: Change from a commit on `main` to a release
- **WHEN** an operator who runs a commit from `main`, through the flake input or an image with the tag `nightly` or `sha-<commit>`, reads that section
- **THEN** it says that the release must contain the running commit
- **AND** it says where to read the running commit and how to check that a release contains it

#### Scenario: Update of the release binary
- **WHEN** an operator with the release binary runs the commands for the release binary on a host with a running instance
- **THEN** the binary and the unit are those of the newer release and the service runs the newer release
- **AND** every file under `/etc/adunata` and every drop-in that `systemctl edit` writes without `--full` is as before
- **AND** copies of the earlier binary and unit are in the directory of the archive
- **AND** the section says before the commands that install that changes made in the unit file itself are lost, also those made with `systemctl edit --full`, and shows how to find them

#### Scenario: Archive of an earlier release
- **WHEN** an operator with the release binary reads that section and still has the archive of the earlier release, which has the same file name
- **THEN** it tells the operator to download the newer archive and its checksums into an empty directory and to verify the archive before the installation

#### Scenario: Newer release with a new setting
- **WHEN** an operator reads that section before the update
- **THEN** it tells the operator to read "Before you update" in the release notes of each minor release that the update reaches or skips
- **AND** it says that a patch release needs no such step

#### Scenario: Confirmation of an update
- **WHEN** an operator has run the commands for one of the ways to install
- **THEN** the section says that they can end although Adunata fails to start, and names the health endpoint and the log to check

#### Scenario: Operator who wants a backup
- **WHEN** an operator reads that section and wants a backup before the update
- **THEN** it links to the guide for backup and restore and says that the update needs none
