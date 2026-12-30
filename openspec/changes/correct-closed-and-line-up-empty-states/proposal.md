# Proposal

## Why

Two sentences for an empty list say something untrue in a rare case, so an organizer draws the wrong conclusion. The overview of a cancelled or ended gathering says "Nobody was invited." although every invited member was taken out and may have received the invitation mail. The page "Line-up at this gathering" says "Nobody is in the line-up yet." although the line-up holds inactive members, who get no invitation to a new gathering.

## What Changes

- The overview of a cancelled or ended gathering without rows says "Nobody is at this gathering.", in German "Niemand ist an diesem Treffen.".
- The page "Line-up at this gathering" without rows says "Nobody from the line-up is at this gathering.", in German "Von den Mitwirkenden ist niemand an diesem Treffen.".
- Both sentences are true in the common and in the rare case, so the pages do not tell the cases apart.
- The list of gatherings and the page of a project keep their sentences.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: the sentence of a closed gathering at which nobody stands, and the sentence of the page "Line-up at this gathering" without a member.

## Impact

- `server/locales/en.ftl` and `server/locales/de.ftl` gain two texts.
- `OverviewContent.tsx` and `line-up/index.tsx` below `client/src/routes/_organizer/gatherings/$gatheringId/` use them.
- The tests that quote the old sentences at these two places change.
- No change to the API, the database or a dependency.
