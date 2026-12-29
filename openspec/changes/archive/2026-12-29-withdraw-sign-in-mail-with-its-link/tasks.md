# Tasks

## 1. Reference of the sign-in mail

- [x] 1.1 Queue the sign-in mail with the reference `sign-in/<member id>`, built by one function in `server/access/adapters/src/sign_in_mail.rs`. Verify with a test that requests a link and finds `"about": "sign-in/<id>"` in the export of the member.
- [x] 1.2 Let the description of `about` in `server/delivery/adapters/src/export.rs` name `sign-in/<id>`, regenerate `client/openapi.json` and `client/src/api/generated` as `CONTRIBUTING.md` describes, and give the sign-in mail in `server/src/member_export/every_column.sql` its reference with the expected file in `server/src/member_export.rs`. Verify with `the_file_holds_every_stored_row_of_the_member`, `the_client_holds_the_current_document` and `pnpm run check:generated`.

## 2. Revocation of the role

- [x] 2.1 Add the port `WaitingSignInMail` and a use case that calls it, implement the port with `withdraw_messages_in` and call the use case in `revoke_role` after `take_role_in` succeeded. Verify with unit tests in `server/access/application/src/roles.rs` that it is the last step before the commit, that a failure in it commits nothing and that the last organizer keeps the mail.
- [x] 2.2 Add integration tests for the revocation. They cover several waiting sign-in mails, a sent and a failed one, other mail to the member, mail to another organizer and the role that returns. Verify that the test with waiting mails fails without 2.1.
- [x] 2.3 Add integration tests for a revocation during a delivery that succeeds, during one that fails and during the delivery of an invitation, for which the revocation does not wait. Follow `progress_after_a_resend_during_a_delivery` in `server/src/invitations.rs`. Verify that they pass.
- [x] 2.4 Update "Mail delivery" in `docs/arc42/08-cross-cutting-concepts.md` and the sentence on the aggregates of Access in `docs/arc42/05-building-block-view.md` as design.md says. Verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Deactivation and new address

- [x] 3.1 Add the event `BecameInactive` to Roster and announce it last in `change_member_in`, only for a member who was active. Verify with the journal of `a_deactivation_is_announced_before_the_member_is_stored` and with a test that an inactive member who stays inactive raises nothing.
- [x] 3.2 Add the receiver of Access that withdraws the waiting sign-in mail at `AddressChanged` and `BecameInactive`, and call it in `Receivers` in `server/src/roster.rs` after Participation. Verify with integration tests for a deactivation, a new address, both in one save with a waiting invitation mail, a new name, a new case of the address, a refused deactivation of the last organizer and a change that is rolled back.
- [x] 3.3 Add an integration test for the order of locks. A save that deactivates an organizer and changes the address waits for an invitation that another transaction holds, and the waiting sign-in mail is free meanwhile. Follow `deletion_of_a_member_holds_no_mail_while_it_waits_for_an_invitation` in `server/src/gatherings.rs`. Verify that it fails when the withdrawal runs at `AboutToBeDeactivated`.
- [x] 3.4 Update the table of notifications in section 5, the course without a refusal in section 6 and "Concurrency" in section 8 of `docs/arc42/` as design.md says. Verify that `python3 dev/markdown_links.py` prints nothing.
- [x] 3.5 Update `docs/operating/personal-data.md` where it says how long a waiting mail stays, what a new address ends and what a deactivation ends, so that each names the deleted sign-in mail. Verify by reading the three places against the spec `organizer-access`.
- [x] 3.6 Let the count of the unused sign-in links lock the expired ones. Verify with an integration test in which a revocation and a save of a new address without a decision meet over an expired link whose mail is in delivery, and that it fails without the lock.
- [x] 3.7 Let the count take no lock on a link that still works. Verify with an integration test in which a save of a new address without a decision waits for the delivery of an invitation while a revocation ends, and that it fails when the count locks every unused link.
- [x] 3.8 Let the hourly deletion of sessions and sign-in links skip rows that another action holds, and say so in section 8 of `docs/arc42/`. Verify with an integration test that holds one session and one link, and that it fails when either deletion waits.
- [x] 3.9 Name the tests of the withdrawal in the scenario "Order of locks" in section 10 and the wait of a revocation in section 11 of `docs/arc42/`. Verify that `python3 dev/markdown_links.py` prints nothing.
