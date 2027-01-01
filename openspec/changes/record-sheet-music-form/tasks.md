# Tasks

## 1. Roster stores the form

- [x] 1.1 Add the migration `add_sheet_music_form_to_members` with the next free number, which adds the nullable column `sheet_music_form` with a `CHECK` on `paper` and `digital` to `roster.members`. Change the expected pair in `each_new_migration_decides_which_releases_still_run` in `server/src/database.rs` to the number of the new migration and the unchanged oldest version. Verify that the migration tests in that file pass.
- [x] 1.2 Add the enum `SheetMusicForm` to the domain of Roster and the optional form to `MemberDetails`, `MemberView` and `MemberRecord`, and read and write it in every statement of `server/roster/adapters/src/member_store.rs` that reads or writes a whole member. The statements that only assign a section stay as they are. Verify with a test of the adapter that stores a form, changes it, keeps it while the section of the member changes and removes it.
- [x] 1.3 Add `sheetMusicForm` to `Member`, `NewMember` and `MemberChange` in `server/roster/adapters/src/member_routes.rs`. Verify with integration tests in `server/src/members.rs` for a stored form, a request without the key that leaves the form not specified and an unknown value that gets status 422 and stores nothing.
- [x] 1.4 Name the form in the description of a member in `docs/arc42/05-building-block-view.md`, add the term "Sheet music form" to `docs/arc42/12-glossary.md` and name the form in `docs/operating/personal-data.md` in the member record and in the sentence about what no member sees of another member. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Export holds the form

- [x] 2.1 Add `sheetMusicForm` to `ExportedMember`, fill the column in `server/src/member_export/every_column.sql` and name it in `EXPORTED` in `server/src/member_export.rs`. Verify that `every_column_about_a_member_is_in_the_file_or_left_out_on_purpose` passes and that a test finds `null` for a member without a form.

## 3. Line-up carries the form

- [x] 3.1 Add an enum for the form and the optional form of a `Member` to `server/participation/application/src/suppliers.rs`, because this crate depends on no crate of Roster, map it in `server/participation/adapters/src/members.rs` and add `sheetMusicForm` to `LineUpMember` in `server/participation/adapters/src/line_ups.rs`. Verify with an integration test in `server/src/line_ups.rs` that the line-up of a project returns the form, and that `python3 dev/structure.py` passes.
- [x] 3.2 Extend `personal_link_holds_no_section` and `attendees_hold_no_section` in `server/src/responses.rs`, so that the members have a form and the answer holds no `sheetMusicForm`, and rename both to fit. Add the same test for the link to a project of a member of the line-up. Verify that they pass.
- [x] 3.3 Name the form in what Participation asks Roster for in `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/12-glossary.md`. Verify that `python3 dev/markdown_links.py` prints nothing.

## 4. Client

- [x] 4.1 Regenerate `client/openapi.json` and the code in `client/src/api/generated` as `CONTRIBUTING.md` describes. Verify that `pnpm run check:generated` passes.
- [x] 4.2 Add the select "Sheet music" to `MemberForm.tsx` after the section, with its texts in `server/locales/en.ftl` and `server/locales/de.ftl`. Verify with integration tests in `members.integration.test.tsx` that a chosen form and a removed form reach the request, that a stored form is selected when the form opens and that the select follows the language while no section exists.
- [x] 4.3 Show the line about sheet music in `ProjectLineUp.tsx` below the line about inactive members, with its texts in both languages. Verify with integration tests in `projects.integration.test.tsx` for all three parts in English and German, a part with 0, a line-up without any form and an inactive member who counts.

## 5. Integration

- [x] 5.1 Run `cargo test --workspace`, `cargo clippy --workspace --all-targets` and `cargo fmt --check` in `server/` and `pnpm run lint`, `pnpm test`, `pnpm run test:integration` and `pnpm run build` in `client/`. Verify that all finish without an error or a warning.
- [x] 5.2 Start Adunata, set the forms of several members and open a project with them in its line-up, at 390 px and on a wide screen and in both colour schemes. Verify that the select and the line match the specs.
