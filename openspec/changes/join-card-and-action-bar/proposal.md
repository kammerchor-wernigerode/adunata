# Proposal

## Why

The form of a section ends a card with a bar that stands after the card, not inside it. Three files each assume how the others draw that join. `ActionBar` cancels a gap of exactly 1rem with `-mt-4`, and `MembersField` and `SectionForm` each square off their card with their own classes. A change in one of them breaks the join, and the browser tests do not check the edges that would show it. They also find the bar through a selector that matches the error of the field "Name" too.

## What Changes

- One place decides the edges of a card that a detached bar ends. `Section` gets a variant for such a card, and `MembersField` and `SectionForm` use it instead of their own classes.
- A detached `ActionBar` no longer cancels a gap of its parent with a negative margin. The form places the bar right after the block of its cards, without a gap. The doc comment of `ActionBar` describes the detached bar.
- `ActionBar` carries a stable `data-slot`, through which the browser tests find the bar.
- `SectionForm` derives one value that says whether the list "Members" shows. The edge of the card "Name" and the rendering of the list both use it.
- The browser test of the join also checks the bottom edge and the bottom left radius of the bar, the bottom left radius of the card and the edge of 1 px on top of the bar, at 1280 px and at 320 px.
- A new browser test opens the form in a short window with text at 200 % and checks that every field can scroll clear of the bar.
- Two integration tests of the sections get sharper. The test for late members builds its expected ids from `membersOf(2, 22)`. The test for a deletion withdrawn while the members fail to load asserts the German text of `error-retry`.
- What an organizer sees does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ensemble-sections`: the requirement "Bar that ends a card of the form of a section" states the edges and radii of the join and that one place decides them. The requirement "Bar of the form of a section" gets a scenario for a short window with text at 200 %.

## Impact

- `client/src/components/Section.tsx` and `client/src/components/ActionBar.tsx`, shared by every page. Only the section form uses the new variant and the detached bar.
- `client/src/routes/_organizer/settings/sections/-components/SectionForm.tsx` and `MembersField.tsx`.
- `client/e2e/sections.e2e.ts` and `client/src/routes/_organizer/settings/sections/sections.integration.test.tsx`.
- No API, no server code, no dependency.
