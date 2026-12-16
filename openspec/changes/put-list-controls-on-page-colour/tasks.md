# Tasks

## 1. Member list

- [x] 1.1 In `client/src/routes/_organizer/members/index.tsx` fill the search field and the chips "All", "Active" and "Inactive" with the page colour at their place of use, as design.md describes. Verify with the end-to-end test of 4.1.
- [x] 1.2 In `client/src/routes/_organizer/members/-components/SectionFilters.tsx` fill the trigger "More filters", also while expanded, and the section chips with the page colour. Verify with the end-to-end test of 4.1.

## 2. Overview of a gathering

- [x] 2.1 In `client/src/routes/_organizer/gatherings/$gatheringId/-components/Overview.tsx` fill the search field and the selects "Sort by" and "Group by" with the page colour. Verify with the end-to-end test of 4.2.
- [x] 2.2 In `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewFilters.tsx` fill the status chips, the trigger "More filters", also while expanded, and the chips of sections, beds and cars with the page colour. Verify with the end-to-end test of 4.2.

## 3. List of gatherings

- [x] 3.1 In `client/src/routes/_organizer/gatherings/-components/GatheringOrder.tsx` fill the order chips with the page colour. Verify with the end-to-end test of 4.3.

## 4. Tests

- [x] 4.1 Add an end-to-end test to `client/e2e/member-list.e2e.ts` for the scenarios "Controls of the member list" and "Edge and forced colours stay": compare the computed `background-color` of each control with that of `document.body` in light and dark at 390 px with "More filters" expanded, check that a chosen chip has the colour of `--selected`, and check the edge widths under forced colours. `pnpm exec playwright test e2e/member-list.e2e.ts` in `client/` passes.
- [x] 4.2 Add an end-to-end test for the scenario "Controls of the overview of a gathering" next to the existing tests of the overview, in light and dark at 390 px with "More filters" expanded. It passes.
- [x] 4.3 Add an end-to-end test to `client/e2e/gathering-list.e2e.ts` for the scenario "Order of the list of gatherings". It passes.
- [x] 4.4 Add an end-to-end test for the scenario "Same controls inside a form" on a page "Edit line-up", next to the existing tests in `client/e2e/line-up.e2e.ts`. It checks that the search field and a chip that is not chosen have the computed background colour of a card. It passes.
- [x] 4.5 Check that `client/src/components/ui/input.tsx`, `radio-group-chip.tsx`, `native-select.tsx`, `toggle-group.tsx` and `button.tsx` are unchanged: `git diff origin/main -- client/src/components/ui` prints nothing.
