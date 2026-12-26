# Tasks

## 1. Query for the schema version

- [x] 1.1 In `server/src/database.rs`, let `refuse_newer_schema` report `StartupError::Unreachable` only for a failed connection and `StartupError::SchemaCheck` for every other error, as design.md says. Verify with a unit test that a pool timeout and an I/O error still read `the database is unreachable: …` with status 75.
- [x] 1.2 Add integration tests in which `connect_and_migrate` and `connect_to_current_schema` run as a user that may not read `_sqlx_migrations`, both for a superuser and for a user that may only create databases. Verify that both messages start with `the check of the database schema failed: `, contain `permission denied` and give status 1, and that the tests fail without 1.1.
- [x] 1.3 Add integration tests for a table `_sqlx_migrations` without the column `version`, through both functions. Verify that the message starts with `the check of the database schema failed: ` and gives status 65. The helper `start_refusal_with_a_pending_migration_after` orders the history by `version`, so it does not fit this case as it is.

## 2. Lock for migrations

- [x] 2.1 Add the variant `StartupError::MigrationLock` with the message and the status from design.md and use it in `migrate_as_one`. Verify with an integration test that holds the lock on another connection and starts with `lock_timeout` set: the message names the lock for migrations, says that no migration ran, contains `lock timeout`, contains neither `a migration failed` nor `while executing migrations` and gives status 1. The test also asserts that the database holds no table `_sqlx_migrations`, and it fails without the change.
- [x] 2.2 Add an integration test that ends the waiting session with `pg_terminate_backend` once `until_requests_wait` sees it. Verify that the message names the lock for migrations and gives status 75.

## 3. Documentation

- [x] 3.1 Update the section Persistence and migrations in `docs/arc42/08-cross-cutting-concepts.md`: Adunata calls the database unreachable only if the connection fails, reports an error that PostgreSQL returns to the check as a failed check and reports a lock that it could not take apart from a failed migration, because no migration ran. Verify that `python3 dev/markdown_links.py` prints nothing.
