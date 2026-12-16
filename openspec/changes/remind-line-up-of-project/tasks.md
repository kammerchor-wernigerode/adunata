# Tasks

## 1. Rule and link on the server

- [x] 1.1 Add a `pub` function to `server/src/project_links.rs` that returns the recipients of the reminder of a project with their open gatherings, as "Recipients of the reminder of a project" and design.md describe. Verify with a database test in `project_links.rs` for the scenario "Who counts" and for "Gatherings that take responses" (cancelled, begun, deadline passed, taken out, tentative counts as answered).
- [x] 1.2 Add a private function to `project_links` that upserts the link of a member to a project with a new secret and leaves `asked` unchanged. Verify with a test that a member of the line-up without a row gets a working link, a revoked link works again, the old link answers 404 and the member is not listed by `GET /api/projects/{id}/asked`.

## 2. Mail of the reminder

- [x] 2.1 Add the texts of the mail to `server/locales/en.ftl` and `server/locales/de.ftl`: subject with the form for one, preheader, the two forms of `{titles}`, the line below the name with the form for one and the request, in the wording of the delta spec. Verify through the unit tests of task 2.2, which read the English and the German texts.
- [x] 2.2 Add the kind `Reminder` to `MailKind` and `project_mail` in `server/src/project_links.rs`, as design.md describes. Verify with unit tests next to `invite_again_subjects`: subject and preheader for one, two and three gatherings in English and German, the order of the HTML part with the name of the ensemble, the reply sentence with and without the name of the ensemble in both parts, the English plain text with one gathering line by line, no description in either part and none of "tentative", "again" or "no answer" in either part.

## 3. Route

- [x] 3.1 Add `POST /api/projects/{id}/reminders` with the optional body `memberIds` to `project_links::router`, locking as design.md describes, renewing the link, calling `record_named` and `invitations::notified_by_project_mail` and queuing the mail per recipient in one transaction, answering 201 with `Invited`, 401 and 404. Verify with database tests for "Nobody to remind", "One member", "Without a session", "Only open gatherings" including the `UID` in the calendar file, "Notified afterwards", "Old link stops working", "Revoked link works again", "Member added by hand" and a test that a recipient's old link to a gathering in `project_link_old_links` stops working, all through the route.
- [x] 3.2 Add the field `remindable` to `LineUpMember` and `LineUpEntry` in `server/src/projects.rs`, read through the function of task 1.1 in the existing snapshot. Verify with a test for "Flag of the line-up" and one for an asked member, who carries `false`.
- [x] 3.3 Regenerate the API contract as `CONTRIBUTING.md` describes under "API contract". Verify with `pnpm run check:generated` in `client/`.

## 4. Page of a project

- [x] 4.1 Add the client texts to both catalogs: "Remind line-up ({count})", the dialog title, the dialog text with its form for one, "Resend sends the reminder of the project." and "Reminder sent to {name}.", in the wording of the delta spec. Reuse `overview-remind-back`, `overview-remind-send`, `notify-show-names`, `reminders-sent`, `invitation-resend` and `error-unexpected`. Verify through the tests of tasks 4.2 and 5.1, which assert the English texts, and with one test that renders the dialog text in German for one and for 11 recipients.
- [x] 4.2 Create `RemindLineUp.tsx` in `client/src/routes/_organizer/projects/-components/` after the pattern of `NotifyMembers.tsx` and place it in `ProjectLineUp.tsx` between "Invite members" and "Edit line-up", only while a member carries `remindable`. Show `reminders-sent` on the page of the project in its notice slot with `data-arrival-focus`, focus it and refetch the line-up. Verify with tests in `projects.integration.test.tsx` for the dialog with 1, 12 and 13 names, the first focus on "Back", the accessible name "Remind line-up (11)", a failed send that keeps the dialog open with the alert, the notice holding the focus afterwards the missing button without a recipient and "Same count everywhere", with the button, dialog and notice counting 2 for a line-up of the recipients Ben and Clara, an inactive and an asked member.

## 5. Page of one member

- [x] 5.1 Add "Resend" and its sentence to `ProjectLinkSection.tsx` before "Revoke link" while the member is in the line-up and `remindable`, sending `POST /api/projects/{id}/reminders` with the one member and treating a count of 0 as failure. Verify with tests in `member.integration.test.tsx` for "Resend to one member" with the notice "Reminder sent to Clara Grün." holding the focus, a failure showing "Something went wrong. Try again.", and no button and no sentence for an inactive member, for a member without an open gathering and for an asked member.

## 6. Documentation

- [x] 6.1 Update the row of `project_links` in `docs/arc42/05-building-block-view.md` with the reminder of a project and its route, and the entry "Reminder" in `docs/arc42/12-glossary.md` with the reminder of a project. Name the reminder of a project in "Inviting members to a project" of `docs/arc42/06-runtime-view.md` and as a writer of the link in "Personal links" of `docs/arc42/08-cross-cutting-concepts.md`. Verify that `python3 dev/markdown_links.py` prints nothing.
