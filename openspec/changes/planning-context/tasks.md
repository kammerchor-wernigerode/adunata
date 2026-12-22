# Tasks

Groups 1 to 4 are step one and form the first pull request. Groups 5 to 10 are step two and form the second. Every command for `cargo` and `pnpm` runs in the development shell.

## 1. Reads without data of Participation

- [x] 1.1 Create `server/src/gathering_lists.rs` with `GET /api/gatherings`, `GET /api/projects` and `GET /api/projects/{id}/gatherings`, moved from `gatherings.rs` and `projects.rs` with their SQL for counts and the size of the line-up. A list entry of a project is the project with `activeLineUpCount` flattened next to its fields. Verify that the existing integration tests of the three lists pass unchanged.
- [x] 1.2 Add `GET /api/gatherings/{id}/counts` to `gathering_lists.rs` and integration tests for the five scenarios of "Counts of one gathering in the API". Verify that the tests pass and that the test of the routes without a session covers the new route.

## 2. Line-up out of `projects.rs`

- [x] 2.1 Create `server/src/line_ups.rs` with the three routes under `/api/projects/{id}/line-up` and the functions `lock_of_line_up_member`, `lock_ended_before`, `delete_line_ups`, `join_line_up` and `leave_line_ups`, and move their integration tests along. Update every caller. Verify that `projects.rs` names neither `line_ups` nor `members` nor a function of `invitations`, `responses` or `project_links`.
- [x] 2.2 Let the deletion of a project run in one transaction that locks the project and then calls one function of `line_ups.rs`, which deletes the line-up, the links and the mails of the project, before it deletes the row. Verify that the integration tests of deleting a project pass and that a failure of the last statement keeps everything.

## 3. Join, cancellation and deletion out of `gatherings.rs`

- [x] 3.1 Create `server/src/joins.rs` with the join with invited members, its outcome, the confirmation, the route of the check and one function `projects_changed` that takes the gathering, the joined projects and the optional confirmation, runs the join that the confirmation stands for, refuses a join with invited members without one and places the line-ups. Move the unit tests of the confirmation and the integration tests of join, leave and check along. Verify that they pass.
- [x] 3.2 Let creating and changing a gathering call `projects_changed` after their writes and answer its refusal with the code `changed` at `projectIds`. Lock the named projects and then the gathering together with the gatherings of these projects, as decision 6 of the design says. Add integration tests in which a second save into the same project waits for the first, a cancellation during a join neither blocks for good nor loses its mails and a move between projects does not block a change of the line-up it leaves, each waiting for a state through `until_requests_wait`. Verify that `gatherings.rs` calls no function of `invitations`, `project_links` or `line_ups` besides the ones named in this group and that the concurrency tests of join and line-up pass.
- [x] 3.3 Move the route of the cancellation into `gatherings.rs`. It cancels the gathering and then calls one function of `invitations.rs` that queues the mails. Verify that the integration tests of the cancellation pass with their path and answers unchanged.
- [x] 3.4 Let the deletion of a gathering cancel an open gathering that has not ended itself and then call one function of `invitations.rs` with whether it did, before it deletes the row. The function holds what `cancel_before_deletion` does today without the write to `gatherings`. Verify that the integration tests of deleting a gathering pass, with the mails, the detached mails and the lock, and that the calendar file of the mail still carries `STATUS:CANCELLED` and the higher `SEQUENCE`.
- [x] 3.5 Remove `invited` and `invitationCount` from the read model of a gathering and `activeLineUpCount` from the read model of a project, so that the SQL of both names only `gatherings`, `projects` and `gathering_projects`. Add integration tests for "Gathering with invited members" and "Single project". Verify with a search that the two SQL constants name no other table.
- [x] 3.6 Update the black boxes of Planning and Participation in `docs/arc42/05-building-block-view.md` with the files of today and their open points. Update the order of locks in `docs/arc42/08-cross-cutting-concepts.md` as decision 6 of the design says. Verify with `python3 dev/markdown_links.py` and `python3 dev/structure.py`.
- [x] 3.7 Regenerate `client/openapi.json` and the generated client. Verify that the test that compares the OpenAPI document passes.
- [x] 3.8 Let the form of a gathering and its preview read the counts of the gathering, before a save and for the notice after a save, with tests for the scenarios of "Form of a gathering reads the counts", "Preview below the field of projects while the counts load" and "Counts in the notice after a save" and updated mocks. Invalidate the counts wherever the client invalidates the gathering after a save, a cancellation or a change of invitations. Verify with `pnpm run build`, `pnpm run lint` and `pnpm run test`.

## 4. Checks of step one

- [x] 4.1 Run `/openspec-update-change`, `/openspec-verify-change` for groups 1 to 3 and `openspec validate planning-context --strict`. Verify that nothing is open.
- [x] 4.2 Run `factory/checks.sh` and the end-to-end tests. Verify exit status 0 and that the pull request changes at most 100 files that `.coderabbit.yaml` does not exclude.

## 5. Domain of Planning

- [x] 5.1 Add the identifiers of gathering and project to `server/kernel`. Verify that the workspace builds.
- [x] 5.2 Create `server/planning/domain` with the value objects and the aggregate of a gathering, as decision 3 of the design lists them, and move the unit tests of the validation from `gatherings.rs`. Add tests for cancel only while open and not ended, no change once ended and no join once cancelled. Verify with `cargo test --package planning-domain`.
- [x] 5.3 Add the aggregate of a project with its value objects and the function for the order of projects, with the unit tests of the order from `projects.rs`. Verify with `cargo test --package planning-domain`.
- [x] 5.4 Add the domain events of decision 5 of the design as values that the aggregates return. Verify with a test per event that the aggregate returns it and returns none for a refused action.

## 6. Application of Planning

- [x] 6.1 Create `server/planning/application` with the proof of an organizer, the ports for the repositories of gathering and project, the queries, the events and the clock, and a mock with a journal in the style of the moved contexts.
- [x] 6.2 Add the use cases that create, change, cancel and delete a gathering. Verify with tests without a service that each announces its event at the point that decision 5 names, that a refused event stores and commits nothing, that a technical error of a port commits nothing and that the deletion of an open gathering stores the cancellation and says so in its event.
- [x] 6.3 Add the use cases that create, change and delete a project. Verify with tests without a service for the taken name, the unknown project and the event before the deletion.
- [x] 6.4 Add the queries for one gathering with its revision, all gatherings, the gatherings of a project, the projects that a gathering would join, one project and all projects in their order, each with an entry that takes a connection. Verify with tests without a service that the derived values follow the day of the clock.

## 7. Adapters of Planning and the schema

- [x] 7.1 Add the migration that creates the schema `planning`, moves the three tables, creates the three views and recreates the seven foreign keys without a cascade. Extend the migration tests in `database.rs`. Verify that a database with rows in every table migrates and keeps them.
- [x] 7.2 Create `server/planning/adapters` with the repositories and queries for PostgreSQL, the trait for the check of an organizer with its extractor, the trait for the wiring and the routes of decision 2 of the design that Planning owns. Each route names its use case and hands a technical error to the layer of the binary. Verify that the OpenAPI document changes in nothing besides the descriptions of status 500.
- [x] 7.3 Extend `dev/structure.py` and `dev/test_structure.py`. The check for writes through a view covers the three new views. The check of who issues a proof covers the proof of Planning with a message that names Planning. Verify with a test per view, a test for the proof and with `python3 -m unittest discover --start-directory dev --pattern 'test_*.py'`.

## 8. Binary

- [x] 8.1 Create `server/src/planning.rs` with the wiring, the check that issues the proof and the functions through which the old code reads gatherings and projects. Replace every call of the old code into `gatherings.rs` and `projects.rs` with them. Verify that the workspace builds.
- [x] 8.2 Add the adapter for the events of Planning to `planning.rs`, marked `#[deprecated]` with a note that names the move of Participation. It calls the functions of `joins.rs`, `invitations.rs`, `line_ups.rs`, `project_links.rs` and `mail.rs` that groups 2 and 3 prepared, and the receivers of the two deletion events delete every row that the cascades removed. Verify with integration tests that delete a gathering and a project with a row in each of the seven tables, and with the scenario "Database fails in the middle of a deletion".
- [x] 8.3 Remove the production code from `gatherings.rs` and `projects.rs` and merge the router of Planning in `api.rs`. Keep their integration tests in these two modules of the binary against the new routes. Verify that every integration test of step one still passes and that no test was removed.
- [x] 8.4 Add integration tests for the scenarios of the two requirements in the delta of `service-operation`. Verify that they pass.

## 9. Documentation

- [x] 9.1 Update `docs/arc42/05-building-block-view.md`, `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/11-risks-and-technical-debt.md` as the table "Affected sections of the architecture documentation" in the design says, following the skill `arc42`. Verify with `python3 dev/markdown_links.py` and `python3 dev/structure.py`.
- [x] 9.2 Update `.idea/adunata.iml` for the three new crates. Verify that the file lists a source folder for each.

## 10. Checks of step two

- [ ] 10.1 Run `/openspec-update-change`, `/openspec-verify-change` and `openspec validate planning-context --strict`. Verify that nothing is open.
- [ ] 10.2 Run `factory/checks.sh` and the end-to-end tests. Verify exit status 0, and report the duration of the checks of the push in the pull request against the limit of 12 minutes.
