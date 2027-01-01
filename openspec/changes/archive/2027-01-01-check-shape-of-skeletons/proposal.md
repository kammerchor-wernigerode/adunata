# Proposal

## Why

A skeleton and the content it stands for are two separate pieces of code, and nothing compares them as a whole. The Playwright tests measure three top edges on the page of one gathering and the arrangement of its two selects. A measurement in Chromium found two differences that pass these tests today. #815 to #819 are about to add skeletons to the other pages, so the check should exist before them.

## What Changes

- A shared helper of the Playwright tests compares a skeleton with the content that replaces it. It fails when a part exists on one side only, when a part stands at another height, when the order differs or when a bar of the skeleton belongs to no part.
- The page of one gathering uses the helper for the skeleton of the whole page and for the skeleton of its responses, at 1280 px and at 390 px. The responses are compared in English and in German.
- A skeleton draws what the client already knows and leaves out what only the missing answer tells. The gathering list holds each gathering with its deadline, description and counts, so the skeleton of a gathering opened from the list has exactly its lines. On a direct visit the skeleton shows only what every gathering has. Today it always draws a deadline and a description, and the responses move up by 72 px when the gathering has neither.
- The skeleton of the responses gains the heading of the first group above its rows. Without it the first card of the list moves down by 40 px when the responses arrive.
- The chips of that skeleton get the gap of the real chips. Today everything below the filters moves up by 2 px on a phone.
- The requirement about the shape of a skeleton names the parts of the responses down to the first group and covers the skeleton of the whole page. A new requirement holds the rule about known and unknown lines for every page, so that #815 to #819 follow it. Another one names the place of the actions in the summary as the only estimate.
- The window stands at the top when the skeleton of a page appears. Today the focus on the main area scrolls the header out of view, by 104 px on a phone and 60 px on a wide page, and the window jumps back when the data arrive.
- The contributing guide says how a new skeleton gets its test.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: `Shape of a skeleton` covers more parts of the responses and the skeleton of a whole page. The new requirements `Known and unknown lines of a skeleton` and `Place of the actions in the skeleton of the summary` say what a skeleton draws and which content may move. `Place of the window while a page loads` keeps the window at the top.

## Impact

- `client/e2e/`: the new helper and `loading.e2e.ts`.
- The page of one gathering in `client/src/routes/_organizer/gatherings/$gatheringId/`: markers on the parts in skeleton and content, the group heading, the gap of the chips and the lines of the head.
- `client/src/components/`: `SkeletonLine.tsx` passes a marker on, and `SkeletonWords.tsx` draws bars for a text of more than three lines. `GatheringTimes.tsx`, `DayStrip.tsx` and `ListSection.tsx` pass a marker on.
- `CONTRIBUTING.md`, the testing concept in `docs/arc42/08-cross-cutting-concepts.md` and the glossary.
- `client/src/lib/mainArea.ts`, `client/src/app/SkipLink.tsx` and `client/src/components/PageSkeleton.tsx`: focus without scrolling for the skeleton.
- No new dependency, no change of the server or the API.
