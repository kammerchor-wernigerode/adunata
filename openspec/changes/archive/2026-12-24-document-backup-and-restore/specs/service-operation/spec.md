# Spec Delta

## ADDED Requirements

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

#### Scenario: Effects of the time since the backup
- **WHEN** an operator reads the restore in the guide
- **THEN** it says before the step that starts the instance that links created after the backup no longer work and that Adunata deletes restored data whose retention period has ended

#### Scenario: Release for a restore
- **WHEN** an operator reads the restore in the guide
- **THEN** it says that the release must be the one that wrote the backup or a newer one and that an older release exits with status 65 if the backup holds a migration that it does not know

### Requirement: Waiting mail after a restore
Adunata SHALL send mail that waited in the outbox at the time of the backup after a restore, even when it had sent that mail after the backup. The operating documentation SHALL say so.

#### Scenario: Mail sent between backup and restore
- **WHEN** a mail waits at the time of the backup, Adunata delivers it afterwards and an operator then restores the backup and starts the instance
- **THEN** the mail server receives the mail a second time

#### Scenario: Notice in the guide
- **WHEN** an operator reads the restore in the guide
- **THEN** it says before the step that starts the instance that waiting mail goes out again and how to keep it from the real recipients when they only try out a backup

### Requirement: Update without a backup
The operating documentation SHALL describe an update that needs no backup. It SHALL say what a failed migration leaves behind and link to the guide for backup and restore.

#### Scenario: Read the section about updates
- **WHEN** an operator reads the section about updates in the installation guide
- **THEN** it neither asks for a backup nor recommends one, and it says that a failed migration leaves no partial change in the database and that the migrations before it stay applied

#### Scenario: Older release after an update
- **WHEN** an operator reads in that section how to go back to an older release
- **THEN** it says that the older release does not start on the migrated database and links to the restore for an operator who has a backup
