# Risks and technical debt

## State of the migration

Sections [4](04-solution-strategy.md), [5](05-building-block-view.md#white-box-server), [6](06-runtime-view.md) and [8](08-cross-cutting-concepts.md) describe the target architecture of the server. So do the goals reliability and maintainability in [section 1](01-introduction-and-goals.md), their scenarios in [section 10](10-quality-requirements.md) and the terms of the contexts in the [glossary](12-glossary.md). This table says which part of the code follows the target. The black box of each building block names the code of today.

|Building block|State|
|-|-|
|[Roster](05-building-block-view.md#roster)|done|
|[Planning](05-building-block-view.md#planning)|done|
|[Participation](05-building-block-view.md#participation)|started, domain and application stand next to the old code|
|[Access](05-building-block-view.md#access)|done|
|[Delivery](05-building-block-view.md#delivery)|done|
|[Shared kernel](05-building-block-view.md#shared-kernel)|done|
|[Use case](05-building-block-view.md#use-case)|done|
|[Binary](05-building-block-view.md#binary)|started, wires Roster, Planning, Access and Delivery and handles their technical errors in one place|

A change that moves a context updates its row. The table goes once every row says "done".

## Transitional structures

The old code reaches the moved contexts through structures that exist only during the migration. Each item of Rust in them carries `#[deprecated]` with a note that names the change that removes it, so every build warns at each use. The views are SQL, so only this table and `dev/structure.py` watch them.

|Structure|What it does|Removed by|
|-|-|-|
|View `members` in the old schema|Shows the columns of `roster.members` under the old name for the joins of the old code and its tests. Production code never writes through it.|The change that moves the last context that still joins it. Each change removes the joins of its context.|
|Views `gatherings`, `projects` and `gathering_projects` in the old schema|Show the tables of the schema `planning` under their old names for the joins and row locks of the old code and for its tests. Production code never writes through them.|The change that moves Participation.|
|Old modules as receivers of the events of Planning|One adapter in the binary implements the port for the events of Planning and calls functions of the old modules of Participation.|The change that moves Participation. Its adapter takes over the port.|
|Old modules as receivers of the events of Roster|One adapter in the binary implements the port for the events of Roster and calls the adapters of Access and Delivery and one function per old module of Participation for the tables of that module.|The change that moves Participation. Its adapter takes over the last part.|
|View `mail_outbox` in the old schema|Shows the messages of Delivery under the old names of their columns for the joins of the old code of Participation and for its tests. It is the one reader of the parts of a reference, from which it derives invitation and project. Production code never writes through it. An index on the expression for the invitation belongs to it.|The change that moves Participation.|
|Bridge in the binary from the old code to Delivery|Holds one function per command of Delivery that the old code of Participation needs. Each builds the reference and calls the use case.|The change that moves Participation. Its adapter calls the use cases itself.|
|Extractor in the binary for the check of a session|Lets the routes of the old modules take a signed-in organizer without a proof of their context.|Context by context. Each change replaces it in the routes of its context with the proof of that context.|
|Copy of the check for control characters in `web`|Serves the old code and the names from the configuration with the rule that the domain of Roster holds.|The change that moves the last context whose old code uses it.|

## Risks

The risks are ordered by priority.

|Risk|Mitigation|
|-|-|
|The documentation describes a target that the code does not follow yet. A reader or a coding agent may take a building block of the target for code that exists.|The table under [State of the migration](#state-of-the-migration) names the state per context.|
|In the code of today several modules read tables of other modules in SQL, and the compiler checks the boundaries between modules only in Rust code. A change to a table can break a module that does not write it.|Each context gets its own schema as it moves, see [ownership of tables](08-cross-cutting-concepts.md#ownership-of-tables). Until then a change to a table searches every module for the name of the table.|
|The tests of today secure the migration, and some of them cannot fail.|Issue #345 comes first, before any context moves.|
|The server takes no feature work from the start of the migration until the last context follows the target.|Accepted. The migration moves context by context without a pause between them.|
|Locks across several contexts can block each other.|The order of locks in [concurrency](08-cross-cutting-concepts.md#concurrency). No check exists yet, see the scenario "Order of locks" for [reliability](10-quality-requirements.md#reliability).|
|A workspace of 19 crates links up to 19 test binaries, which may lengthen the build in CI and the gate of the software factory.|The scenario "Duration of the build" for [maintainability](10-quality-requirements.md#maintainability) sets the limit. If a change exceeds it, the number of crates per context is the first thing to reduce.|
|Only `server/Cargo.lock` and `client/pnpm-lock.yaml` are scanned for advisories. The OCI image has no package database of an operating system, the release binary carries no list of its crates and the packages from nixpkgs in image and VM test are outside every scan.|Dependabot updates `flake.lock` weekly within the NixOS release, so fixes in nixpkgs arrive with the next release of Adunata. The workflow `advisories` covers the crates and client packages that the binary embeds.|
|Coding agents write Rust that compiles but is hard to change. The maintainer is new to Rust and reviews structure rather than individual lines.|The rules for plain Rust in [`AGENTS.md`](../../AGENTS.md), strict lints whose warnings show in every build, the structure checks of `dev/structure.py` and the [target structure](05-building-block-view.md#white-box-server), whose boundaries the compiler checks once a context is migrated.|
|The quality goal efficiency has no measurable scenario and no check. A change that raises the memory use of the server goes unnoticed.|Define a limit for the memory of an idle instance as a scenario in the [quality requirements](10-quality-requirements.md) and measure it in a check.|
|The operating documentation describes no backup and no restore, although a downgrade needs a backup from before the update.|Describe both in the [installation guide](../operating/installation.md) for each way to run Adunata.|
|A mail that is being queued in the same moment in which the address of its member changes keeps the old address. Neither transaction sees the other, and the correction finds only messages that are stored already.|Accepted for now. The time span is the duration of one action, and the organizer sends the mail again. The cost is that a personal link can reach a mailbox that the organizer just replaced. A shared lock on the member when a mail is queued was rejected, because the old senders lock a gathering before they read a member and would then block a change of the member that waits for that gathering. The change that moves Participation can close the gap, because its port to Roster can read the members it addresses under a shared lock, first in the [order of locks](08-cross-cutting-concepts.md#concurrency).|
|A domain event with a refusal is a course of action that the code does not show at first sight.|Each event is an arrow "is notified by" in the [building block view](05-building-block-view.md#white-box-server).|
|Lists that show data of two contexts, such as names from Roster or gatherings from Planning next to answers, need calls across a port.|The port answers for many entries in one call.|
|A rule about a set exists in the domain and in SQL.|The test of the adapter checks the edge cases against the rule of the domain.|
|Ports for persistence add code to every action.|Accepted for the scenarios on testability in the [quality requirements](10-quality-requirements.md#maintainability).|
|Fluent, the localization format on server and client, is maintained slowly. Its React binding saw no release since 2023.|Adunata uses only the core libraries of Fluent and its own small React binding. The catalogs stay plain Fluent files, so another library that reads Fluent could replace them.|
|Fluent in Rust has no date formatting. The catalogs spell out date ranges in mail with one message each for a single day, a range within a month, a range across months and a range across years.|Each language needs all four messages, and tests cover them in German and English. If more languages or formats are needed, ICU4X can take over date formatting on the server.|
|The NixOS module and the example unit are not tested on `aarch64`, because the hosted arm64 runner of GitHub has no KVM for the NixOS VM test.|CI builds and runs the unit tests, integration tests and end-to-end tests on `aarch64`, including the release binary and the image. Only the setup by module and unit stays untested there, and it holds no code that differs by architecture.|
|UI components copied into the repository get no fixes from their upstream project by themselves.|The project changes copied components only where it must, so that a newer upstream version can replace them.|
