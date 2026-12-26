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
|`client/`|`pnpm run lint`|Lints, failing on warnings|
|`client/`|`pnpm run build`|Builds the client into `client/dist`, failing on each warning or error that reaches Vite's logger. The failure names the warnings that the gate recorded after Vite resolved the config. When the build logged a warning that the gate did not record, such as one logged before the gate started or through a logger method that a plugin kept before the gate started to record warnings, the failure adds a notice. A warning logged through such a method after the gate recorded its first message still fails the build, but the failure does not note it. The failure comes after `client/dist` is written, so a script that runs after the build checks its exit status. A warning fails the build if it is logged before the hook `closeBundle` of the plugin `failing-on-warnings`. That hook runs after the same hook of every other plugin while `client/vite.config.ts` lists the plugin last. Rolldown logs its notes about the build after it and never fails the build with them. A build that fails for another reason reports its own error. Warnings that Vite drops, such as `CIRCULAR_DEPENDENCY`, and output a plugin writes straight to the console never reach the logger. Watch mode never fails on a warning. `--logLevel silent` hides every message|
|`client/`|`pnpm run lint:editorconfig`|Rules of `.editorconfig` in the whole repository. Downloads `editorconfig-checker` on its first run|
|`client/`|`pnpm run lint:licenses`|Licenses of the installed packages against the list in `server/deny.toml` and the exceptions in `client/license-exceptions.json`|
|Root|`python3 dev/markdown_links.py`|Links between Markdown files, as the skill [`markdown-links`](.agents/skills/markdown-links/SKILL.md) describes. Prints each broken link to stderr and nothing else|
|Root|`python3 dev/comments.py`|Comments in code, as the skill [`delete-comment`](.agents/skills/delete-comment/SKILL.md) describes. Fails when a file holds more comment lines than `dev/comments-baseline.json` allows or when the baseline names a file that is gone. Names a file that holds fewer. It reads only files that Git tracks, as the flake check does. `--update` lowers the baseline after a deletion, `--list` prints every comment that counts|
|Root|`python3 dev/structure.py`|Structure of the crates of the server, as the [structure of a context](docs/arc42/08-cross-cutting-concepts.md#structure-of-a-context) and the [building block view](docs/arc42/05-building-block-view.md#place-in-the-source-code) describe. Fails on a dependency between crates that the rings forbid, on a library in the kernel, in `use-case` or in a crate of a domain or an application that `ALLOWED_LIBRARIES` does not list, on an adapter that names the schema of another context or of the binary, on production code of the binary that names the schema of a context, on an adapter that takes more than the port, the event and the refusal from a context that only notifies it, on a crate outside the places of the building block view, on a crate in the folder of a context that is no ring of it, on a black box whose folder is missing and on a crate other than the binary or Access that issues the proof of an organizer or admits a member. Each failure names both building blocks, the rule and the way that works. `dev/test_structure.py` holds its tests|
|Root|`python3 -m unittest discover --start-directory dev --pattern 'test_*.py'`|Tests of the scripts in `dev/`. `dev/test_nixos_module.py` also compares the table of settings in the [configuration reference](docs/operating/configuration.md#settings) with `nix/module.nix` and names each setting that the module lacks. Add an option that sets the variable to the module or add the variable with a reason to `WITHOUT_OPTION` in that file|

`cargo test --workspace` finds PostgreSQL through `ADNT_DATABASE_URL` and Mailpit through `ADNT_SMTP_PORT` and `MAILPIT_UI_PORT`. It creates a separate database for each test and drops it when the test ends, so the user in `ADNT_DATABASE_URL` needs the right to create databases.

The [testing concept](docs/arc42/08-cross-cutting-concepts.md#testing) defines which test is a unit test. The target `test` of the flake skips the integration tests and starts neither PostgreSQL nor Mailpit, so a test that needs them outside a module named `integration` fails there. Nothing enforces the rule for sockets, files and the router.

A test run that is killed leaves its databases behind. Drop them in the root of the checkout while no tests run there:

```sh
docker compose exec -T postgres psql -U adunata -tAc "select datname from pg_database where datname like 'adunata\_test\_%'" | xargs -rn1 docker compose exec -T postgres dropdb -U adunata --force
```

## End-to-end tests

The end-to-end tests drive Chromium against a release build of Adunata. They need Docker with Compose. Install Chromium once, then run them in `client/`:

```sh
cd client
pnpm exec playwright install chromium
pnpm run e2e
```

Before the tests, Playwright builds the client and runs `cargo build --release` in `server/`. With `ADUNATA_E2E_SERVER` set to a binary, it starts that binary instead. It starts PostgreSQL and Mailpit from `compose.yaml` as a fresh Compose project `adunata-e2e-<hash>` on free ports, then the server with only the settings of the tests. No settings file and no variable of your shell reach the server. After the tests it removes the project with its volume. The development services and their data stay untouched.

Every test imports `test` and `expect` from [`client/e2e/fixtures.ts`](client/e2e/fixtures.ts), never from `@playwright/test`. Its `test` fails once a page of the browser context reports a violation of the Content Security Policy, so a new test checks the policy without code of its own. It listens on the `document` of each page and frame, so a violation inside a worker goes unnoticed.

All files share one server and one Mailpit. [`client/e2e/session.setup.ts`](client/e2e/session.setup.ts) runs first. The other files then run in parallel, except `overlays.e2e.ts`, which waits until they are done. A test that acts as the organizer without testing the sign-in uses the session that the setup file stores. A test reads only new mail to an address it owns through [`client/e2e/mailpit.ts`](client/e2e/mailpit.ts) and checks only data it created, because other files add members, sections and mail at the same time.

The server writes its output to `client/test-results/server.log`, and the services write theirs to `client/test-results/services.log`.

One run per checkout is the limit, because a second run removes the services of the first. A run that is killed leaves its server running on a free port. Find and end it:

```sh
pgrep -fl 'adunata serve'
kill <pid>
```

On NixOS the browsers of Playwright start only with [nix-ld](https://github.com/nix-community/nix-ld).

The end-to-end tests run outside the flake, also in the CI job `e2e` on Ubuntu without Nix. Node comes from the runner, and the versions of PostgreSQL and Mailpit come from `compose.yaml` instead of nixpkgs. A green `nix flake check` does not cover the end-to-end tests, and a release relies on their run on `main`. The tests take colors from computed styles and measure reflow only after the fonts of the client have loaded, so they give the same result on Linux and macOS.

## Migrations

[Persistence and migrations](docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) says which rules a migration follows and why. If a migration changes rows under a deferred constraint, such as `sections_position_unique` on `roster.sections`, put these two statements right after the change and before any statement that alters the table:

```sql
SET CONSTRAINTS roster.sections_position_unique IMMEDIATE;
SET CONSTRAINTS roster.sections_position_unique DEFERRED;
```

Name the constraint and do not use `ALL`.

The database holds the oldest schema version that still runs on it, and a release whose newest migration is older refuses to start. The test `each_new_migration_decides_which_releases_still_run` in `server/src/database.rs` fails with each new migration. Decide whether the migration ends the support of older releases and then change the pair of versions that the test expects.

A migration raises the oldest version in these cases:

- It renames, splits or removes something.
- It adds `NOT NULL` to a column that the older release does not fill.
- It adds or tightens a constraint that refuses what the older release writes. This includes a constraint on a new column that the older release leaves as it is.
- It adds a new shape that the newer release reads instead of the old one, and nothing keeps both equal.
- It changes the meaning of existing values, such as their unit or format.
- The newer release cannot read rows correctly after the older one has written or changed them. An example is a column that the migration fills once and that the newer release expects to be filled. If the code of the newer release accepts the missing data, the case does not apply.
- Until the first stable release, it adds a foreign key without a cascade to a table that already exists. The older release then cannot delete a row that the new table names.
- Until the first stable release, it adds a table or column with personal data that has a retention period of its own. The older release never deletes that data.

Such a migration ends with this statement, here for version 28:

```sql
UPDATE configuration.schema_compatibility SET oldest_version = GREATEST(oldest_version, 28);
```

The number is the first migration whose release no longer needs what this migration takes away. For a change in one step it is the number of the migration itself. If migration 28 added a new shape, kept it equal to the old one and its release used only the new one, a later migration that removes the old shape raises the version to 28.

A change of the code that stops using an old shape ships with a migration. If it needs none, add one without an effect, such as `SELECT 1;`. Otherwise two releases could have the same newest migration while only one of them still needs the old shape. If a migration gets another number before its merge, change the number in its statement and in the test too.

## API contract

The client calls the server through code that [Orval](https://orval.dev) generates from the OpenAPI document of the server. After a change to the API, regenerate both and commit them:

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
|`pnpm run verify`|All of these commands in the order that works|

`factory/checks.sh` does not build the site. The job `site` of [CI](docs/maintenance/ci.md#product-site) runs `pnpm run verify`.

The pictures of the application in `site/src/assets/app/` are PNG files cut from captures at a scale of two, one for the light and one for the dark scheme. They show invented people, groups and places only. Replace both files of a picture together and keep their size equal.

## Third-party notices

`pnpm run build` writes `client/dist/licenses.txt` with the license texts of every package in the client. Most texts come from the bundle. [`client/notices.json`](client/notices.json) adds what the bundle does not show. Each copy of third-party code needs an entry under `copied` with its path, source, version, license and a text under `client/licenses/`, and copies of components go into `client/src/components/ui/`, which already has one. A package that reaches the browser only through the stylesheet goes under `stylesheetPackages`. Vite and rolldown add runtime code of their own to the bundle, so they are under `bundlerPackages`. A package that ships no license file gets a text under `licenseTexts`. The build fails when a bundled package has no license text or an entry names a path that does not exist.

The release archive and the image also carry an SBOM in CycloneDX, `sbom.cdx.json`. The flake builds it with [`dev/sbom.py`](dev/sbom.py) from the sources of the notices, so a new dependency needs no entry of its own. `cargo about` lists the crates and `pnpm sbom` the packages of the client. The SBOM of the image adds `imagePackages` in `flake.nix`. `pnpm run build` writes the names and versions of the packages in the bundle, under `stylesheetPackages` and under `bundlerPackages` to `client/node_modules/.bundled-packages.json`. It does so only for a build into `client/dist`, so a build with another `--outDir` leaves the file of an earlier build as it is. These packages get the scope `required` in the SBOM and every other package of the client gets `excluded`. The build of the SBOM fails when `pnpm sbom` does not list a bundled package. `nix build .#packages.<system>.imageSbom` builds the SBOM of the image alone, for a Linux system.

## Checks before a push

Run the checks up to `integration` locally before each push. CI runs them in the job `build` and runs the end-to-end tests, the image and the NixOS VM test once a pull request is ready for review. The [testing concept](docs/arc42/08-cross-cutting-concepts.md#testing) says what each level of tests proves. [Continuous integration](docs/maintenance/ci.md) describes the jobs.

One script runs them, in the root of the checkout:

```sh
factory/checks.sh
```

With Nix it builds `.#checks.<system>.integration` for the local system. Without Nix it runs the checks of that target that need no Nix, one by one in the order of the lifecycle, and needs the services running. It skips the checks that need Nix, which the next paragraph names, so CI may still fail on one of them. The [software factory](AGENTS.md#software-factory) runs the same script on each of its branches.

The rows `lint` and `build` of the table below hold the checks that the script skips without Nix, such as the formatting of Nix files, zizmor over the workflows, the comparison of the versions, the linkage of the release binary, the closure of the image and the schema of the SBOMs. [Continuous integration](docs/maintenance/ci.md) says which checks CI runs for which change. The end-to-end tests stay optional before a push.

### Targets of the flake

The flake groups its checks into targets that build on each other like the phases of a build lifecycle. Each target contains the one before it, so `nix build .#checks.<system>.integration` runs lint, build, unit and integration tests together.

|Target|Contains|Builds on|
|-|-|-|
|`lint`|Formatting of Rust, Nix and every file per `.editorconfig`, the links between Markdown files, the comment check, the structure of the crates of the server, the tests of the scripts in `dev/`, Clippy, oxlint, the types of the client and its tests, the licenses of crates and installed client packages against the approved list in `server/deny.toml` and the exceptions for client packages in `client/license-exceptions.json`, the licenses of the tools from nixpkgs and of the packages in the OCI image against that list and a few licenses allowed only for them, crates only from crates.io and with a version requirement, zizmor over the GitHub workflows and the Dependabot configuration, the tests of the scripts in `.github/scripts/`, whether `server/Cargo.toml`, `server/Cargo.lock` and `client/package.json` name the same version without build metadata, whether `server/about.toml` accepts the same licenses for the notices, whether the notices of the Rust standard library come from the version that builds the server and whether the versions of Rust, pnpm, `editorconfig-checker`, `cargo-deny` and `cargo-about` pinned for work without Nix match the flake|nothing|
|`build`|The server with the embedded client and its license notices and, on Linux, the linkage of the release binary and whether the packages from nixpkgs in the OCI image match the list of packages whose notices the image carries and whether the SBOMs of the archive and the image match the CycloneDX schema|`lint`|
|`test`|Unit tests of server and client|`build`|
|`integration`|Integration tests of server and client, startup tests of the binary and the contract|`test`|
|`nixos`|The NixOS VM test, Linux only|`integration`|

The target `quick` stands beside them. It holds the checks of `lint` that read files without a build, and CI runs it alone when [no build reads the changed files](docs/maintenance/ci.md#quick-checks).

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
