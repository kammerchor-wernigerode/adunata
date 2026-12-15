# Tasks

## 1. Data

- [x] 1.1 Add `server/migrations/0016_invite_members_to_projects.sql` with the table `project_mail_gatherings` and the column `mail_outbox.project_id` with their keys and indexes as design.md describes. Verify with a test in `database.rs` that both exist and that deleting a project deletes its rows and its waiting mails.
- [x] 1.2 Add `project_id: Option<i64>` to `Mail`, store it in `mail::enqueue` and set it to `None` in every other mail. Verify with `cargo test` and a test that a queued mail of a project keeps its project id after delivery.
- [x] 1.3 Add `NoOpenGathering` to `validation::ErrorCode`. Verify that the generated OpenAPI document lists `noOpenGathering`.

## 2. Calendar file

- [x] 2.1 Let `calendar::file` and a new function for several gatherings share one function that writes the lines of an event. Verify with a unit test that each `VEVENT` of a file of three gatherings equals the event of `calendar::file` for that gathering, `UID` and `SEQUENCE` included, and that `file` writes the same bytes as before.

## 3. Asking and notifying

- [x] 3.1 Add a public function to `project_links` that makes a member asked with the hash of a new secret, reviving a row with `asked` false. `testing::create` stays as it is. Add functions that record and read the gatherings named to a member and that delete the records of gatherings that ended before a date. Verify with integration tests.
- [x] 3.2 Add `invitations::notified_by_project_mail` that marks the not notified invitations of a member at given gatherings notified, gives each a fresh secret hash when it has none and leaves taken out and revoked invitations as they are. Verify with integration tests, including the overview of a gathering without "link revoked".
- [x] 3.3 Call it in `invitations::place_line_ups` for the pairs of gathering and member that it placed and that a mail of any project named. Verify the scenarios "Join after the mail", "Added by hand after the mail", "Line-up of another project after the mail", "Taken back by hand after the mail", "Cancelled named gathering", "Ended named gathering", "Gathering joins a project after a mail of another project", "Member who turns active after the mail", "Activate a member after a mail of the project" and "Decline first, then Yes after a mail", and that `decide_first_then_yes` and the other tests of joining keep their outcome.
- [x] 3.4 Delete the records in `responses::expire` together with the declines. Verify with a test of the retention.

## 4. Routes and mail

- [x] 4.1 Serve `GET /api/projects/{id}/asked` from `project_links` and merge its router in `api.rs`. Verify the list, the 404 and the 401 in the session test of `api.rs`.
- [x] 4.2 Serve `POST /api/projects/{id}/invitations` with the transaction of design.md. Verify the scenarios of "Route that invites members to a project", "A new mail of the project replaces the link", "Gatherings a mail of the project names" and "Invitation through another project" with integration tests, and the 401 in the session test.
- [x] 4.3 Build the mail of a project with its subject, preheader, HTML part, plain text part, calendar file and `project_id`, and add the keys `project-mail-*` to `server/locales/en.ftl` and `de.ftl` with the texts of the specs. Verify the scenarios of "Mail of a project", "HTML part of the mail of a project", "Line of the deadline in the mail of a project", "Plain text part of the mail of a project" and "Calendar file of the mail of a project" in both languages, with one and with several gatherings.

## 5. Client

- [x] 5.1 Run the generation of the API client and move `ChoiceStep`, `CheckStep`, `MemberRow`, `Preselection` and `choice.ts` with its test to `client/src/components/invite/` with the widened props of design.md. Verify that `invite.integration.test.tsx` of the gathering passes unchanged in what it asserts.
- [x] 5.2 Add the route `client/src/routes/_organizer/projects/$projectId/invite/` with its redirect, the labels "in the line-up" and "asked", the subtitle, the sentence of skipped asked members, the step "Check" with the list of gatherings, the send with the alert on the page of the project and the failed send, and add the client keys to both catalogs. Verify the scenarios of "Selection of members for a project", "Preselection on the selection for a project", "Step "Check" of the selection for a project" and "Sending the invitation to a project" with client integration tests.
- [x] 5.3 Add "Invite members" to `ProjectLineUp.tsx` before "Edit line-up", enabled or disabled with its reason, and show `invitations-sent` on the page of the project. Verify the scenarios of "Action "Invite members" in the section "Line-up"" and "Section "Line-up" on the page of a project" with client integration tests.

## 6. Documentation

- [x] 6.1 Update `docs/arc42/05-building-block-view.md`, `06-runtime-view.md`, `08-cross-cutting-concepts.md` and `12-glossary.md` as design.md lists. Verify that every relative link resolves.
- [x] 6.2 Name the record of the gatherings that mails of projects named in the description of `response-days` in `docs/operating/configuration.md`. Verify by reading the row.
