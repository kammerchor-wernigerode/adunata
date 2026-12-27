# Tasks

## 1. Keep a resent cancellation when the gathering is deleted

- [x] 1.1 Let `Message::release` in `server/delivery/domain/src/message.rs` release a waiting message queued at or after the given time and rename the parameter to `queued_since` there, in `release_messages_in` and in the port `Messages` of Participation with its adapter and fake. Verify with `a_release_needs_a_waiting_message_of_the_same_instant` and `a_release_leaves_a_message_queued_at_another_instant`, both renamed and changed so that a message queued earlier keeps its reference and one queued at the time or later loses it.
- [x] 1.2 Say in the section "Mail delivery" of `docs/arc42/08-cross-cutting-concepts.md` that a release covers the messages queued since a time the sender names. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Resend a cancellation on the server

- [x] 2.1 Add `Closed::NotCancelled` and the check for a cancelled gathering that has not ended to `server/participation/domain/src/gathering.rs`, with `Ended` before `NotCancelled`. Verify with a unit test over open, begun, ended, cancelled, and cancelled and ended gatherings.
- [x] 2.2 Add the use case `resend_cancellation` to `server/participation/application/src/invitations.rs` and share the lookup of member and locked invitation with `resend`. Verify with tests on the fakes that the journal reads gathering, member, invitation, "queue cancellation of 1 about 104 for 4" and commit without storing an invitation, that an inactive member is reached, and that an open, an ended, an unknown, a taken out and a not notified case commit nothing and queue nothing.
- [x] 2.3 Add `ErrorCode::NotCancelled` to `server/web/src/lib.rs` and the route `POST /api/invitations/{id}/cancellation-mail` for organizers to `server/participation/adapters/src/invitations.rs`, with its answers in the OpenAPI document. Verify with integration tests in `server/src/invitations.rs` for the scenarios of the delta of `invitations`: the new mail with subject, reference and calendar file after a failed one, the failed row still without content, the state of the row in the overview, the unchanged link, the codes `notCancelled` and `ended`, and 404 and 401. Extend `organizer_routes_refuse_a_taken_out_invitation` where it fits.
- [x] 2.4 Add an integration test next to `waiting_cancellation_mail_of_a_cancelled_gathering_stays` in `server/src/gatherings.rs` for the scenario "Waiting resent cancellation stays". Verify that it fails with the old comparison of `Message::release` and passes with the new one.
- [x] 2.5 Regenerate `client/openapi.json` and `client/src/api/generated` as `CONTRIBUTING.md` describes. Verify with `pnpm run check:generated` in `client/`.
- [x] 2.6 Update the sections "Personal links" and "Mail delivery" of `docs/arc42/08-cross-cutting-concepts.md` as the design says. Verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Offer the action in the overview

- [x] 3.1 Let `MailNotice.tsx` offer "Resend" at a cancelled gathering that has not ended for a row with a failed mail and send the new request there, and update its doc comment. Verify in `overview.integration.test.tsx` that the button carries the accessible name, sends only the new request, disappears after a success and stays with an error alert after a refusal, that a revoked link alone gives no button at a cancelled gathering, and that a gathering that is ended, or cancelled and ended, gives none. The existing case "cancelled" of the test "shows the warning without the resend action" changes to "cancelled and ended".
- [x] 3.2 Hide the button after an accepted request until a newer overview has loaded, drop the error alert once the row offers no action, and let `InvitationActions.tsx` load the overview before the gathering after a cancellation. Verify with two tests in `overview.integration.test.tsx` and one in `invitation-actions.integration.test.tsx` that fail without the change.
