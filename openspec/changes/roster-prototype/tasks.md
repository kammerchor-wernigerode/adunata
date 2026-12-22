# Tasks

Every group ends in a state that passes `factory/checks.sh`. Groups 6 and 7 share one commit, because the migration drops the column of the organizer role that the old code reads until group 7 moves it. A task that changes a file in `docs/arc42/` follows the skill `arc42`. Run `cargo` and `pnpm` inside the development shell of the flake.

## 1. Measure the state of today

- [x] 1.1 Before any other change, record the duration of the job `Build (x86_64-linux)` of the newest run on `main`, the duration of `factory/checks.sh` once with a cold and once with a warm cache, and the number of tests of `members.rs` and `sections.rs` with and without a service. Verify that the notes for the pull request hold all four numbers.

## 2. Workspace and build

- [x] 2.1 Turn `server/Cargo.toml` into the root of a workspace that keeps the package `adunata`, as decision 1 says. Move the versions of the libraries, the edition, the license and the lints into the workspace tables. Verify that `cargo build` and `cargo test` in `server/` behave as before and that `Cargo.lock` holds no new library.
- [x] 2.2 Create the crate `kernel` in `server/kernel`, `web` in `server/web`, `roster-domain` in `server/roster/domain`, `roster-application` in `server/roster/application` and `roster-adapters` in `server/roster/adapters`, each with `publish = false`, the allowed dependencies of decision 1 and no content beyond what compiles. Verify that `cargo build --workspace` passes.
- [x] 2.3 Change `flake.nix` as decision 11 says: Clippy, build and tests cover the workspace, Clippy runs without `--deny warnings`, the notices derivation holds every manifest, the unit check runs the crates of decision 9 and the tests of the binary outside a module named `integration`, and the integration check runs the rest. Verify that `nix build .#checks.<system>.integration` passes, that the log of `serverUnitTests` names each of the four crates and that a probe with a `#[deprecated]` item shows its warning in the log of the check `clippy` while the check passes.
- [x] 2.4 Change the path without Nix in `factory/checks.sh` to the same commands. Cover every crate in `server/deny.toml` and `server/about.toml`, and allow a wildcard for a dependency by path in the bans. Verify that the path without Nix passes with the services running, that `cargo deny check bans licenses sources` passes and that the generated notices list no crate of the workspace.
- [x] 2.5 Update the commands in `CONTRIBUTING.md` and `docs/maintenance/releases.md`. Verify that each documented command runs as written and that `python3 dev/markdown_links.py` prints nothing.

## 3. Transaction and proof through ports

- [x] 3.1 Build the port for a transaction, the repository of the section and the use case "move a section" in the form of decision 2, with the adapter for PostgreSQL. Verify that `roster-application` names no type of the database library and that a test of the use case with mocks passes without a service.
- [x] 3.2 Define the proof of an organizer in `roster-application` as decision 5 says, let the use case take it, and build the trait of the inbound adapter for the check, its implementation in the binary and the extractor of the adapter that asks it. Route `POST /api/sections/{id}/move` through the use case. Verify that the existing tests of moving a section pass, that `every_organizer_operation_requires_a_session` passes, that it fails when the check of the binary issues the proof without a session once for the probe and that `client/openapi.json` stays byte for byte the same.
- [x] 3.3 Show with a test of the use case that a failed step commits nothing, and with an integration test that the second entry of the use case runs inside a transaction that the caller holds and rolls back with it. If the opaque type needs a lifetime parameter on a struct of the application, switch to the fallback of decision 2 before any other use case is written. Verify that both tests pass.
- [x] 3.4 Write the form that holds into `docs/arc42/08-cross-cutting-concepts.md`, "Transactions". Verify that the section names how a use case begins a transaction, how a port takes part and how a caller hands one in.

## 4. Domain of Roster

- [x] 4.1 Add the identifier of a member to `kernel`. Verify that the crate has no dependency.
- [x] 4.2 Build the value objects and the aggregates Member and Section of decision 3 in `roster-domain`, with the domain events of a member and the errors of the domain. Verify with unit tests that each value object refuses an empty value, a value that is too long and a control character, that a mail address without the basic shape is refused, that the limits equal those of `members.rs` and `sections.rs` today and that deactivating, deleting and reactivating a member each return their event.

## 5. Application of Roster

- [x] 5.1 Define the remaining ports of decisions 2 and 3 in `roster-application`: the repository of the member, the event port and the port for supported languages. Each function of a port that reaches the database returns a future that is `Send`. Verify that the crate depends only on `roster-domain` and `kernel`.
- [x] 5.2 Build the commands and queries of the table in decision 3, each with the two entries of decision 2. Verify with tests that use mocks that every command for organizers takes the proof, that each command stores what the domain returns, that a refusal of the event port stores nothing and that a conflict of a mail address or of a name of a section returns the stored value for the field error.
- [x] 5.3 Verify that `cargo test -p kernel -p roster-domain -p roster-application` passes with no service running and no setting of the database in the environment.

## 6. Adapters of Roster and the database

- [x] 6.1 Write one migration as decisions 4 and 7 say: create the schema `roster`, move `members` and `sections`, create the table `organizers` and fill it from the rows that are active and hold the role, drop the column, create the view `members` in the old schema and replace the cascade of each of the six foreign keys into `roster.members`. Name the objects of the old schema without a schema. Verify with a test in the module `integration` of `database.rs` that a database of the migration before it, with an active organizer who has a row in each referencing table and with an inactive member whose column says organizer, keeps both members and every row, gives the role to the first one only and that the migration also passes with a search path set in the database URL.
- [x] 6.2 Name the right to create a schema in `docs/operating/installation.md`. Verify that the guide links to nothing that is missing and that the notes for the pull request name the right for operators who update.
- [x] 6.3 Implement the repositories and the transaction port in `roster-adapters` with the locks of decision 3. Verify with tests of the repositories, run from the binary as decision 10 says, that each named query returns what the rule of the domain says on its edge cases and that the tests of concurrency of `sections.rs` pass.
- [x] 6.4 Move the field error, its answer of status 422, the codes and the check for control characters from `validation.rs` into `web`, and let the old code use them from there. Add the test that compares the check of `web` with the check of the domain on the same inputs. Verify that `client/openapi.json` stays byte for byte the same and that the unit tests of the check run in `web` without a service.
- [x] 6.5 Build the inbound adapter of Roster for the routes of the sections and the functions that turn the input of a member into value objects, with the mail library as the check of format for the address. Verify that the 28 integration tests of the sections pass with their assertions unchanged and that every address that `members.rs` accepts or refuses today gets the same answer in a test.

## 7. The old code uses Roster

- [x] 7.1 Move the functions of `members.rs` that look for an organizer into `access.rs` on the table `organizers` and the queries of Roster, and move the helper `signed_in_organizer` and the statements of the tests in `access.rs`, `main.rs` and `responses.rs` that read or write the column `organizer` to the table. Verify that the tests of `access.rs` pass and that a session ends at the next request once the role is revoked or the member is deactivated.
- [x] 7.2 Build the adapter in the binary that implements the event port, with one function per old module as the table of receivers in decision 8 says. Verify with integration tests that deleting a member who has a row in every referencing table, with a waiting, a sent and a failed mail among them, removes every row, that deleting or deactivating the last active organizer is refused and changes nothing, that deactivating another organizer takes the role away and that a member who becomes active again stands in the line-ups as before.
- [x] 7.3 Let the tests that call `delete_guarded` and `change_guarded` call the use case, and add the twin of `deletion_lets_a_writer_of_a_line_up_reference_an_organizer` for a writer of an invitation. Verify that both pass and that each fails when the lock of the deletion is weakened to `FOR NO KEY UPDATE` once for the probe.
- [x] 7.4 Add a test of two concurrent deactivations of the last two organizers next to `two_concurrent_revocations_leave_one_organizer`. Verify that both tests pass and that each fails when the lock on the table `organizers` is removed once for the probe.
- [x] 7.5 Replace `members.rs` with the translating layer of decision 4 for `/api/members`, which calls Roster before `access.rs`. Verify that the 31 integration tests of the members pass with the same answers and that `client/openapi.json` stays byte for byte the same.
- [x] 7.6 Let `access.rs`, `invitations.rs`, `project_links.rs`, `responses.rs` and `main.rs` call the queries and the command "admit a member" of Roster instead of `members.rs` and `sections.rs`, with the connection they hold. Let the four statements in the tests of `responses.rs` that write `sections` name `roster.sections`. Remove what is left of `sections.rs` except its tests. Verify that `cargo test --workspace` passes with the services.
- [x] 7.7 Mark each item of Rust that belongs to a transitional structure with `#[deprecated]` and a note that names the change that removes it, as decision 8 says. Verify that a build shows one warning per use and that `factory/checks.sh` passes.
- [x] 7.8 Run the end-to-end tests of the client against the new binary. Verify that all of them pass.

## 8. Technical error and log of an action

- [x] 8.1 Build the layer of the binary around the routes of Roster and the way an inbound adapter hands it the opaque error and the name of the use case, as decision 13 says. Verify with an integration test that a port which fails in the middle of an action stores nothing, that the log holds one entry with a unique identifier and no personal data and that the answer of status 500 holds only that identifier.
- [x] 8.2 Verify with integration tests that a successful action of Roster writes one log entry with the name of its use case, that an action whose event reaches a receiver writes one entry and that a use case called with a transaction of its caller writes none.
- [x] 8.3 Put the routes of the translating layer for members under the same layer of the binary. Verify that a change of a member writes one log entry with the name of its use case.

## 9. Structure checks

- [x] 9.1 Write `dev/structure.py` with the checks of decision 9: the allowed dependencies between crates, the allowed libraries of the kernel and of each domain and application crate, no schema of another context in an adapter crate, the crates against the building block view, the proof constructed and the command without an organizer called only by the binary or a crate of Access, and no write through the view outside a test module. Write `dev/test_structure.py` with one test per check that breaks the rule in a copy of the tree. Verify that the tests pass and that each failure names both building blocks, the rule and the way that works.
- [x] 9.2 Add `dev/structure.py` to the target `lint` of the flake and to `factory/checks.sh`, and name it and its tests in `CONTRIBUTING.md`. Verify that `factory/checks.sh` runs it on both paths.
- [x] 9.3 Update `dev/comments-baseline.json` for the moved files. Verify that `python3 dev/comments.py` passes and that no new file holds a comment.

## 10. Architecture documentation and rules

- [x] 10.1 Change `docs/arc42/05-building-block-view.md` as the table of affected sections says, with the black box of `web`. Verify that `python3 dev/structure.py` passes against it and that no open point remains that this change answered.
- [x] 10.2 Change `docs/arc42/08-cross-cutting-concepts.md` for the structure of a context, the ownership of tables, concurrency, authentication and authorization and validation and error handling as the table says. Verify that the open point about foreign keys across schemas is gone and that the order of locks names members and organizer roles.
- [x] 10.3 Fill the column "Verified by" in `docs/arc42/10-quality-requirements.md` for the scenarios that decisions 9 and 13 cover and for the scenarios that the new tests cover. Verify that every named check and test exists under that name.
- [x] 10.4 Change `docs/arc42/11-risks-and-technical-debt.md`: the new state of Roster, the shared kernel and the binary, the answered risks, the number of crates, the mitigation of the risk about Rust and the table of the transitional structures with the change that removes each. Verify that the table names the translating layer, the view, the receivers and the copy of the check for control characters.
- [x] 10.5 Change the rules of `AGENTS.md` as decision 12 says: add the rule about new features, name `dev/structure.py` and `web`, and remove the rule that any warning fails the build and the rule that a trait or a generic parameter needs two real implementations. Word each new rule as what the wanted way gains and what the other way costs. Change the row of Clippy in `CONTRIBUTING.md` to the new command. Verify that `python3 dev/markdown_links.py` prints nothing.

## 11. Measure and compare

- [x] 11.1 Record the same four numbers as in task 1.1 for the finished branch, with the job of the pull request for the duration in CI. Verify that the description of the pull request holds both sets of numbers and what one more context is expected to add.
- [x] 11.2 Run `factory/checks.sh`, `openspec validate roster-prototype --strict` and `python3 dev/markdown_links.py`. Verify that all three pass.

## Workflow follow-up

- A limit for the duration of the build is decided from the numbers of task 11.1 before a second context starts.
- The merged changes `target-architecture`, `tidy-server-tests` and this one are archived in a pull request of their own.
