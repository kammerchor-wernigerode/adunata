# Tasks

## 1. Refuse an invitation without members on the server

- [x] 1.1 Give the reminder of a project its own `ReminderRequest` with the optional `memberIds` in `server/participation/adapters/src/representation.rs` and describe there whom it reaches without ids. Verify that the existing tests of the reminder in `server/src/project_links.rs`, which send `{}`, pass unchanged.
- [x] 1.2 Make `memberIds` of `InvitationRequest` required with at least one item in the document of the API, read a missing list as an empty one and refuse an empty list in `invite` and `invite_to_project` with 422, field `memberIds` and code `required`. Update the descriptions of both routes, including the 422 answers and the sentence "Without `memberIds` it also skips asked members". Verify with integration tests in `server/src/invitations.rs` and `server/src/project_links.rs` that `{}` and `{"memberIds":[]}` each get the exact error body, create no invitation or asked member and queue no mail, and that the link of a member asked before keeps working. Turn `send_without_a_choice_skips_asked_members` into the test of the project and remove `every_eligible_member_without_ids`.
- [x] 1.3 Let `invite_members` and `ask_members` in `server/participation/application` take `&[MemberId]` instead of an `Option` and name the members in the unit tests that passed `None`. Verify with `cargo test -p` for the crate of the application.
- [x] 1.4 Name the members in every other test that sends `{}` to an invitation route, in `server/src/invitations.rs` and `server/src/participation.rs`, and keep what each test proves. The cancellation and notification routes that share a loop or helper with them keep their bodies. Verify that `cargo test --workspace` passes.
- [x] 1.5 Regenerate `client/openapi.json` and `client/src/api/generated` as `CONTRIBUTING.md` describes. Verify that `pnpm run check:generated` and `cargo test --bins -- api::integration::the_client_holds_the_current_document` pass and that `RemindLineUp.tsx` still compiles with the body `{}`.

## 2. Keep the choice without writes to the history

- [x] 2.1 Add the module and the hook for the choice of a history entry in `client/src/components/invite/`, as design.md describes. Verify with tests that a stored value that is unreadable or has another shape counts as none and that a change holds while the session storage throws.
- [x] 2.2 Use the hook in `client/src/routes/_organizer/gatherings/$gatheringId/invite/index.tsx`, and update the doc comments of the page and of `invite` in `client/src/router.ts`. Verify in its integration test that ticks, a search, a switch of the view and a preselection call neither `push` nor `replace` of the history, that a reload in the step "Choice" keeps ticks, search and view, that a new invitation starts empty while "Back" to the first one shows its tick, and that two ticks at the address of "Check" replace one entry and both hold. A reload in a test has to drop the choices in memory, as `forgetSentInMemory` does for sent invitations.
- [x] 2.3 Use the hook in `client/src/routes/_organizer/projects/$projectId/invite/index.tsx`, and update its doc comment. Verify in its integration test that ticks, a search and a preselection write nothing to the history, that a reload in the step "Choice" keeps the choice, that a changed choice from "Invite again" survives a reload, and that every existing test of the history after a send passes unchanged.
- [x] 2.4 Add the rule to the table in section 8, "User interface", of `docs/arc42/08-cross-cutting-concepts.md`, following the skill `arc42`. Verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Texts for an empty list

- [x] 3.1 Add the two messages to `server/locales/en.ftl` and `server/locales/de.ftl` and show them in `client/src/components/invite/ChoiceStep.tsx` in the order design.md gives. Verify in the integration test of the invite page of a gathering the five scenarios of the requirement "Empty list of the step "Choice"", with the German texts checked too.

## 4. Whole change

- [x] 4.1 Run `client/e2e/invitation.e2e.ts` and `client/e2e/project.e2e.ts` through `pnpm run e2e` as `CONTRIBUTING.md` describes and verify that both pass, because they tick, continue and send in a real browser.

## 5. Findings of the review

- [x] 5.1 Force a new history entry in the cleanup after a send to a project, as design.md describes. Verify with a test that sends twice with a return to the choice in between, for a send that ends on the page of the project and one that ends on another page, and with the same steps in a real browser.
- [x] 5.2 Start the rows of the view "Selected" anew when the history entry changes. Verify in the integration test of the invite page of a gathering that going back to an entry in the view "Selected" lists its ticks.
- [x] 5.3 Remove the older stored choice before each write. Verify with a test that a refused write brings back no older choice.
