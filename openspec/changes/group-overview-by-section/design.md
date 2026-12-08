## Context

`OverviewList.tsx` groups the shown rows by status when the boolean `grouped` from `Overview.tsx` is true, and `RowList` renders the section of each row while `sections` is not empty. The overview data already carries `sectionId` per row and the sections in their order (`server/src/responses.rs`). The CSV file is built by `csv` in `server/src/responses.rs` from the fixed list `CSV_HEADINGS` and `build_overview`, which already loads the sections.

## Goals / Non-Goals

**Goals:**
- Group the overview by status, by section or not at all.
- Name the section of each member in the CSV file.

**Non-Goals:**
- The block "Staffing", in German "Besetzung".
- An option for the section in "Sort by", in German "Sortieren nach".
- Divisions of a section into parts.

## Decisions

- **Select "Group by" with "Status", "Section" and "Nothing".** Taken from the issue. "Status" is chosen when the page opens. The select is a `NativeSelect` like "Sort by" next to it, so both controls look and behave alike.
- **Order and headings of the section groups.** Taken from the issue. Groups follow the order of the sections, "No section" comes last. A heading counts the rows shown under it, as the status headings do, so it equals the chip of the section while no other filter or search narrows the list. A section without a shown row gets no heading.
- **A row grouped by section shows no section.** Taken from the issue. `RowList` gets the sections only when the grouping is not by section, so the existing rule for an ensemble without sections hides the column and the line.
- **Without a section the select offers only "Status" and "Nothing".** Taken from the issue. When the last section disappears after a refetch while "Section" is chosen, the select falls back to "Status", because a value without an option would leave the select empty.
- **Texts.** The English texts follow the German ones of the issue. The select reuses `overview-filter-no-section` for the heading of members without a section, and the option "Section" reuses the text of `member-section`. New keys: `overview-group-by`, `overview-group-status`, `overview-group-section`, `overview-group-none` and `overview-csv-section`. The key `overview-group` goes away.
- **CSV column "Section", in German "Register", after the first name, always present.** The issue places it after the first name. The file keeps the column while the ensemble has no section, because its set of columns stays fixed, as it does for beds and seats that nobody stated. The cell runs through the same quoting and injection guard as every other cell, because organizers type the names of sections.
- **Rows of the file keep their order.** Grouping is a view of the page and does not change the file.

None of these decisions is architecturally significant, because an operator or a running instance notices none of them beyond a changed page and an extra column in a download.

## arc42

No section changes. The building blocks and the cross-cutting concepts stay as they are, and `docs/arc42/` lists no columns of the CSV file.

## Risks / Trade-offs

- [A spreadsheet or script that reads the CSV file by column position breaks] → The heading row names each column, and the change states the new order in the spec.
