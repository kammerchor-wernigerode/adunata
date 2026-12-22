# Tasks

Groups 1 to 4 are step one and form the first pull request. Groups 5 to 9 are step two and form the second. Groups 10 to 12 are step three and form the third. Every command for `cargo` and `pnpm` runs in the development shell. A pull request reports the duration of the job `Build (x86_64-linux)` against the limit of 12 minutes and goes on whatever the number is.

## 1. What the suppliers offer

- [x] 1.1 Add to Planning the five use cases of decision 4 of the design, each with an entry that takes a connection, with the ports and the adapters for PostgreSQL. Verify with adapter tests that each returns the identifiers in ascending order, that the hold of the gatherings that have not ended includes a cancelled gathering and leaves out an ended one and that a second transaction waits for each lock, through `until_requests_wait`.
- [x] 1.2 Add to Planning the queries for the gatherings that ended before a day, for the projects whose last gathering ended before a day, cancelled gatherings included, for many gatherings by identifier and for the projects of a gathering, where a query of today does not answer them. State the rule of each set in the domain. Verify with adapter tests for the day itself, the day before, a project without a gathering and a project whose last gathering is cancelled.
- [x] 1.3 Add to Roster the use case that takes a key-share lock on several members in ascending order and returns the members that exist, and let the answer for many members come in an order that the caller names, by last name and then first name or by first name and then last name, each by the lowered name and then by identifier. Verify with adapter tests that a deletion of one of the locked members waits, that a change of the name of one does not and that each order holds for names that differ only in case and for equal names.
- [x] 1.4 Add to Delivery the query for the state of the newest message of each pair of reference and member among the given references, with a migration that adds the index on reference, member and identifier and drops the index `messages_reference`. Verify with adapter tests for a waiting, a sent and a failed newest message, for two members under one reference and for a reference without a message.
- [x] 1.5 Update the interfaces of Roster, Planning and Delivery in `docs/arc42/05-building-block-view.md` and set Participation to "started" in `docs/arc42/11-risks-and-technical-debt.md`, following the skill `arc42`. Verify with `python3 dev/markdown_links.py` and `python3 dev/structure.py`.

## 2. Domain of Participation

- [x] 2.1 Create `server/participation/domain` with the value objects of a response, which are status, period of presence, beds, car and comment, and every rule that the constraints of the table `responses` and the validation in `responses.rs` hold. Move the unit tests of that validation. Verify with `cargo test --package participation-domain`.
- [x] 2.2 Add the aggregate invitation with its personal link, notified, taken out and the response, as decision 2 of the design says. Verify with unit tests for an answer to a cancelled or ended gathering, an answer after the deadline by a member and by an organizer, a resend and a reminder that replace the link, a reminder that keeps a revoked link revoked, taking out and taking back with the cleared link and the first mail that gives a link.
- [x] 2.3 Add the aggregate line-up of a project with members, asked members, links, declines, named gatherings and old links. Verify with unit tests for the first mail that makes a member asked, a later mail that replaces the link, a revocation that keeps the row and the declines, "Stop asking" that keeps the row and clears the declines, a reminder that gives a link without making a member asked, joining the line-up that ends the asked state and hands over the declines, and a link that works only while it is neither revoked nor past.
- [x] 2.4 Add the domain service that places a line-up at the gatherings of its project, and the rule of a join with invited members with its outcome and confirmation. The domain builds the canonical text of an outcome and no hash. Move the unit tests of the confirmation from `joins.rs` to the place that builds what they check. Verify with unit tests for a member taken off by hand who stays off, a cancelled and an ended gathering that take no one, a member who returns, a member in two projects of one gathering and a stale confirmation.

## 3. Application of Participation

- [x] 3.1 Create `server/participation/application` with the proof of an organizer, the repositories of the two aggregates, the ports of decision 3 for members, for gatherings and projects and for messages, the port for mails of decision 6, the ports for the clock and for secrets and one mock with a journal that implements all of them.
- [x] 3.2 Add the use cases for the invitations of a gathering, which invite, notify, remind, resend, revoke and change who stands at the gathering, with the queries for the list of invitations and for the line-up at a gathering. Verify with tests without a service that each takes its locks in the order of the section on concurrency, that a refusal commits nothing and queues no mail and that a technical error of a port commits nothing.
- [x] 3.3 Add the use cases for an answer through a link to a gathering, through a link to a project and by an organizer, with the queries for the page of an invitation, the page of a project and the calendar data behind each link. A secret resolves in the use case. Verify with tests without a service for an unknown and a revoked secret, an old link of a gathering that follows a link to a project, a decline of an asked member that stores no invitation and an acceptance that joins the line-up.
- [x] 3.4 Add the use cases for a project, which ask members, remind the line-up, revoke a link, stop asking and change the line-up, with the queries for the asked members, the line-up and one member of it. Verify with tests without a service that each holds the project before the gatherings and that the members who gained an invitation that is not notified are counted.
- [x] 3.5 Add the queries for the lists of gatherings and projects with their counts, the counts of one gathering, the overview with its totals and its attendees and the join check, which hashes the canonical text through the port for secrets and returns a refusal of Planning in the words of Participation. Verify with tests without a service that each asks the port for members once and the port for gatherings and projects once, whatever the number of rows, that each list names its order to the port and keeps it, that the attendees keep it inside each status and that the confirmation of a known outcome equals the value that `joins.rs` produces today.
- [x] 3.6 Add the six use cases of decision 7 that react to the events of Planning and Roster, each with only the entry that takes a connection. Verify with tests without a service that the deletion of a gathering queues the cancellation mails before it locks invitations, releases waiting ones after the deletion of its rows and removes the other messages last, and that a stale confirmation is the only refusal.
- [x] 3.7 Add the use case of the retention of decision 8. Verify with tests without a service that it checks the period again under the lock of the project, that a project without a gathering keeps everything and that it removes the messages by reference.

## 4. Checks of step one

- [x] 4.1 Add the two crates to the workspace and to `.idea/adunata.iml`. Verify with `python3 dev/structure.py` that both follow the rules of their ring.
- [x] 4.2 Run `/openspec-update-change`, `/openspec-verify-change` for groups 1 to 3 and `openspec validate participation-context --strict`. Verify that nothing is open.
- [x] 4.3 Run `factory/checks.sh`. Verify exit status 0 and that the pull request changes at most 100 files that `.coderabbit.yaml` does not exclude.

## 5. Schema and outbound adapters

- [x] 5.1 Add the migration of decision 9 that creates the schema `participation`, moves the seven tables and creates the seven views. Extend the migration tests in `database.rs`. Verify that a database with a row in every table migrates and keeps it and that the foreign keys into Roster and Planning still refuse a deletion.
- [x] 5.2 Create `server/participation/adapters` with the repositories and queries for PostgreSQL, which name only the schema `participation`. Verify with adapter tests that each named query matches the rule of the domain at its edges that an aggregate that is stored and loaded again is equal, that the query for counts follows the rule of the domain, that a project without rows loads as an empty line-up and that storing a line-up writes only the rows of the members it names as changed, while another member is deleted.
- [x] 5.3 Add the adapters for the three ports to the suppliers. Each calls use cases of the supplier and translates the answer. Add the adapter for transactions that begins a read-only transaction with repeatable read. Verify with an adapter test that a query in it does not see a member that another transaction deletes between two of its reads. Verify with `python3 dev/structure.py` that the crate depends only on the application crates of Roster, Planning and Delivery.
- [x] 5.4 Add the outbound adapter for mails with the three builders from `invitations.rs` and `project_links.rs`, the calendar file from `calendar.rs` with its unit tests and the trait for texts and spelled dates. Verify that the integration tests of the queued mails pass with subject, text, HTML, calendar file and reference unchanged.

## 6. Inbound adapters

- [x] 6.1 Add the 30 routes with their OpenAPI descriptions, the extractor for the proof of an organizer, the reading of the secret from the header and the CSV file of the overview. Each route names its use case and hands a technical error to the layer of the binary. Every query that asks more than one port gets the adapter for the snapshot. Verify that `client/openapi.json` changes in nothing besides the descriptions of status 500 and regenerate the client if it does, and that the integration tests of the join check pass with their field errors unchanged.
- [x] 6.2 Add the adapters for the events of Planning and Roster of decision 7. Verify with the integration tests that delete a member, a gathering and a project and with the tests of a join that each event reaches its use case.
- [x] 6.3 Extend `dev/structure.py` and `dev/test_structure.py`. The check of who issues a proof covers the proof of Participation, and the check for writes through a view covers the seven new views. Verify with a test for the proof, a test for one new view and `python3 -m unittest discover --start-directory dev --pattern 'test_*.py'`.

## 7. Binary

- [x] 7.1 Create `server/src/participation.rs` with the wiring of decision 10 and merge the router of Participation in `api.rs`. Let `planning.rs` and `roster.rs` hand their events to the adapters of Participation in the order of decision 7, without `#[deprecated]`. Verify that the workspace builds without a warning about a deprecated item.
- [x] 7.2 Let the timer in `main.rs` call the retention of Participation and then the retention of Access. Verify that the integration tests of the retention pass.
- [x] 7.3 Remove the production code from `invitations.rs`, `responses.rs`, `project_links.rs`, `line_ups.rs`, `joins.rs` and `gathering_lists.rs`, remove `calendar.rs`, the bridge in `delivery.rs`, the functions for the old code in `planning.rs` and `roster.rs` and the extractor in `access.rs`. Keep the integration tests in their modules against the new routes, and let their helpers call a route or a use case. Verify that every integration test of today still exists and passes and that a search for `deprecated` in `server/` finds only the check for control characters in `web` and the places that expect its warning.
- [x] 7.4 Read every use case of Participation against the order of locks in `docs/arc42/08-cross-cutting-concepts.md`, with the lock on the members before the lock on their invitations. Verify that the concurrency tests with `until_requests_wait` pass and that the tests that delete a member, a gathering and a project with a row in each of the seven tables pass.

## 8. Documentation of step two

- [x] 8.1 Update sections 5, 6, 8, 11 and 12 of `docs/arc42/` as the rows of step 2 in the table "Affected sections of the architecture documentation" of the design say, following the skill `arc42`. Verify with `python3 dev/markdown_links.py` and `python3 dev/structure.py`.
- [x] 8.2 Add the crate of the adapters to `.idea/adunata.iml`. Verify that the file lists a source folder for each of the three crates.

## 9. Checks of step two

- [x] 9.1 Run `/openspec-update-change`, `/openspec-verify-change` for groups 1 to 8 and `openspec validate participation-context --strict`. Verify that nothing is open.
- [x] 9.2 Run `factory/checks.sh` and the end-to-end tests. Verify exit status 0 and that the pull request changes at most 100 files that `.coderabbit.yaml` does not exclude. Above that number, open groups 5 and 6 as a pull request of their own and the rest after it, as the risks of the design say.

## 10. Views

- [x] 10.1 Add the migration that drops the twelve views and the indexes `messages_invitation_of_view` and `messages_project_of_view`. Extend the migration tests in `database.rs`. Verify that the old schema holds no table and no view besides the table of the migrations.
- [x] 10.2 Let every test name the tables with their schema, and let `nix/test.nix` update `delivery.messages` instead of the view `mail_outbox`. Verify that no test was removed, that every integration test and every end-to-end test passes and that no SQL in `server/`, `client/e2e/` or `nix/` names a table without its schema, apart from the migrations that exist already, which never change.
- [x] 10.3 Remove the check for writes through a view, the list of views, the reading of the state of the migration and the constant for the transitional structures from `dev/structure.py`, let it require the folder of every black box and let the check for schemas cover the production code of the binary. Adapt `dev/test_structure.py`. Verify with a test that a black box whose folder is missing fails and with `python3 -m unittest discover --start-directory dev --pattern 'test_*.py'`.

## 11. Last transitional structures and documentation

- [x] 11.1 Let the configuration check the names of the first organizer with the rule of the domain of Roster and remove the copy of the check for control characters from `web`, with the tests of the copy in `server/web/src/lib.rs` and the test in `server/roster/adapters/src/control_characters.rs` that compares the copy with the rule of the domain. Verify that the tests of the configuration for names with control characters pass and that a search for `deprecated` in `server/` finds nothing.
- [x] 11.2 Update sections 5, 6, 8, 10 and 11 of `docs/arc42/` as the rows of step 3 in the table of the design say, following the skill `arc42`, and remove from `.agents/skills/arc42/SKILL.md` the two passages that name the table of the migration. Write the measured duration of the build into the row of its risk. Verify with `python3 dev/markdown_links.py` and `python3 dev/structure.py`.
- [x] 11.3 Open an issue for the mail that is queued while the address of its member changes and name it in the row of that risk. Open an issue for the number of crates per context if a pull request of this change passed 12 minutes and name it in the row of that risk.
- [x] 11.4 Remove from `AGENTS.md` the rule about features during the migration and the rule about code that does not follow the target. Verify with `python3 dev/markdown_links.py` and a search that no file links to the removed anchors of section 11.

## 12. Checks of step three

- [x] 12.1 Run `/openspec-update-change`, `/openspec-verify-change` and `openspec validate participation-context --strict`. Verify that nothing is open.
- [x] 12.2 Run `factory/checks.sh` and the end-to-end tests. Verify exit status 0.
