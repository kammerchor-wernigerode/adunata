# Tasks

## 1. A reminder repeats what has not arrived

- [x] 1.1 Add the migration for `in_newest_mail` on `participation.project_mail_gatherings` and decide about the oldest schema version as `CONTRIBUTING.md` describes. Let `ProjectLink` hold the gatherings of the newest mail, replace them with each mail of the project and store and load them in `line_up_store.rs`. Name the column in `LEFT_OUT` of `server/src/member_export.rs`. Verify with a test that stores a line-up after two mails and loads only the gatherings of the second as the newest, and with `every_column_about_a_member_is_in_the_file_or_left_out_on_purpose`.
- [x] 1.2 Let `write_to_line_up` and `send` in `projects.rs` repeat the gatherings of a mail that was not sent and turn the reminder into a notification where it would drop one, with the locks in the order of design.md. Verify with unit tests in `projects.rs` that fail without the fix, for a waiting, a failed and a sent newest mail, a second reminder, a cancelled gathering and one where the member was taken out, and with a journal that shows the waiting mails held before the decision.
- [x] 1.3 Verify the scenarios "Waiting notification with a begun gathering", "Second reminder" and "Notification was sent" with tests against the database next to `reminder_replaces_only_the_waiting_mail_of_that_member` in `server/src/project_links.rs`.
- [x] 1.4 Update sections 5, 8 and 12 of `docs/arc42/` as design.md lists. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. A notification of begun gatherings asks for no answer

- [x] 2.1 Add the texts for begun gatherings to `server/locales/en.ftl` and `de.ftl` and choose them in `project_letter.rs` when every named gathering of a notification has begun. Verify with tests next to `notification_subjects_and_preheaders` in `server/src/project_links.rs`, for one and two begun gatherings in both languages and for a begun gathering next to an open one and next to one with a passed deadline.

## 3. The page of a member names the missing link

- [x] 3.1 Add the text "no link yet", in German "noch kein Link", and show it in `ProjectLinkSection.tsx` for a member without a link who is notified at a gathering of the project. Verify with a test in `member.integration.test.tsx` that fails without the fix, and correct the test "offers "Send reminder" and no "Revoke link" to a member added by hand with an open gathering", whose member is no recipient of a reminder today.

## 4. The page of a project reads the line-up again

- [x] 4.1 Let `MailLineUp.tsx` report a failure other than status 404, a lost answer included, let the page of the project read the line-up again and keep the dialog with its error while it is open. Verify with tests in `projects.integration.test.tsx` that fail without the fix, for a lost answer to the notification that leaves no recipient, with the focus on "Back" and then on the main heading, for a lost answer to the reminder that changes the names, for a status 404 that reads nothing, for a read after a failure that gets no answer, for a read that finds nobody left before and during a send and for recipients that shrink before nobody is left.
