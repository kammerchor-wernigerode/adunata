# Tasks

## 1. Extend the overview on the server

- [x] 1.1 In `server/participation/domain/src/`, add `awaits_reminder` and `awaits_notification` to `Standing` and move the rule that a reminder reaches an inactive member only outside of projects from `mail_all` to `Gathering`, as the decision "Each row says who is a recipient" in `design.md` says. Let `mail_all` in `server/participation/application/src/invitations.rs` use the moved rule. Verify that the existing tests of the reminder and the notification pass unchanged.
- [x] 1.2 In `server/participation/application/src/lists.rs`, add the number of members left to invite to `Overview` and both flags to `OverviewRow`. Verify with unit tests for the scenarios of "Members left to invite in the overview" and "Recipients in the rows of the overview", among them one that compares the flags with the members to whom `remind_members` and `notify_members` queue a mail, for a gathering in a project and one outside. Adapt the expected calls in `the_overview_keeps_the_order_of_the_port_and_adds_up_beds_and_cars`.
- [x] 1.3 In `server/participation/adapters/src/overview.rs`, add `leftToInvite`, `remindable` and `notifiable` with a doc comment that states the meaning, as `cancellationMails` and the line-up in `line_ups.rs` have it. Verify with a test in `server/src/responses.rs` that reads the overview through the API with an inactive member, a revoked link and a member who is not notified. The tests of the CSV file keep their expected output.
- [x] 1.4 Regenerate `client/openapi.json` and the client code as `CONTRIBUTING.md` describes. Verify with `cargo test --bins -- api::integration::the_client_holds_the_current_document` in `server/` and `pnpm run check:generated` in `client/`.

## 2. Read the overview on the page of a gathering

- [x] 2.1 In `client/src/routes/_organizer/gatherings/$gatheringId/`, let `useInvitationQueries.ts`, `InvitationActions.tsx` and the loader in `index.tsx` use the overview in place of the invitations and the members. Verify with `invitation-actions.integration.test.tsx` that the section shows the same actions and texts as before for a gathering without invitations, with some and with all members invited, in a project, cancelled and ended, and that the page sends neither `GET /api/members` nor `GET /api/gatherings/5/invitations`.
- [x] 2.2 Let `OverviewSummary.tsx` count `remindable` and `notifiable` and keep its conditions on the state of the gathering. Verify in `overview.integration.test.tsx` that the counts and the names in the question follow the flags when other fields of the row say otherwise, and that a cancelled gathering offers neither action while its old overview still carries true flags.
- [x] 2.3 Count the overview only for the responses when the page looks for the place of the warning about the last state. Verify in `client/src/app/lastState.integration.test.tsx` the scenarios of "Place of the warning about the last state" and "Retry from the warning about the last state". The cases with two old areas use a gathering in a project and its line-up.
- [x] 2.4 Adapt the tests in `loading.integration.test.tsx` that let the invitations or the members fail or wait, and cover the scenarios "One area fails", "Two areas need the data that fail", "Two failed areas" and "Retry of data that two areas need". Drop no test whose behavior still exists. Verify that the file passes.
- [x] 2.5 Add a sentence about data that two areas need to "State of a source of data" in `docs/arc42/08-cross-cutting-concepts.md`, as the section arc42 of `design.md` says. Verify that it matches the behavior of 2.3 and 2.4 and that `python3 dev/markdown_links.py` prints nothing.

## 3. Keep the page right after a change

- [x] 3.1 In `invite/index.tsx`, lower `leftToInvite` in the cached overview after a successful send, and let `InvitationActions.tsx` show no "Nobody invited yet" next to the notice about invited members. Verify both scenarios of "Page of a gathering after a send of invitations" with an overview whose reload is held back.
- [x] 3.2 In `invitations/$invitationId/index.tsx`, set `remindable` to false in the row that a saved response changes when the reload of the overview fails. Verify with a test that the page of the gathering then no longer counts the member for the reminder.

## 4. Check in the browser

- [x] 4.1 Give the overviews in `client/e2e/` the new fields and drop the answers for members and invitations that only the page of a gathering needed. In `loading.e2e.ts` the number of skeletons and the two failures follow from the overview alone. Verify that `loading.e2e.ts`, `last-state.e2e.ts`, `overview.e2e.ts` and `two-groups.e2e.ts` pass.

## 5. Close the gaps after a send and a resend

- [x] 5.1 In `invite/index.tsx`, lower `leftToInvite` before the page of the gathering opens, without counting a member twice. Verify the scenario "Overview from after the send" with an overview that is out of date and with one that has never loaded.
- [x] 5.2 In `MailNotice.tsx`, set `remindable` in the row that a resend changes. Verify both scenarios of "Reminder after a resend that renews a link" with an overview that fails to load again.
- [x] 5.3 Let the loader of `invite/index.tsx` wait for the lists of the choice. Verify with a held list that the title does not show without the choice.

## 6. Count right while the overview loads during a send

- [x] 6.1 In `invite/index.tsx`, cancel a running load of the overview after a successful send and lower `leftToInvite` without depending on when the overview was read. Verify the scenario "Overview read during the send" with an overview that answers before the send ends and with one that answers after it.

## 7. Count a member who joins during the choice

- [x] 7.1 In `invite/index.tsx`, subtract from `leftToInvite` only the members of the send who have no new row in the cached overview. Verify the scenarios "Member added during the choice" and "Namesake invited before", and that the tests of 5.1 and 6.1 pass.

## 8. Load the overview before the page appears and all lists at once

- [x] 8.1 In `invite/index.tsx`, invalidate the overview after the change of `leftToInvite`, so that the loader of the page of the gathering loads it. Verify the scenario "Responses after a send" with a held overview.
- [x] 8.2 Keep `leftToInvite` at or above the number of members that the choice still offers, and let each new row stand for one member of the send. Verify the scenarios "Member added before the choice" and "Namesake invited during the choice".
- [x] 8.3 Start the lists of the choice together with the request for the gathering. Verify with a held gathering that the requests for the lists have gone out.

## 9. Hold every fact about the send in the overview

- [x] 9.1 In `invite/index.tsx`, raise the pending responses of a cached overview without rows by the invited members, and let `InvitationActions.tsx` read "Nobody invited yet" from the overview alone. Verify the scenario "Page opened again after a failed reload".
- [x] 9.2 Leave the overview out of the refresh after the navigation and mark the invitations as out of date without a request. Verify the scenario "Slow overview after a send".
- [x] 9.3 Let the loader of `invite/index.tsx` wait without a limit for the lists that the client does not hold and request no other. Verify the scenario "Page without a skeleton" of `user-interface`.

## 10. Count right after a second send and after a send that invites nobody

- [x] 10.1 In `invite/index.tsx`, let each member of an earlier send whose invitation has no id yet take a new row before the members of the send do. Verify the scenario "Second send to a namesake" with the invitations held back.
- [x] 10.2 Drop a cached overview without rows when the server answers that the send invited nobody. Verify the scenario "Send that invites nobody" with a held overview.

## 11. Keep the held overview and gathering right on every path

- [x] 11.1 In `invitations/$invitationId/index.tsx`, change the row in the cache after a resend and after a revoked link, with the rule for the reminder that `MailNotice.tsx` uses. Verify the scenarios "Resend from the page of the invitation" and "Link revoked" with an overview that fails to load again.
- [x] 11.2 In `GatheringForm.tsx`, set `remindable` in the cached rows after a save. Verify the scenario "Deadline extended".
- [x] 11.3 In `MemberForm.tsx`, raise `leftToInvite` in the cached overviews when a saved member is active and was not before. Verify the scenario "Member added", also with a member who was inactive and has a row.
- [x] 11.4 In `invite/index.tsx`, take the gathering from the loader and do not load it again when the page opens. Verify with a list that takes longer than 10 seconds that the title shows together with the choice and that no second request for the gathering goes out.
- [ ] 11.5 In `MemberForm.tsx`, count a member who became active only once per form. Verify with a role that fails to save and a second save.

## Workflow follow-up

- Archive `drop-product-name-from-texts` before this change, as design.md says.
