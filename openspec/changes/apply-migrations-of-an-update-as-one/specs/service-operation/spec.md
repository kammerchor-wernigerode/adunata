# Spec Delta

## ADDED Requirements

### Requirement: Log entry while a start waits
While `serve` waits because another instance holds the lock for migrations, it SHALL write one log entry that says so. Adunata SHALL set no limit for the wait.

#### Scenario: Another instance holds the lock
- **WHEN** `serve` starts while another instance holds the lock for migrations
- **THEN** it logs once that it waits for another instance, and it goes on with the start when the lock is free

#### Scenario: Lock is free
- **WHEN** `serve` starts and no other instance holds the lock
- **THEN** it logs no entry about a wait

## MODIFIED Requirements

### Requirement: Database migration on start
Adunata SHALL bring the database schema to the version it expects before it accepts requests. It SHALL apply all pending migrations of a start together or none of them. It SHALL refuse to start if a migration fails or if the database schema is newer than it supports. If the database does not confirm the commit of the migrations, it SHALL refuse to start with a message that leaves the outcome open. Only the command `serve` SHALL apply migrations.

#### Scenario: Start against an empty database
- **WHEN** Adunata starts against an empty PostgreSQL database
- **THEN** it creates the schema and then accepts requests

#### Scenario: Start after an update
- **WHEN** an operator starts a newer release against the database of an older release
- **THEN** Adunata applies the pending migrations and then accepts requests

#### Scenario: Start after a downgrade
- **WHEN** an operator starts an older release against a database migrated by a newer release
- **THEN** Adunata exits with status 65 and a message that names both schema versions and leaves the database unchanged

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
- **WHEN** an older release starts while a newer one applies its migrations, and these succeed
- **THEN** the older release exits with status 65 and a message that names both schema versions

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
- **THEN** it says that the older release does not start on the migrated database and links to the restore for an operator who has a backup
