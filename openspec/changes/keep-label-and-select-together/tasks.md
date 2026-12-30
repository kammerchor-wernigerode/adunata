# Tasks

## 1. Arrangement of the controls

- [x] 1.1 Arrange "Sort by" and "Group by" in `OverviewContent.tsx` as two pairs, as design.md describes. Verify with an end-to-end test in `client/e2e/overview.e2e.ts` that compares the boxes of labels and selects at 320 px, 390 px and 1280 px with text at 100 % in English and German, at 320 px and 390 px with text at 200 % in German, and at widths from 320 px to 560 px with text at 200 % in both languages against the room that each pair needs. At 320 px with text at 250 % and 300 % in German no label reaches beyond the page, and the pairs stand 1rem apart. It also finds both selects by their exact accessible names. The test fails on an assertion without the change
- [x] 1.2 Verify the same arrangement with the native selects of a device with a coarse pointer at 390 px, in the same test or in `client/e2e/touch.e2e.ts`, also after the choice of "Arrival" and "Nothing"
- [x] 1.3 Arrange the four bars in `OverviewSkeleton.tsx` in the same two pairs. The bars of the labels differ in width, so give both the same room below `reading`. Verify with an end-to-end test that compares the boxes of the bars at 390 px and at 1280 px and the places of the bars with those of the selects at 390 px in English and German, with text at 100 % and 200 % and with both kinds of select
