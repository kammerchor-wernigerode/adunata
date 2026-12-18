# Proposal

## Why

The controls of a list stand on the page colour, but the trigger "More filters", in German "Weitere Filter", falls back to the surface colour while it is disabled. At 390 px that shows for up to 10 seconds while the withdraw period of "Delete gathering", in German "Treffen löschen", runs. Two scenarios of `user-interface` no longer match the pages, one contrast pair has no test, and five places write the page colour of a chip in their own way.

## What Changes

- The trigger "More filters" keeps the page colour while it is disabled, on the overview of a gathering and on the member list.
- The scenario "Main action" allows a button that acts on a list to stand on the page colour instead of the surface colour.
- The scenario "Same controls inside a form" names the page "Edit line-up" of a project at `/projects/:id/line-up`, which its test opens, instead of a page of a gathering.
- A new scenario covers the disabled trigger on the overview of a gathering during the withdraw period of a deletion.
- The contrast test checks the soft text colour on the page colour with a minimum of 4.5:1 in both colour schemes.
- The helper `expectFill` of the end-to-end tests waits for the first control before it counts.
- One shared constant holds the page colour of a chip, and the wrapping of a chip is separate from its colour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: the requirement "Primary colour" lets a button that acts on a list stand on the page colour. The requirement "Controls of a list on the page colour" keeps a disabled control on the page colour, names the right page in "Same controls inside a form" and gains a scenario for the disabled trigger.

## Impact

- Client components `OverviewFilters.tsx`, `SectionFilters.tsx`, `GatheringOrder.tsx`, `members/index.tsx` and `client/src/components/ui/radio-group-chip.tsx`.
- End-to-end tests `client/e2e/fill.ts`, `client/e2e/contrast.e2e.ts` and `client/e2e/withdraw.e2e.ts`.
- No server, API, data or configuration changes.
