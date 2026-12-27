# Tasks

## 1. Withdrawal for one member

- [x] 1.1 Add the use case `withdraw_messages_of_member_in` to `server/delivery/application/src/messages.rs` and export it. It loads through `load_waiting_of_member_for_change` and deletes the messages with one of the given references. Verify with a unit test in that file in which a sent message, a message with another reference, one without a reference and one of another member stay.
- [x] 1.2 Add `withdraw_for_member` to the port `Messages` in `server/participation/application/src/suppliers.rs`, to its adapter in `server/participation/adapters/src/messages.rs` and to the fake in `server/participation/application/src/testing.rs`. Verify with an integration test in `server/src/delivery.rs` in which two members have a waiting mail of the same project and only the one of the named member goes.
- [x] 1.3 Name the withdrawal for one member in the interface of Delivery in `docs/arc42/05-building-block-view.md`. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Newer mails withdraw waiting ones

- [x] 2.1 Add the helper to `server/participation/application/src/placing.rs` that withdraws for pairs of member and subject in ascending order of the member. Call it in `send` of `invitations.rs` after the invitations are stored and before the first mail is queued. Verify that the journals of the unit tests for inviting and resending show the withdrawal between both steps, and with a unit test of the helper that it goes through the members in ascending order.
- [x] 2.2 Call the helper in `send` of `projects.rs` after the line-up and the invitations are stored and before the first mail is queued. Verify with the journals of the unit tests for asking and reminding.
- [x] 2.3 Call the helper in `queue_cancellations` of `events.rs` before the first mail is queued, only when the mails belong to the invitation. Verify with the unit tests that a cancellation withdraws for the member with an invitation and not for the named member without one, and that the journal of a deletion stays unchanged.
- [x] 2.4 Add integration tests in `server/src/invitations.rs` for a reminder and a resend that replace a waiting mail, for sent and failed mails that stay and for mails about something else that stay. Verify that they fail without 2.1.
- [x] 2.5 Add integration tests in `server/src/project_links.rs` for "Invite again" and for the reminder of a project while mails to two members wait. Verify that the mail to the other member stays and that they fail without 2.2.
- [x] 2.6 Add integration tests in `server/src/gatherings.rs` for a cancellation while an invitation mail and a reminder wait, with a sent invitation mail, and with a waiting mail of a project to an asked member without an invitation. Verify that each member gets one cancellation mail.
- [x] 2.7 Add integration tests for a resend during a delivery, one in which the attempt succeeds and one in which the mail keeps waiting. Hold the row of the mail in a transaction and wait with `until_requests_wait`, not for a time. Verify the outbox after both outcomes.
- [x] 2.8 Adapt the existing tests that count on an earlier waiting mail, such as `resend`, `mail_keeps_the_names_it_was_stored_with` and `outbox_starts_each_mail_with_its_preheader` in `invitations.rs`, `second_press_invites_again`, `second_mail_after_leaving_the_line_up_replaces_the_link` and `reminded_member_stays_a_recipient_until_answering` in `project_links.rs` and `waiting_cancellation_mail_of_a_cancelled_gathering_stays` in `gatherings.rs`. Read the earlier mail before the newer one is queued or expect it to be gone, and keep what each test proves. Also check that no test in `client/e2e/` expects a mail that a later step now withdraws. Verify that the tests of the server pass.
- [x] 2.9 Describe the behaviour in the sections "Mail delivery" and "Concurrency" of `docs/arc42/08-cross-cutting-concepts.md`, as design.md lists it. Verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Address and waiting

- [x] 3.1 Read the recipients after the withdrawal in `send` of `invitations.rs`, `send` of `projects.rs` and `queue_cancellations`. Verify with an integration test in `server/src/invitations.rs` in which the address of one recipient changes while a reminder, a cancellation and a mail of a project wait for a delivery to another.
- [x] 3.2 Load the waiting messages a second time in `correct_recipient_in`. Verify with an integration test in which the change of an address waits for a reminder that withdrew the earlier mail.
- [x] 3.3 Withdraw in `send` of `invitations.rs` only for members who were notified before. Verify with an integration test in which a first invitation ends while a delivery to the same member is in progress.
- [x] 3.4 Describe the exception to the order of locks, the second read and both risks in `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/11-risks-and-technical-debt.md`. Verify that `python3 dev/markdown_links.py` prints nothing.
- [x] 3.5 Raise the pool in `server/src/database.rs` to 20 connections and name the number in `docs/operating/installation.md` and the risk that is left in `docs/arc42/11-risks-and-technical-debt.md`. Verify that the tests of the server pass and that `python3 dev/markdown_links.py` prints nothing.
