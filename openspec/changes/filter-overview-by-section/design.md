## Context

The overview of a gathering is served by `GET` on the overview route in `server/src/responses.rs`, which returns `Overview { rows, totals }`. `OverviewRow` carries no section. `members.section_id` exists since migration 0009 and the module `sections` owns the table `sections` with its `position`. The client filters rows in `rows.ts` with `Criteria { term, status, beds, cars }` and draws the chips in `OverviewFilters.tsx`. The test `personal_link_holds_no_section` guards that members never see a section.

Issue #162 describes a larger feature. Intake cut it to this slice: section data, section filters, the section in each row. The block "Besetzung", the select "Gruppieren nach", the CSV column and the sentence in the empty list of sections are out of scope.

## Goals / Non-Goals

**Goals:**
- Organizers see and filter by the section of each invited member on the overview.
- Members never receive a section.

**Non-Goals:**
- The block "Besetzung", grouping by section, sorting by section, the CSV column and the sentence in the settings.
- Target sizes, divisions of a section, projects.

## Decisions

- **The overview carries the sections itself.** `OverviewRow` gains `section_id: Option<i64>` and `Overview` gains `sections: Vec<Section>` in the order of `position`, using the public type `sections::Section`. The client then needs no second request and the chips follow the order of the sections. Alternative: fetch the sections route separately, rejected because the chips and the rows would load from two sources that can disagree. Not architecturally significant, because an operator notices nothing and the API stays for organizers only.
- **The row carries the id, not the name.** The client resolves the name from `sections`, so a name lives in one place of the response. Not architecturally significant, for the same reason.
- **Counts per section count invited members**, that is every row of the overview, whatever its status, as the issue says "Alt 3" for invited members. The client computes them from the rows. Not architecturally significant.
- **Section chips extend `Criteria`** with `sections: SectionFilter[]`, where a filter is a section id or "none". They follow the pattern of `beds` and `cars` with `anyOf`, so chips add rows and groups narrow. Not architecturally significant.
- **A section with no invited member still gets a chip "Tenor 0".** The issue asks for one chip per section, and the block that follows later lists every section too. Not architecturally significant.
- **English texts** follow the catalog: "Sections" for "Register" and "No section" for "Ohne Register", as `sections-title` and `member-section-none` already use. Decision of the issue, kept.
- **Without any section** the overview hides the group and the column. Decision of the issue, kept.

No decision is architecturally significant, so the change drafts no decision record.

## Risks / Trade-offs

- [The section reaches a member by accident] → The section is added only to the organizer types. The existing test `personal_link_holds_no_section` stays and a test for the list of attendees joins it.
- [A wide column squeezes the presence bar at 1280 px with 200 % text] → The scenario with 13 sections at 390 px and 1280 px with 200 % text checks that the page scrolls only vertically.

## arc42

- `docs/arc42/05-building-block-view.md`: the row of `responses` names `sections` among its dependencies, because the overview now uses its type.
