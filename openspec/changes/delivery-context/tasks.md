# Tasks

Every command for `cargo` and `pnpm` runs in the development shell. Each group leaves a state that passes `factory/checks.sh`.

## 1. Preparation in the old code

- [x] 1.1 Add a migration that drops the cascade of `mail_outbox_invitation`. Let the four places of decision 4 of the design remove their mails through functions of `mail.rs` before they delete invitations, in the order that decision 4 gives for the deletion of a gathering. `detach_waiting_queued_at` stays. Verify that the integration tests of retention, of deleting invitations, of deleting a gathering and of deleting a member pass and still count no mail of the deleted invitations, and that `waiting_cancellation_mail_of_a_cancelled_gathering_stays` and `deletion_of_a_member_holds_no_mail_while_it_waits_for_an_invitation` pass unchanged.

## 2. Domain and application of Delivery

- [x] 2.1 Create `server/delivery/domain` with the message, its states, the reference, the rule for the next attempt and the final failure, the frame and the building blocks of content. Move the unit tests of the frame and of the building blocks from `mail.rs`. Add unit tests for the delay after attempts 1, 2 and 10, for the attempt that reaches the maximum and for the content that a finished delivery drops, the name of the recipient included. Verify that the crate depends only on `kernel` and `time`.
- [x] 2.2 Create `server/delivery/application` with the ports and the seven use cases of decision 7 and with mocks that write a journal. Add tests for a delivery that succeeds, one that fails with attempts left, one that fails for good, a pass with no due message, a withdrawal that leaves sent messages, a release that leaves a message queued at another instant and a correction that leaves the messages of other members and finished messages alone. Verify that the crate names neither sqlx nor lettre.
- [x] 2.3 Add the three crates to `server/Cargo.toml` and to `.idea/adunata.iml`. Verify with `python3 dev/structure.py`.

## 3. Adapters and schema

Before this group, measure the duration of `factory/checks.sh` with the two new crates. Report the number in the pull request and go on, also when the checks pass 12 minutes.

- [x] 3.1 Add the migration of decision 8 with the schema `delivery`, the table `delivery.messages` with the name of the recipient and the reference, both filled from the old rows, and the view `mail_outbox`. The check constraint covers the name of the recipient. Add an integration test that migrates one waiting, one sent and one failed row with an invitation, one with a project, one with neither and one waiting row whose stored address differs from the address of its member, and reads each through the view. Update the test in `server/src/database.rs` that lists the expected actions of foreign keys, and move the test that puts a row trigger on the outbox to `delivery.messages`. Verify that they pass.
- [x] 3.2 Create `server/delivery/adapters` with the repository over sqlx and the mailer over lettre with transport, sender and mail confinement. A command that touches several messages locks them in ascending order first. Move the integration tests of delivery, retry and confinement with their helpers for Mailpit to `server/src/delivery.rs` and the unit tests for the kinds of failure into the crate. `mail_waiting_for_a_member_goes_to_the_current_address` changes the address with SQL and cannot move as it is, so task 4.2 replaces it. Verify that the moved tests pass and that the crate names only the schema `delivery`.
- [x] 3.3 Add the map of notifications to `dev/structure.py` and the view `mail_outbox` to its owners of views, with script tests for a notified adapter that may depend on the raising application crate and for a write through the view. Verify with the script tests and `python3 dev/structure.py`.

## 4. Event for a changed recipient

- [x] 4.1 Let the aggregate of a member in `roster-domain` raise an event when a change alters first name, last name or address, with unit tests for each of the three, for a change of only the language and for an unchanged save. Let the use case in `roster-application` announce it after it stored the member, with a journal test. Verify that the adapter of Access and the old receivers answer the event with no action.
- [x] 4.2 Implement the port for the events of Roster in `delivery-adapters` for a member about to be deleted and for a changed recipient. Let the receivers in `server/src/roster.rs` hand both events to it. Add integration tests in the binary for the four scenarios of "Waiting mail follows the member" that change the member through `PUT /api/members/{id}`. The scenario "Change that fails" forces the failure with a trigger on `delivery.messages`. Verify that they pass and that the one for a changed address fails without the receiver.

## 5. Wiring and senders

- [x] 5.1 Create `server/src/delivery.rs` with the wiring, the timer and the deprecated bridge of decision 9. Let `invitations.rs`, `project_links.rs`, `line_ups.rs`, `joins.rs`, `planning.rs` and `roster.rs` queue, withdraw and remove through it and build their content with the building blocks of Delivery. Move the test inserts with an invitation or a project to `delivery.messages`, also in `client/e2e/project.e2e.ts`. Verify that the server tests pass with no test removed and that the count of tests is not lower than before.
- [x] 5.2 Move the adapter for the sign-in mail into `access-adapters` with the trait for the texts in the wiring of Access. Verify that the integration tests of the sign-in mail pass, the one for local mode included.
- [x] 5.3 Delete `server/src/mail.rs`. Verify with a search that no file names `mail::` as a module and that no production code outside `delivery-adapters` names `delivery.messages`.

## 6. Documentation

- [x] 6.1 Write `docs/decisions/0031-message-carries-name-of-recipient-and-one-reference.md` from the draft in the design, following `docs/decisions/_decision_template.md`, and name the two superseded sentences in the status of ADR 0013. Verify with `python3 dev/markdown_links.py`.
- [x] 6.2 Update sections 5, 8, 9, 10, 11 and 12 of `docs/arc42/` as the table in the design says, with the skill `arc42`. Verify with `python3 dev/markdown_links.py` and `python3 dev/structure.py`.

## 7. Checks

- [x] 7.1 Run `/openspec-update-change`, `/openspec-verify-change` and `openspec validate delivery-context --strict`. Verify that nothing is open.
- [ ] 7.2 Run `factory/checks.sh` and the end-to-end tests. Verify exit status 0, that the pull request changes at most 100 files that `.coderabbit.yaml` does not exclude and that its text reports the duration of the checks.
