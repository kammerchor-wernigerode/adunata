# Tasks

All tasks change `docs/operating/backup.md`. The design gives the commands and the reasons.

## 1. Back up

- [ ] 1.1 Name the key of a secret manager in the row for NixOS and the protection it needs. Verify that the text says that a new host cannot create the password files without it
- [ ] 1.2 Name the condition under which the revision in `flake.lock` is the running release and what to note otherwise. Verify against the scenario "Running release on NixOS"
- [ ] 1.3 Save an image from no registry by the ID of the container's image, name the failure `No such image` with its way out and extend the condition for a missing container. Verify with a throwaway Compose project that the command saves the running image after `docker tag` moved its tag to another image

## 2. Prepare and restore

- [ ] 2.1 Start step 1 with stopping scheduled backups and copy jobs and with the copy `restore.dump`, and end it with the check that none is scheduled again. Read `restore.dump` in both commands of step 3. Verify that no command of the restore reads `adunata.dump` except the one that copies it
- [ ] 2.2 Have a new NixOS host put the key of a secret manager back and select the noted revision before the build. Verify that the command for the revision appears only once in the guide
- [ ] 2.3 Say in step 1 to set `image` to the ID or tag that `docker load` prints. Verify with the file from task 1.3 that Compose starts the loaded image by its ID
- [ ] 2.4 Add the list of databases, the three cases and the commands to go on to step 2, for NixOS with the release binary and for the container. Verify the container form in a throwaway PostgreSQL for a missing, an empty and a migrated `adunata`: the restore succeeds and `adunata_before_restore` keeps its data

## 3. Start, return and clean up

- [ ] 3.1 Add `public-url` to the paragraph about trying out a backup, with what fails otherwise and where the links of waiting mail point. Verify the statements against `server/access/adapters/src/origin.rs`
- [ ] 3.2 Rewrite the return in step 4 so that NixOS selects the release and undoes confinement and raised retention periods in one rebuild after the rename, with the reason. Verify that no sentence suggests a rebuild before all of these changes
- [ ] 3.3 Say at the end of step 4 when to start scheduled backups again and that a trial host keeps them off, and delete `restore.dump` in step 5. Verify that both statements cover the case of a return to the old database

## 4. Whole guide

- [ ] 4.1 Read the guide once from top to bottom for each installation method and fix every step that contradicts a scenario of this change. Verify that `python3 dev/markdown_links.py` prints nothing
