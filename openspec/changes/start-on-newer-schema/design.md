# Design

## Context

See [proposal.md](proposal.md) for the reason. This is the current state in `server/src/database.rs`:

- `serve` calls `connect_and_migrate`, which takes the lock for migrations and runs `migrate_as_one`. `grant-organizer` and `config` call `connect_to_current_schema`, which only reads. No other command uses the database.
- Both call `refuse_newer_schema`, which compares the newest applied migration with the newest one in the binary.
- Both call `refuse_unknown_or_changed_migrations`, the second through `refuse_other_history`. It refuses an applied migration that the binary does not know and one that it knows with another checksum.
- `refuse_other_history` also refuses a database that lacks a migration of the binary.
- `Migrator::run` of sqlx 0.9.1 refuses an unknown applied migration on its own, unless `ignore_missing` is set. With it, `validate_applied_migrations` returns early. The loop in `run_direct` still compares the checksum of each known migration and applies each known one that is missing, whatever newer ones are applied.

A release is a commit on `main`, and migrations on `main` are numbered in the order in which they land. So the migrations of an older release are always the first part of those of a newer release.

Expand and contract, also called [Parallel Change](https://martinfowler.com/bliki/ParallelChange.html), keeps an old and a new shape side by side until nothing uses the old one. [Evolutionary Database Design](https://martinfowler.com/articles/evodb.html) calls that time the transition phase and calls a change destructive if code that does not know it breaks. This change adds only the value that says which releases still run.

## Goals / Non-Goals

**Goals:**

- A release starts on every newer schema that still supports it.
- A release that the schema no longer supports changes nothing.
- A later contract migration can raise the value without a change of the comparison.

**Non-Goals:**

- Views and triggers that keep two shapes equal
- Migrations that wait for a minor release
- A check that runs the tests of an older release against the current schema
- Two releases that run at the same time. The older one is stopped during an update, as today.
- A promise to operators about how far back they can go. It needs the parts above.

## Decisions

### The value is a version of a migration

The value is the number of a migration and not of a release. The binary already knows its migrations, and builds from `main` between two releases have no version of their own. The check is `newest migration of the binary >= oldest version in the database`.

A list of the supported releases was rejected, because each release would have to add itself and a patch release would change the database.

### The value lives in a table of the schema `configuration`

The next migration, `0027` as of now, creates the table with its only row:

```sql
CREATE TABLE configuration.schema_compatibility (
    only_row BOOLEAN PRIMARY KEY DEFAULT true CHECK (only_row),
    oldest_version BIGINT NOT NULL
);

INSERT INTO configuration.schema_compatibility (oldest_version) VALUES (27);
```

The binary owns this schema, and the value belongs to no context. The full name also finds the table under any `search_path`. A dump of the database holds the value, so a restore brings back the right one.

Alternatives:

- A column in `_sqlx_migrations`. That table belongs to sqlx, which may change it.
- A table next to `_sqlx_migrations` without a schema name. The history of another application on the `search_path` already needs special care in `migrate_as_one`, and a second such table would need the same.
- A comment on a table. Nothing checks its content.
- A row in `configuration.settings`. An operator could then change the value with `config` once somebody lists the key there, and it is no setting.

### The migration writes the first value, and it is its own number

The migration that creates the table writes its own number. Every release with a lower number lacks the new check and refuses each newer schema anyway, so a lower value would promise something that does not hold. No code outside migrations writes the value. The value therefore commits or rolls back together with the schema that it describes.

If another change takes the number first, the file and the value move to the next number together.

### A migration that breaks older releases raises the value itself

Such a migration ends with this statement, here for version 28:

```sql
UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 28);
```

The number is the first migration whose release no longer needs what this migration takes away. Two cases follow:

- **Expand and contract.** Migration 28 adds a new shape and keeps the old and the new one equal, and the code of its release uses only the new one. The value stays. A later migration 31 removes the old shape and raises the value to 28, not to 31. The release that brought migration 28 then still starts, and that is the previous minor release. This case needs the views and triggers of a later change. Without them, migration 28 raises the value to its own number as soon as its release stops reading the old shape. An older release would otherwise write only to the old shape, and the newer one would never see that data.
- **Destructive change in one step.** Until the first stable release, a migration may still rename or remove something at once. It raises the value to its own number, and every older release refuses to start as today.

`GREATEST` keeps the higher value if a contract migration runs after a migration with a higher number that already raised it further.

A migration raises the value if an older release would fail or lose data on the new schema. These cases count:

- a rename, a split or a removal
- a new `NOT NULL` on a column that the older release does not fill
- a new or stricter constraint that refuses what the older release writes, also one on a new column that the older release leaves as it is
- a new shape that the newer release reads instead of the old one, unless something keeps both equal
- a changed meaning of existing values, such as another unit or format
- a shape whose rows the newer release cannot read correctly once the older one has written or changed them, such as a column or a counter that the migration fills once and the newer release expects to be filled

The last case matters on the way forward again. The newer release does not run its migration a second time, so nothing fills what the older release left out. Code that accepts the missing data avoids the case, and the value then stays.

Two more cases count until the first stable release, as the next decision says:

- a new foreign key without a cascade to a table that already exists
- a new table or column with personal data that has a retention period of its own

The number has to tell apart the releases before and after the code stopped using the old shape. So that change of the code ships together with a migration. If it needs none, it brings one without an effect. Otherwise two releases could end with the same migration while only one of them still needs the old shape.

A migration that gets another number before its merge also gets it in its statement.

### Until the first stable release, a table that blocks a deletion raises the value

These two cases only add to the schema, and issue #413 leaves such migrations alone. They still break an older release. A foreign key between contexts has no cascade, so the older release cannot delete a member or a gathering that the new table names. Its retention also runs in one transaction per context, so one such row can stop everything else in it from expiring. And it never deletes expired rows that it does not know.

Refusing the start costs nothing that anybody was promised before the first stable release, and it keeps every deletion working. The price is that no way back without a backup leads across such a migration.

Alternatives:

- Let the older release start and document the limit. A person who asks for the deletion of their data would then have to wait until the newer release runs again.
- `ON DELETE CASCADE` in every new table. The [concept on the ownership of tables](../../../docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables) rejects cascades between contexts, because they delete rows of a context without its code. A cascade also does not delete rows whose period ends.

After the first stable release this rule would block the way back for many ordinary features. It therefore stands only in the contributing guide, marked as valid until that release, and not in the spec. Its replacement has to be decided before the first migration after the stable release that adds such a table, whether the change with contract migrations exists by then or not. Candidates are a cascade that the contract migration removes again, a table that ships with its deletion one minor release before anything writes to it and the documented limit.

### A test asks for the decision with each migration

A test applies all migrations and compares two numbers with an expected pair, the newest migration and the stored oldest version. The first pair is `(27, 27)`. Every new migration fails the test until its author changes the pair, for example to `(28, 27)` or `(28, 28)`. The review then sees the decision in the diff. The message of the test names the section on migrations in the contributing guide, as `no_migration_opts_out_of_the_transaction_of_the_update` names its concept.

The test proves that somebody decided and not that the decision is right.

Alternatives:

- Only a rule in the contributing guide. Nothing notices a forgotten decision.
- A test that looks for words such as `DROP` or `RENAME`. It misses constraints, foreign keys and a new shape without triggers, and it reports a harmless `DROP INDEX`.
- A test that wants the table named in each migration. A migration that only adds would then carry a statement without an effect.
- The check with the tests of the previous minor release. No release exists yet that it could run. It would also miss a blocked deletion, because the older tests write no rows to a table that they do not know.

### Unknown applied migrations no longer count, changed ones do

`refuse_unknown_or_changed_migrations` loses its first half and becomes `refuse_changed_migrations`. The migrator gets `ignore_missing` through `set_ignore_missing`. The function needs a mutable value, so `MIGRATOR` becomes a `LazyLock<Migrator>`. The struct update syntax on the output of `migrate!` was rejected, because the fields of `Migrator` are exempt from semantic versioning.

An unknown migration below the newest one of the binary passes too. The history of `main` cannot produce it, because the numbers have no gaps. Two branches that used the same number differ in the checksum, and that still stops the start. A rule of its own for this case would protect nothing.

An unfinished migration, with `success = false`, still stops the start, also if the binary does not know it.

### One function compares, and a missing value falls back to the newest applied migration

`refuse_newer_schema` becomes `refuse_unsupported_release`. It takes the migrator as a parameter, as `refuse_changed_migrations` does, so that a test can start a release with other migrations than the binary. Both entries keep calling it, in the same order as today. For `serve` that is after the lock, because the value of a running update is invisible until its commit.

The function takes the stored value or, without the table or its row, the newest applied migration. The fallback covers two cases with one rule. A database from before this change is behind the release and passes, and the start then creates the value. A newer schema without a value is damaged, and the release refuses it as today.

`to_regclass` tells whether the table exists. An error of the new queries goes through `failed_version_query` like that of the version query, so a missing privilege reads as a failed check and a lost connection as an unreachable database.

### The message names the oldest version

`StartupError::SchemaTooNew` carries `oldest` and `supported`. Its text becomes: "the database schema runs only with releases that support version {oldest} or newer, but this release supports versions up to {supported}. Start a newer release or restore a backup that this release wrote." The newest applied version is left out, because a release does not have to support it. The status stays 65.

### A start on a newer schema logs a warning

`serve` logs one warning with the newest applied version and the newest version that the release supports. Today status 65 tells an operator about a wrong image tag or an old binary. Without the warning, such a start would go unnoticed. Other commands log nothing, because they run next to a server that already did.

### The table is part of what a stable release relies on

Every release reads the name of the table, its column and their meaning in databases that newer releases migrated. A later change of any of them locks out the older releases. The concept on persistence says so.

### No decision record

The [concept on persistence and migrations](../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) holds the subject of every decision above, so none needs a record. [ADR 0019](../../../docs/decisions/0019-exit-statuses-from-sysexits-for-a-failed-start.md) stays as it is, because 65 still means that the data does not fit the build.

## Architecture documentation

|Section|Change|
|-|-|
|8, Persistence and migrations|The comparison at the start and in other commands, where the value lives, who writes it and to which number, when a migration raises it, that older releases rely on the table, the warning on a newer schema, the refusal of a changed migration, the older release that waited for a newer one and the way back after an update. The rejected alternatives above that concern the structure move there.|
|8, Ownership of tables|The schema `configuration` also holds the oldest schema version.|
|10, Operability|The scenario "Downgrade" splits into one for a schema that supports the older release and one for a schema that does not.|

## Tests

The later check with the tests of an older release has to leave out the tests that hold the schema of one release, such as the one on the pair of versions.

The tests build a newer release with the helper `next_release`, which adds migrations to those of the binary and sets `ignore_missing` like it. A newer release that only adds and one that raises the value then differ in one statement.

Some existing tests hold the old rule and change with it:

|Test|Change|
|-|-|
|`start_after_a_downgrade`|Expects a start on an added migration. A second test expects the refusal after a raised value.|
|`older_release_that_waited_for_a_newer_one_names_both_versions`|The newer release raises the value. A second test expects a start without that.|
|`start_after_an_unknown_migration_does_not_claim_a_failed_migration`|Expects a start that applies the pending migration.|
|`check_refuses_a_history_of_another_build`|Loses the part about an unknown migration.|
|`database_ahead_of_the_release_stays_unchanged` in `server/src/main.rs`|Raises the value. A second test grants the role on a newer schema that supports the release.|
|`every_form_refuses_a_database_of_another_release` in `server/src/config_command.rs`|Raises the value in the database that is ahead.|

## Risks / Trade-offs

- [A migration breaks older releases and does not raise the value. An older release then starts and fails later, where it refuses today.] → The test on the pair of versions fails until the author decides, the contributing guide lists the cases, and a review checks the decision. A wrong decision can still pass. The later check with the tests of the previous minor release finds most of them. Until the first stable release, a release may break an installation anyway.
- [A newer release stores a value in an existing column that the older one cannot read.] → The value in the database says nothing about it. The rule in the concept is to use a new column for such a feature.
- [A binary that skips a contract migration has a gap in its applied migrations. `refuse_other_history` would then call the schema too old, so `grant-organizer` and `config` would stop.] → No binary skips a migration yet. The later change with contract migrations has to leave the skipped ones out of this check.
- [An older release does not start with a configuration file that holds a key it does not know, and exits with status 78.] → The guide tells the operator to take such keys out before the way back.
- [Someone edits the value by hand.] → A lower value lets an unsupported release start. The guide does not mention the table, so an operator has no reason to touch it.

## Migration Plan

The first start of a release with this change applies the new migration. The release before it refuses the database from then on, as after every migration today. The way back that this change prepares therefore works from the first release that contains it.

## Open Questions

None for this change. How a table that blocks a deletion fits the way back after the first stable release is open and has to be settled before the first such table.
