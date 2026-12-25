# Tasks

All tasks change `docs/operating/backup.md`. Task 2.1 also changes the subtest for the restore in `nix/test.nix`. Task 3.3 also changes the link to step 5 in `docs/operating/personal-data.md`. The design gives the commands and the reasons.

## 1. Back up

- [x] 1.1 Name the key of a secret manager in the row for NixOS and the protection it needs. Verify that the text says that a new host cannot create the password files without it
- [x] 1.2 Name the condition under which the revision in `flake.lock` is the running release and what to note otherwise. Verify against the scenario "Running release on NixOS"
- [x] 1.3 Save an image from no registry by the ID of the container's image, name the failure `No such image` with its way out, extend the condition for a missing container and save the current image under another name during a restore. Verify with a throwaway Compose project that the command saves the running image after `docker tag` moved its tag to another image

## 2. Prepare and restore

- [x] 2.1 Start step 1 with stopping scheduled backups and copy jobs, on NixOS also in the configuration, then what to do with a leftover `restore.dump` and then the copy `restore.dump`. End it with the check that none is scheduled again. Read `restore.dump` in both commands of step 3 and have the subtest "Back up and restore on NixOS" copy and read it too. Verify that no command of the restore reads `adunata.dump` except the one that copies it
- [x] 2.2 Have a new NixOS host put the key of a secret manager back and select the noted revision before the build. Verify that the command for the revision appears only once in the guide
- [x] 2.3 Say in step 1 to set `image` to the ID or tag that `docker load` prints. Verify with the file from task 1.3 that Compose starts the loaded image by its ID
- [x] 2.4 Add the list of databases, the three cases and the commands to go on to step 2, before the commands that set the database aside, for NixOS with the release binary and for the container. Verify the container form in a throwaway PostgreSQL for a missing, an empty and a migrated `adunata`: the restore succeeds and `adunata_before_restore` keeps its data. Verify also that the check for an empty `adunata` lists a table under another name and that an error does not look like an empty database

## 3. Start, return and clean up

- [x] 3.1 Add `public-url` to the paragraph about trying out a backup, with what fails otherwise and where the links of waiting mail point. Verify the statements against `server/access/adapters/src/origin.rs`
- [x] 3.2 Rewrite the return in step 4 so that NixOS selects the release and undoes confinement, raised retention periods and `public-url` in one rebuild after the rename, with the reason. Verify that no sentence suggests a rebuild before all of these changes
- [x] 3.3 Say at the start of step 5 when to start scheduled backups again and that a trial host keeps them off, and delete `restore.dump` in the same step. Verify that both statements cover the case of a return to the old database

## 4. Whole guide

- [x] 4.1 Read the guide once from top to bottom for each installation method and fix every step that contradicts a scenario of this change. Verify that `python3 dev/markdown_links.py` prints nothing
