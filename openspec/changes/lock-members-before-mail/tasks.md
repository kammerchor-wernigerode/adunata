# Tasks

## 1. Shared lock in Roster

- [x] 1.1 Add a query to `MemberQueries` in `server/roster/application/src/ports.rs` with its entry in `members.rs` and its SQL in `server/roster/adapters/src/member_store.rs`. It returns the full rows of the named members in ascending order of the identifier under `FOR SHARE` and skips unknown identifiers. Verify with an integration test in `server/src/roster.rs` that a change of a held member waits and a second holder does not.
- [x] 1.2 Add the function of decision 1 to the port `Members` in `server/participation/application/src/suppliers.rs`, to its adapter in `server/participation/adapters/src/members.rs` and to the fake in `testing.rs`, which records it as a step of its own. Name the lock in the interface of Roster in `docs/arc42/05-building-block-view.md`. Verify that the workspace compiles.
- [x] 1.3 Rename the function of the port `Members` that takes the key-share lock to `hold_members_against_deletion`. Verify that the workspace compiles.

## 2. Mails about a gathering and a project

- [x] 2.1 Lock and read the recipients first in `invite`, `mail_all`, `resend` and `cancel_again` in `server/participation/application/src/invitations.rs`, mail only locked members and remove the later reads of the recipients. Verify with the unit tests that the lock on the members is the first step before the gathering, and that a notification leaves out a member who arrives during the wait.
- [x] 2.2 Do the same in `ask`, `remind` and `send` in `server/participation/application/src/projects.rs`. Verify with the unit tests that the lock on the members comes before the project, and that the tests in `old_address.rs` still hold.
- [x] 2.3 Add integration tests in `server/src/address_changes.rs` for a first invitation to a gathering and for a first mail of a project. A sender keeps its transaction open after it queued the mail, as `invite_within` in `server/src/participation.rs` allows, and the address changes meanwhile. The test goes on once the change waits or has ended, commits the sender and compares the address of the waiting mail. Verify that each test fails without the fix on the assertion of the address and not by a timeout.
- [x] 2.4 Add an integration test for a sender that arrives while a change of the address holds the member. Verify that the sender waits and the mail carries the new address.
- [x] 2.5 Add an integration test for two senders that follow each other while one change of the address waits. Verify that both mails carry the new address. If they do not, close the case within the order of locks and record how in `design.md`.
- [x] 2.6 Read the waiting messages once in `correct_recipient_in` and `hold_waiting_messages_of_member_in` in `server/delivery/application/src/messages.rs`, because every sender holds the member. Verify that the integration tests about a change of the address during an action still pass.

## 3. Cancellation and deletion of a gathering

- [x] 3.1 Add the event of decision 4 to `server/planning/domain/src/event.rs` and announce it in `cancel` and `delete` in `server/planning/application/src/gatherings.rs` before the gathering is locked. Verify with the unit tests of both use cases that it is the first step.
- [x] 3.2 Add the use case that locks the recipients of a cancellation and the gathering to `server/participation/application/src/events.rs` and the loop with the savepoint to `server/participation/adapters/src/planning_events.rs`. Let `queue_cancellations` read its recipients with the function of task 1.2. Verify that `cancellation_waits_for_an_invitation_in_progress` in `server/src/invitations.rs` passes with its assertions unchanged.
- [x] 3.3 Add an integration test in which a cancellation waits for the gathering and a new address of an invited member is saved meanwhile. Run it for the cancellation and for the deletion. Verify that both actions succeed without a deadlock and the cancellation mail carries the new address.
- [x] 3.4 Add the event to the table of notifications and to the interface of Planning in `docs/arc42/05-building-block-view.md`. Verify by reading both against the code.

## 4. Documentation of the order of locks

- [x] 4.1 Update "Concurrency" in `docs/arc42/08-cross-cutting-concepts.md` as the design lists, following the skill `arc42`. Verify that no sentence there contradicts the code, also in the paragraphs about newer mails and about the member who stands first.
- [x] 4.2 Add the test of task 3.3 to the row "Order of locks" in `docs/arc42/10-quality-requirements.md` and delete the row about a mail that is queued while the address changes from `docs/arc42/11-risks-and-technical-debt.md`. Verify that `grep -rn "issues/477" docs` and `python3 dev/markdown_links.py` print nothing.
- [x] 4.3 Write ADR 0038 as `design.md` drafts it, name it in the status of ADR 0031 and update the table in `docs/arc42/09-architecture-decisions.md`. Verify that `python3 dev/markdown_links.py` prints nothing.
