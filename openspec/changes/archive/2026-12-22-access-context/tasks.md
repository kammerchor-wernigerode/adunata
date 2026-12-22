# Tasks

Each group leaves a state in which `factory/checks.sh` passes, so one commit or a few follow each group. A task is done when its named check passes.

## 1. Building block for the application rings

- [x] 1.1 Create the crate `use-case` at `server/use-case` with `Failure`, `Transactions` and the helper that commits, as decision 1 says, and add it to the workspace. Verify that `cargo build --workspace` passes.
- [x] 1.2 Let `roster-application`, `roster-adapters` and the binary use the types of `use-case` and delete the copies in `roster-application`. Move the executor of the tests of Roster into `use-case` behind a feature that only a development dependency turns on. Verify that `cargo test --workspace` passes with the same number of tests as before.
- [x] 1.3 Teach `dev/structure.py` the kind `use-case` as decision 12 says, with one test in `dev/test_structure.py` for a domain crate that depends on it and one for an application crate that may. Verify that `python3 -m unittest discover --start-directory dev --pattern 'test_*.py'` passes.
- [x] 1.4 Add the black box of the building block to `docs/arc42/05-building-block-view.md` with its place in the diagram of level 2, and name it in `docs/arc42/08-cross-cutting-concepts.md` under the structure of a context with the rejected alternatives of decision 1 and under transactions. Verify that `python3 dev/markdown_links.py` prints nothing and that `python3 dev/structure.py` passes.

## 2. Domain of Access

- [x] 2.1 Create `access-domain` at `server/access/domain` with the organizer role and its two rules of decision 3. Verify with unit tests that an inactive member gets no role and that the last active organizer keeps it, also when other holders exist who are all inactive.
- [x] 2.2 Add the sign-in link with its rules. Verify with unit tests that a link works once, that it fails at the instant of its end and works right before it, and that the fourth link of a member within one hour is refused while a link older than one hour does not count.
- [x] 2.3 Add the session. Verify with unit tests that it counts right before its end and no longer at its end.

## 3. Use cases of Access

- [x] 3.1 Create `access-application` at `server/access/application` with the ports of decisions 3, 4, 6 and 7, each generic over the connection as the ports of Roster are, and with mocks written by hand for the tests. Verify that the crate builds and that `python3 dev/structure.py` passes.
- [x] 3.2 Add the use cases that request a sign-in link, sign in and sign out. Verify with tests that an unknown address, an inactive member and a member without the role each store no link and send no mail, that a link signs in once, that the limit per mail address is skipped only when the value of the binary says so, and that a port that fails in the middle commits nothing.
- [x] 3.3 Add the check of a session with the value that use cases for an organizer take. Verify with tests that the check refuses an ended session, an inactive member and a member without the role, and by reading the type that its field is private.
- [x] 3.4 Add the use cases that list, grant and revoke the role. Verify with tests each refusal of decision 2, that a grant and a revocation are safe to repeat, that a revocation deletes the sessions and the unused sign-in links of the member, and that role, sessions and links stay when a port fails.
- [x] 3.5 Add the two use cases for the events of Roster. Verify with tests that a deactivation takes the role, the sessions and the unused sign-in links, that a deletion takes role, sessions and every link, and that both are refused for the last active organizer without a change.
- [x] 3.6 Add the use cases for the first organizer, for the command that makes a person an organizer, for the link of local mode and for the deletion of expired sessions and links. Verify with tests the three outcomes of the first organizer, that an existing member gets the role without a second member, and that only ended sessions and used or ended links go.

## 4. Outbound adapters, schema and wiring

- [x] 4.1 Write migration `0019` that creates the schema `access`, moves `organizers`, `sign_in_links` and `sessions` into it, drops the default of `sign_in_links.created_at` and drops the column `sessions.created_at`, as decision 10 says. Extend the test of the migrations in `server/src/database.rs` so that it finds the three tables in the schema with their rows and their foreign keys and that an insert of a link without `created_at` fails. Verify that the test passes.
- [x] 4.2 Create `access-adapters` at `server/access/adapters` with the repositories of the three aggregates. Every comparison with the present uses the instant that the caller hands in. Verify with integration tests in the binary, in a module named `integration`, that two sign-ins with one secret at the same time start one session, and with a search that no statement of the crate calls `now()`.
- [x] 4.3 Add to Roster the query of decision 4 that reads one member with a share lock on the connection of the caller, and add the adapter of decision 4 for the members of Roster, which uses that query for a grant. Verify with an integration test that the adapter answers for an active and an inactive member and that an admission with an invalid mail address is refused without a row. Verify with an integration test named `concurrent_grant_and_deactivation_leave_no_inactive_organizer` that a grant waits for a deactivation that holds the member and is then refused.
- [x] 4.4 Add the adapter of decision 5 for the events of Roster and let `Receivers` in the binary call it first. Delete the two deprecated functions of `access.rs`. Verify that `two_concurrent_revocations_leave_one_organizer`, `two_concurrent_deactivations_leave_one_organizer` and the tests of the deletion of a member in `server/src/members.rs` pass.
- [x] 4.5 Implement the ports for secrets, for the present and for the mail with the sign-in link in `server/src/access.rs`, the last one with `#[deprecated]` and a note that names the change that moves Delivery. Verify that the tests of the sign-in mail in `access.rs` pass against the adapter.
- [x] 4.6 Let `main.rs` call the use cases of task 3.6 at the start, in the command and in local mode, and let the timer call the deletion of expired sessions and links in a transaction of its own. Remove the call from the retention of `responses.rs` and move the test of expired sessions to `access.rs`. Verify that the tests of the start in `main.rs`, `default_retention` in `responses.rs` and `ended_sessions_and_used_links_are_gone` in `access.rs` pass.
- [x] 4.7 Let the helper `signed_in_organizer` and the tests of `projects.rs`, `invitations.rs` and `project_links.rs` prepare an organizer through the use cases of Access, and give every other statement of a test that names a table of Access the name with the schema. Verify that `cargo test --workspace` passes.

## 5. Inbound adapter of Access and the layer of the binary

- [x] 5.1 Move the layer that logs an action from `roster.rs` into a module of its own in the binary, put it around the whole API in `api.rs` and let it replace only an answer of status 500, as decision 11 says. Verify with a test that an answer of status 202 with an error keeps its status and its body and that the log holds one entry with an identifier, and that every integration test of an old module passes unchanged.
- [x] 5.2 Move the check of the origin, the cookie, the limit per network address and the routes for sign-in, session and sign-out into `access-adapters`, with the type of decision 8 in the answers of the session. Put the routes under the layer. Verify that the integration tests of `access.rs` pass against the adapter, including `unknown_address` and `request_from_another_origin`.
- [x] 5.3 Add an integration test for the requirement "Technical error in a request for a sign-in link" of the delta of `service-operation`. Verify that it fails when the adapter drops the error and passes with it.
- [x] 5.4 Let the trait for the check in `roster-adapters` answer a failed check with a response, and let the binary implement it with the check of `access-adapters`. Verify with an integration test that a database that fails during the check gives status 500 with only an identifier and one log entry, and that `every_organizer_operation_requires_a_session` passes. Task 5.5 adds the same test for a route of an old module.
- [x] 5.5 Add the extractor of decision 9 for the old modules with `#[deprecated]` and a note that says each context replaces it for its routes. Verify that the build warns once per handler of an old module, that no handler of Roster or Access uses it, and with an integration test on one route of `gatherings.rs` that a database that fails during the check gives status 500 with only an identifier and one log entry.

## 6. The role as a resource, and the end of the translating layer

- [x] 6.1 Add the three routes of decision 2 to `access-adapters` under the layer. Verify with integration tests each status of decision 2, the scenarios of the requirement "Log entry for each action on sign-in, sessions and roles" and the scenario "Role returns after a revocation", and that the test without a session lists the three routes.
- [x] 6.2 Move the four routes of members into `roster-adapters` without the field `organizer`, with the fields of a refused event that decision 2 names, and delete the translating layer with its types from `server/src/members.rs`. Let the tests that stay in `members.rs` use the routes of the role where they set or read it. Verify that every test of `members.rs` passes and that `the_client_holds_the_current_document` fails until task 6.3 is done.
- [x] 6.3 Write `client/openapi.json` again from the server and generate the client code. Verify that `the_client_holds_the_current_document` and `pnpm run check:generated` pass.
- [x] 6.4 Let the member list read the roles and join them, as the requirement "Roles in the member list" says. Verify with tests of the client the three scenarios of the requirement.
- [x] 6.5 Let the member form save the role after the member, as the requirement "Role saved after the member" says. Verify with tests of the client the five scenarios of the requirement, with their texts, the keyboard focus and the description of the checkbox, and with a test for "Grant to an inactive member" that the form shows the text of that scenario at the checkbox.
- [x] 6.6 Let the account menu and the guard of the organizer pages use the type of the session. Verify that `pnpm run build`, `pnpm run lint` and the tests of the client pass without a warning.
- [x] 6.7 Run the end-to-end tests against the new binary. Verify that all of them pass, and add the save of a name with the role to the test of the member form if no test covers it.

## 7. Structure check and documentation

- [x] 7.1 Write `docs/decisions/0030-sign-in-link-and-sessions-follow-their-aggregates.md` from the draft in design.md, name in the status of ADR 0010 the two sentences that it supersedes and change nothing else in ADR 0010, and add the record to `docs/arc42/09-architecture-decisions.md`. Verify that the table lists it and that `python3 dev/markdown_links.py` prints nothing.
- [x] 7.2 Update `docs/arc42/05-building-block-view.md` for Access, Roster and the binary as the table of design.md says, with the sentence why Access has no level 3. Verify against the checklist of the skill `arc42`.
- [x] 7.3 Update `docs/arc42/08-cross-cutting-concepts.md` under concurrency, under authentication and authorization with a link to ADR 0030 and under validation and error handling, and `docs/arc42/06-runtime-view.md` where a scenario names the old code of Access. Verify that every participant of a sequence diagram is a building block of section 5, a ring or a port.
- [x] 7.4 Update `docs/arc42/10-quality-requirements.md` and `docs/arc42/11-risks-and-technical-debt.md` as the table of design.md says. Verify that the rows of Roster and Access say "done", that the transitional structures hold five rows with a removing change each and that every item of Rust among them carries `#[deprecated]`.
- [x] 7.5 Update `dev/comments-baseline.json` for the moved files without raising a number, and `CONTRIBUTING.md` where it names a crate or a command that changed. Verify that `python3 dev/comments.py` and `python3 dev/markdown_links.py` pass.

## 8. Check of the whole

- [x] 8.1 Measure the checks of a push in CI and `factory/checks.sh` with a warm and a cold cache, and count the tests of Access with and without a service, before and after. Verify that the pull request reports the numbers against the limit of 12 minutes.
- [x] 8.2 Run `factory/checks.sh` and `openspec validate access-context --strict`. Verify that both pass and that a merge with `origin/main` has no conflict.

## Workflow follow-up

- Comment on issue #408 with what this change moved and which transitional structures remain.
- Archive the change with the other merged changes in a pull request of its own.
