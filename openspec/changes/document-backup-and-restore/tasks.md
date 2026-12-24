# Tasks

## 1. Guide for operators

- [x] 1.1 Write `docs/operating/backup.md` with the parts of a backup, the commands for a backup, the steps of a restore and the notices that design.md lists, for NixOS, the container and the release binary, and verify it against each scenario of "Documented backup", "Documented restore" and "Waiting mail after a restore" that names the guide
- [x] 1.2 Run the commands of the guide for the container once by hand, against a throwaway Compose project with the service `postgres` of the installation guide and a database that holds the migrations, and verify that the restore ends without an error, that `adunata` owns every table and that the old database is still there as `adunata_before_restore`. Then run the commands that return to the old database and verify that they keep the restored one as `adunata_restored`, and that the commands stop without a change when `adunata_before_restore` already exists before a restore or is missing before a return. Run the backup also with PostgreSQL stopped and twice at the same time, and verify that `adunata.dump` stays complete and that no temporary file is left. Remove the project afterwards
- [x] 1.3 Say in the section "Updates" of `docs/operating/installation.md` what a failed migration leaves behind, link the guide at the text about an older release without asking for a backup before an update, and verify with `python3 dev/markdown_links.py` that it prints nothing
- [x] 1.4 Name backup and restore in the row for `docs/operating/` in `README.md` and verify that the row still links to the folder

## 2. Proof of the restore

- [x] 2.1 Add the subtest that design.md describes to `nix/test.nix` with the commands of the guide for NixOS, and verify that it passes with `nix build .#checks.x86_64-linux.nixosVmTest` on Linux or `nix build .#vmChecks.nixos` on macOS with a Linux builder. Without either, verify that the test evaluates and say in the build report that only CI has run it
- [x] 2.2 Compare the commands in `docs/operating/backup.md` and `nix/test.nix` and verify that each command for backup and restore on NixOS is the same in both, apart from the `&&` between them. Only the commands that return to the old database are missing in the test
- [x] 2.3 Add the restored backup to the row "Installation" of the section "Testing" in `docs/arc42/08-cross-cutting-concepts.md` and verify that the row matches the subtest

## 3. Architecture documentation

- [x] 3.1 Say what a failed migration leaves behind and link the guide from the text about an older release in "Persistence and migrations" of `docs/arc42/08-cross-cutting-concepts.md`, remove the row about backup and restore from `docs/arc42/11-risks-and-technical-debt.md`, and verify that `python3 dev/markdown_links.py` prints nothing
