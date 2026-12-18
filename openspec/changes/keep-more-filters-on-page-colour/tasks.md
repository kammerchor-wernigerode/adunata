# Tasks

## 1. Test helpers

- [ ] 1.1 In `client/e2e/fill.ts`, let `expectFill` wait until `controls.first()` is visible before it counts, and verify that the end-to-end tests that use it in `member-list.e2e.ts`, `gathering-list.e2e.ts` and `line-up.e2e.ts` still pass.
- [ ] 1.2 In `client/e2e/contrast.e2e.ts`, add `{ foreground: '--muted-foreground', background: '--background', minimum: 4.5 }` to `pairs`, and verify the test passes in light and in dark mode.

## 2. Disabled trigger "More filters"

- [ ] 2.1 Add `disabled:bg-background` to the trigger "More filters" in `OverviewFilters.tsx` and in `SectionFilters.tsx`, and verify with the test of 2.2 and 2.3.
- [ ] 2.2 In `client/e2e/withdraw.e2e.ts`, add a test that opens the page of a gathering at 390 px, clicks "Delete gathering", clicks "Pause the time", asserts that "More filters" is disabled and uses `expectFill` with `pageColour` from `fill.ts` to check its background in light and in dark, as the scenario "Disabled trigger during a deletion" says. Verify it fails without 2.1 and passes with it.
- [ ] 2.3 In `SectionFilters.integration.test.tsx`, assert that the trigger "More filters" carries the class `disabled:bg-background`, and verify the test passes.

## 3. One constant for the page colour of a chip

- [ ] 3.1 Export `chipOnPage` with the value `bg-background` from `client/src/components/ui/radio-group-chip.tsx`, remove the local constant of `OverviewFilters.tsx` and import the shared one there. Verify with `grep -rn "chipOnPage" client/src` that only the shared definition exists.
- [ ] 3.2 Use `chipOnPage` for the chips in `members/index.tsx` and `GatheringOrder.tsx`, and in `SectionFilters.tsx` reduce `wrappingChip` to `max-w-full text-left wrap-anywhere` and combine it with `chipOnPage` through `cn`. Verify that no chip in `client/src/routes` sets `bg-background` as a literal and that the fill tests of the member list, the list of gatherings and the overview still pass.

## 4. Spec text

- [ ] 4.1 Verify that the delta of `user-interface` in this change covers the scenarios "Main action", "Disabled trigger during a deletion" and "Same controls inside a form", and that `openspec validate keep-more-filters-on-page-colour` passes. The main spec changes only when the change is archived.
