## Why

The form of a section renders the bar with "Save", "Cancel" and the error of the form at the end of the group "Members", in German "Mitglieder", so a screen reader announces the buttons as part of that group, although they belong to the whole form. The bar also moves between two parents when the list of members appears or disappears, and a focused "Save" loses the focus then. Several tests of the form and of the deletion miss the cases they are there for.

## What Changes

- "Save", "Cancel" and the error of the form lie outside the group "Members". The bar still ends the card of the rows, or the card of the field "Name" while the form shows no list, and still sticks to the bottom of the window while the list scrolls.
- The bar keeps its place when the list "Members" appears or disappears, so the focus stays on "Save" or "Cancel".
- The test for members that answer late after a deletion also holds back the request for the sections and asserts in that gap that the form does not say "Alto has no member."
- A new test withdraws a deletion while the members fail to load and expects "Try again", in German "Erneut versuchen", and the disabled button "Delete section".
- The two tests for stale cached projects and gatherings seed their queries with the generated key functions and also cover the line-up of a project and the overview of a gathering.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ensemble-sections`: the bar of the form of a section lies outside the group "Members" and keeps the focus, the cards of the form name where the bar stands, the single opening after a deletion excludes a flash of the old member text, and the failed load of the members text covers a withdrawn deletion.
- `user-interface`: the requirement "Action bar follows its section" also covers a bar that stands right after the card it ends, as the bar of the form of a section now does.

## Impact

- `client/src/routes/_organizer/settings/sections/-components/SectionForm.tsx` and `MembersField.tsx`, `client/src/components/ActionBar.tsx` and `client/src/hooks/usePageWidth.ts` without a change of the look of the bar on the other pages.
- `client/src/routes/_organizer/settings/sections/sections.integration.test.tsx`, `client/e2e/sections.e2e.ts` and the helper `barBeside` in `client/e2e/line-up.e2e.ts`, which also measures the bar of the form of a section.
- No change of the server, the API, the texts or the layout of the list of members.
