## 1. Count of the alert after saving a line-up

- [x] 1.1 In `server/src/invitations.rs`, let `place_line_ups` return every placed member and, apart, the pairs of gathering and member it placed, rename the loop variable that shadows `gathering_ids` and update its doc comment. Keep the comparison in `server/src/gatherings.rs` on the list of every placed member. Verify with `cargo test` in `server/`.
- [x] 1.2 In `server/src/projects.rs`, let `join_line_up` return the members with an invitation at a placed pair that is still not notified after the stored declines are handed over, and `save_line_up` answer with their count, and update the doc comments of `join_line_up`, `save_line_up`, `LineUpSaved` and `LineUpSaved.count`. Verify with `cargo test` in `server/`.
- [x] 1.3 Add server tests for the scenarios "Save of members whom a mail notified everywhere" (count 0) and "Save of a member whom a mail notified at only some gatherings" (count 2) of "Alert after saving the line-up", a test where a stored decline notifies the gathering the mail did not name (count 0), and adjust existing assertions of the count that relied on the old meaning. Verify with `cargo test` in `server/`.
- [x] 1.4 Rewrite the 201 description of `change_line_up` in `server/src/projects.rs` as design.md states, on one line, then run `cargo run -- openapi > ../client/openapi.json` in `server/` and `pnpm run generate` in `client/`. Verify with `cargo test --bins -- api::integration::the_client_holds_the_current_document` and `pnpm run check:generated`.
- [x] 1.5 Add a test to `client/src/routes/_organizer/projects/$projectId/line-up/line-up.integration.test.tsx` where the save answers `{ count: 0, removed: 0 }` after ticking two members and the page opens with "Line-up saved.". Verify with `pnpm test` in `client/`.
- [x] 1.6 In `docs/arc42/06-runtime-view.md`, section "Placing a line-up and notifying it", change "201 with the number of members placed" to "201 with the number of placed members not notified at one gathering or more", and in section "Taking members out" change "201 with the number of members placed and of members taken out" to "201 with the number of placed members not notified at one gathering or more and of members taken out". Verify with `python3 dev/markdown_links.py`, which prints nothing.

## 2. Invalidation after sending the invitation to a project

- [x] 2.1 In `client/src/routes/_organizer/projects/$projectId/invite/index.tsx`, replace both invalidation calls after a send with one `invalidateQueries` that uses the predicate `/^\/api\/(projects|gatherings)(\/|$)/` and the default refetch. Drop imports that become unused. Verify with `pnpm run lint` in `client/`.
- [x] 2.2 In `invite.integration.test.tsx`, extend the test of a send so that a cached query of another project, such as `['/api/projects/8/line-up/4']`, is invalidated after the send, as the scenario "Line-up of another project after a send" requires, and keep the tests of "Back after sending the invitation to a project" green. Verify with `pnpm test` in `client/`.

## 3. Server tests and small fixes

- [x] 3.1 In `server/src/project_links.rs`, let `reactivated_member_is_notified_where_the_mail_named_the_gathering` assert that the outbox holds as many mails after `instance.activate` as before. Verify with `cargo test` in `server/`.
- [x] 3.2 Add a test in `server/src/project_links.rs` that activates the member of 3.1 through `members::grant_organizer` instead and asserts a notified invitation with an active link at the second gathering and an outbox of unchanged length. Verify with `cargo test` in `server/`.
- [x] 3.3 Let `mail_of_another_project_notifies_a_later_invitation` assert status 201 of `instance.invite(oratorio, &[mia])`. Verify with `cargo test` in `server/`.
- [x] 3.4 Extend the `///` line of `project_links::named_at` with the precondition that the caller passes only pairs at gatherings that are neither cancelled nor ended, which the insert of `place_line_ups` guarantees, without adding a comment line. Verify with `python3 dev/comments.py`.

## 4. Width of the error of a removal from the line-up

- [x] 4.1 Give the region with `role="alert"` in `client/src/routes/_organizer/projects/$projectId/members/$memberId/-components/RemoveFromLineUp.tsx` the class `max-w-reading`, and assert it in `member.integration.test.tsx` next to the assertions of the paragraph and the status region. Verify with `pnpm test` in `client/`.
