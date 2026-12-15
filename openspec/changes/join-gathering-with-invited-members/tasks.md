## 1. Storage of old links

- [ ] 1.1 Add migration `server/migrations/0017_keep_old_links_to_gatherings.sql` that creates `project_link_old_links` as design decision 1 describes; verify that the server tests start against a migrated database.
- [ ] 1.2 In `server/src/project_links.rs`, let `resolve` find a hash in `project_link_old_links` only while `project_links.secret_hash` equals its `link_hash`, with the same filter as a link to a project, and let `ProjectLink` carry the gathering of an old link; add a function that makes a member asked by a join and stores an old link, treating an existing row as design decision 1 describes; leave `ask` and `testing::revoke` as they are. Verify with the tests of 4.4.

## 2. Join on the server

- [ ] 2.1 In `server/src/gatherings.rs`, add one function that computes the outcome of a join per newly ticked project (entering, asked split into declined and never answered, from the line-up, leaving names sorted by last name) with its confirmation, following design decision 3; unit-test the canonical confirmation for equal and different outcomes.
- [ ] 2.2 Add the route `POST /api/gatherings/{id}/join-check` with `JoinCheck` in the OpenAPI document, answering 401, 404 and 422 as "Checking a join" states; verify with integration tests for the outcome of "Join with responses", for members held by another line-up and for each refusal.
- [ ] 2.3 Add `joinConfirmation` to `GatheringInput` and `ErrorCode::Changed`; remove `ErrorCode::Invited` and the `invited` branch of `join_error`; refuse a join with invited members without a matching confirmation; verify with integration tests for a missing confirmation, a response changed after the check and a member invited after the form opened, each storing nothing.
- [ ] 2.4 Write the join in `change` with the lock path that `joinConfirmation` selects and in the order of design decision 4, including the lock of the invitations of the gathering before the outcome is computed, using `projects::join_line_up`, `project_links::store_decline`, `mail::drop_waiting` and `invitations::place_line_ups`; verify with the tests of 4.
- [ ] 2.5 Add `movedGathering` to `ProjectPage` in `server/src/responses.rs`, set while the gathering of the old link lies in the project; verify with an integration test for the old link, the link of a mail and a gathering that left the project.

## 3. Client

- [ ] 3.1 Regenerate the API client and remove `projects-invited-only` and `error-projects-invited` from `server/locales/en.ftl` and `de.ftl`, their uses in `GatheringForm.tsx` and `ProjectsField.tsx`; let `ProjectsField` list the projects for a gathering with invited members as for one without, and `ProjectsPreview` show no preview while a tick joins a project for it; verify with `projects-field.integration.test.tsx`.
- [ ] 3.2 Add every text of "Step "Check the change"", "Texts of the consequences", "Actions of the step "Check the change"" and "Arrival through the old link" to both catalogs, with Fluent plurals for the singular forms; verify with catalog tests that compare the English and German texts of the specs.
- [ ] 3.3 Add `JoinCheckStep.tsx` next to `GatheringForm.tsx` and open it from "Save" as design decision 7 describes, with the focus on the `h2`, blocks per project under `h3`, names as running text, the region with `role="alert"` and both buttons; hide the page title of the edit page while the step is open, and open the step also when a plain "Save" is refused with `changed`; verify with integration tests for 27 invited members, one invited member, nobody who becomes asked, nobody from the line-up, two projects, nothing that changes, invited meanwhile and "Back to the form" with the focus on "Save".
- [ ] 3.4 Save from the step with the confirmation, navigate as "Save" with `savedGathering`, and show `gathering-saved` on the overview of the gathering through `useArrivalNotice`; handle a failed save, `changed` and a deleted project as "Actions of the step "Check the change"" states; verify with integration tests for each.
- [ ] 3.5 Let `routes/invitation/index.tsx` follow a 404 to `/project#<secret>` when `GET /api/project` answers 200, and let `routes/project/index.tsx` show the notice in its live region as design decision 6 describes; verify with integration tests for the arrival with a kept decline and for an invalid link that stays invalid.
- [ ] 3.6 Add an end-to-end test next to the checks of sizes in `client/e2e/line-up.e2e.ts` (its helpers `fits` and `wholeInside`) that opens the step with a member and a project named with 100 characters and verifies it at 320 px and at 390 px with text at 200 %.

## 4. Server tests of the join

- [ ] 4.1 Integration test: members who accepted or accepted tentatively enter the line-up and stand at the other open gatherings of the project, not notified; members who declined or never answered become asked, lose the invitation and keep each decline with its comment; the active line-up comes to the gathering, not notified; the outbox holds no new mail.
- [ ] 4.2 Integration test: a member to whom a mail of a project named a gathering of the project stands there notified after the join.
- [ ] 4.3 Integration tests: a member already in the line-up and a member who stands there through another project stay with their responses; a member taken out stays as is; the server refuses the join of a cancelled and of an ended gathering with invited members.
- [ ] 4.4 Integration tests: the old link of a member who became asked opens the project, answers 404 on the routes of a gathering, and stops after a newer mail of the project (asked through the join, Yes through the old link, taken out of the line-up, invited again), after `testing::revoke` and after the project ended; an earlier link to the project keeps working beside it; a revoked link to the gathering stays invalid; a revoked link to the project stays revoked and gives no old link; the dead link of a former member of the line-up stays dead while the old link opens; extend `secrets_of_one_kind_fail_on_the_routes_of_the_other` so that the secret of a member who stays still fails on the routes of a project.
- [ ] 4.5 Integration tests: joining two projects in one step puts members who accepted into both line-ups and makes the others asked in both; the old link opens the project that begins earliest, and of two that begin on the same day the first by name.
- [ ] 4.6 Integration test: leaving the project afterwards keeps everyone at the gathering, keeps the line-up and does not bring the asked members back.
- [ ] 4.7 Integration test: a kept decline becomes No at the gathering once the member answers Yes to another gathering through the link to the project.

## 5. Documentation

- [ ] 5.1 Update `docs/arc42/05-building-block-view.md`, `06-runtime-view.md` and `08-cross-cutting-concepts.md` as the section Documentation of design.md lists; verify that every link in them resolves.
