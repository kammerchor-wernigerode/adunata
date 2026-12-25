# Tasks

## 1. Migrations of a start as one unit

- [x] 1.1 Add an integration test in `server/src/database.rs` for a database with stored data, migrated by `MIGRATOR`, and a migrator with two more migrations. The first of them creates a table and changes stored data, the second fails on a statement. Expect the error with exit status 65, no new table, the old data and the same rows in `_sqlx_migrations`, and expect that `connect_and_migrate` then starts on the database. Verify that it fails on an assertion while the migrations still commit one by one.
- [x] 1.2 Cover the lost connection the same way, with a second migration that ends its own session through `pg_terminate_backend(pg_backend_pid())`. Expect exit status 75 and the unchanged database.
- [x] 1.3 Cover an empty database on which a migration fails. Expect that `_sqlx_migrations` and the table of the earlier migration do not exist.
- [x] 1.4 Run the migrator in one outer transaction in `connect_and_migrate`, under the lock that design.md describes, and close the connection afterwards. Verify that the tests of 1.1 to 1.3 and all existing tests in `server/src/database.rs` pass.
- [x] 1.5 Add an integration test for two starts at the same time. The test holds the lock with `Migrate::lock` on a connection of its own, starts `connect_and_migrate` twice, waits with `until_requests_wait` until both wait and then releases the lock. Verify that both succeed and that the history holds each migration once.
- [x] 1.6 Add a unit test that lists the versions in `MIGRATOR` with `no_tx` and expects none. Verify that it fails for a migration that starts with `-- no-transaction` and remove that migration again.

## 2. Documentation

- [x] 2.1 Rewrite the sentences about a failed migration in the section Updates of `docs/operating/installation.md`. Say that a failed migration leaves the database as it was before and that the older release starts on it again. Keep the link to the restore for the way back after an update that succeeded. Verify against the scenarios of "Update without a backup".
- [x] 2.2 Update "Persistence and migrations" in `docs/arc42/08-cross-cutting-concepts.md` as design.md lists. Verify that no sentence in `docs/` still says that earlier migrations of a failed update stay applied.
- [x] 2.3 Add the scenario "Failed update" to the table Operability in `docs/arc42/10-quality-requirements.md` with the name of the test from 1.1. Verify that `python3 dev/markdown_links.py` prints nothing.
