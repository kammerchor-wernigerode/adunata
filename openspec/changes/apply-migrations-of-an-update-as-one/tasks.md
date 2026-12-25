# Tasks

## 1. Migrations of a start as one unit

- [x] 1.1 Add an integration test in `server/src/database.rs` for a database with stored data, migrated by `MIGRATOR`, and a migrator with two more migrations. The first of them creates a table and changes stored data, the second fails on a statement. Expect the error with exit status 65, no new table, the old data and the same rows in `_sqlx_migrations`, and expect that `connect_and_migrate` then starts on the database. Verify that it fails on an assertion while the migrations still commit one by one.
- [x] 1.2 Cover the lost connection the same way, with a second migration that ends its own session through `pg_terminate_backend(pg_backend_pid())`. Expect exit status 75 and the unchanged database.
- [x] 1.3 Cover an empty database on which a migration fails. Expect that `_sqlx_migrations` and the table of the earlier migration do not exist.
- [x] 1.4 Run the migrator in one outer transaction in `connect_and_migrate`, under the lock that design.md describes, and close the connection afterwards. Verify that the tests of 1.1 to 1.3 and all existing tests in `server/src/database.rs` pass.
- [x] 1.5 Add an integration test for two starts at the same time. The test holds the lock with `Migrate::lock` on a connection of its own, starts `connect_and_migrate` twice, waits with `until_requests_wait` until both wait and then releases the lock. Verify that both succeed and that the history holds each migration once.
- [x] 1.6 Add a unit test that lists the versions in `MIGRATOR` with `no_tx` and expects none. Verify that it fails for a migration that starts with `-- no-transaction` and remove that migration again.
- [x] 1.7 Call `refuse_newer_schema` in `connect_and_migrate` once the lock is held. Add an integration test in which this release waits for the lock while a newer migration enters the history. Verify that it expects the message with both versions and fails on an assertion while the check runs before the lock.
- [x] 1.8 Log one line while a start waits for the lock, as design.md describes. Add a test that holds the lock through `Migrate::lock`, waits with `until_requests_wait` until the start waits and then releases the lock. Expect that the start succeeds and wrote the line once. Verify that it fails on an assertion without the line and with a wrong key. Add a test that expects no such line when the lock is free.
- [x] 1.9 Let `refuse_newer_schema` read on the connection that holds the lock. Verify that the migrations apply for a database user with a limit of one connection. The later steps of `serve` need more than one and are not part of this change.

## 2. Documentation

- [x] 2.1 Rewrite the sentences about a failed migration in the section Updates of `docs/operating/installation.md`. Say that a failed migration leaves the database as it was before and that the older release starts on it again. Keep the link to the restore for the way back after an update that succeeded. Verify against the scenarios of "Update without a backup".
- [x] 2.2 Update "Persistence and migrations" in `docs/arc42/08-cross-cutting-concepts.md` as design.md lists. Verify that no sentence in `docs/` still says that earlier migrations of a failed update stay applied.
- [x] 2.3 Add the scenario "Failed update" to the table Operability in `docs/arc42/10-quality-requirements.md` with the name of the test from 1.1. Verify that `python3 dev/markdown_links.py` prints nothing.
- [x] 2.4 Limit the promise in the installation guide and in section 8 to a failure while the migrations run, and the need for a restored backup to an update that applied migrations. Name the deferred constraint in section 8.
- [x] 2.5 Describe the log line of a waiting start in the section Updates of the installation guide and in section 8. Verify that the guide quotes the message as the code writes it and that `python3 dev/markdown_links.py` prints nothing.
- [x] 2.6 Say in the installation guide that Adunata sets no limit for the wait and that a `lock_timeout` or `statement_timeout` in PostgreSQL still ends it. Name in section 8 the remedy for the deferred constraint that leaves later migrations alone, and that a `SET` reaches the later migrations of the update.
