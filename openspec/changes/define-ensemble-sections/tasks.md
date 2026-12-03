# Tasks

## 1. Server

- [ ] 1.1 Add `server/migrations/0008_create_sections.sql` with the table, the unique index on `lower(name)` and the deferred unique position, verified by the server tests applying it.
- [ ] 1.2 Add the module `server/src/sections.rs` with the five routes behind `Organizer`, the validation of the name and the locked add, move and delete, and merge its router in `server/src/api.rs`. Verify with tests in the module for add, rename, taken name in any case, too long and empty name, move up and down, move past either end, delete keeping the order, 401 without a session and two concurrent moves leaving distinct positions.

## 2. Client

- [ ] 2.1 Add the entry "Einstellungen" to `client/src/components/OrganizerNavigation.tsx`, current on all pages under `/settings/sections`, and the German and English texts of the change to `server/locales/de.ftl` and `server/locales/en.ftl`. Verify with an integration test of the header.
- [ ] 2.2 Add the list at `client/src/routes/_organizer/settings/sections/index.tsx` with heading, hint, page action, rows, move buttons, status region, focus rule and the empty state. Verify with integration tests for the scenarios of "List of sections", "Moving a section in the list" and "List without sections".
- [ ] 2.3 Add the forms at `new/index.tsx` and `$sectionId/index.tsx` with a shared form component, the taken-name message with focus and the success alert on the list. Verify with integration tests for "Form of a section" and "Alert after saving a section".
- [ ] 2.4 Add the deletion with the withdraw period after the pattern of `DeleteMember.tsx`. Verify with integration tests for the scenarios of "Delete a section".

## 3. Documentation

- [ ] 3.1 Add the module `sections` to the diagram and the table of `docs/arc42/05-building-block-view.md` and the table `sections` to the data model of `docs/arc42/08-cross-cutting-concepts.md`. Verify the links resolve.
- [ ] 3.2 Add the term Section to `docs/arc42/12-glossary.md`.

## 4. Verification

- [ ] 4.1 Run `factory/checks.sh` and list in the pull request the checks that need real devices: screen readers, Windows in contrast mode and the largest text on a phone.
