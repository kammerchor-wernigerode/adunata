# Tasks

## 1. Open the database without migrating it

- [ ] 1.1 In `server/src/database.rs`, rename `connect` to `connect_and_migrate` and move opening the pool and the check for a database that is ahead into functions that a second way to open the database can share. Verify that `start_against_an_empty_database`, `start_after_an_update` and `start_after_a_downgrade` pass with no change but the new name.
- [ ] 1.2 Add `StartupError::SchemaTooOld` with the message from `design.md` and status 65. Verify it in the unit test `startup_errors`, next to `SchemaTooNew`.
- [ ] 1.3 Add `connect_to_current_schema` with the read-only comparison from `design.md`. Verify it with integration tests in `server/src/database.rs`: a matching database opens, a changed checksum and an unknown applied migration below the newest version each give status 65, and a missing migration in the middle gives `SchemaTooOld` with a database version below the required one.

## 2. Use it in `grant-organizer`

- [ ] 2.1 In `server/src/main.rs`, let `grant_organizer` open the database with `connect_to_current_schema` and return its exit status as `design.md` describes, while `serve` uses `connect_and_migrate`. Verify with an integration test that a matching database gets the organizer.
- [ ] 2.2 Add integration tests in `server/src/main.rs` that call `grant_organizer` against a database that is behind and holds a member with the given address, one that is empty and one that is ahead. Verify in each that the status is 65 and the applied migrations are the same as before. Verify that members and organizers are the same as before where their tables exist, and that the empty database still has no table and no schema of Adunata. Check the log of the refusal for both versions and, when the database is behind, for the hint to start the server.
- [ ] 2.3 Extend the help text of `grant-organizer` in `server/src/main.rs` with the sentence that the server of the same release must have started against the database before. Verify with `cargo run -- help grant-organizer` in `server/`.

## 3. Documentation

- [ ] 3.1 Update `docs/operating/installation.md`. "Updates" says that an update starts the server of the new release first and runs other commands such as `grant-organizer` after it, and that only `serve` migrates. The row of status 65 also names a schema behind the release for a command other than `serve`. "Recover organizer access" says that the command needs a database that the server of the same release has started against. Verify by reading the three places against the delta spec.
- [ ] 3.2 Update "Persistence and migrations" in `docs/arc42/08-cross-cutting-concepts.md` as `design.md` describes. Verify that `python3 dev/markdown_links.py` prints nothing.
