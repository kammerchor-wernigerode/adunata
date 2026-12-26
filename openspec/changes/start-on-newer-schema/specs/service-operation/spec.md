# Spec Delta

## ADDED Requirements

### Requirement: Oldest schema version in the database
The database SHALL hold the oldest schema version that still runs on it. A release runs on the database if its newest migration is not below that version. If the database holds no such value, Adunata SHALL take the newest applied migration as the oldest schema version. A database without an applied migration supports every release.

#### Scenario: First value
- **WHEN** Adunata starts against an empty database or against one that a release before the first value migrated, and its migrations succeed
- **THEN** the database holds an oldest schema version, and the release that started runs on it

#### Scenario: Value missing on a newer schema
- **WHEN** a database holds an applied migration newer than every migration of the release but no oldest schema version, and an operator starts that release
- **THEN** it exits with status 65 and leaves the database unchanged

### Requirement: Change of the oldest schema version
Only a migration SHALL change the oldest schema version in the database, and it SHALL never lower it. A migration after which releases below some version no longer run SHALL raise it to that version. A release no longer runs if it would fail on the new schema, if it would lose data or if a newer release could not correctly read what it wrote there. A migration after which every older release still runs SHALL leave the value as it is.

#### Scenario: Migration ends the support of older releases
- **WHEN** a start applies a migration that raises the oldest schema version
- **THEN** a release whose newest migration equals the new value still starts, and a release whose newest migration is below it exits with status 65

## MODIFIED Requirements

### Requirement: Database migration on start
Adunata SHALL bring the database schema to the version it expects before it accepts requests. It SHALL apply all pending migrations of a start together or none of them. It SHALL refuse to start if a migration fails or if its newest migration is below the oldest schema version that the database holds. It SHALL start on a schema that a newer release migrated as long as its newest migration is not below that version, and SHALL then ignore the applied migrations that it does not know. An unfinished migration SHALL stop the start even if the release does not know it. If the database does not confirm the commit of the migrations, it SHALL refuse to start with a message that leaves the outcome open. Only the command `serve` SHALL apply migrations.

#### Scenario: Start against an empty database
- **WHEN** Adunata starts against an empty PostgreSQL database
- **THEN** it creates the schema and then accepts requests

#### Scenario: Start after an update
- **WHEN** an operator starts a newer release against the database of an older release
- **THEN** Adunata applies the pending migrations and then accepts requests

#### Scenario: Start after a downgrade
- **WHEN** a newer release has applied migrations that leave the oldest schema version as it was, and an operator starts the older release that ran before
- **THEN** Adunata accepts requests and leaves the schema and the history of applied migrations unchanged
- **AND** the log holds one warning that names the newest applied version and the newest version that the release supports

#### Scenario: Start after a downgrade below the oldest schema version
- **WHEN** a newer release has applied a migration that raised the oldest schema version above the newest migration of an older release, and an operator starts that older release
- **THEN** Adunata exits with status 65 and a message that names the oldest schema version and the newest version that the release supports, and leaves the database unchanged

#### Scenario: Newer release again after a downgrade
- **WHEN** an older release has run on the schema of a newer release and an operator starts the newer release again
- **THEN** the newer release applies no migration a second time and accepts requests

#### Scenario: Later migration of an update fails
- **WHEN** a start has two pending migrations, the first succeeds and the second fails
- **THEN** Adunata does not start, and the schema, the data and the history of applied migrations are as before the start

#### Scenario: Connection lost during an update
- **WHEN** a start has two pending migrations and the connection to the database breaks off during the second
- **THEN** the schema, the data and the history of applied migrations are as before the start

#### Scenario: Connection lost during the commit
- **WHEN** the migrations of a start have run and the connection to the database breaks off before the database confirms their commit
- **THEN** Adunata exits with status 75 and a message that says that the database holds either all of the migrations or none and asks to start this release again, and it does not claim that a migration failed

#### Scenario: Connection stops answering after an error of the commit
- **WHEN** the database answers the commit of the migrations with an error and the connection then stays silent
- **THEN** Adunata waits at most five seconds for an answer and then exits as after a connection that is lost during the commit

#### Scenario: Database refuses the commit
- **WHEN** the migrations of a start have run, the database answers their commit with an error and the connection stays usable
- **THEN** Adunata does not start and logs that a migration failed without a warning about a missing transaction, and the schema, the data and the history of applied migrations are as before the start

#### Scenario: Migration fails on an empty database
- **WHEN** a migration fails while Adunata starts against an empty database
- **THEN** the database stays empty and holds no table for the history of migrations

#### Scenario: Older release after a failed migration
- **WHEN** a migration of an update has failed and the operator starts the release that ran before
- **THEN** that release starts on the database without a restore

#### Scenario: Two instances start at the same time
- **WHEN** two instances of the same release start at the same time against a database with pending migrations
- **THEN** each migration is applied once and both instances start

#### Scenario: Older release waits for a newer one
- **WHEN** an older release starts while a newer one applies its migrations, and these succeed and leave the oldest schema version as it was
- **THEN** the older release starts once the newer one has finished its migrations

#### Scenario: Older release waits for a newer one that ends its support
- **WHEN** an older release starts while a newer one applies its migrations, and these succeed and raise the oldest schema version above the newest migration of the older release
- **THEN** the older release exits with status 65 and the message for a downgrade below the oldest schema version

### Requirement: Exit status of a failed start
The commands `serve` and `grant-organizer` SHALL exit with 78 when the configuration is invalid, with 65 when the data in the database does not fit this build and with 75 when the connection to the database fails for a temporary reason. Wrong arguments SHALL exit with 2 and every other failure with 1. The log SHALL name the cause.

#### Scenario: Invalid configuration
- **WHEN** Adunata starts with a required setting missing
- **THEN** it exits with status 78 before it touches the database

#### Scenario: Development mode outside localhost
- **WHEN** an operator starts `serve --local` with a public URL that is not on localhost
- **THEN** Adunata exits with status 78

#### Scenario: Wrong arguments
- **WHEN** an operator runs `adunata` with an unknown command
- **THEN** it exits with status 2

#### Scenario: Applied migration changed or missing
- **WHEN** Adunata starts against a database that holds an applied migration which the build has with other content
- **THEN** it exits with status 65

#### Scenario: Applied migration unknown to the build
- **WHEN** Adunata starts against a database that holds an applied migration which the build does not have, and the newest migration of the build is not below the oldest schema version
- **THEN** Adunata accepts requests

#### Scenario: Unfinished migration unknown to the build
- **WHEN** Adunata starts against a database whose history marks a migration as unfinished which the build does not have
- **THEN** it exits with status 65 and leaves the database unchanged

#### Scenario: Migration fails on the data
- **WHEN** a pending migration fails because the data or the schema in the database violates one of its statements
- **THEN** Adunata exits with status 65

#### Scenario: Migration lacks a privilege
- **WHEN** a pending migration fails because the database user lacks a privilege
- **THEN** Adunata exits with status 1

#### Scenario: Database unreachable
- **WHEN** Adunata starts while no database answers at the configured address within the timeout
- **THEN** it exits with status 75

#### Scenario: Connection lost during a migration
- **WHEN** the connection to the database breaks off or the database shuts down while a migration runs
- **THEN** Adunata exits with status 75

#### Scenario: Database rejects the credentials
- **WHEN** the database rejects the password or the database does not exist
- **THEN** Adunata exits with status 1

#### Scenario: Listen address in use
- **WHEN** another process already listens on the configured listen address
- **THEN** Adunata exits with status 1 and a message that names the address

### Requirement: Schema check of other commands
A command other than `serve` that uses the database, such as `grant-organizer`, SHALL never change the schema. Before it reads or changes any other data, it SHALL check that the database holds every migration of its release with the same content and that the newest migration of its release is not below the oldest schema version that the database holds. Applied migrations that the release does not know SHALL NOT stop the command. If the check fails, the command SHALL change nothing and exit with status 65, and the log SHALL name the cause.

#### Scenario: Database behind the release
- **WHEN** an operator runs `grant-organizer` against a database that lacks migrations of this release
- **THEN** it exits with status 65, the log names the version of the database and the version that the release needs and says to start the server of this release first, and schema, members and roles stay unchanged

#### Scenario: Database without a schema
- **WHEN** an operator runs `grant-organizer` against an empty database
- **THEN** it exits with status 65 with the message for a database behind the release, which names version 0 for the database, and the database stays empty

#### Scenario: Database ahead of the release
- **WHEN** an operator runs `grant-organizer` against a database that a newer release migrated and whose oldest schema version is not above the newest migration of this release
- **THEN** the member is an active organizer, the command exits with status 0 and the schema stays unchanged

#### Scenario: Database no longer supports the release
- **WHEN** an operator runs `grant-organizer` against a database whose oldest schema version is above the newest migration of this release
- **THEN** it exits with status 65 and the same message as `serve`, and schema, members and roles stay unchanged

#### Scenario: Applied migration with other content
- **WHEN** an operator runs `grant-organizer` against a database that holds an applied migration which the release has with other content
- **THEN** it exits with status 65, and schema, members and roles stay unchanged

#### Scenario: Database matches the release
- **WHEN** an operator runs `grant-organizer` against a database that the server of the same release has migrated
- **THEN** the member is an active organizer and the command exits with status 0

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
- **THEN** it says that the release must be the one that wrote the backup or a newer one and that an older release exits with status 65 if its newest migration is below the oldest schema version in the backup

### Requirement: Update without a backup
The operating documentation SHALL describe an update that needs no backup. It SHALL say what a failed migration and an unconfirmed commit leave behind and link to the guide for backup and restore.

#### Scenario: Read the section about updates
- **WHEN** an operator reads the section about updates in the installation guide
- **THEN** it neither asks for a backup nor recommends one, and it says that a failed migration leaves the database as it was before the update and that the older release starts on it again

#### Scenario: Read about an unconfirmed commit
- **WHEN** an operator reads in that section about a connection that breaks off during the commit
- **THEN** it says that the database may already be migrated and that the operator starts the new release again

#### Scenario: Older release after an update
- **WHEN** an operator reads in that section how to go back to an older release after an update that applied migrations
- **THEN** it says that the older release starts on the migrated database unless the database no longer supports it, that the older release otherwise exits with status 65 and changes nothing, and that the operator then starts the newer release again or restores a backup that the older release wrote, with a link to the restore
- **AND** it says that the operator first takes settings out of the configuration file that the older release does not know

### Requirement: Cause of a failed schema check or lock
If the database answers the query for its schema version or for the oldest schema version with an error, `serve` and every command that only checks the schema SHALL log that the check of the database schema failed, together with that error. When such a query fails, they SHALL call the database unreachable only if the connection to it fails. If `serve` fails to take the lock for migrations, it SHALL log a message that names the lock, says that no migration ran and holds the cause.

#### Scenario: Start without the privilege to read the applied migrations
- **WHEN** `serve` starts and the database user may not read the table of applied migrations
- **THEN** it exits with status 1, the log says that the check of the database schema failed and holds the error of the database, and it does not say that the database is unreachable

#### Scenario: Other command without the privilege to read the applied migrations
- **WHEN** an operator runs `grant-organizer` and the database user may not read the table of applied migrations
- **THEN** it exits with status 1 and logs the same message as `serve`

#### Scenario: Table of applied migrations without versions
- **WHEN** `serve` or `grant-organizer` runs against a database whose table of applied migrations lacks the column `version`
- **THEN** it exits with status 65, and the log says that the check of the database schema failed and holds the error of the database

#### Scenario: Connection fails during the query for the schema version
- **WHEN** the connection to the database fails without an answer of the database while Adunata asks for the schema version
- **THEN** it exits with status 75 and logs that the database is unreachable

#### Scenario: Lock timeout while another instance holds the lock
- **WHEN** `lock_timeout` is set in PostgreSQL for the database or its user and another instance holds the lock for migrations for longer
- **THEN** `serve` exits with status 1, the log names the lock for migrations, says that no migration ran and holds the error of the database, and it does not say that a migration failed

#### Scenario: Connection lost while waiting for the lock
- **WHEN** the connection to the database breaks off while `serve` waits for the lock for migrations
- **THEN** it exits with status 75, and the log names the lock for migrations and says that no migration ran

#### Scenario: Oldest schema version cannot be read
- **WHEN** `serve` or `grant-organizer` runs and the database user may not read the oldest schema version
- **THEN** it exits with status 1, the log says that the check of the database schema failed and holds the error of the database, and the database stays unchanged
