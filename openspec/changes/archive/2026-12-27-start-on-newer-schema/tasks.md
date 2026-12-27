# Tasks

## 1. Value in the database

- [x] 1.1 Add the migration that creates `configuration.schema_compatibility` with its row, using the next free number for the file and the value. Verify that `check_accepts_the_schema_of_this_release` and `start_after_an_update` in `server/src/database.rs` pass
- [x] 1.2 Let `dev/structure.py` treat `configuration.schema_compatibility` as a table of the binary like `configuration.settings`. Verify with a case in `dev/test_structure.py` that an adapter crate which names the table is reported
- [x] 1.3 Name the table in the section on ownership of tables in `docs/arc42/08-cross-cutting-concepts.md`, and add to the section on migrations in `CONTRIBUTING.md` when a migration raises the value, with every case that the design lists, to which number and with which statement, and mark the two cases that hold only until the first stable release. Say there that code which stops using a shape ships with a migration and that a new number also goes into the statement. Verify that `python3 dev/markdown_links.py` prints nothing
- [x] 1.4 Add the test that compares the newest migration and the stored oldest version with an expected pair and names the section of the contributing guide in its message. Verify that it fails after a further migration is added for a try

## 2. Check at start and in other commands

- [x] 2.1 Turn `refuse_newer_schema` into `refuse_unsupported_release`, which takes the migrator and compares its newest migration with the stored value or, without one, with the newest applied migration, and give `StartupError::SchemaTooNew` the fields and the text from the design. Verify with tests that `connect_and_migrate` and `connect_to_current_schema` refuse a raised value with status 65, name both versions and leave history and value unchanged, that they refuse a newer schema whose value is missing and that a user without the right to read the value gets a failed check with status 1
- [x] 2.2 Accept unknown applied migrations in `refuse_unknown_or_changed_migrations`, rename it to `refuse_changed_migrations` and set `ignore_missing` on `MIGRATOR` and in `next_release`. Verify with tests that an older release starts on the schema of a newer one that only added to it, that the newer one starts again afterwards without a new entry in the history and that a known migration with another checksum is refused on that newer schema too
- [x] 2.3 Log one warning in `serve` when the newest applied version is above the newest one of the release. Verify with a test that a start on a newer schema logs both versions once and that a start on the schema of its own release logs no warning
- [x] 2.4 Test the edge of the comparison: of two newer releases, the second adds a migration that raises the value to the newest migration of the first. The first then still starts, and the binary is refused. Verify that the test fails when the comparison excludes equality
- [x] 2.5 Change the remaining tests that the design lists, so that an older release that waited for the lock starts or refuses by the value and `grant-organizer` and every form of `config` work on a newer schema that supports the release and refuse one that does not. Verify that `cargo test --workspace --lib --bins` passes in `server/`
- [x] 2.6 Update the section on persistence and migrations in `docs/arc42/08-cross-cutting-concepts.md` and the scenario "Downgrade" in `docs/arc42/10-quality-requirements.md` as the design lists. Verify that each test named in section 10 exists

## 3. Operating guides

- [x] 3.1 Update `docs/operating/installation.md`: status 65 in the table of the commands, the change from a commit on `main` to a release, the return to the kept copies of binary and unit with the advice to keep them as long as a return should be possible, the settings in the configuration file that an older release does not know, the paragraph on migrations in the section on updates and the sentences on `grant-organizer` and `config` that ask for a database of the same release. Verify against the scenario "Older release after an update" and that no sentence still says that every newer schema stops an older release or that a command needs the schema of its own release
- [x] 3.2 Update the two places in `docs/operating/backup.md` that say when an older release exits with status 65 and the sentence that calls every update with a migration one that cannot be undone. Verify against the scenario "Release for a restore"

## 4. Integration

- [x] 4.1 Run `factory/checks.sh` in the root of the checkout and verify that it passes
