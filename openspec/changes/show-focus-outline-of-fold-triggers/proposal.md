## Why

A keyboard user sees no focus on the fold triggers that form the head of a card, because the outline lies 2 px outside the trigger and the card cuts it off. In a narrow container the frame of such a trigger also has two colours, and several tests of the last layout change cannot fail or check numbers the code no longer has.

## What Changes

- The four fold triggers that form the head of a card, a year of past gatherings or past projects, "More upcoming gatherings ({count})", "Past and cancelled ({count})" and "Past ({count})", draw their focus outline inside themselves, so the card shows all of it.
- In a narrow container the side edges of these triggers take the colour of the card's edge, so the frame has one colour on all four sides.
- The browser check of these triggers also runs at 600 px, compares the colours of the four lines and checks the focus outline. A new check covers "More upcoming gatherings ({count})" with five upcoming gatherings.
- The check of the action bar also runs at 600 px, and its helper reports the distance of each edge in px.
- The unit test of the classes per page width asserts the breakpoint that belongs to each page width.
- The test of the side column of the overview summary checks a left column of at least 21rem at 704 px and 23rem at 768 px instead of the former ratio.
- Two assertions on the folded staffing that are true by construction go.
- The requirement "Action bar follows its section" names `Section`, `ActionBar` and the three fold triggers that form the head of a card as the blocks that take the breakpoint from one place.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: "Focus indicator" covers a control that spans its card. "Edges and corners" and "Trigger that forms the head of a card" give the side edges of such a trigger the separator colour. "Side column of the overview summary" states the width of the left column in rem. "Action bar follows its section" names the blocks it holds for and adds a width between the two breakpoints.

## Impact

- `client/src/hooks/usePageWidth.ts` and its unit test, and the three components with a fold trigger that forms the head of a card: `client/src/routes/_organizer/gatherings/-components/YearBox.tsx`, `client/src/routes/_organizer/projects/-components/MoreGatherings.tsx` and `client/src/routes/project/-components/PastGatherings.tsx`.
- The browser tests `client/e2e/foldTrigger.ts`, `client/e2e/line-up.e2e.ts` and `client/e2e/project.e2e.ts`, and `client/src/routes/_organizer/gatherings/$gatheringId/overview.integration.test.tsx`.
- No change of the server, the API, the texts or the focus outline of other controls.
