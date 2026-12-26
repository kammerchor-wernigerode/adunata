# Proposal

## Why

A section may have a name of 100 characters. When such a name has no spaces, the overview of a gathering becomes wider than the screen, so an organizer on a phone has to move the whole page sideways to read it. The requirements even ask for this, because they forbid any break inside a word of a section name in the staffing block.

## What Changes

- The name of a section in the staffing block wraps inside its button and is shown whole, in the narrow and in the wide layout. A word breaks only when it is wider than the room for the name.
- The button grows with the lines of the name, so that they cover no neighbouring row.
- The chip of a section in the filters wraps its label and is shown whole. A chip with several lines has less round corners, so that no letter crosses its edge, and its check mark keeps its size. The chips of the member list change in the same way.
- The count above the list and the heading of a group of rows wrap a long section name too. Both widen the page in the same way, once the filter of the section is on or the rows are grouped by section.
- An end-to-end test covers these places at 320 px, at 390 px with text at 200 % and at 1280 px.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: "Layout of the staffing block" allows a break inside a word that is wider than the room for the name. A new requirement says that a long section name wraps everywhere on the overview and that the page scrolls only vertically.
- `user-interface`: "Corner radius of controls and cards" and "Chips" say how a chip with a label of several lines looks.

## Impact

- Client only: `Staffing.tsx`, `OverviewFilters.tsx`, `Overview.tsx` and `OverviewList.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/`, the check mark in `client/src/components/ui/toggle-group.tsx`, the shared chip classes in `client/src/components/ui/radio-group-chip.tsx` and their use in `client/src/routes/_organizer/members/-components/SectionFilters.tsx`.
- Tests: a new file `client/e2e/overview.e2e.ts` and one more check in `client/e2e/invitation.e2e.ts`.
- Tooling: `dev/comments-baseline.json` allows one comment line less in `SectionFilters.tsx`, because the moved constant leaves its comment behind.
- No change to the API, the database, the texts or the dependencies.
