## 1. Server

- [x] 1.1 Add `server/migrations/0011_create_projects.sql` with the table `projects` and the index `projects_name_ignoring_case` as design.md describes; verify with `cargo test` in `server/`
- [x] 1.2 Add `server/src/projects.rs` with the routes to read, create, change and delete a project behind `Organizer`, validation and the retry on a vanished conflict, and merge its router in `server/src/api.rs`; verify with the tests of 1.3
- [x] 1.3 Add tests in `server/src/projects.rs` for an empty name, a name of 101 characters after trimming, a taken name in another case with `conflict`, a description of 2001 characters, a name of 100 characters with spaces around it, 401 without a session, 404 for an unknown id and that create, change and delete queue no mail; verify with `cargo test projects`
- [x] 1.4 Regenerate the client API from the OpenAPI document as `CONTRIBUTING.md` describes; verify that `client/src/api/generated/` holds the project operations
- [x] 1.5 Add `server/migrations/0012_join_gatherings_to_projects.sql` with the table `gathering_projects` as design.md describes; verify with `cargo test` in `server/`
- [x] 1.6 Add `projectIds` and `invited` to `Gathering` and `projectIds` to `GatheringInput` in `server/src/gatherings.rs`, write the memberships on create and change with the rules of joining, and add the codes `invited` and `deleted` to `server/src/validation.rs`; verify with the tests of 1.8
- [x] 1.7 Add span, number of gatherings and `past` to `Project`, the routes `GET /api/projects` and `GET /api/projects/{id}/gatherings`, and the pure function that orders projects in `server/src/projects.rs`; verify with the tests of 1.8
- [x] 1.8 Add tests for a join of a gathering with invitations, of a cancelled and of an ended gathering, for leaving with invitations, for a deleted project, for a gathering in two projects, that deleting a project keeps its gatherings with invitations and responses and queues no mail, and for span, past and current and the order of current projects with a cancelled gathering at either end and a project without gatherings; verify with `cargo test gatherings projects`
- [x] 1.9 Regenerate `client/openapi.json` and the client API; verify with `pnpm run check:generated` in `client/` and the test `api::integration::the_client_holds_the_current_document`

## 2. Catalogs

- [x] 2.1 Add the English and German texts of the spec `projects` and of "Create project" to `server/locales/en.ftl` and `server/locales/de.ftl`; verify with the localization tests that both catalogs hold the same keys
- [x] 2.2 Add the texts of the sentence of consequence, the section "Gatherings" of the page, "also in", the field "Projects" and its refusals to both catalogs; verify with the localization tests

## 3. Client

- [x] 3.1 Add `ProjectForm.tsx` and the routes `/projects/new` and `/projects/$projectId/edit` with every error, the lock while saving, the unexpected failure, the targets of "Cancel" and the redirect of an unknown project; verify with 3.5
- [x] 3.2 Add `DeleteProject.tsx` after the pattern of `DeleteSection.tsx` with `useWithdrawPeriod`; verify with 3.5
- [x] 3.3 Add the page `/projects/$projectId` with head, notice, description with "Full description" above 600 characters, the title of the tab, the redirect of an unknown project and `RouteError`; verify with 3.5
- [x] 3.4 Add "Create project" and the notice after a deletion to `client/src/routes/_organizer/gatherings/index.tsx`, and mark "Gatherings" under `/projects` in `client/src/components/OrganizerNavigation.tsx`; verify with 3.5
- [x] 3.5 Add `client/src/routes/_organizer/projects/projects.integration.test.tsx` for the form with every error, the deletion with withdrawal and with failure, the page without a description, with a description of 2000 characters and with a long name, both actions of the gathering list and the current entry of the header; verify with `pnpm run test:integration` in `client/`
- [x] 3.6 Show span and number of gatherings in the head of the page of a project, and add the section "Gatherings" with "Upcoming", "More upcoming gatherings", "Past and cancelled", "also in", the empty text, "Create gathering" and `LoadFailed`; verify with 3.10
- [x] 3.7 Add the sentence of consequence to `DeleteProject.tsx`; verify with 3.10
- [x] 3.8 Add `ProjectsField.tsx` to the form of a gathering with the search parameter `project` of `/gatherings/new`, the ticks kept by "Save & add another", the return to the page of a project, the gathering with invited members and both refusals; verify with 3.10
- [x] 3.9 Add `useArrivalNotice` and use it for the notices of the gathering list and the page of a project, key the form of a project by its id, reset the description when it changes, open the gathering list when a save answers 404, and trim the description by `White_Space` before counting it; verify with 3.10
- [x] 3.10 Extend `projects.integration.test.tsx` and the tests of the gathering form for the page with 0, 1, 4, 5, 8 and 20 gatherings, a gathering in two projects, a failed load of the gatherings, the notice after creating a gathering, the sentence of consequence, the field "Projects" with 0, 1, 5 and 12 projects, a gathering with invited members, a deleted project, the return to the page of a project and Back after a notice; verify with `pnpm run test:integration` in `client/`
- [x] 3.11 List only its projects in the form of a cancelled gathering, refuse a join with `cancelled` at the field, keep a ticked past project from the search parameter `project` and drop one the loaded list lacks; verify with 3.10
- [x] 3.12 Move `GatheringList.tsx`, `DateBlock.tsx` and `GatheringResponses.tsx` to `client/src/components/` and `blockText.ts` to `client/src/lib/`, since the gathering list and the page of a project share them; verify with `pnpm run build` and `pnpm run test` in `client/`

## 4. Documentation

- [x] 4.1 Update the entry "Project" in `docs/arc42/12-glossary.md`, the module `projects` in `docs/arc42/05-building-block-view.md` and the table `projects` in `docs/arc42/08-cross-cutting-concepts.md`; verify that every link resolves
- [x] 4.2 Complete the entry "Project" in `docs/arc42/12-glossary.md`, add the dependency of `projects` on `gatherings` to `docs/arc42/05-building-block-view.md` and the table `gathering_projects` with the reads across modules to `docs/arc42/08-cross-cutting-concepts.md` as design.md describes; verify that every link resolves
