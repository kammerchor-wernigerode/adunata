## Why

The overview of a gathering shows the section of each member and filters by it, but an organizer cannot read the list section by section, because it groups by status only. The CSV file names no section, so an organizer who plans from the file has to look each member up.

## What Changes

- The checkbox "Group by status", in German "Nach Status gruppieren", becomes the select "Group by", in German "Gruppieren nach", with the options "Status", "Section", in German "Register", and "Nothing", in German "Nichts". "Status" is chosen when the page opens.
- "Section" groups the rows under `h2` headings such as "Alto (3)" in the order of the sections, with "No section (1)", in German "Ohne Register (1)", last. A row grouped by section shows no section.
- While the ensemble has no section, the select offers only "Status" and "Nothing".
- The CSV file gets the column "Section", in German "Register", after the first name. It is always there and empty for a member without a section.

Left out: the block "Staffing", an option for the section in "Sort by" and divisions of a section into parts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: the view of the overview groups by status, section or nothing, a row grouped by section hides its section, and the CSV file has a column for the section.

## Impact

- Client: `Overview.tsx` and `OverviewList.tsx` under `client/src/routes/_organizer/gatherings/$gatheringId/-components/`, the integration test `overview.integration.test.tsx`.
- Server: `CSV_HEADINGS` and `csv` in `server/src/responses.rs`, the catalogs `server/locales/en.ftl` and `server/locales/de.ftl`.
- No change to the API, the database or the rights.
