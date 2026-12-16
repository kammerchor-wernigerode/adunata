## 1. Texts of the step and the preview

- [x] 1.1 In `server/locales/en.ftl` and `server/locales/de.ftl` set `join-check-from-line-up` and `projects-preview-join` to the texts of "Text of the members of the line-up who come" and "Preview of joining below the field "Projects"" in the delta spec, keeping `$cut` in `join-check-from-line-up`. Verify that `grep -n "not notified yet\|noch nicht benachrichtigt" server/locales/*.ftl` no longer lists either key.
- [x] 1.2 Update the assertions of these texts in `client/src/routes/_organizer/gatherings/join-check.integration.test.tsx` and `client/src/routes/_organizer/gatherings/projects-field.integration.test.tsx`, in English and German, and verify both test files pass.

## 2. Hash in `secret`

- [x] 2.1 Add `pub fn hex_sha256(text: &str) -> String` to `server/src/secret.rs` with a unit test that the SHA-256 of "abc" is `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`. Let the free function `confirmation` in `server/src/gatherings.rs` use it and drop its own encoder and the import of `sha2` there. Verify `cargo test` passes, including `equal_outcomes_have_equal_confirmations`.

## 3. Project of the old link in the check and the save

- [x] 3.1 Add the required `firstDay` to `JoinCheckInput` and `oldLink` to `JoinedProject` in `server/src/gatherings.rs`, with doc comments. Let `Outcome::read` take the first day and pick the project of the old link with the rule of the design. Let the confirmation include that project and `Outcome::store` use it instead of its own query. `join_check` passes `firstDay` of the request and `change` passes `first_day` of the form.
- [x] 3.2 Pass `firstDay` in the helper `check` of the tests in `server/src/project_links.rs` and every other call of the check in the server tests. Add tests for the scenarios "Project of the old link", "Project of the old link after a changed first day", "Check with a changed first day" and "Old link after a changed first day". Verify `cargo test` passes, including `old_link_of_two_projects_on_the_same_day_opens_the_first_by_name`.
- [x] 3.3 Regenerate `client/openapi.json` and `client/src/api/generated` as `CONTRIBUTING.md` describes and verify `pnpm run check:generated` passes in `client/`.
- [x] 3.4 Send `firstDay` from the values of the form in both calls of `checkJoin` in `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx`. In `JoinCheckStep.tsx` end the asked paragraph with `join-check-link` only for the project with `oldLink`. Add a test for "Link sentence with two projects" to `join-check.integration.test.tsx`, add `oldLink` and `firstDay` to its mocks, and verify the file passes.

## 4. Save against the check

- [x] 4.1 In `change` in `server/src/gatherings.rs`, when the save carries a confirmation and joins a project, compare the members that `invitations::place_line_ups` returns with the union of the members of the line-ups who come in the outcome, and return `changed` before the commit when they differ. Update the doc comments of `change` and of `JoinedProject::from_line_up`, which must no longer say "not notified yet".
- [x] 4.2 Add server tests in `server/src/project_links.rs` for "Member deactivated after the check", "Member deactivated during the save" with the pause the design describes, which fails without task 4.1, "Confirmation on a gathering without invited members", "Inactive member who accepted", "Inactive member who never answered" and "Member notified by an earlier mail of the project", and verify `cargo test` passes.

- [x] 4.3 Add the required `lastDay` to `JoinCheckInput` and let `Outcome::read` count no member of a line-up who comes while the last day of the check or the form lies before today. Send `lastDay` from `GatheringForm.tsx`, regenerate the API and add a server test for "Check with a last day before today". Let the confirmation include the project of the old link only when a member becomes asked, with a server test for "Project of the old link without an asked member".

## 5. Invitation page and page of a project

- [x] 5.1 In `client/src/routes/invitation/index.tsx` throw `moved.error` only when `moved.isError && !moved.data`. In `invitation.integration.test.tsx` call `silenceProvokedErrors` in "says the page is not loading when the project behind an unknown link fails to load" and add a test for "Failed refetch over an unknown link". Verify the file passes without a logged error.
- [x] 5.2 In "says in a status that a gathering reached through its old link now belongs to the project" in `client/src/routes/project/project.integration.test.tsx` assert that the notice sits inside the element of `Frame` with the classes `border` and `border-foreground`, and verify the test passes.

## 6. Documentation

- [x] 6.1 In `docs/arc42/05-building-block-view.md` add `secret` to the dependencies of `gatherings` and name the function for the hexadecimal SHA-256 of a text in the row of `secret`. Update the section "Joining a gathering with invited members" of `docs/arc42/06-runtime-view.md`: the check sends the first and last day with the `projectIds`, its answer names the project of the old link, the confirmation holds that project only when a member becomes asked, the old link goes to that project, and the save refuses with `changed` when the line-ups place other members than confirmed. Verify `python3 dev/markdown_links.py` prints nothing.
