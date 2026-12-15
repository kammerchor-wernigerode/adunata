# Tasks

## 1. One home for the breakpoints

- [ ] 1.1 Add to `client/src/hooks/usePageWidth.ts` one exported map per `PageWidth` with the whole literal class strings of today's `edgeToEdge` and `padding` of `Section.tsx`, `edgeToEdge` of `ActionBar.tsx` and the side edges of a fold trigger that spans its card, as design decision 7 describes.
- [ ] 1.2 Let `Section.tsx` and `ActionBar.tsx` take their classes from the map and delete their own maps. Verify that the rendered classes of both stay the same for `reading` and `listing`.
- [ ] 1.3 Add a unit test in `client/src/hooks/` that fails when the classes of one page width in the map use two different container variants.
- [ ] 1.4 Add a browser test that checks the scenario "Bar on a phone and on a desktop" of "Action bar follows its section" on the line-up of a project and on the form of a section.

## 2. Side column of the summary

- [ ] 2.1 Add `--overview-side-share: 40%` to the `@theme` block of `client/src/index.css` and make sure it reaches the built CSS.
- [ ] 2.2 Change the grid of `OverviewSummary.tsx` to a left column of `minmax(0,1fr)` and a side column of `min(var(--overview-side-share), var(--container-overview-side))` from the container width `columns`.
- [ ] 2.3 Add a browser test in `client/e2e/` that opens the overview at 704 px, 768 px and 1280 px and checks the scenarios "Between phone and desktop" and "Desktop" of "Side column of the overview summary".

## 3. Name of the staffing region

- [ ] 3.1 In the test "folds with more than 6 sections in a narrow container and names their number" of `overview.integration.test.tsx`, assert that the region with the exact name "Staffing" exists while the trigger still reads "Staffing13 sections". Change `Staffing.tsx` only if the assertion fails.

## 4. Fold triggers that span their card

- [ ] 4.1 Change the trigger in `YearBox.tsx`, `MoreGatherings.tsx` and `PastGatherings.tsx` so that it draws no top or bottom edge and its side edges only through the class string of task 1.1. Keep `variant="outline"` and `border-t` of `CollapsibleContent`.
- [ ] 4.2 Replace the test "year of past gatherings has the edge of a control, also in forced colours" in `client/e2e/gathering-list.e2e.ts` with a check of the three scenarios of a trigger that spans its card, at 1280 px and 390 px, light and dark, folded and open, and in forced colours. Keep its assertions of weight `650` and of the heading family of the year. Add the same check for "Past and cancelled ({count})" and "Past ({count})" in `client/e2e/project.e2e.ts`.
