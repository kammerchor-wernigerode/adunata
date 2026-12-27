# Tasks

## 1. Migrations that wait

- [x] 1.1 Add `dev/next_schema.py`, which fails for a file in `server/migrations/waiting/` that names no release or whose release the version in `server/Cargo.toml` has reached, and names both ways out. Verify with tests in `dev/` that 2.2.0 accepts `2_3_x.sql`, that 2.3.0-rc.1, 2.10.0 and 3.0.0 refuse it and that a name without a release is refused
- [x] 1.2 Run it in the lint checks of the flake, in its target `quick` and in `factory/checks.sh`. Verify that a waiting file `0_0_x.sql`, added for a try, fails each of them, and that the server built with a waiting file does not embed it
- [x] 1.3 Describe expand and contract, waiting migrations and the same migrations in all patch releases in the section on persistence and migrations of `docs/arc42/08-cross-cutting-concepts.md`, and add a scenario for them to `docs/arc42/10-quality-requirements.md`. Verify that `python3 dev/markdown_links.py` prints nothing

## 2. Tests on the schema of the next release

- [x] 2.1 Let `dev/next_schema.py` write the schema of `HEAD` as an SQL file, with the waiting migrations under the next numbers, an optional highest release for them and, on request, one more migration that raises the oldest version to the newest migration of `HEAD`. Verify that a server of `HEAD` starts on a database that holds the file, applies nothing and logs the warning about a newer schema
- [x] 2.2 Load that file into `template1` of a throwaway PostgreSQL and run the integration tests. Move each test that fails because it builds a schema of its own, needs an empty database, adds a next migration or expects the schema of its own release into a module `own_schema` inside its `integration` module. Verify that all others pass there, that `cargo test --workspace --lib --bins -- integration::` runs as many tests as before on an empty template and that no test changed apart from its place
- [x] 2.3 Add `lib.testsOnSchema` and the check `nextReleaseSchema` to `flake.nix` and to the target `integration`. Verify that the check passes, and that it fails after a waiting migration that drops a column still in use is added for a try
- [x] 2.4 Add the check `previousReleaseTests`, which exists only with `nix/previous-release.json`. For a try, push a commit to a branch of its own that holds an expand migration for a rename, and name it in the file. Verify that the check passes with a waiting migration for the next minor release after the version of that commit, and that it fails with the same migration if the commit lacks the expand migration. Note the duration without a cache and the size of the store for the pull request. Remove the file, the migrations and the branch again
- [x] 2.5 Name both checks in the table of targets, in the section on tests and among the checks that only Nix runs in `CONTRIBUTING.md`, with the module `own_schema` and the list of skipped tests, in `docs/maintenance/ci.md` and in the testing concept, and replace the gap in the scenario "Downgrade". Verify that `python3 dev/markdown_links.py` prints nothing

## 3. Rules for contributors

- [x] 3.1 Add an expand and a contract file for each of the seven patterns that the design names, and let the source of the server in `flake.nix` include them. Add an integration test in a module `own_schema` that runs each pair through `migrate_as_one` with writes of the older and the newer release, `ON CONFLICT` and null values, and then the contract migration. Include an index, a `UNIQUE` constraint and a default on the old column. Verify that every value written to one side is read on the other, that all three still work after the contract migration and that an unrelated change leaves the new shape as it was
- [x] 3.2 Rewrite the section on migrations in `CONTRIBUTING.md` with the table of changes, links to the files of the patterns, the traps, the release that a waiting file names, the move and the rename when the major version rises, and say what holds only until and what only from the first stable release on. Verify that each case that ends the support of older releases today has a row, that the section repeats no SQL of a pattern and that `python3 dev/markdown_links.py` prints nothing
- [x] 3.3 Add the rules on the temporary cascade of a new table and on `ON DELETE SET NULL` for a new column of an existing table to `CONTRIBUTING.md` and to the section on the ownership of tables in `docs/arc42/08-cross-cutting-concepts.md`. Verify that the test of task 3.1 deletes a member before the contract migration and that the foreign key refuses it afterwards

## 4. Release and operation

- [x] 4.1 Let the workflow `release` stop if `nix/previous-release.json` does not name the newest stable `.0` below the released version and its commit. Put the comparison into a script in `.github/scripts/` with a test for a matching file, an older tag, a matching tag with another commit, a missing file, a pre-release and no earlier stable release. Verify that `node --test .github/scripts/*.test.mjs` passes
- [x] 4.2 Let the workflow `release` stop if the files directly in `server/migrations/` of a patch release differ from those of the `.0` of its minor release. Verify with a test in a temporary repository that it accepts a change of code and a new waiting file, and that it refuses a new migration, an edited one and a missing tag of the `.0`
- [x] 4.3 Describe in `docs/maintenance/releases.md` what a minor release is, that a fix ships as a minor release once `main` holds a new migration, how to choose the number with the script of task 4.2, the move of waiting files when the version rises and the pull request that updates `nix/previous-release.json` after each stable `.0`. Link to it from the section on persistence and migrations. Verify that the commands in it work with a commit of this branch
- [x] 4.4 Say in `docs/operating/installation.md` that the way back reaches every patch release of the previous minor version from the first stable release on, and how a higher major version counts. Say in `docs/operating/personal-data.md` and in the section on retention in `docs/arc42/08-cross-cutting-concepts.md` that data which only the newer release knows does not expire meanwhile, and link to the guide from the installation guide. Verify that `python3 dev/markdown_links.py` prints nothing

## 5. Whole change

- [x] 5.1 Run `factory/checks.sh` in the root of the worktree. Verify that it exits with status 0
- [x] 5.2 Run `openspec validate contract-migrations --strict` and compare the change with the skill `openspec-verify-change`. Verify that neither reports a gap

## Workflow follow-up

- Archive `start-on-newer-schema` before this change.
