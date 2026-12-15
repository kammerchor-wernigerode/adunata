## Why

The reviews of the last layout changes left four small gaps in the overview of a gathering and in shared components. The side column of the summary squeezes the left column between 704 px and 768 px. The name of the staffing region is not pinned by a test in every state. The fold triggers of a year and of the two project lists draw a second line next to the edge of their card. `ActionBar` and `Section` each keep their own breakpoint per page width, so the bar can leave its section when one of them moves.

## What Changes

- From the container width `columns` the side column of the summary of the overview takes at most 40 % of the grid and never more than `--container-overview-side`. The left column takes the rest. The share gets a name in the theme of `client/src/index.css`.
- The staffing region keeps the accessible name "Staffing", in German "Besetzung", in every state, and a test pins it while the block is folded in a narrow container. The text of the fold trigger keeps the number of sections.
- The fold triggers in `YearBox.tsx`, `MoreGatherings.tsx` and `PastGatherings.tsx` leave out their own edge on each side where their card already has one. They keep it on a side where the card has none, such as the sides of a card that runs from edge to edge. They stay outline buttons.
- The classes that depend on the breakpoint of a page width, below which a section runs from edge to edge, live in one map next to `usePageWidth`. `Section`, `ActionBar` and the three fold triggers take their classes from it. Each class stays a whole literal string.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: "Edges and corners" lets a fold trigger that spans its card share the edge of the card. New requirements cover the side column of the summary of the overview and the one breakpoint per page width that a section and its action bar share.
- `responses`: a new requirement fixes the accessible name of the staffing block in every state.

## Impact

- `client/src/index.css`: a named share for the side column.
- `client/src/hooks/usePageWidth.ts`: the map of breakpoint classes per page width.
- `client/src/components/Section.tsx` and `client/src/components/ActionBar.tsx`: classes from the map.
- `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewSummary.tsx`: the grid of the summary.
- `client/src/routes/_organizer/gatherings/-components/YearBox.tsx`, `client/src/routes/_organizer/projects/-components/MoreGatherings.tsx` and `client/src/routes/project/-components/PastGatherings.tsx`: the edges of the trigger.
- Tests: `overview.integration.test.tsx`, a unit test of the map, and the browser tests in `client/e2e/gathering-list.e2e.ts`, `client/e2e/project.e2e.ts` and one that measures the summary.
- No server, API or dependency changes.
