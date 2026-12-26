# Spec Delta

## ADDED Requirements

### Requirement: Cause of a failed schema check or lock
If the database answers the query for its schema version with an error, `serve` and every command that only checks the schema SHALL log that the check of the database schema failed, together with that error. When this query fails, they SHALL call the database unreachable only if the connection to it fails. If `serve` fails to take the lock for migrations, it SHALL log a message that names the lock, says that no migration ran and holds the cause.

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
