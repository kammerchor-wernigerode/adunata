## 1. Fold trigger classes

- [ ] 1.1 Export `foldTriggerClasses` with `heading` and `trigger` from `client/src/hooks/usePageWidth.ts`, next to `edgeToEdgeClasses`, as design.md states, without a doc comment. Verify: `grep -n foldTriggerClasses client/src/hooks/usePageWidth.ts` shows the export with `aria-expanded:rounded-b-none` in `trigger`.
- [ ] 1.2 Use `foldTriggerClasses` in `YearBox.tsx`, `MoreGatherings.tsx` and `PastGatherings.tsx` and remove their own `rounded-[inherit]` and `focus-visible:-outline-offset-4`. Verify: `grep -rn "rounded-\[inherit\]\|outline-offset-4" client/src/routes` prints nothing.

## 2. Check of a trigger that forms the head of its card

- [ ] 2.1 In `client/e2e/foldTrigger.ts`, assert the line count per side as `{ left: 1, right: 1, top: 1, bottom: 1 }`. Verify: the object form appears in the file and the e2e tests of `gathering-list.e2e.ts` and `project.e2e.ts` pass.
- [ ] 2.2 Compare all four corner radii of a folded trigger with its card, and the top two of an open trigger with its card while its bottom two are `0px`. Verify: the e2e tests pass, and they fail with a message naming a bottom corner when `aria-expanded:rounded-b-none` is removed from `foldTriggerClasses.trigger`.
- [ ] 2.3 Replace the boolean `inside` with a check of each edge of the outer outline rectangle against the card and against the padding box of every ancestor whose `overflow-x` or `overflow-y` is not `visible`, as design.md states, with a message naming the edge and the element. Verify: the e2e tests pass, and they fail with a message naming the top edge and the card when a temporary `-mt-1` is added to `foldTriggerClasses.trigger`.

## 3. Layout tests of `line-up.e2e.ts`

- [ ] 3.1 Rename the test of the bar to `bar at the bottom of a section lines up with its section at 390 px, 600 px and 1280 px` and let `barBeside` resolve the last `[data-slot=section]` of the form before `closest('[data-slot=section]')`. Verify: `grep -n "closest('section')" client/e2e/line-up.e2e.ts` shows no match inside `barBeside` and the test passes.
- [ ] 3.2 Rename the test of the side column to `overview summary splits its grid into a side column of 12rem to 40 % and a left column of at least its minimum width`, let `summaryColumns` return the computed `column-gap`, and assert at 704 px, 768 px and 1280 px that left column, gap and side column add up to the grid within 1 px and that the side column is at least 12rem. Verify: the test passes.

## 4. Test of `usePageWidth`

- [ ] 4.1 Rewrite `client/src/hooks/usePageWidth.test.ts` to run over every page width and every key of `edgeToEdgeClasses`, with the widths from `Object.keys(edgeToEdgeClasses)`, the expected variant from a `Record<PageWidth, string>` and every whitespace-separated class that starts with `@`, as design.md states. Verify: `pnpm test` in `client/` passes, and it fails when one `@max-columns/page:` in `edgeToEdgeClasses.listing` is changed to `@columns/page:`.
