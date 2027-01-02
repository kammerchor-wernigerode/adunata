# Contributing

[`AGENTS.md`](AGENTS.md) holds the rules for workflow, pull requests and code style. New features start as a change proposal in [`openspec/changes/`](openspec/changes/). The [README](README.md#development) describes how to set up the tools and start Adunata.

## Settings

Compose, the server and the client each read their settings from files in their own directory. A `.env.local` overrides `.env`. A variable set in the environment wins over both files. No shell exports a setting, so a setting in the environment comes only from you.

|Directory|Read by|Tracked|Untracked|
|-|-|-|-|
|root|Compose|none, defaults in `compose.yaml`|`.env` with `COMPOSE_PROJECT_NAME`, `POSTGRES_PORT`, `MAILPIT_SMTP_PORT` and `MAILPIT_UI_PORT`|
|`server/`|server and its tests|`.env` with the settings for development|`.env.local`|
|`client/`|Vite|none, defaults in the configs|`.env.local`|

The server reads its files only in a debug build and only in its working directory, so run it and its tests in `server/`. The [configuration reference](docs/operating/configuration.md) explains each `ADNT_` variable. Without an untracked file, PostgreSQL listens on port 5432, Mailpit on 1025 and 8025, the server on 8080 and Vite on 5173.

A new or changed setting also needs its row in that reference. The test `the_configuration_reference_names_the_settings_of_the_binary` fails when the table, the key, the variable, the default or a required setting differs from the binary. It does not read a condition such as "with the mail address".

## Sign in without a browser

An agent gets a session without a browser. It starts the server with its log in a file, waits until the server accepts requests, takes the link from the log and sends its secret to the API:

```sh
log=$(mktemp)
cargo run -- serve --local > "$log" &
server=$!
until grep -q '"accepting requests"' "$log"; do
  kill -0 "$server" 2>/dev/null || { cat "$log"; break; }
  sleep 1
done
jar=$(mktemp)
link=$(jq -r 'select(.fields.message == "sign-in link for local mode") | .fields.link' "$log" | tail -n 1)
curl -s -c "$jar" -X POST -H "Authorization: Bearer ${link#*#}" "${link%%/sign-in#*}/api/sessions"
curl -s -b "$jar" "${link%%/sign-in#*}/api/session"
```

## Tests and lints

|Directory|Command|Runs|
|-|-|-|
|`server/`|`cargo test --workspace`|Unit tests and integration tests of every crate against PostgreSQL and Mailpit|
|`server/`|`cargo test --workspace --lib --bins -- --skip integration::`|Unit tests only, without any service|
|`server/`|`cargo clippy --workspace --all-targets`|Lints of every crate. A warning shows in the output and fails no build. A lint fails the build when the workspace in `server/Cargo.toml` sets its level to `deny`|
|`server/`|`cargo fmt --check`|Formatting|
|`server/`|`cargo deny check bans licenses sources`|Licenses of the crates against the list in `server/deny.toml`, version requirements without wildcards and crates.io as the only source. Needs `cargo-deny`, which the development shell provides. Without Nix, `cargo install --locked cargo-deny@0.21.0` installs it in the version of nixpkgs|
|`server/`|`cargo about generate --frozen --fail about.hbs >> ../client/dist/licenses.txt`|Appends the notices of the crates to the notices of the client after `pnpm run build`, so the server embeds both. Needs `cargo-about`, which the development shell provides. Without Nix, `cargo install --locked cargo-about@0.9.0 --features cli` installs it in the version of nixpkgs|
|`client/`|`pnpm test`|Unit tests|
|`client/`|`pnpm run test:integration`|Integration tests, including builds that check that `pnpm run build` fails on warnings|
|`client/`|`pnpm run lint`|Lints, failing on warnings. The rule `structure/imports` in `client/scripts/structure.mjs` holds the structure of the client, as the [white box of the client](docs/arc42/05-building-block-view.md#white-box-client) describes. It fails on a file that imports a file of a higher level, on a file that imports a file or a folder with the prefix `-` from outside the route that holds it, on production code that imports a helper from `client/src/testing/` and on a file directly in `client/src/` or in a folder under it that no level names. A file in `client/src/testing/` may import every file. The rule reads imports, exports from another file, types of an import and mocks of a test. It does not read the patterns of `import.meta.glob`, which the client does not call. `client/scripts/structure.test.mjs` holds its tests. oxlint loads the rule as a plugin in JavaScript, an interface that oxlint calls alpha, so an update of oxlint may ask for a change of the rule|
|`client/`|`pnpm run build`|Builds the client into `client/dist`, failing on each warning or error that reaches Vite's logger. The failure names the warnings that the gate recorded after Vite resolved the config. When the build logged a warning that the gate did not record, such as one logged before the gate started or through a logger method that a plugin kept before the gate started to record warnings, the failure adds a notice. A warning logged through such a method after the gate recorded its first message still fails the build, but the failure does not note it. The failure comes after `client/dist` is written, so a script that runs after the build checks its exit status. A warning fails the build if it is logged before the hook `closeBundle` of the plugin `failing-on-warnings`. That hook runs after the same hook of every other plugin while `client/vite.config.ts` lists the plugin last. Rolldown logs its notes about the build after it and never fails the build with them. A build that fails for another reason reports its own error. Warnings that Vite drops, such as `CIRCULAR_DEPENDENCY`, and output a plugin writes straight to the console never reach the logger. Watch mode never fails on a warning. `--logLevel silent` hides every message|
|`client/`|`pnpm run lint:editorconfig`|Rules of `.editorconfig` in the whole repository. Downloads `editorconfig-checker` on its first run|
|`client/`|`pnpm run lint:licenses`|Licenses of the installed packages against the list in `server/deny.toml` and the exceptions in `client/license-exceptions.json`|
|`client/`|`pnpm run lint:peers`|Peer dependencies of the installed packages. Fails when a package does not accept the installed version of another one|
|Root|`python3 dev/markdown_links.py`|Links between Markdown files, as the skill [`markdown-links`](.agents/skills/markdown-links/SKILL.md) describes. Prints each broken link to stderr and nothing else|
|Root|`python3 dev/comments.py`|Comments in code, as the skill [`delete-comment`](.agents/skills/delete-comment/SKILL.md) describes. Fails when a file holds more comment lines than `dev/comments-baseline.json` allows or when the baseline names a file that is gone. Names a file that holds fewer. It reads only files that Git tracks, as the flake check does. `--update` lowers the baseline after a deletion, `--list` prints every comment that counts|
|Root|`python3 dev/structure.py`|Structure of the crates of the server, as the [structure of a context](docs/arc42/08-cross-cutting-concepts.md#structure-of-a-context) and the [building block view](docs/arc42/05-building-block-view.md#place-in-the-source-code) describe. Fails on a dependency between crates that the rings forbid, on a library in the kernel, in `use-case` or in a crate of a domain or an application that `ALLOWED_LIBRARIES` does not list, on an adapter that names the schema of another context or of the binary, on production code of the binary that names the schema of a context, on an adapter that takes more than the port, the event and the refusal from a context that only notifies it, on `support-testing` outside the `dev-dependencies` of a crate, on a crate outside the places of the building block view, on a crate in the folder of a context that is no ring of it, on a black box whose folder is missing and on a crate other than the binary or Access that issues the proof of an organizer or admits a member. Each failure names both building blocks, the rule and the way that works. `dev/test_structure.py` holds its tests|
|Root|`python3 dev/next_schema.py`|[Migrations that wait](#migrations-that-wait). Fails when a file names no release, a release that the version of the project has reached or one more than two minor releases away. Fails when a waiting migration does not raise the oldest version to the number of an existing migration. Fails for a name in `server/migrations/` that the script cannot read. `--write <file>` writes the schema of the database after all of them as SQL|
|Root|`python3 -m unittest discover --start-directory dev --pattern 'test_*.py'`|Tests of the scripts in `dev/`. `dev/test_nixos_module.py` also compares the table of settings in the [configuration reference](docs/operating/configuration.md#settings) with `nix/module.nix` and names each setting that the module lacks. Add an option that sets the variable to the module or add the variable with a reason to `WITHOUT_OPTION` in that file|

`cargo test --workspace` finds PostgreSQL through `ADNT_DATABASE_URL` and Mailpit through `ADNT_SMTP_PORT` and `MAILPIT_UI_PORT`. It creates a separate database for each test and drops it when the test ends, so the user in `ADNT_DATABASE_URL` needs the right to create databases.

The [testing concept](docs/arc42/08-cross-cutting-concepts.md#testing) defines which test is a unit test. The target `test` of the flake skips the integration tests and starts neither PostgreSQL nor Mailpit, so a test that needs them outside a module named `integration` fails there. Nothing enforces the rule for sockets, files and the router.

### Tests on the schema of a newer release

Two checks of the flake run the integration tests on a database that a newer release has migrated. `dev/next_schema.py` writes that schema. The check loads it into `template1`, which PostgreSQL copies for each test.

|Check|Runs the tests of|On the schema of|
|-|-|-|
|`nextReleaseSchema`|This commit|This commit with every waiting migration and one more that ends the support of every earlier release|
|`previousReleaseTests`|The release in `nix/previous-release.json`|This commit with the migrations that wait for the minor release after that one|

`nextReleaseSchema` fails if the code still uses a shape that a waiting migration removes. `previousReleaseTests` fails if a migration breaks a function of the previous release that its tests call. These tests write no rows into tables that they do not know, so a missing cascade stays hidden. The check exists only with `nix/previous-release.json`, which [Releases](docs/maintenance/releases.md#after-a-stable-minor-release) describes.

Both skip the modules named `own_schema`. Put an integration test there if it migrates a database step by step, needs an empty one, adds a next migration or expects exactly the schema of its own release. Every other integration test has to pass on both schemas, because nobody can change the tests of a release after its tag.

If a change makes a test of the previous release fail on purpose without breaking that release, add the test to the list `skippedTests` in `nix/previous-release.json`. An example is a test that lists all tables. Write its full path, such as `sections::integration::request_without_a_session`, because the check skips every test whose path contains the text. The commit that adds it says why.

A test run that is killed leaves its databases behind. Drop them in the root of the checkout while no tests run there:

```sh
docker compose exec -T postgres psql -U adunata -tAc "select datname from pg_database where datname like 'adunata\_test\_%'" | xargs -rn1 docker compose exec -T postgres dropdb -U adunata --force
```

## Tests in a browser

Playwright runs two kinds of tests in Chromium. Each kind has a folder in `client/playwright/` and a command of its own.

|Kind|Folder|Command in `client/`|Needs|
|-|-|-|-|
|[End-to-end tests](#end-to-end-tests)|`e2e/`|`pnpm run e2e`|Rust and Docker with Compose|
|[Tests of the interface](#tests-of-the-interface)|`interface/`|`pnpm run test:interface`|Nothing but the client|

A test that needs an answer of the real server is an end-to-end test. A test that answers the requests of the page itself is a test of the interface. Choose a test of the interface for layout, colours and focus, because it starts within seconds and needs no service. The folder `support/` holds what both kinds use.

Install Chromium once:

```sh
cd client
pnpm exec playwright install chromium
```

No test imports `test` and `expect` from `@playwright/test`. An end-to-end test takes them from [`client/playwright/support/fixtures.ts`](client/playwright/support/fixtures.ts) and a test of the interface from [`client/playwright/interface/fixtures.ts`](client/playwright/interface/fixtures.ts), which builds on it. Only `policy-violations.interface.ts` and its `teardown-probe/` take the first one, because they test that fixture itself. Both fail once a page of the browser context reports a violation of the Content Security Policy, so a new test checks the policy without code of its own. It listens on the `document` of each page and frame, so a violation inside a worker goes unnoticed.

On NixOS the browsers of Playwright start only with [nix-ld](https://github.com/nix-community/nix-ld). On x86_64 `pnpm run lint` needs it too.

Both kinds run outside the flake, also in CI on Ubuntu without Nix. A green `nix flake check` does not cover them, and a release relies on their run on `main`. The tests take colors from computed styles and measure reflow only after the fonts of the client have loaded, so they give the same result on Linux and macOS. For the same reason Chromium starts with a scroll bar that takes room on both, so the page is 15 px narrower than the window.

### End-to-end tests

The end-to-end tests drive Chromium against a release build of Adunata with PostgreSQL and Mailpit.

Before the tests, Playwright builds the client and runs `cargo build --release` in `server/`. With `ADUNATA_E2E_SERVER` set to a binary, it starts that binary instead. It starts PostgreSQL and Mailpit from `compose.yaml` as a fresh Compose project `adunata-e2e-<hash>` on free ports, then the server with only the settings of the tests. No settings file and no variable of your shell reach the server. After the tests it removes the project with its volume. The development services and their data stay untouched.

All files share one server and one Mailpit. [`client/playwright/e2e/session.setup.ts`](client/playwright/e2e/session.setup.ts) runs first. The other files then run in parallel, except `overlays.e2e.ts`, which waits until they are done. A test that acts as the organizer without testing the sign-in uses the session that the setup file stores. A test reads only new mail to an address it owns through [`client/playwright/e2e/mailpit.ts`](client/playwright/e2e/mailpit.ts) and checks only data it created, because other files add members, sections and mail at the same time.

The server writes its output to `client/test-results/server.log`, and the services write theirs to `client/test-results/services.log`.

One run per checkout is the limit, because a second run removes the services of the first. A run that is killed leaves its server running on a free port. Find and end it:

```sh
pgrep -fl 'adunata serve'
kill <pid>
```

In the CI job `e2e`, Node comes from the runner, and the versions of PostgreSQL and Mailpit come from `compose.yaml` instead of nixpkgs.

### Tests of the interface

Before the tests, Playwright builds the client and serves it with the preview server of Vite. So they run without the Rust server, its database and its mail server.

[`client/playwright/interface/fixtures.ts`](client/playwright/interface/fixtures.ts) answers what every page asks for. These are the texts from `server/locales/`, no legal links and no session. A test answers every other request itself with `page.route`. A route of a test comes before these answers. [`organizer-area.ts`](client/playwright/interface/organizer-area.ts) holds prepared answers for the organizer area. A test fails when its page asks the API for something without an answer, and the failure names the request.

The preview server sends the Content Security Policy of [`contentSecurityPolicy.ts`](client/playwright/support/contentSecurityPolicy.ts). An end-to-end test fails when the server sends another one, so change both together.

One run per checkout is the limit here too, because a second run empties `client/test-results-interface`, where the first one keeps the results of failed tests.

Each skeleton of a page or an area gets a test that compares it with the content that replaces it. `expectShapeKept` in [`client/playwright/interface/skeletonShape.ts`](client/playwright/interface/skeletonShape.ts) does that, and [`client/playwright/interface/loading.interface.ts`](client/playwright/interface/loading.interface.ts) shows its use:

1. Give each part of the skeleton and the matching part of the content the same `data-part`. Pass it to a shared component or wrap the component on the page, because a marker inside it would also appear on other pages. Every bar of a skeleton lies in a part.
2. Answer the requests of the page in the test and hold the one that the skeleton waits for.
3. Call the helper with the frame of the skeleton, the function that releases the request and a locator of the content. It fails when a part is missing on one side, when the order differs or when a part moves by more than 1 px.
4. Name in `comesWithAnswer` the parts that the skeleton leaves out, because only the answer tells whether they exist, as the capability [`user-interface`](openspec/specs/user-interface/spec.md) asks for. The helper then compares only what stands above the first of them.

The helper does not see colours, widths and the inside of a part, nor anything below the start of the first list. Chips and sentences may wrap differently with other data, another language or another text size. It waits for the fonts, so it misses a shift that a late font causes.

## Test of the update

[`test-update.mjs`](.github/scripts/test-update.mjs) tests the update from one image to another, as [Continuous integration](docs/maintenance/ci.md#build-checks-and-end-to-end-tests) describes. This example takes two published images:

```sh
image=ghcr.io/kammerchor-wernigerode/adunata
node .github/scripts/test-update.mjs $image:<older version> $image:<newer version>
```

To test a commit on Linux, build its image with `nix build .#image`, load it with `docker load --input result` and pass `adunata:latest` as the second image. The script needs Node.js and Docker with Compose. The container of the server uses the network of the host, and the script reaches it on `localhost`. On macOS, Docker needs host networking for that. The script uses free ports and removes its containers and its database at the end.

## Migrations

[Persistence and migrations](docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) says which rules a migration follows and why. If a migration changes rows under a deferred constraint, such as `sections_position_unique` on `roster.sections`, put these two statements right after the change and before any statement that alters the table:

```sql
SET CONSTRAINTS roster.sections_position_unique IMMEDIATE;
SET CONSTRAINTS roster.sections_position_unique DEFERRED;
```

Name the constraint and do not use `ALL`.

An operator may skip any number of releases. [Persistence and migrations](docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) holds the two rules that keep such an update safe, one about conversions of stored data and one about released migrations, with their reasons. In practice they mean:

- Put every conversion of stored data into a migration. A release that accepts fewer values for a [setting in the database](docs/operating/configuration.md#settings-in-the-database) repairs the stored value there too.
- Do not edit, merge or delete a migration that a stable release holds.

A migration that changes rows gets a case in the tests in `server/src/database.rs` that migrate a seeded database from an old version to the newest one.

The database holds the oldest schema version that still runs on it, and a release whose newest migration is older refuses to start. The test `each_new_migration_decides_which_releases_still_run` in `server/src/database.rs` fails with each new migration. Decide whether the migration ends the support of older releases and then change the pair of versions that the test expects.

A migration ends the support with this statement at its end, here for version 28:

```sql
UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 28);
```

The number is the first migration whose release no longer needs what this migration takes away. If a migration gets another number before its merge, change the number in every statement that names it and in the test too. The statement can also stand in a migration that waits.

### Changes that an older release cannot follow

An operator can return from a release to every release of the previous minor version. A change that the older release cannot follow therefore takes two migrations. The expand migration adds the new shape and keeps the old one working. The contract migration removes the old shape one minor release later. Write both in the same change.

The contract migration raises the oldest version to the number of its expand migration. This rule holds from the first stable release on. Until then one migration may do both. It then raises the oldest version to its own number.

|Change|Expand migration|Contract migration|Pattern|
|-|-|-|-|
|Rename a column|Add the new column, copy the values, keep both equal with a trigger and check that with a constraint. Repeat every index, key and constraint that contains the old column for the new one, also a `CHECK` and one over several columns.|Move the default to the new column. Drop trigger, function, constraint and old column.|[Expand](server/src/migration_patterns/rename_column_expand.sql), [contract](server/src/migration_patterns/rename_column_contract.sql)|
|Split a column|As for a new name. The trigger writes the new columns only if the old one changed. The constraint compares the old column with the value built from the new ones. A part that the split can leave empty stays nullable, even if the old column is `NOT NULL`.|As for a new name|[Expand](server/src/migration_patterns/split_column_expand.sql), [contract](server/src/migration_patterns/split_column_contract.sql)|
|Remove a column|Give a `NOT NULL` column a default, which differs per row if the column is `UNIQUE`. Give a nullable foreign key `ON DELETE SET NULL`. A foreign key with `NOT NULL` needs one more minor release first, which drops `NOT NULL` and whose code accepts a row without the value, because no default names a parent. Drop each `CHECK` that ties the column to others and add its part on the other columns again. A nullable column without either needs only a migration without an effect.|Drop the column|[Expand](server/src/migration_patterns/remove_column_expand.sql), [contract](server/src/migration_patterns/remove_column_contract.sql)|
|Add `NOT NULL` to an existing column|Fill the column, add `NOT NULL` and replace null with a trigger|Drop the trigger and its function|[Expand](server/src/migration_patterns/require_value_expand.sql), [contract](server/src/migration_patterns/require_value_contract.sql)|
|Add a table with a foreign key to a table that the older release knows|Give the foreign key `ON DELETE CASCADE`. Every other new table that refers to the new one needs it too.|Replace each foreign key by one without a cascade|[Expand](server/src/migration_patterns/new_table_expand.sql), [contract](server/src/migration_patterns/new_table_contract.sql)|
|Add a column with a foreign key to an existing table|Make the column nullable with `ON DELETE SET NULL`. A key over several columns names the new one, as in `ON DELETE SET NULL (new_column)`, because PostgreSQL otherwise empties all of them.|Replace the foreign key by one without `ON DELETE SET NULL`|[Expand](server/src/migration_patterns/new_reference_expand.sql), [contract](server/src/migration_patterns/new_reference_contract.sql)|
|Add a column with `NOT NULL`|Give it a constant default or generate it from other columns|None, unless the default has to go||
|Add a column that the code changes with each write, such as a counter or a time of the last change|Give it a default and set it with a trigger when a write changes the row but not this column|Drop the trigger and its function||
|Add or tighten a constraint, also one on a new column that the older release leaves as it is|A migration without an effect. The code of the release already keeps the rule.|Repair the rows that the older release wrote against the rule, then add the constraint||
|Remove or replace a constraint, an index or a key that the older release uses, for example in `ON CONFLICT`|Add the new one next to the old one. The code of the release still keeps the old rule.|Drop the old one. Only from this release on the code may write what the old rule refused.||
|Rename a table|Rename it and add a view with the old name|Drop the view||
|Change the meaning, the unit or the format of a column or fill a column once that the newer release expects to be filled|As for a split, with a new column for the new meaning|As for a split||
|Move a column to another table|Add the new column, copy the values and keep both equal with an `AFTER` trigger on each table. Each trigger writes only a value that differs, otherwise the two call each other without end. No `CHECK` can compare two tables, so test both directions.|Drop both triggers, their functions and the old column||
|Add a table that needs a row for each existing parent|Fill it and add the row for a new parent with a trigger on the parent|Drop the trigger and its function||
|Remove a table|Give each of its foreign keys `ON DELETE CASCADE`, because the code of the release no longer deletes its rows|Drop the table|[Expand](server/src/migration_patterns/remove_table_expand.sql), [contract](server/src/migration_patterns/remove_table_contract.sql)|

The tests in `server/src/migration_patterns.rs` run each pattern with writes of both releases. Copy the files of a pattern, end the contract migration with the statement on the oldest version and write the same test for your migration. A change without a pattern adds one with its first use. `SELECT 1;` is a migration without an effect. The expand migration needs its own number even then, because the contract migration names it. Otherwise two releases could have the same newest migration while only one of them still needs the old shape.

No row is needed for a missing value that the code of the newer release accepts, such as an empty new column.

The [ownership of tables](docs/arc42/08-cross-cutting-concepts.md#ownership-of-tables) says when a foreign key gets no cascade.

Two cases need no contract migration. A value that the older release cannot read goes into a new column. Data with a retention period of its own that only the newer release knows does not expire while the older one runs, as the [guide to personal data](docs/operating/personal-data.md#after-a-return-to-an-older-release) says. Until the first stable release, a migration that adds such data raises the oldest version. Data that the newer release no longer uses does not expire either until the contract migration removes it. The [same guide](docs/operating/personal-data.md#data-that-a-newer-release-no-longer-uses) says so. If this data must not stay that long, delete it in the expand migration. An older release then finds none after a return.

These mistakes look right and lose data or break a release:

- A trigger that takes the first value that is not null drops a change that the older release makes to the old column. Compare with `OLD` as the patterns do.
- A constraint that compares both columns with `=` accepts a row in which one side is null. Use `IS NOT DISTINCT FROM`.
- A default on the new column replaces what the older release inserts. Leave the default on the old column until the contract migration.
- A default on a nullable old column also replaces a null that the newer release inserts. Drop that default in the expand migration if the older release always writes the column. Otherwise the newer release must not insert null there.
- PostgreSQL drops every index and every constraint of the table that contains a column together with it and says nothing. A foreign key of another table that points to the column makes `DROP COLUMN` fail. `CASCADE` drops that key too and only writes a notice, so drop the key by name in the migration instead.
- A `UNIQUE` constraint on a removed column stays until the contract migration, because `ON CONFLICT` in the older release needs it.
- The trigger of a new name, used for a split, splits a value again whenever anything else in the row changes. It then overwrites what the newer release stored.
- While two columns are `UNIQUE`, an upsert that names one of them can still fail with a duplicate key on the other, if two requests write the same value at once. Use `ON CONFLICT DO NOTHING` without a target or try again after the error 23505.
- `BEFORE` triggers of a table run in the order of their names. If a column gets a new name and `NOT NULL` in one release, the replacement of null has to run first and act on the old column. Put both steps into one function.
- A contract migration that leaves the trigger behind makes every later write fail.
- A view has no primary key, so a query that groups by the key of a renamed table fails on it. It has no system columns such as `xmin` either, which a test in `server/src/sections.rs` reads. Rewrite such a query one minor release earlier.

### Migrations that wait

A contract migration waits in `server/migrations/waiting/`. No release embeds this folder. The file name starts with the minor release from which the migration runs, such as `2027_3_drop_old_name.sql`. This is the minor release after the one that brings the expand migration:

|Version in `server/Cargo.toml`|Expand migration ships in|Contract migration names|
|-|-|-|
|2027.1.0|2027.2.0|2027.3|
|2027.2.0-rc.1|2027.2.0|2027.3|

The pull request that raises the version to 2027.3 moves the file to `server/migrations/` under the next free number and changes the pair of versions in the test. `python3 dev/next_schema.py` fails as long as a file waits for a release that the version has reached. It names the new path. A migration may still change while it waits, because no database has run it. The checks run a waiting migration only on the version of PostgreSQL in the development environment. The check `oldestPostgresqlTests` runs it on the oldest supported version once the file has moved to `server/migrations/`.

If the version rises to 2028.0 instead of 2027.2, the script asks for the move although no release holds the expand migration yet. Rename the file to `2028_1_drop_old_name.sql` then. If 2027.2 already holds the expand migration, 2028.0 runs the contract migration.

## API contract

The client calls the server through code that [Orval](https://orval.dev) generates from the OpenAPI document of the server. After a change to the API, regenerate both and commit them. A raise of the version changes `client/openapi.json` too. The [release script](docs/maintenance/releases.md#publish-a-release) takes care of that, so do not regenerate by hand for it.

```sh
cd server
cargo run -- openapi > ../client/openapi.json
cd ../client
pnpm run generate
```

The contract check has two halves:

|Directory|Command|Fails when|Fix|
|-|-|-|-|
|`server/`|`cargo test --bins -- api::integration::the_client_holds_the_current_document`|`client/openapi.json` differs from the document of the server, even in whitespace|`cargo run -- openapi > ../client/openapi.json` in `server/`|
|`client/`|`pnpm run check:generated`|The code in `src/api/generated` differs from what Orval generates from `openapi.json`|`pnpm run generate` in `client/`|

`cargo test --workspace` runs the first half among the integration tests. `pnpm run check:generated` regenerates the code in place and restores the code it found afterwards, also when it fails.

## UI components

The components in `client/src/components/ui/` are copies from shadcn. The client depends on the package `shadcn`, whose stylesheet it imports. Its command line tool adds a component together with the packages it needs:

```sh
cd client
pnpm exec shadcn add <component>
```

Commit the component together with those packages.

The copies differ from shadcn on purpose, so no tool updates them. This command shows how a copy differs from the current version of shadcn without writing a file:

```sh
pnpm exec shadcn add <component> --diff
```

Take over by hand what the client needs, such as a fix.

## Product site

The product site in `site/` is an Astro project of its own. It shares no package and no lock file with the client. Its build needs neither Nix nor a running service. It needs Node in the version that `engines` in [`site/package.json`](site/package.json) names and pnpm. Start it with a server that reloads on each change:

```sh
cd site
pnpm install
pnpm run dev
```

|Command in `site/`|Runs|
|-|-|
|`pnpm run build`|Builds the pages into `site/dist`|
|`pnpm run test`|Tests that read the pages in `site/dist`, so run the build first|
|`pnpm run check`|Types of the pages and components, such as a missing property of a component|
|`pnpm run lint:licenses`|Licenses of the installed packages against the list in `server/deny.toml` and the exceptions in `site/license-exceptions.json`. Needs Linux or macOS, because the packages of sharp for Windows have other names|
|`pnpm run lint:peers`|Peer dependencies of the installed packages, as in `client/`|
|`pnpm run verify`|All of these commands in the order that works|

`factory/checks.sh` does not build the site. The job `site` of [CI](docs/maintenance/ci.md#product-site) runs `pnpm run verify`.

The pictures of the application in `site/src/assets/app/` are PNG files cut from captures at a scale of two, one for the light and one for the dark scheme. They show invented people, groups and places only. Replace both files of a picture together and keep their size equal.

## Third-party notices

`pnpm run build` writes `client/dist/licenses.txt` with the license texts of every package in the client. Most texts come from the bundle. [`client/notices.json`](client/notices.json) adds what the bundle does not show. Each copy of third-party code needs an entry under `copied` with its path, source, version, license and a text under `client/licenses/`, and copies of components go into `client/src/components/ui/`, which already has one. A package that reaches the browser only through the stylesheet goes under `stylesheetPackages`. Vite and rolldown add runtime code of their own to the bundle, so they are under `bundlerPackages`. A package that ships no license file gets a text under `licenseTexts`. The build fails when a bundled package has no license text or an entry names a path that does not exist.

The release archive and the image also carry an SBOM in CycloneDX, `sbom.cdx.json`. The flake builds it with [`dev/sbom.py`](dev/sbom.py) from the sources of the notices, so a new dependency needs no entry of its own. `cargo about` lists the crates and `pnpm sbom` the packages of the client. The SBOM of the image adds `imagePackages` in `nix/compliance.nix`. `pnpm run build` writes the names and versions of the packages in the bundle, under `stylesheetPackages` and under `bundlerPackages` to `client/node_modules/.bundled-packages.json`. It does so only for a build into `client/dist`, so a build with another `--outDir` leaves the file of an earlier build as it is. These packages get the scope `required` in the SBOM and every other package of the client gets `excluded`. The build of the SBOM fails when `pnpm sbom` does not list a bundled package. `nix build .#packages.<system>.imageSbom` builds the SBOM of the image alone, for a Linux system.

## Checks before a push

CI decides what may reach `main`. It runs the checks up to `integration` and, once a pull request is ready for review, the end-to-end tests, the image and the NixOS VM test. The tests of the interface run with every build, also on drafts. The [testing concept](docs/arc42/08-cross-cutting-concepts.md#testing) says what each level of tests proves. [Continuous integration](docs/maintenance/ci.md) describes the jobs.

Build and test your change before a push, because a failed run of CI costs a round of feedback. You decide how much to run. These commands test the part that you changed:

|Directory|Command|Tests|
|-|-|-|
|`server/`|`cargo test -p planning-domain -p planning-application -p planning-adapters`|The crates of one context, here Planning. The tests of `planning-adapters` need PostgreSQL. The other adapter crates hold no tests against PostgreSQL. Those tests are modules of the binary|
|`server/`|`cargo test -p adunata --bins -- gatherings::`|The modules of the binary whose path contains `gatherings::`. It compiles the whole binary and needs PostgreSQL and Mailpit|
|`client/`|`pnpm exec vitest run src/routes/_organizer/members/`|The unit and integration tests in one folder, here a page. `pnpm run test:integration` runs every integration test, even with a path after it|
|`client/`|`pnpm run test:interface loading`|The tests of the interface whose path contains `loading`. It needs no service|
|Root|`nix build .#checks.<system>.planning`|The same tests as the first row. It starts its own PostgreSQL, so no service has to run. A change to the Rust code of a context that Planning does not use keeps the result|

A single check of the [targets of the flake](#targets-of-the-flake) that compiles the server, such as `clippy` or `serverIntegrationTests`, compiles every crate of it after a change in Rust. It takes minutes where `cargo` takes seconds, because `cargo` compiles only what changed.

A run of every check up to `integration` also finds a fault in a place you did not think of. It takes longer, above all when several run at once. One script starts it, in the root of the checkout:

```sh
factory/checks.sh
```

With Nix it builds `.#checks.<system>.integration` for the local system. Without Nix it runs the checks of that target that need no Nix, one by one in the order of the lifecycle, and needs the services running. It skips the checks that need Nix, which the next paragraph names, so CI may still fail on one of them.

The [targets](#targets-of-the-flake) `lint` and `build` hold the checks that the script skips without Nix, such as the formatting of Nix files, zizmor over the workflows, the comparison of the versions, the licenses of the tools and of the packages in the image, the match of the license lists in `server/about.toml` and `server/deny.toml`, the descriptions of the targets and, on Linux, the linkage of the release binary, the closure of the image and the schema of the SBOMs. The target `integration` holds three more, `oldestPostgresqlTests`, `nextReleaseSchema` and `previousReleaseTests`. [Continuous integration](docs/maintenance/ci.md) says which checks CI runs for which change.

### Targets of the flake

The flake groups its checks into targets that build on each other like the phases of a build lifecycle. They are `lint`, `build`, `test`, `integration` and, on Linux, `nixos`. Each target contains the one before it, so `nix build .#checks.<system>.integration` runs lint, build, unit and integration tests together. `flake.nix` names the checks of each target, and the files in `nix/` build them.

This command lists every check with a sentence that says what it checks:

```sh
nix eval --json .#checks.<system> --apply 'builtins.mapAttrs (_: check: check.meta.description)' | python3 -m json.tool
```

A new check or package needs a `meta.description`. The check `targetDescriptions` names each one without it.

The check `planning` belongs to no target, because `integration` already runs its tests. CI evaluates it and does not build it, so build it yourself after a change of its services, of `nix/context.nix` or of what the crates of Planning read or depend on. `server/planning/default.nix` describes it and names the services that its tests need. `nix/context.nix` builds it and reads the crates that Planning uses from the `Cargo.toml` files.

The checks that start PostgreSQL or Mailpit set `__darwinAllowLocalNetworking`, because the sandbox of Nix on macOS otherwise forbids their tests to use the loopback address. No job of CI runs on macOS, so CI does not notice when the attribute is missing.

The target `quick` stands beside them. It holds the checks of `lint` that read files without a build, and CI runs it alone when [no build reads the changed files](docs/maintenance/ci.md#quick-checks).

The targets `serverTests` and `otherChecks` split the checks of `integration` in two, because CI runs them on [different machines](docs/maintenance/ci.md#build-checks-and-end-to-end-tests) for a pull request.

Each check inside a target is also a check of its own, such as `clippy` or `serverIntegrationTests`, so a failing one runs again alone.

On macOS with a Linux builder, such as the `linux-builder` of nix-darwin, `nix build .#vmChecks.nixos` runs the target `nixos`. The builder builds its Linux artifacts for the same architecture. QEMU starts the virtual machines on the Mac with HVF. `nix flake check` leaves it out, so it needs no Linux builder.

## Parallel worktrees

Several worktrees run side by side when each one has its own ports and its own services. The plugin [`dev/worktree_plugin.py`](dev/worktree_plugin.py) for [git-worktree-init](https://github.com/V1ncNet/git-worktree-init) sets them up for every new linked worktree and again on `git wt refresh`. It touches no service, so it works while Docker is stopped. Install git-worktree-init as its README describes, then enable the plugin once in the main checkout:

```sh
git config worktree-init.plugin dev/worktree_plugin.py
```

Each worktree gets a slot `n` with the port base `b = port_base + 10n`. Slot 0 belongs to the main checkout, which keeps the defaults of [Settings](#settings) and the Compose project `adunata`.

|Port|Service|
|-|-|
|`b`|Server|
|`b + 1`|Vite|
|`b + 2`|PostgreSQL|
|`b + 3`|SMTP of Mailpit|
|`b + 4`|Web interface of Mailpit|

For a new worktree, the plugin:

- writes the root `.env` with the Compose project `adunata-<b>` and its ports, `server/.env.local` with the addresses of server, database and Mailpit as well as `client/.env.local` with the port of Vite and the address of the server
- replaces only the lines of its own keys in these files and keeps every other line, so you can add your own settings there. It keeps the previous version of a file it changes as `<name>.bak`
- installs and builds the client, inside `nix develop` if Nix is installed, so the server compiles right away

All checkouts share the global store of pnpm. `node_modules` of a worktree holds only links into it, so a new worktree installs in seconds and takes almost no disk space. The store keeps every version that any checkout installed. `pnpm store prune` removes those that no checkout uses any more.

Start the services of a worktree in its root, as in the main checkout:

```sh
docker compose up --detach --wait
```

The database `adunata` of a worktree starts empty. Migrations fill it on the first start of the server. To copy the database of the main checkout instead, run this in the root of the worktree before the server starts there for the first time:

```sh
docker compose -p adunata exec -T postgres pg_dump -U adunata --no-owner adunata | docker compose exec -T postgres psql -U adunata -q -v ON_ERROR_STOP=1 adunata
```

|Option|Default|Meaning|
|-|-|-|
|`port_base`|`18000`|Port from which the ports of the slots count. Change it per repository if another project uses the same range. Two clones of Adunata on one machine need different values, because the Compose project of a worktree is named after its ports.|

Set the option per repository with `git config worktree-init.port-base 19000`. After a change, an existing worktree keeps its Compose project under the old name. `git wt remove` then no longer finds it. Remove such a project with `docker compose -p adunata-<b> down --volumes`.

Remove a worktree with `git wt remove`. It runs `docker compose -p adunata-<b> down --volumes`, which deletes the containers and the database of the worktree. It also removes the Compose project of the end-to-end tests that a killed run left behind. While Docker is stopped, it prints a warning with that command and removes the worktree anyway. A worktree removed with plain `git worktree remove` keeps its Compose project until the next sweep. `git wt prune`, `git wt add` and `git wt refresh` each run one.

git-worktree-init skips the worktrees of Claude Code under `.claude/worktrees/` by default. Such a worktree gets no root `.env`, so `docker compose` there uses the project `adunata` of the main checkout and its services. `docker compose down --volumes` in such a worktree deletes the database of the main checkout. Include these worktrees by clearing the pattern:

```sh
git config worktree-init.ignorePaths ""
```

Run `git wt refresh` in an existing worktree before you start its services the first time.
