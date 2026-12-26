# Proposal

## Why

The guide in `docs/operating/backup.md` leaves out steps for cases that an operator can meet. In two of them the operator loses the backup or the mail of members, and in six more the guide stops or misleads them.

## What Changes

- The restore stops scheduled backups first and reads a copy of the dump under another name, so that no later backup replaces it.
- On NixOS, the return to the old database selects the earlier release and undoes every setting changed for the restore in one rebuild.
- A try-out on another host sets `public-url` to the address of that host.
- A new NixOS host builds the revision that was noted with the dump, not the one in the `flake.lock` of the backup.
- The guide names the condition under which `flake.lock` holds the running release.
- The table of settings and secrets names the key of a secret manager on NixOS.
- Step 2 says how to go on after an interrupted restore and what to do with a leftover `adunata_restored`.
- With the container, the guide saves an image from no registry by the ID of the image that runs.

Adunata itself does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: "Documented backup" and "Documented restore" gain scenarios for these cases.

## Impact

- Documentation: `docs/operating/backup.md` and the link to its step 5 in `docs/operating/personal-data.md`.
- Test: the subtest "Back up and restore on NixOS" in `nix/test.nix` restores from the copy `restore.dump`, as the guide does.
- No code, setting or dependency changes.
