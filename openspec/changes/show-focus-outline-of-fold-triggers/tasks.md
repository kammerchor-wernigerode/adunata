## 1. Classes per page width

- [x] 1.1 Change the test in `client/src/hooks/usePageWidth.test.ts` so that it asserts every variant of the `reading` entry of `edgeToEdgeClasses` is `@max-reading/page:` and every variant of the `listing` entry is `@max-columns/page:`, and verify that it fails when the two variants are swapped in `usePageWidth.ts` and passes again after the swap is undone
- [x] 1.2 Add `border-border` to both `foldTriggerSides` entries in `client/src/hooks/usePageWidth.ts`, so the side edges of the three triggers take the separator colour, and verify with `pnpm run test` in `client/`

## 2. Focus outline of the fold triggers

- [x] 2.1 Give the triggers of `YearBox.tsx`, `MoreGatherings.tsx` and `PastGatherings.tsx` the outline offset `-4px` while they have keyboard focus and the corner radius of their card on the corners they share with it, as design.md describes, and verify in a browser at 390 px and 1280 px that Tab onto the year of past gatherings shows the whole outline
- [x] 2.2 Extend `checkTriggerSpanningCard` in `client/e2e/foldTrigger.ts` to run at 1280 px, 600 px and 390 px, to assert outside forced colours that the four lines have the colour of the card's top edge, and to reach the trigger with the keyboard and assert the scenario "Focus on a trigger that forms the head of a card" in light and dark, and verify that the three existing callers in `gathering-list.e2e.ts` and `project.e2e.ts` pass
- [x] 2.3 Add a test to the organizer part of `client/e2e/project.e2e.ts` that opens the page of a project with five upcoming gatherings and runs `checkTriggerSpanningCard` on "More upcoming gatherings (2)", and verify that it passes

## 3. Other tests of the layout

- [x] 3.1 Let `barBeside` in `client/e2e/line-up.e2e.ts` return the distance of the left and of the right edge in px, assert each at most 1 px, and run the test of the bar at 390 px, 600 px and 1280 px on the line-up of a project and the form of a section, and verify that it passes
- [x] 3.2 Replace the comparison with the ratio `1.4/2.4` in the test "side column of the overview summary takes at most 40 % of the grid" with a left column of at least 21rem at 704 px and at least 23rem at 768 px, and verify that it passes
- [x] 3.3 Remove the assertions `screen.getByRole('region', { name: 'Staffing' }).contains(trigger)` and `screen.queryByRole('region', { name: /sections/ })` from the folded staffing test in `client/src/routes/_organizer/gatherings/$gatheringId/overview.integration.test.tsx`, and verify that the test still passes

## 4. Integration

- [ ] 4.1 Run `factory/checks.sh` and the browser tests of `client/e2e/` and verify that both pass
