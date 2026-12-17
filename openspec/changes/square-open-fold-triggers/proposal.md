## Why

[Issue #377](https://github.com/kammerchor-wernigerode/adunata/issues/377) states the problem and the decisions this change keeps. An open fold trigger that forms the head of its card keeps the radius of the card on its bottom corners. At 1280 px its hover background and its focus outline curve into the straight top edge of the open content and leave a wedge of card colour at both bottom corners. The layout tests around these triggers pass on faults they should catch, so the wedge and similar faults went unnoticed.

## What Changes

- An open trigger that forms the head of its card has straight bottom corners. Its hover background and its focus outline end at the top edge of the open content. A folded trigger stays as it is.
- The classes that give such a trigger and its heading the corners of the card and the inner focus outline live once, next to `foldTriggerSides` in `client/src/hooks/usePageWidth.ts`. The year of past gatherings, "More upcoming gatherings ({count})", "Past and cancelled ({count})" and "Past ({count})" use them.
- The shared check of these triggers in `client/e2e/foldTrigger.ts` checks the bottom corners of an open trigger, compares each edge of the focus outline with the clip box of every ancestor that clips, and names the side of a wrong line count.
- The layout tests in `client/e2e/line-up.e2e.ts` check that the columns of the overview summary fill its grid and that the side column does not collapse, name what they check in their titles, and find the card of a form before any `<section>` around the bar.
- The test of `client/src/hooks/usePageWidth.ts` covers every page width and every container variant of its classes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: the requirements "Trigger that forms the head of a card" and "Focus indicator" state the straight bottom corners of an open trigger and that no ancestor clips the focus outline.

## Impact

- Client components `YearBox.tsx`, `MoreGatherings.tsx` and `PastGatherings.tsx` and the module `client/src/hooks/usePageWidth.ts`.
- Tests `client/e2e/foldTrigger.ts`, `client/e2e/line-up.e2e.ts` and `client/src/hooks/usePageWidth.test.ts`.
- No server, API or dependency change.
