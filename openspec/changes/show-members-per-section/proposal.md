# Proposal

## Why

The list of sections shows only names. An organizer cannot see how many members a section has or how many members have no section, and deleting a section does not say how many members lose it. The numbers and texts were decided for the sections but never built.

## What Changes

- Each row of the list of sections shows the number of its members, active or not, as "23 members", "One member" or "No member", in German "23 Mitglieder", "Ein Mitglied" or "Kein Mitglied". In a narrow container the number stands below the name.
- Below the list a line names the members without a section, such as "8 members have no section.", in German "8 Mitglieder haben kein Register.", with the link "Show these", in German "Diese anzeigen", to the member list filtered by "No section". The line is missing while every member has a section or no section exists.
- The section "Delete section" of the form of a section gets a standing text that names the members of the section and what happens to them.
- The success alert after a deletion says how many members now have no section.
- The list of sections and the form of a section scroll only vertically at 320 px and at 390 px with text at 200 %.
- The numbers come from the existing member list of the API. The server does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ensemble-sections`: "List of sections" shows the number per row, a new requirement adds the line about members without a section, "Narrow list of sections" covers 320 px and the number below the name, a new requirement covers the narrow form, "Alert after deleting a section" names the members, and "Members of a deleted section" gets the text below "Delete section" instead of keeping the texts as they are.

## Impact

- Client: `client/src/routes/_organizer/settings/sections/index.tsx`, `-components/DeleteSection.tsx`, `-components/SectionForm.tsx`, `$sectionId/index.tsx` and their integration test, plus a new end-to-end test of the reflow.
- Catalogs: `server/locales/en.ftl` and `server/locales/de.ftl`.
- No change to the server API, the generated client, the database or the documentation in `docs/`.
