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
- **AND** it says that an operator who runs a version tag or a digest first changes `image` in the Compose file, and links to the steps that verify a digest

#### Scenario: Update of the release binary
- **WHEN** an operator with the release binary runs the commands of that section on a host with a running instance
- **THEN** the binary and the unit are those of the newer release and the service runs the newer release
- **AND** every file under `/etc/adunata` and every change made with `systemctl edit` is as before

#### Scenario: Archive of an earlier release
- **WHEN** an operator with the release binary reads that section and still has the archive of the earlier release, which has the same file name
- **THEN** it tells the operator to download the newer archive and its checksums into an empty directory and to verify the archive before the installation

#### Scenario: Operator who wants a backup
- **WHEN** an operator reads that section and wants a backup before the update
- **THEN** it links to the guide for backup and restore and says that the update needs none
