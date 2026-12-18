# Proposal

## Why

A wide container paints its narrow layout for one frame and then switches, because the shared measurement of a container's width reports 0 until its observer fires after the first paint. On the member list and on the overview of a gathering the closed disclosure "More filters", in German "Weitere Filter", shows first and the chips replace it a frame later, so the content below jumps. The same measurement also misses a change of the root font size that keeps the width in pixels.

## What Changes

- The measurement of a container's width in rem takes its first value before the first paint. Its observer takes over afterwards.
- The measurement takes a new value when the root font size changes, without a resize of the container.
- Every layout that follows this measurement paints its final form on the first paint: the filters of the member list, the filters and the block "Staffing" of the overview of a gathering, the day strip, the labels of the days above presence bars and the groups of the line-up of a project, including their fold.
- The fakes of the measured width in the integration tests give their width to the first measurement too, so the suites still reach the narrow and the wide layout on purpose.
- New tests prove the first paint and the change of the root font size.
- The widths at which a layout switches stay as they are.

## Capabilities

### New Capabilities

### Modified Capabilities
- `user-interface`: adds that a layout which follows the width of its container shows its final form on the first paint and follows a change of the text size without a resize.

## Impact

- `client/src/hooks/useWidthInRem.ts` and its six callers `SectionFilters`, `OverviewFilters`, `Staffing`, `DayStrip`, `DayLabels` and `ProjectLineUp`.
- The fakes in `client/src/testing/wideContainers.ts` and in `client/src/routes/_organizer/projects/projects.integration.test.tsx`, and the suites that use them.
- The table of rules in the section "User interface" of `docs/arc42/08-cross-cutting-concepts.md`.
- No server, API, dependency or setting changes.
