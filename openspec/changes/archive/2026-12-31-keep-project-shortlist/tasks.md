# Tasks

## 1. Shortlist in the domain and the database

- [x] 1.1 Give `LineUp` in `server/participation/domain/src/line_up.rs` its shortlisted members, a method that adds and removes them and the removal in `ask`, `ask_through_join` and `join`. Test that each of the three ends the state, that asked members and the line-up are never added, that a member in both lists stays as before and that the end of the asking and of the line-up brings nobody back.
- [x] 1.2 Add the migration for `participation.shortlists` with the raised oldest version and change the pair in `each_new_migration_decides_which_releases_still_run` in `server/src/database.rs`.
- [x] 1.3 Load and store the shortlist in `server/participation/adapters/src/line_up_store.rs`, only for the members a change touches, and include it in the lock and the deletion of line-ups and in the deletion of a member.
- [x] 1.4 Let the retention find a project that holds only a shortlist and count its rows in `line_ups_and_links`. Test both, and that a project within the period or without a gathering keeps its shortlist.

## 2. Use cases, routes and export

- [x] 2.1 Add the use cases that read and change the shortlist in `server/participation/application/src/`, with the locks in the order of `change_line_up`, and test the refusals and the members left out.
- [x] 2.2 Add `GET` and `POST /api/projects/{id}/shortlist` with their description and test session, unknown project, two saves one after the other and a save against an invitation at the same moment.
- [x] 2.3 Test against the database that an invitation, a join of a gathering with invited members, an answer that joins the line-up and "Set line-up" take a member off the shortlist, and that the deletions of a project and of a member take its rows along.
- [x] 2.4 Add `shortlisted` to the projects in the export and list the columns of the new table in the test of `server/src/member_export.rs`.
- [x] 2.5 Generate `client/openapi.json` and the API client anew.

## 3. Page of a project

- [x] 3.1 Move the grouping, the measured width and the folding out of `ProjectLineUp.tsx` into a component that both sections use, without a change of behavior.
- [x] 3.2 Add the section "Shortlisted" with its box, its empty state, its folds and its failures, place it before "Line-up" and include its query in the warning about the last state and in the check for a missing project.
- [x] 3.3 Turn "Create gathering" and "Invite members" into outline buttons, also in the disabled state.
- [x] 3.4 Name the shortlist in the sentence before the deletion of a project.
- [x] 3.5 Test order, primary button, names without links, inactive members, folds apart from the line-up and the failed loads.

## 4. Page "Shortlist members"

- [x] 4.1 Move the preselection with its load and the head "Select all shown" out of `ChoiceStep.tsx` into parts that both pages use, without a change of behavior.
- [x] 4.2 Add the route `/projects/$projectId/shortlist` with its breadcrumbs, list, view, status line, save and cancel, and the notice "Shortlist saved." on the page of the project.
- [x] 4.3 Add the texts to `server/locales/en.ftl` and `server/locales/de.ftl` as the specs quote them.
- [x] 4.4 Test the texts of the rows, members without a checkbox, the preselection, "Select all shown", the view, the status line, the content of the request, a save without a change, a failed save and a deleted project.
- [x] 4.5 Add an end-to-end test that shortlists members, sees them on the page of the project, takes one out again and checks that no mail arrived, and check the page at 390 px with text at 200 %.
- [x] 4.6 Tick only active members through a preselection and lock "Save" while one loads. Test both.
- [x] 4.7 Name the shortlists in the question before a shorter retention period.
- [x] 4.8 Drop the tick of a member who becomes asked for good, reserve the room of the widest text in rows and status line and keep the organizer on another page that they opened during a save, there and on "Set line-up". Test each.

## 5. Documentation

- [x] 5.1 Update the sections of `docs/arc42/` that `design.md` names.
- [x] 5.2 Update `docs/operating/personal-data.md` where it lists the stored data, the periods, what goes with a project or a member, the field `line_ups_and_links`, the projects without a gathering and what organizers see.
- [x] 5.3 Name the shortlist in `retention.response-days` in `docs/operating/configuration.md` and in the sentence about restored data in `docs/operating/backup.md`.
