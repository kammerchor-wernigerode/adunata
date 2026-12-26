# Spec Delta

## MODIFIED Requirements

### Requirement: Documented backup
The operating documentation SHALL describe how an operator backs up an instance for each supported installation method. It SHALL name the database, the settings and the secrets as the parts of a backup and say where each method keeps them. It SHALL say that a backup needs the same protection as the database.

#### Scenario: Parts of a backup
- **WHEN** an operator reads the guide for backup and restore
- **THEN** it names the database, the settings and the secrets and says for NixOS, the container and the release binary where settings and secrets live

#### Scenario: Back up a running instance
- **WHEN** an operator runs the backup command of the guide for their installation method while Adunata runs
- **THEN** they get one file with all data of the instance, which only their user can read, and Adunata keeps running

#### Scenario: Backup over an existing file
- **WHEN** an operator runs the backup command and a dump from an earlier backup exists that others can read
- **THEN** only the operator's user can read the new dump, and the earlier dump stays as it is when the backup fails

#### Scenario: Two backups at the same time
- **WHEN** an operator runs the backup command while another run of it in the same directory has not finished
- **THEN** each run writes to a file of its own, and `adunata.dump` always holds one complete backup

#### Scenario: Confidential content
- **WHEN** an operator reads what a backup holds
- **THEN** the guide says that it holds personal data and the content of waiting mail with its personal links, and that it needs the same protection as the database

#### Scenario: Running release on NixOS
- **WHEN** an operator on NixOS reads which release to note with a backup
- **THEN** the guide names the revision of the input `adunata` in `flake.lock` and says that it is the running release only if the running system was built after the last change of `flake.lock`

#### Scenario: Key of a secret manager
- **WHEN** an operator on NixOS whose password files come from a secret manager reads what to copy
- **THEN** the guide names the key that decrypts the sources of these files and says that a new host cannot create the files without it

#### Scenario: Running image from no registry
- **WHEN** an operator whose container of Adunata exists saves its image from no registry as the guide describes, and the tag of that image has moved to another image since the container was created
- **THEN** the command saves the image that the container runs or fails, and never saves the image that the tag names now

### Requirement: Documented restore
The operating documentation SHALL describe for each supported installation method how an operator restores a backup into an empty database. An instance of the release that wrote the backup SHALL start on the restored database and hold the data of the backup.

#### Scenario: Start on a restored database
- **WHEN** an operator restores a backup into an empty database as the guide describes and starts the release that wrote it
- **THEN** the health endpoint reports ready, the instance holds the data of the backup and the database user of Adunata owns every restored table and schema of Adunata

#### Scenario: Settings and secrets on a new host
- **WHEN** an operator follows the restore in the guide on a new host
- **THEN** the settings and secrets of the backup are in place before Adunata starts, and no later step overwrites them

#### Scenario: Current database stays until the restore worked
- **WHEN** an operator follows the restore in the guide on a host whose database still exists
- **THEN** the old database stays under another name until the operator deletes it, and the guide says how to return to it and to the release that ran before, without deleting the restored one and without keeping settings that the operator changed only for the restore

#### Scenario: Old database of an earlier restore is left
- **WHEN** an operator follows the restore in the guide and a database with the name for the old database already exists
- **THEN** the commands stop before they change a database, and the guide says to look at the data of the leftover database before deleting it

#### Scenario: Go on after an interrupted restore
- **WHEN** an earlier restore stopped between setting the current database aside and restoring the backup, so that `adunata` is empty or missing and `adunata_before_restore` holds the current data
- **THEN** the guide says how to recognize this case without taking a failed command for an empty database, gives commands for each installation method that lead to the restore of the backup and leave `adunata_before_restore` as it is, and says to keep the existing `restore.dump` before the command that would replace it

#### Scenario: Restored database of an earlier return is left
- **WHEN** an operator follows the restore in the guide and a database `adunata_restored` exists
- **THEN** the guide says before the commands that set the current database aside to look at it and delete it, because the return to the old database fails while it exists

#### Scenario: Scheduled backup during a restore
- **WHEN** a scheduled backup would replace `adunata.dump` or its copy on another host while an operator follows the restore
- **THEN** the guide has the operator stop scheduled backups and the jobs that copy the dump before the current database is set aside, the restore reads a copy of the dump under another name, and the guide says when to start the backups again and when to delete the copy

#### Scenario: Return to the old database on NixOS
- **WHEN** an operator on NixOS returns to the old database after a restore with another release, mail confinement, raised retention periods or another `public-url`
- **THEN** the guide has them select the earlier release and undo these settings in one rebuild, and says that a rebuild with confinement still on can send the waiting mail to the test mailbox and count it as sent

#### Scenario: Try-out on another host
- **WHEN** an operator tries out a backup on another host as the guide describes
- **THEN** they set `public-url` to the address of that host before Adunata starts, and the guide says what fails with the address of the production instance

#### Scenario: Release on a new NixOS host
- **WHEN** an operator restores a backup on a new NixOS host and the `flake.lock` in the backup names an older release than the one noted with the dump
- **THEN** the guide has them select the noted revision before they build the system

#### Scenario: Effects of the time since the backup
- **WHEN** an operator reads the restore in the guide
- **THEN** it says before the step that starts the instance that links created after the backup no longer work and that Adunata deletes restored data whose retention period has ended

#### Scenario: Release for a restore
- **WHEN** an operator reads the restore in the guide
- **THEN** it says that the release must be the one that wrote the backup or a newer one and that an older release exits with status 65 if the backup holds a migration that it does not know
