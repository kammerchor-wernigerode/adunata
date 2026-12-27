# Design

## Context

See [proposal.md](proposal.md) for the reason. This change builds on [start-on-newer-schema](../2026-12-27-start-on-newer-schema/design.md), which is merged and not archived yet.

The current state:

- `sqlx::migrate!` embeds every file directly in `server/migrations/`. It skips folders. sqlx 0.9.1 knows no labels, and its checksum covers only the content of a file.
- A migration raises `configuration.schema_compatibility.oldest_version` itself. A release starts if its newest migration is not below that value.
- Every release, also a patch release, is a commit on `main`. The version stands in `server/Cargo.toml`. It is `0.0.0`, and no release exists yet. The release after 2.1 may be 2.2 or 3.0, and nobody knows in advance. This plan calls the next release that raises major or minor the next minor release.
- The integration tests create a database each and migrate it themselves. The flake runs them against a PostgreSQL of its own.

[Parallel Change](https://martinfowler.com/bliki/ParallelChange.html) warns that a change whose contract step never comes is worse than none. [Evolutionary Database Design](https://martinfowler.com/articles/evodb.html) names views for a renamed table and triggers for a renamed column as the means of the transition.

## Goals / Non-Goals

**Goals:**

- A destructive change works without a decision at the time of a release.
- The build finds a schema on which the previous minor release fails.
- The server needs no code for migrations that wait.

**Non-Goals:**

- A way back by more than one minor release
- Two releases that run at the same time
- Values that the older release cannot read in an existing column
- A tool that generates triggers. The repository holds patterns to copy.

## Decisions

### A contract migration waits in a folder of its own

A contract migration lies in `server/migrations/waiting/`, and its file name starts with the minor release from which it runs, such as `2_3_drop_old_name.sql`. sqlx does not embed the folder, so no release contains a waiting migration, and none can run it too early.

The pull request that raises the version to 2.3 moves the file to `server/migrations/` under the next free number. From then on it is a migration like any other. A script `dev/next_schema.py` fails the build if the version in `server/Cargo.toml` has reached the release of a waiting file, or if a file name holds no release. So nobody has to remember the move. The message names the file and both ways out, the move and the rename that the next decision describes.

The comparison is one of two pairs, so 3.0 is above 2.3. The patch and pre-release parts do not count, so `2.3.0-rc.1` already runs the migration.

This keeps three things simple. Migrations run in the order of their numbers in every database. The newest migration of a release stays the highest number that it applies, on which the start, the check of other commands and the warning about a newer schema rely. And a waiting file can change freely, because no database has seen it.

Alternatives:

- Put the release into the name of a numbered migration, such as `0031_contract_2_3_drop_old_name.sql`, and let the server leave it out. It would run after higher numbers on an update and before them on an empty database, so every later migration would have to work in both orders. The server, the flake and the check of a release would each need to know which migrations run.
- Write the contract migration only after the release with its expand migration. Somebody then has to remember it, which is the danger that Parallel Change names.

### Both migrations come in the same change

The change that adds the expand migration also adds the contract migration. The expand migration ships in the next minor release, because a patch release brings no migration of its own. The contract migration names the minor release after that:

|Version in `server/Cargo.toml`|Expand ships in|Contract names|
|-|-|-|
|2.1.0|2.2.0|2.3|
|2.2.0-rc.1|2.2.0|2.3|

If 3.0 follows 2.1 instead, the build asks for the move although no release holds the expand migration yet. After a move, 3.0 would run expand and contract at once, and the check with the previous release would fail, because the contract migration raises the oldest version above the newest migration of 2.1. The right answer is to rename the file to `3_1_drop_old_name.sql`.

### All patch releases of a minor release run the same migrations

A patch release runs exactly the migrations that the `.0` of its minor release runs. If `main` holds another one, the next release is a minor one, even for a small fix. A waiting migration does not count.

So an operator can return to any patch release of the previous minor release, and one of them stands for all in a check. Without the rule, 2.1.1 could be the first release with an expand migration, and 2.1.0 would not start again after the contract migration.

A script of the release workflow compares the files directly in `server/migrations/` with those at the tag of the `.0` and stops on a difference. The guide for releases runs the same comparison before a maintainer chooses the number.

The price is that a fix ships as a minor release once `main` holds a new migration, with everything else on `main`. Minor releases then follow each other faster, and each one moves the way back.

Alternatives:

- Release branches that hold only the fix. The workflow accepts only commits on `main`, and each fix would need a second change for the branch.
- Promise the way back only to the newest patch release. An operator could then not return to the release that they ran.

### A contract migration raises the oldest version to the number of its expand migration

This is the rule of the earlier change. A release that holds the expand migration still starts, and an older one exits with status 65. The number is known when the contract migration is written, so its content does not change with the move.

From the first stable release on, only a contract migration raises the value. The list of cases in the contributing guide then says when a change needs expand and contract, instead of when it raises the value. Issue #413 already limits the rule to that time, so a migration may still do everything in one step before.

A migration that raises the value to the previous release after each release was rejected. It would keep a release that is two minor steps behind from starting, which nobody promises and nobody tests. But every release would need a statement that is easy to forget. The guide promises one step instead.

### Patterns for expand and contract

A test runs each pattern on PostgreSQL for `INSERT`, `UPDATE` of each side, `ON CONFLICT` and null values. The triggers for a column that moves to another table were tried by hand. The other rows of the table are only reasoned. Seven of them become a pair of SQL files each, next to the tests of the server: rename a column, split a column, remove a `NOT NULL` column, new `NOT NULL` on an existing column, new table with a cascade, new foreign key on an existing table and remove a table. An integration test runs them through `migrate_as_one`, writes with the statements of the older and of the newer release, applies the contract migration and checks the rows. It runs in every build, so an update of PostgreSQL that breaks a pattern shows up. The change that first needs one of the others adds its pair. The contributing guide links to the files and does not repeat them.

|Change|Expand|Contract|
|-|-|-|
|Rename a column|New column, copy, trigger, `CHECK (old IS NOT DISTINCT FROM new)`. Repeat indexes, `UNIQUE` and foreign keys on the new column|Move the default to the new column, then drop trigger, function and old column|
|Split a column|The same, and the trigger writes the new columns only if the old one changed. The `CHECK` compares the old column with the value built from the new ones|The same|
|Rename a table|`ALTER TABLE ... RENAME` and a view with the old name|Drop the view|
|Remove a column|A migration without an effect for a nullable column, so that the oldest version has a number to name. A default for one with `NOT NULL`, which differs per row if the column is `UNIQUE`|Drop the column|
|New `NOT NULL`|New column: constant default or generated column. Existing column: fill it, then a trigger that replaces null|Drop the trigger, if there is one|
|Change the meaning, unit or format of a column or fill it once|As for a split, with a new column|As for a split|
|Move a column to another table|New column, copy and an `AFTER` trigger on each table that writes only a value that differs|Drop triggers, functions and old column|
|New column that the code changes with each write|Default and a trigger that sets it when a write leaves it alone|Drop the trigger|
|Remove a table|Cascade on its foreign keys, because no code deletes its rows any more|Drop the table|
|Remove or replace a constraint, an index or a key|The new one next to the old one, and the code still keeps the old rule|Drop the old one|
|New table that needs a row for each existing parent|Fill it, then a trigger on the parent that adds the row|Drop the trigger|
|New or stricter constraint|A migration without an effect. The code of the release already keeps the rule|Repair the rows that the older release wrote against the rule, then add the constraint|

The trigger for a renamed column, here on a table `t`:

```sql
CREATE FUNCTION t_sync() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.new IS DISTINCT FROM OLD.new THEN
        NEW.old := NEW.new;
    ELSE
        NEW.new := NEW.old;
    END IF;
    RETURN NEW;
END
$$;
```

These traps go into the guide, because each looks right and loses data:

- `coalesce(NEW.new, NEW.old)` drops a change that the older release makes to the old column.
- `CHECK (old = new)` accepts a row in which one side is null, so a missing copy passes.
- A default on the new column replaces what the older release inserts. The default stays on the old column until the contract migration.
- A default on a nullable old column also replaces a null that the newer release inserts. The expand migration drops that default if the older release always writes the column. Otherwise the newer release must not store null there.
- PostgreSQL drops the indexes of a column together with it, without a message. A `UNIQUE` constraint that is not repeated on the new column is then gone.
- A `UNIQUE` constraint on a removed column stays until the contract migration, because `ON CONFLICT` in the older release needs it.
- The trigger of a rename, used for a split, splits a value again whenever anything else in the row changes. An unrelated change by the older release would then destroy what the newer one stored.
- A contract migration that leaves the trigger behind makes every later write fail.
- A query that groups by the primary key fails on a view, because a view has no key. `planning/adapters/src/project_store.rs` does this, so a rename of `planning.projects` has to rewrite its queries one minor release earlier.

The `CHECK` has two uses. The older tests cannot see an empty new column, but they fail on the `CHECK`. And the contract migration cannot remove a value that nobody copied.

If the older release changes the old column of a split, the new columns follow it by the rule of the split. What the old column could not express is then lost for that value. This is a limit of every split.

### A new table deletes its rows with their owner for one minor release

This settles the open point of issue #413. From the first stable release on, a foreign key from a new table into a table that the older release knows gets `ON DELETE CASCADE`. A contract migration replaces it by one without. The older release then deletes a member together with rows that it does not know. Each table that refers to the new one needs a cascade too, also within its context, because its rows would block the deletion as well.

A new foreign key on an existing table is different. A cascade would delete rows that the older release knows. Such a column is nullable and gets `ON DELETE SET NULL` until the contract migration.

This will be the most frequent contract migration, because many features bring a table that refers to a member or a gathering. Its pattern is therefore a file to copy.

The [concept on the ownership of tables](../../../../docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables) rejects cascades between contexts, because they delete rows of a context without its code and hide a forgotten receiver. The first is the purpose here and lasts one minor release. The second stays visible, because the check on the tests of `HEAD` applies the waiting files and then has no cascade.

If the newer release refuses to delete a member because of such rows, the key gets no cascade. The refusal is then right in the older release too.

Rows whose retention period ends while the older release runs stay until the newer one starts again. Its first cleanup deletes them. The operating guide says so.

The opposite case exists too. A release that no longer uses a table cannot delete expired rows there, because its code also has to run on the schema without the table. The rows stay until the contract migration. The operating guide names this limit, and a change with data that must not stay that long deletes it in the expand migration.

Alternatives:

- Ship the table and its deletion one minor release before anything writes to it. Expired rows would also go on time. But every such feature waits for a minor release and first ships code that nothing uses.
- Start and name the limit. A person who asks for the deletion of their data would have to wait. One such row also stops the whole retention transaction of its context, so data that the older release knows would stay too.

### The check loads the schema into the template of the test databases

PostgreSQL copies `template1` for each `CREATE DATABASE`. The check loads the schema of `HEAD` into it and then runs the integration tests of a release unchanged. Each test meets a database that a newer release migrated, and its start compares the oldest version as in production.

A trial with the current tests and migrations took 41 seconds. 667 tests passed and 18 failed. All 18 build a schema of their own or need an empty database. The trial had no migration that the release does not know. With one, the tests that add a next migration themselves and those that expect the schema of their own release fail too. All of them move into modules named `own_schema`, which the check skips. The tests themselves stay as they are.

`dev/next_schema.py` writes the schema as one SQL file. It takes the files in `server/migrations/` and then the waiting ones, which get the next numbers, and adds the row of each in `_sqlx_migrations`. The checksum is the SHA-384 of the file, as in sqlx. A wrong checksum or a missing row makes the start in each test fail, so the check also guards the script. The check loads the file in one transaction, as an update does.

The script also refuses a waiting file that does not raise the oldest version to the number of an existing migration, one that names a release more than two minor releases away and a numbered file whose name it cannot read. Each of these mistakes would pass every other check.

The flake gets two checks in the target `integration`:

|Check|Tests of|Schema|
|-|-|-|
|`nextReleaseSchema`|`HEAD`|All migrations of `HEAD`, all waiting ones and one more without an effect on the tables|
|`previousReleaseTests`|Newest stable `.0`|All migrations of `HEAD` and the waiting ones for the minor release after that `.0`|

The additional migration raises the oldest version to the newest migration of `HEAD`. Without it, the tests of `HEAD` would run on their own schema as long as nothing waits.

The first check proves that the code already uses only new shapes and that each contract migration works. It also proves that the tests of each release can run on a foreign schema, which nobody can repair after the release. It works before any release exists.

The second check exists as soon as `nix/previous-release.json` does. The file holds the tag and the commit of the newest stable `.0`, and the flake loads that commit with `builtins.getFlake`. The check uses the `.0` and not the newest patch release, because its code is the oldest that has to work. The file then changes once per minor release.

Each release offers the function `lib.testsOnSchema`, which takes the SQL file and a list of tests to skip and returns the check. So an older release builds its tests with its own toolchain and services. `HEAD` passes the list, because a tag cannot change any more. The list stands in `nix/previous-release.json`, so it goes with the release that it belongs to. A test belongs on it if it asserts something that `HEAD` changes on purpose without breaking the older release, such as a list of all tables. The commit that adds it says why.

Alternatives:

- Put the migrations of `HEAD` into the source of the older release and compile it. The older release would then take them for its own, and nothing would check the comparison at the start.
- An input of the flake. Operators on NixOS use this flake as an input, so their `flake.lock` would carry the older release with its own inputs. Without further settings, it would also collect every release before that.
- Find the tag in a job of CI. The check would then not run on a laptop, and [ADR 0005](../../../../docs/decisions/0005-nix-flake-as-build-definition.md) wants the same checks in both places.
- Compare the schemas or search the migrations for words such as `DROP`. Neither knows what the older code needs.

### The release workflow checks the previous release

After each stable `.0`, a pull request writes its tag and commit into `nix/previous-release.json`. If somebody forgets it, the check would go on with an older release or with none. The release workflow therefore compares the file with the newest stable `.0` below the version that it releases and stops on a difference, also if the commit is not the one that the tag names. `highest-stable` in `.github/scripts/semver.mjs` finds the release. A pre-release is compared with the same `.0` as the release it prepares. Without an earlier stable release the workflow asks for nothing.

The release workflow runs only after the raise of the version is on `main`. A mistake that it finds there costs a version. CI therefore makes the same comparison in the pull request that raises the version. A tag that was refused has to go, because the comparison reads tags and not published releases. Reading the releases was rejected, because it needs the network and a token on a laptop.

### No decision record

The [concept on persistence and migrations](../../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) holds the subject of the decisions on migrations, and the one on the ownership of tables holds the temporary cascade. The rule on patch releases belongs to the guide for releases and leaves ADR 0021 as it is, because that record says how a release is published and not which number it gets. Checks and the release process are tooling. So none needs a record.

## Architecture documentation

|Section|Change|
|-|-|
|8, Persistence and migrations|Expand and contract, waiting migrations and their release, the same migrations in all patch releases, the way back by one minor release and its limits. The sentence that a migration may raise the version for any reason gets its end at the first stable release.|
|8, Ownership of tables|The cascade of a new table for one minor release and its reason.|
|8, Retention of personal data|Data that only a newer release knows does not expire while an older one runs.|
|8, Testing|The level "Server integration" also runs on the schema of the next release.|
|12|The terms expand migration and contract migration.|
|10, Operability|The scenario "Downgrade" names the new checks instead of the gap "No check yet that every function of the older release works on the newer schema". A new scenario covers a waiting migration.|

## Risks / Trade-offs

- [The check runs the older code on empty tables of the newer release. It does not prove that data survives the way back and forward.] → The `CHECK` on both shapes makes a missing copy fail. The tests of the seven patterns prove it for the frequent changes. The guide asks for the same test for each real expand migration.
- [A patch release stores a value or uses an old shape that the `.0` does not know, without any migration. The check with the `.0` does not see it.] → The first is the limit on values that the proposal names. The second is rare, because the code of a release uses only new shapes.
- [A release two minor steps back may start although nobody tested it.] → The guide promises one step.
- [The second check cannot run in CI before the first stable release.] → The implementation runs it once with a commit of this branch as the previous release and with a migration that breaks it. The first check uses the same function in every build.
- [The build takes longer.] → The first check adds about a minute, because its tests are compiled already. The second one compiles the older release once after each change of `nix/previous-release.json`, and its result is cached until a migration or that file changes. The pull request of this change names the duration without a cache and the size of the store.
- [Both checks need Nix. Without it, a contract migration that breaks the code shows up only in CI.] → The contributing guide names them among the checks that only Nix runs.
- [Triggers and views make the schema harder to read for two minor releases.] → The contract migration that removes them is written in the same change.
- [The pull request that raises the version also moves files and changes the pair of versions in `each_new_migration_decides_which_releases_still_run`.] → The build names each file, and the test names the section of the guide.

## Migration Plan

This change adds no migration, and no operator has to do anything. The first stable release must contain `lib.testsOnSchema` and the modules `own_schema`, because its tests become the first previous release and nobody can change them after the tag.
