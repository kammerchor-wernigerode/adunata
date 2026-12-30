# Tasks

## 1. Recipients and send on the server

- [x] 1.1 In `server/participation/domain/src/line_up.rs` add `to_notify` and narrow `to_remind`, both on one predicate for "notified in this project". Verify with unit tests for a member notified nowhere, at one of two gatherings, only at an ended or cancelled one, only where taken out and only at a gathering of another project, and that no member is in both lists.
- [x] 1.2 In `server/participation/application/src/projects.rs` let notification and reminder share one send that also reads the standings at ended gatherings. Verify with tests that the notification stores one new link per recipient, notifies every named gathering, asks nobody and queues nothing for a second send, and that a member notified only at an ended gathering gets the reminder in the send as well as in the read.
- [x] 1.3 In `server/participation/application/src/old_address.rs` send the notification or the reminder, never both. Verify with a test for the scenario "Member of the line-up who is not notified" that exactly one mail is queued.
- [x] 1.4 Add the kind of the mail to `ProjectMailKind` and to `server/participation/adapters/src/project_letter.rs`, from existing texts only. Verify with tests in `server/src/project_links.rs` for subject, preheader, both parts in English and German, the reply sentence with a contact mail address and the sentences that the mail leaves out.

## 2. Route and reads

- [x] 2.1 Add `POST /api/projects/{id}/notifications` and `notifiable` in both reads to `server/participation/adapters/src/line_ups.rs`, and update the descriptions of `remindable` and of the route of the reminder. Verify with integration tests for the scenarios of the route, its refusals 401 and 404, `memberIds` and both flags.
- [x] 2.2 Update the existing server tests of the reminder and of the changed mail address to members who are notified. Verify that `cargo test --workspace` passes and that no assertion about the content of the reminder changed.
- [x] 2.3 Regenerate `client/openapi.json` and the client as `CONTRIBUTING.md` describes. Verify with `pnpm run check:generated`.

## 3. Page of a project

- [ ] 3.1 Change `notify-members`, `notify-title` and `notify-sent` and add the sentence of the question about a project in `server/locales/en.ftl` and `server/locales/de.ftl`, with the texts of the specs. Verify with assertions on the English and German texts in the client tests.
- [ ] 3.2 Turn `RemindLineUp.tsx` into one dialog for both actions and show "Notify line-up" in `ProjectLineUp.tsx` after "Invite members". Verify with tests in `projects.integration.test.tsx` for the order of the four actions, the missing button, a project whose only gathering has begun, the dialog with one and with several recipients, a failed send, the focus on the notice and the state after the send. The existing tests of the reminder pass unchanged.
- [ ] 3.3 Check the dialog with a project name of 100 characters at 320 px in an end-to-end test next to the existing ones of the page of a project.

## 4. Page of one member and page of a gathering

- [ ] 4.1 In `ProjectLinkSection.tsx` let "Resend" send the notification for a `notifiable` member, with its sentence, notice and text for nobody. Verify with tests in `member.integration.test.tsx` for the request, the notice with the focus and the count 0.
- [ ] 4.2 Update the tests that quote the old label, title or notice of the page of a gathering: `overview.integration.test.tsx`, `invitation-actions.integration.test.tsx`, `invitation.e2e.ts`, `overlays.e2e.ts` and `line-up.e2e.ts`. Verify that `git grep -nE "Notify (one member|[0-9]+ members|members)" -- client server` prints nothing.

## 5. Documentation

- [ ] 5.1 Update sections 5, 8 and 12 in `docs/arc42/` as `design.md` lists. Verify that `python3 dev/markdown_links.py` prints nothing and that no sentence still says that the reminder goes to a member who was never notified.
