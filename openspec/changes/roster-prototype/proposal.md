# Proposal

## Why

The architecture documentation describes a target that no code follows yet. The [state of the migration](../../../docs/arc42/11-risks-and-technical-debt.md#state-of-the-migration) says "not started" for every building block. Three risks of that section wait for a prototype: whether one transaction can pass through the ports of several contexts in Rust without much code, how long a workspace of many crates builds and which share of the tests then runs without a service. Several open points of the [building block view](../../../docs/arc42/05-building-block-view.md#white-box-server) also say that the prototype needs their answer.

This change is the second step of the migration that issue #408 started. The first step, issue #345, repaired the tests that secure it. Roster is the first context, because it is small and still needs every part of the structure: aggregate, repository, use case, HTTP adapter, domain event and transaction.

## What Changes

- `server/` becomes a Cargo workspace. The binary stays the crate `adunata` at its root. New crates are the shared kernel, the three rings of Roster and one technical building block for the HTTP adapters.
- Roster follows the target. Members and sections are aggregates of a domain crate, each action is a use case of an application crate with ports, and an adapter crate holds SQL and HTTP. The tables `members` and `sections` move into the schema `roster`.
- The organizer role leaves the member. It moves into a table of its own that the code of Access in `access.rs` keeps. The rule about the last active organizer runs as a domain event of Roster that Access may refuse.
- The API keeps its shape. A translating layer in the old code answers `/api/members` with the field `organizer` as before, so the client does not change.
- A foreign key into `members` stays and no longer deletes rows by itself. Roster announces that a member is about to be deleted, and each receiver deletes its own rows in the same transaction.
- The old code keeps working through three transitional structures, each with the change that removes it: the translating layer for `/api/members`, a view `members` in the old schema for the joins of the old code and the old modules as receivers of the events of Roster.
- The routes of members and sections hand a technical error to one place in the binary, which logs it with an identifier, and each action gets one log entry.
- The transitional code carries `#[deprecated]`, so the compiler warns at every use. Clippy therefore no longer turns a warning into an error.
- The build checks the structure. It fails on a dependency between crates that the rules forbid, on a library in a domain or application crate that a list does not allow, on an adapter that names the schema of another context and on a crate that the building block view does not name.
- The flake, `factory/checks.sh` and the guides run every check for the whole workspace. The tests of the kernel, the domain and the application run without a service.
- The architecture documentation records the answers of the prototype and the new state of the migration. `AGENTS.md` gets the rule that the server takes no new feature while the migration runs. Two rules for Rust that nobody asked for go. One says that any warning fails the build, the other that a trait needs two real implementations.
- The change measures the job `Build (x86_64-linux)` and `factory/checks.sh` before and after and reports the share of the tests of Roster that need no service.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: an action on members or sections writes one log entry, and a technical error in such an action answers with an identifier that the log entry names.

The behavior that the specs `member-roster`, `ensemble-sections` and `organizer-access` describe stays as it is. The delta for `user-interface` waits for the change of the client that shows the identifier.

## Impact

- Code: `server/Cargo.toml`, new folders `server/kernel`, `server/web` and `server/roster`, the modules `members.rs`, `sections.rs`, `access.rs`, `validation.rs`, `api.rs` and `main.rs`, and every old module that reads a member.
- Database: one new migration. It creates the schema `roster`, moves two tables, creates the table of the organizer role and the view `members`, and replaces the cascades of six foreign keys.
- API: none. `client/openapi.json` stays as it is.
- Build: `flake.nix`, `factory/checks.sh`, `server/deny.toml`, `dev/comments-baseline.json` and a new check in `dev/`.
- Documentation: sections 5, 8, 10 and 11 of `docs/arc42/`, `AGENTS.md`, `CONTRIBUTING.md`, `docs/maintenance/releases.md` and `docs/operating/installation.md`.
- Operation: the database user needs the right to create a schema in its database, as ADR 0028 says.
- Dependencies: no new library.
