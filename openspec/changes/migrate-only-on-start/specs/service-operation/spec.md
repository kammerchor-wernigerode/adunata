# Spec Delta

## ADDED Requirements

### Requirement: Schema check of other commands
A command other than `serve` that uses the database, such as `grant-organizer`, SHALL never change the schema. Before it reads or changes any other data, it SHALL check that the schema matches its release. If it does not match, the command SHALL change nothing and exit with status 65, and the log SHALL name the cause.

#### Scenario: Database behind the release
- **WHEN** an operator runs `grant-organizer` against a database that lacks migrations of this release
- **THEN** it exits with status 65, the log names the version of the database and the version that the release needs and says to start the server of this release first, and schema, members and roles stay unchanged

#### Scenario: Database without a schema
- **WHEN** an operator runs `grant-organizer` against an empty database
- **THEN** it exits with status 65 with the message for a database behind the release, which names version 0 for the database, and the database stays empty

#### Scenario: Database ahead of the release
- **WHEN** an operator runs `grant-organizer` against a database that a newer release migrated
- **THEN** it exits with status 65 and the same message as `serve`, and schema, members and roles stay unchanged

#### Scenario: Applied migration with other content
- **WHEN** an operator runs `grant-organizer` against a database that holds an applied migration which the release does not have or has with other content
- **THEN** it exits with status 65, and schema, members and roles stay unchanged

#### Scenario: Database matches the release
- **WHEN** an operator runs `grant-organizer` against a database that the server of the same release has migrated
- **THEN** the member is an active organizer and the command exits with status 0

## MODIFIED Requirements

### Requirement: Database migration on start
Adunata SHALL bring the database schema to the version it expects before it accepts requests. It SHALL refuse to start if a migration fails or if the database schema is newer than it supports. Only the command `serve` SHALL apply migrations.

#### Scenario: Start against an empty database
- **WHEN** Adunata starts against an empty PostgreSQL database
- **THEN** it creates the schema and then accepts requests

#### Scenario: Start after an update
- **WHEN** an operator starts a newer release against the database of an older release
- **THEN** Adunata applies the pending migrations and then accepts requests

#### Scenario: Start after a downgrade
- **WHEN** an operator starts an older release against a database migrated by a newer release
- **THEN** Adunata exits with status 65 and a message that names both schema versions and leaves the database unchanged
