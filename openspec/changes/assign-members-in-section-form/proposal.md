# Proposal

## Why

An organizer sets the section of one member at a time in the form of that member. An ensemble of about 100 members needs 100 forms to assign everyone. The form of a section has only the field "Name", although the work on sections decided a list of members there that assigns many members with one save.

## What Changes

- The form of a section, for a new section and an existing one, gets the list "Members", in German "Mitglieder", below the field "Name". It names every member, active or not, with a checkbox. Members of this section start ticked.
- The end of each row says what a save does for that member: "in {section}", "moves from {section}" or "loses the section".
- Above the list stand the shared search field, the choice "Show" with "All", "No section" and "Selected", and a status line that sums up what a save does. A row stays in place when its checkbox changes.
- "Save" and "Cancel" move into a bar that sticks to the lower edge of the screen, as on the page "Edit line-up".
- One save stores the name and every change of the list together or not at all. A member deleted meanwhile is skipped. The routes `POST /api/sections` and `PUT /api/sections/{id}` accept the ids of the members to add to the section and of those to take out of it. Bodies without these ids keep working.
- After a save the list of sections shows the saved counts at once. The success alert keeps its text.
- While the list holds unsaved changes, the warning of the deletion adds that these changes are lost.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ensemble-sections`: the form of a section gets the list "Members" with search, choice "Show", status line and a sticking bar. Saving a section stores the members of the list with the name. The notice of a deletion names unsaved changes of the list.

## Impact

- Server: `server/src/sections.rs` (body of add and change, one transaction for name and members), `server/src/members.rs` (a public function that sets the section of given members), `client/openapi.json` and the generated client in `client/src/api/generated/`.
- Client: `client/src/routes/_organizer/settings/sections/-components/SectionForm.tsx`, `DeleteSection.tsx`, `client/src/components/Section.tsx` for the band after a form of several cards, a new row component next to them, the loader of `client/src/routes/_organizer/settings/sections/new/index.tsx`, and new keys in `server/locales/en.ftl` and `server/locales/de.ftl`.
- Tests: `server/src/sections.rs`, `client/src/routes/_organizer/settings/sections/sections.integration.test.tsx`, `client/e2e/sections.e2e.ts`.
- Documentation: `docs/arc42/05-building-block-view.md` names the new dependency of `sections` on `members`.
- Archive: `close-projects-wave-gaps` modifies "Notice while a section is deleted" as well, and the delta here holds all of its text, so that change archives first.
- No migration, no new dependency.
