# Proposal

## Why

On a phone the line with "Sort by" and "Group by", in German "Sortieren nach" and "Gruppieren nach", on the page of a gathering breaks between the label "Group by" and its select. The select starts the second line and looks as if it had no label.

## What Changes

- Each label forms a pair with its select, and a line never breaks inside a pair while both fit on one line.
- On a narrow page the two pairs stand below each other, "Sort by" first. Both selects start at the same left edge where each line has room for the wider label.
- On a wide page both pairs stay on one line, as today.
- Where a label and its select do not fit on one line, the select stands directly below its own label.
- The skeleton of the overview shows the two pairs in the same arrangement.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: New requirements for the arrangement of "Sort by" and "Group by" on the overview, for a pair without enough room and for the skeleton.

## Impact

- `OverviewContent.tsx` and `OverviewSkeleton.tsx` below `client/src/routes/_organizer/gatherings/$gatheringId/-components/`, and the end-to-end tests of the overview.
- No change to texts, options, the remembered choice, the API or the packages.
