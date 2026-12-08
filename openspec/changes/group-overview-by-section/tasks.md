## 1. Server

- [x] 1.1 Add `overview-csv-section` to `server/locales/en.ftl` ("Section") and `server/locales/de.ftl` ("Register"), and insert it into `CSV_HEADINGS` after the first name in `server/src/responses.rs`
- [x] 1.2 Fill the cell in `csv` with the name of the section of each row, empty without a section, through the same `push_record` as every other cell
- [x] 1.3 Extend the tests of the CSV file for a member with a section, one without, an ensemble without sections, both heading rows and a section name that starts with `=`

## 2. Client

- [x] 2.1 Add `overview-group-by`, `overview-group-status`, `overview-group-section` and `overview-group-none` to both catalogs and remove `overview-group`
- [x] 2.2 Replace the checkbox in `Overview.tsx` with a `NativeSelect` "Group by" next to "Sort by", offering "Section" only while sections exist and falling back to "Status" when they disappear
- [x] 2.3 Group by section in `OverviewList.tsx` under `h2` headings in the order of the sections, "No section" last, without the section in the rows
- [x] 2.4 Extend `overview.integration.test.tsx` with the scenarios of "View of the overview" and "Section of a row in the overview"

## 3. Documentation

- [x] 3.1 Check that no guide in `docs/` names the checkbox "Group by status" or the old columns of the CSV file, and update any that does
