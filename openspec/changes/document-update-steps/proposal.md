# Proposal

## Why

The installation guide tells an operator to update by installing the newer release "the same way". For the release binary these steps copy the example settings over `/etc/adunata/adunata.env` and empty both password files, so an operator who follows the guide loses the configuration of a running instance.

## What Changes

- The section Updates of `docs/operating/installation.md` gives the steps of an update for the NixOS module, the container and the release binary, in place of the sentence that points back to the installation.
- The update of the release binary replaces only the binary and the unit. Every file under `/etc/adunata` stays as it is.
- The section says that an update needs no backup and links the guide to backup and restore for an operator who wants one.
- The section says how to check that a release contains a running commit from `main`, to look for new settings before the update and to confirm afterwards that Adunata runs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: a new requirement for documented update steps for each supported way to install. The requirement "Update without a backup" stays as it is.

## Impact

Only `docs/operating/installation.md` changes. Server, client, example unit, image and NixOS module stay as they are.
