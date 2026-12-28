# Tasks

Every scenario of the delta spec is an acceptance criterion. Tests go where the rule lives and follow the section "Tests" of `AGENTS.md`.

## 1. Parts of the contexts

- [x] 1.1 Add to Roster the query use case for the stored record of one member with the name of the section and the time of creation, and its serialized part. It takes the proof of an organizer and answers with nothing for an unknown member. Verify with `cargo test` in `server/`.
- [x] 1.2 Add to Participation the query use case for invitations with responses and for projects with line-up, link, declines, named gatherings and old links, and its serialized part. Take titles, days and names from the port `Schedule`. Verify with a use case test that a project with only a line-up, one with only a record of a link and one with both each appear once.
- [x] 1.3 Add to Access the query use case for role, sign-in links and sessions, and its serialized part. Verify with `cargo test` in `server/`.
- [x] 1.4 Add to Delivery the query use case for the messages of one member, and its serialized part. The query names neither `text_body` nor `html_body`. Verify with `cargo test` in `server/`.

## 2. Route

- [x] 2.1 Add `server/src/member_export.rs` with `GET /api/members/{id}/export` in one snapshot, the file name and the action "export the data of a member", and merge its router in `server/src/api.rs`. Regenerate the client as `CONTRIBUTING.md` describes. Verify with `python3 dev/structure.py` and the contract check.
- [x] 2.2 Cover the scenarios of the server in integration tests: the whole file of a member with rows in every table, the empty member, 404, 401 with and without a personal link, the data of a second member staying out, the record after "Stop asking" and "Remove from the line-up", the invitation after a member was taken out, and the deletion during the export.
- [x] 2.3 Test with waiting mails of all three kinds that neither a secret, a stored hash in any usual notation nor the content of a mail is in the file.
- [x] 2.4 Add the test in `own_schema` that compares the columns of every table that refers to a member with the file, as design.md describes. Verify that it fails on an assertion once a column is taken out of its lists.

## 3. Page of a member

- [x] 3.1 Read the briefs that the local instructions name for forms, if they exist. Add the texts to `server/locales/en.ftl` and `server/locales/de.ftl` as the spec quotes them.
- [x] 3.2 Add the section with the link between the form and "Delete member", next to `DeleteMember.tsx`, and show it only for an existing member. Verify in `members.integration.test.tsx` the address of the link, its description, both languages, the missing section on the page of a new member and axe.
- [x] 3.3 Extend `client/e2e/member-form.e2e.ts` with the download of `member-<id>.json`, a failed download that keeps an unsaved entry and the section at 390 px with text at 200 % in German.

## 4. Documentation

- [x] 4.1 Rewrite "Answer a request for access" in `docs/operating/personal-data.md`. The export on the page of the member comes first. Say what the file leaves out, that arrival and departure are in the time zone of the instance and that the organizer reads the file before handing it out, with the free texts in it that can name other people. Say that Article 15 also asks for purposes, recipients and periods, link the sections "Recipients" and "Periods" and say that the ensemble names the purposes itself.
- [x] 4.2 Keep in that section the steps by hand for free text in gatherings, projects, sections and comments of other members, and name the settings, the browser, logs and backups as places that the export does not reach. Keep the way to the role for an operator. Remove the steps and the list of data that the export replaces.
- [x] 4.3 Name exported files next to the CSV files under "Answer a request for deletion" and under "Recipients" in the same guide. Name under "Answer a request for deletion" also what the browsers of the organizers keep.
- [x] 4.4 Update the sections 3, 5 and 8 of `docs/arc42/` as design.md says. Verify with `python3 dev/markdown_links.py`, which prints nothing.
