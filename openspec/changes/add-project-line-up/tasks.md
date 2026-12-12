## 1. Data and migration

- [x] 1.1 Add `server/migrations/0013_give_projects_a_line_up.sql` with `invitations.notified`, the table `line_ups` and the filling of line-ups and invitations as design.md describes; verify with `cargo test` in `server/`
- [x] 1.2 Add tests to `server/src/database.rs` after the pattern of `stored_locations_become_one_place_each`, migrating to version 12, seeding and then connecting: every existing invitation is notified, the invited members of a gathering in a project enter the line-up of each of its projects with their responses, active ones stand at the other open gatherings of those projects not notified, none at a past or cancelled one, an inactive member enters the line-up without a new invitation, and a gathering in two projects keeps one invitation per member; verify with `cargo test database`
- [x] 1.3 Update the data model in `docs/arc42/08-cross-cutting-concepts.md` with `line_ups`, `notified`, the reads across modules and the sentence in "Personal links", and drop the stale number of modules from the risk in `docs/arc42/11-risks-and-technical-debt.md`; verify that every link of both files resolves

## 2. Invitations on the server

- [x] 2.1 Add `notified` to the inserts of `invite_members`, set it in `rotate_and_enqueue`, and add `notified` to `Invitation` and its query; name `notified` in every existing test that inserts into `invitations` by SQL, because the column has no default; verify with `cargo test` and the tests of 2.6
- [x] 2.2 Add `place_line_ups` to `server/src/invitations.rs` as design.md describes; verify with the tests of 3.4 and 4.3
- [x] 2.3 Refuse `POST /api/gatherings/{id}/invitations` for a gathering in a project with the new code `inProject` in `server/src/validation.rs`, and change the existing tests in `server/src/gatherings.rs`, `server/src/projects.rs` and elsewhere that invite through this route into a gathering in a project to place the members through the line-up or by SQL; verify with `cargo test` and the tests of 2.6
- [x] 2.4 Add `POST /api/gatherings/{id}/notifications` behind `Organizer` that notifies every active member who is not notified, refuses a cancelled or ended gathering and reports the count; verify with the tests of 2.6
- [x] 2.5 Limit `remind_pending` to notified invitations and, in a project, to active members, and `cancel_gathering` to notified invitations; verify with the tests of 2.6
- [x] 2.6 Add integration tests in `server/src/invitations.rs` for each scenario of the delta of `invitations` and of "Cancel gatherings": the refusal of the plain invitation, "Notify members" with an inactive member, with nobody to notify, after the first day, for a cancelled and an ended gathering and without a session, the reminder that skips not notified members and inactive members in a project and keeps inactive members without a project, the cancellation that skips not notified members and reaches a notified inactive member, a resend that notifies, a revocation that leaves an invitation not notified and a guessed secret that opens nothing; verify with `cargo test invitations`

## 3. Line-up on the server

- [x] 3.1 Add `GET /api/projects/{id}/line-up` and `POST /api/projects/{id}/line-up` to `server/src/projects.rs` with `LineUpMember`, the order of locks of design.md and the count of members who gained an invitation; verify with the tests of 3.4
- [x] 3.2 Lock the named projects before the gathering row in `change` of `server/src/gatherings.rs`, call `place_line_ups` after `write_projects` in `create` and `change`, and add `invitationCount` to `Gathering`; verify with the tests of 3.4
- [x] 3.3 Call `place_line_ups` in `server/src/members.rs` when `update` or `grant_organizer` makes a member active; verify with the tests of 3.4
- [x] 3.4 Add integration tests for each scenario of the delta of `projects` that the server decides and of "Joining and leaving projects": adding creates not notified invitations at every open gathering and none at a past or cancelled one and queues no mail, inactive, unknown and present ids are skipped, a new gathering gets an invitation per active member of the line-up and none for an inactive one, a gathering in two projects gets one invitation per member of both line-ups, adding from the overview of a gathering places the member at every open gathering of the project, an activated member is placed, deleting a project deletes its line-up and keeps every invitation, an organizer answers for a not notified member who stays not notified, 401 without a session and 404 for an unknown project; verify with `cargo test`
- [x] 3.5 Add `notified` and `active` to `OverviewRow` in `server/src/responses.rs`; verify with a test of the overview in `server/src/responses.rs`
- [x] 3.6 Regenerate `client/openapi.json` and the client API; verify with `pnpm run check:generated` in `client/` and the test `the_client_holds_the_current_document`
- [x] 3.7 Update `docs/arc42/05-building-block-view.md` with the new dependencies on `invitations` and the line-up, and `docs/arc42/06-runtime-view.md` with the refusal and the sequence of placing and notifying; verify that every link of both files resolves

## 4. Catalogs and shared parts of the client

- [x] 4.1 Add every text of the issue to `server/locales/en.ftl` and `server/locales/de.ftl` with the prefixes `line-up-` and `notify-`, English texts that the issue does not quote following the German ones; verify with the catalog tests of `server/src/localization.rs`
- [x] 4.2 Move `ActionBar.tsx` from `client/src/routes/_organizer/gatherings/$gatheringId/invite/-components/` to `client/src/components/` and `matchesName` to `client/src/lib/matchesName.ts`, and add `lineUpSaved` to `HistoryState` and `invitationCount` to `savedGathering` in `client/src/router.ts`; verify with `pnpm run test:integration` in `client/`, whose tests of the invite page stay green

## 5. Page of a project

- [x] 5.1 Add `ProjectLineUp.tsx` below `ProjectGatherings` with heading, count, the line about inactive members, "Edit line-up", the groups by section, the single list and the empty state; verify with the tests of 5.4
- [x] 5.2 Show `lineUpSaved` and the second sentence of `savedGathering` as the notice of the page of a project, and pass `invitationCount` from `GatheringForm.tsx`; verify with the tests of 5.4
- [x] 5.3 Start the sentence of `DeleteProject.tsx` with "This also removes the line-up." while the line-up has a member; verify with the tests of 5.4
- [x] 5.4 Extend `client/src/routes/_organizer/projects/projects.integration.test.tsx` for the section "Line-up" with 0, 5, 25 and 60 members, without sections and with an inactive member, the notice after saving a gathering with and without members of the line-up and the sentence of the deletion with and without gatherings and line-up; verify with `pnpm run test:integration` in `client/`

## 6. Page "Edit line-up"

- [x] 6.1 Add the route `client/src/routes/_organizer/projects/$projectId/line-up/index.tsx` with the search parameter `gathering`, `loadProject`, the tab title, the `h1`, the sentence about the whole project, the fieldset with search, "Show", status line and rows, and `ActionBar` with "Save", "Cancel" and the alert region; verify with the tests of 6.3
- [x] 6.2 Save with `POST /api/projects/{id}/line-up`, return to the origin with `lineUpSaved`, keep every tick with `error-unexpected` on failure and return without a notice when nothing is ticked; verify with the tests of 6.3
- [x] 6.3 Add `client/src/routes/_organizer/projects/$projectId/line-up/line-up.integration.test.tsx` for each scenario of the page in the delta of `projects`: a search with and without a match and the focus after "Reset search", the view "Line-up", the status line for one and two ticks, a save and a failed save, the opening from the page of the project and from the overview with the sentence for one and for several gatherings, the return with notice and focus and "Cancel" to each origin, and an unknown project; verify with `pnpm run test:integration` in `client/`

## 7. Overview and page of one invitation

- [x] 7.1 Add `NotifyMembers.tsx` with button, dialog, names, "Show names", focus on "Back", the notice with focus and the error inside the dialog, and count the remind button as design.md describes in `OverviewSummary.tsx`; verify with the tests of 7.5
- [x] 7.2 Show "not notified yet" below "Pending" and "Inactive" in a project in `InvitationRow.tsx`, and render no notice in `MailNotice.tsx` for a row that is not notified; verify with the tests of 7.5
- [x] 7.3 Name the section "At this gathering" in a project, drop the link to invite there, add `AddMember.tsx` for one and two projects, show the notice of `lineUpSaved`, show "Nobody at this gathering yet" for one and two projects in `InvitationActions.tsx`, and ask the question of a project in `CancelGathering.tsx`; verify with the tests of 7.5
- [x] 7.4 Show "not notified yet" and hide "Revoke link" for a row that is not notified on the page of one invitation; verify with the tests of 7.5
- [x] 7.5 Extend `overview.integration.test.tsx`, `invitation-actions.integration.test.tsx` and `invitation.integration.test.tsx` for each scenario of the delta of `responses`: the button, dialog and notice of "Notify members" with a failure, a not notified row, an inactive row, the section "At this gathering", "Add member" in one and in two projects and its absence for a cancelled or ended gathering, the gathering without members in one and in two projects, the question before a cancellation, the remind count and the page of a not notified invitation; verify with `pnpm run test:integration` in `client/`

## 8. Layout and glossary

- [x] 8.1 Add an end-to-end test `client/e2e/line-up.e2e.ts` that checks the section "Line-up", the page "Edit line-up", the overview of a gathering in a project with the dialog of "Notify members" and "Nobody at this gathering yet" for scrolling only vertically at 320 px and at 390 px with text at 200 %, the groups side by side in a wide container, a name of 100 characters, contrast in light and dark and the controls in forced colours, after the pattern of `client/e2e/invitation.e2e.ts` and `client/e2e/contrast.e2e.ts`; verify with `pnpm run e2e` in `client/`
- [x] 8.2 Add the entry "Line-up" to `docs/arc42/12-glossary.md` and change the entry "Invitation" as design.md says; verify that the file holds both entries
- [x] 8.3 Run `factory/checks.sh` in the root of the checkout; verify that it passes

## Workflow follow-up

- Archive `add-projects`, `choose-whom-to-invite` and `order-gathering-list-by-project` before this change, as design.md says.
