## 1. Server

- [ ] 1.1 Add `server/migrations/0011_create_projects.sql` with the table `projects` and the index `projects_name_ignoring_case` as design.md describes; verify with `cargo test` in `server/`
- [ ] 1.2 Add `server/src/projects.rs` with the four routes behind `Organizer`, validation and the retry on a vanished conflict, and merge its router in `server/src/api.rs`; verify with the tests of 1.3
- [ ] 1.3 Add tests in `server/src/projects.rs` for an empty name, a name of 101 characters after trimming, a taken name in another case with `conflict`, a description of 2001 characters, a name of 100 characters with spaces around it, 401 without a session, 404 for an unknown id and that create, change and delete queue no mail; verify with `cargo test projects`
- [ ] 1.4 Regenerate the client API from the OpenAPI document as `CONTRIBUTING.md` describes; verify that `client/src/api/generated/` holds the project operations

## 2. Catalogs

- [ ] 2.1 Add the English and German texts of the spec `projects` and of "Create project" to `server/locales/en.ftl` and `server/locales/de.ftl`; verify with the localization tests that both catalogs hold the same keys

## 3. Client

- [ ] 3.1 Add `ProjectForm.tsx` and the routes `/projects/new` and `/projects/$projectId/edit` with every error, the lock while saving, the unexpected failure, the targets of "Cancel" and the redirect of an unknown project; verify with 3.5
- [ ] 3.2 Add `DeleteProject.tsx` after the pattern of `DeleteSection.tsx` with `useWithdrawPeriod`; verify with 3.5
- [ ] 3.3 Add the page `/projects/$projectId` with head, notice, description with "Full description" above 600 characters, the title of the tab, the redirect of an unknown project and `RouteError`; verify with 3.5
- [ ] 3.4 Add "Create project" and the notice after a deletion to `client/src/routes/_organizer/gatherings/index.tsx`, and mark "Gatherings" under `/projects` in `client/src/components/OrganizerNavigation.tsx`; verify with 3.5
- [ ] 3.5 Add `client/src/routes/_organizer/projects/projects.integration.test.tsx` for the form with every error, the deletion with withdrawal and with failure, the page without a description, with a description of 2000 characters and with a long name, both actions of the gathering list and the current entry of the header; verify with `pnpm test` in `client/`

## 4. Documentation

- [ ] 4.1 Update the entry "Project" in `docs/arc42/12-glossary.md`, the module `projects` in `docs/arc42/05-building-block-view.md` and the table `projects` in `docs/arc42/08-cross-cutting-concepts.md` as design.md describes; verify that every link resolves
