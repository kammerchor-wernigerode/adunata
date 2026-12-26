# Spec Delta

## ADDED Requirements

### Requirement: Documented update steps
The operating documentation SHALL give the steps of an update for each supported way to install Adunata. The steps SHALL keep the settings and the secrets of the instance.

#### Scenario: Update on NixOS
- **WHEN** an operator with the NixOS module reads the section about updates in the installation guide
- **THEN** it gives the commands that update the flake input of Adunata and rebuild the system
- **AND** it says that an input without a tag follows the newest commit on `main` and how to select a release

#### Scenario: Update of the container
- **WHEN** an operator with the container reads that section
- **THEN** it gives the commands that pull the image and recreate the container of Adunata
- **AND** it says that an operator who runs a version tag first changes `image` in the Compose file
- **AND** it says that an update by the tag `latest` does not verify the image, and links to the steps that verify a digest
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
- **THEN** it tells the operator to compare the settings of the instance with the configuration reference of the newer release

#### Scenario: Confirmation of an update
- **WHEN** an operator has run the commands for one of the ways to install
- **THEN** the section says that they can end although Adunata fails to start, and names the health endpoint and the log to check

#### Scenario: Operator who wants a backup
- **WHEN** an operator reads that section and wants a backup before the update
- **THEN** it links to the guide for backup and restore and says that the update needs none
