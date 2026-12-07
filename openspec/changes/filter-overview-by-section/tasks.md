## 1. Server

- [x] 1.1 Add `section_id` to `OverviewRow` and `sections` in the order of `position` to `Overview` in `server/src/responses.rs`, and keep the CSV unchanged
- [x] 1.2 Test that the overview for organizers carries the section of each row and the sections in order
- [x] 1.3 Test that the list of attendees holds no section, next to `personal_link_holds_no_section`
- [x] 1.4 Regenerate the OpenAPI document and the client model

## 2. Client

- [x] 2.1 Extend `Criteria` and `matches` in `rows.ts` with section filters that follow `beds` and `cars`, with a unit test
- [x] 2.2 Add the group "Sections", in German "Register", to `OverviewFilters.tsx` with counted chips and "No section", inside "More filters" in a narrow container, and count its chips in "(N active)"
- [x] 2.3 Name the chosen sections in the count above the list and clear them on reset
- [x] 2.4 Show the section in each row, as a column between name and status in a wide container and on its own line in a narrow one, and hide it while no section exists
- [x] 2.5 Add the texts to `server/locales/en.ftl` and `server/locales/de.ftl`
- [x] 2.6 Cover the scenarios of the delta spec in `overview.integration.test.tsx`

## 3. Documentation

- [x] 3.1 Add `sections` to the dependencies of `responses` in `docs/arc42/05-building-block-view.md`
