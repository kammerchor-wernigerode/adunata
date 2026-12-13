## 1. Filter group and disclosure

- [x] 1.1 Build `client/src/routes/_organizer/members/-components/SectionFilters.tsx` after the pattern of `OverviewFilters.tsx`, with the disclosure "More filters" opening from 48rem with `useWidthInRem`, the group "Sections" with `ToggleGroup` and the reused catalog entries, and nothing of group and disclosure without a section, and place it below the radio group "Show" in `index.tsx`
- [x] 1.2 Verify with integration tests in `members.integration.test.tsx`, faking the container width as `overview.integration.test.tsx` does, the scenarios "Chips of the sections", "Every member has a section", "Inactive members count", "Search and Show leave the numbers", "Ensemble without sections", "Narrow page", "Nothing chosen in a narrow page" and "Wide page"

## 2. Filter by section and address

- [x] 2.1 Add `validateSearch` with the optional parameter `sections` to the route in `index.tsx` as design decision 2 describes, and verify with integration tests for "Link to members without a section", "Link to one section", "Link to two chips" and "Unknown section"
- [x] 2.2 Filter the member list by the chosen chips together with "Show" and the search, keep only values that name a chip on the page and return to page 1 on a change, and verify with integration tests for "Two sections", "No section", "Section and status", "No chip on", "Section chip returns to page 1", "Address change returns to page 1" and "Address with the same chips keeps the page"
- [x] 2.3 Write a chip change into the address with `replace` and the current history state, and verify with integration tests that the address reads `/members` without a chosen chip, that the chips survive opening the address the page wrote ("Reload keeps the chips"), that Back after a chip leaves the member list and that the alert after deleting a member stays after a chip change
- [x] 2.4 Count a chosen chip as a filter for the empty text and the reset button, and clear the chips on reset, and verify with integration tests for "Empty after a section filter" and "Reset clears the sections"
- [x] 2.5 Verify with an integration test that turning on a chip updates the status region of the member count at once, as "Announce a section chip" describes, and that `pnpm test` passes in `client/`

## 3. Reflow

- [x] 3.1 Add an end-to-end test in `client/e2e/` that serves an organizer's session, 13 sections with long names and their members through route mocks, and opens the member list at 320 px and at 390 px with the text at 200 % with "More filters" open. Verify with the `scrollWidth` check of `gathering-list.e2e.ts` that the page scrolls only vertically and that each chip lies inside the page and shows its whole label. In a wide window where the chips wrap, verify that the label "Sections" shares the top line with the first chip, as "Chips wrap" describes
