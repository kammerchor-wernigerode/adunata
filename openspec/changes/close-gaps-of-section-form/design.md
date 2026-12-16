## Context

`SectionForm.tsx` in `client/src/routes/_organizer/settings/sections/-components/` builds the bar once as a React element and renders it in one of two parents. While the form shows no list, it ends the `FieldGroup` in the card of the field "Name". While the list shows, `SectionForm` passes it as the prop `bar` to `MembersField.tsx`, which renders it at the end of the card of the rows, inside the `FieldSet` "Members". A change of parent remounts the bar, so a focused button loses the focus, and inside the `FieldSet` a screen reader announces the buttons as part of the group.

`ActionBar.tsx` in `client/src/components/` draws the bar for this form and for the pages "Edit line-up" of a project and of a gathering and for the choice step of the invitation. Its negative margins and its rounded bottom assume that it is the last child of a padded `Section`. It sticks to the bottom of the window on a card of at least 14 rem and sets the bottom scroll padding of the page to its height.

The whole form lies in an outer `fieldset` with `disabled` and the class `contents`, which locks every control during a save and during the withdraw period of a deletion. That outer `fieldset` has no legend and no name.

The tests live in `client/src/routes/_organizer/settings/sections/sections.integration.test.tsx` and `client/e2e/sections.e2e.ts`. The generated client in `client/src/api/generated/api.ts` offers `getGetProjectQueryKey`, `getGetGatheringQueryKey`, `getListLineUpQueryKey` and `getOverviewQueryKey`.

## Goals / Non-Goals

**Goals:**
- The bar lies outside the group "Members" and stays one element in one place of the tree in every state of the form.
- The form looks as it does today at every width, light and dark.
- The tests named in the proposal prove what they claim.

**Non-Goals:**
- The texts and the layout of the list of members.
- A change of the predicate in `done` of `SectionForm.tsx`, which marks the cached projects and gatherings as stale. Only its tests change.
- A change of the look of `ActionBar` on the other three pages.

## Decisions

### Decisions of the issue

1. "Save", "Cancel" and the error of the form lie outside the `fieldset` "Members". They still stay at the lower edge of the screen while the list scrolls.
2. The focus stays on "Save" or "Cancel" when the list of members appears or disappears.
3. The test for late members holds back the request for the sections and asserts in that gap that the form does not say "Alto has no member."
4. A new test withdraws a deletion while the member list fails. It expects "Try again", in German "Erneut versuchen", and the disabled button.
5. The two tests for stale queries seed their queries with the generated key functions, also for the line-up of a project and the overview of a gathering.

### One place for the bar

The form renders, in this order: the card of the field "Name", the list "Members" when it shows, the bar, and the alert of a failed load when the members fail. The bar is a direct child of the form inside the outer `fieldset`, always at the same position of the tree, so React never remounts it. `MembersField` loses its prop `bar`. A conditional child before the bar keeps its own slot, so the bar does not move when the list appears or disappears.

This keeps the bar right below the card it ends. It stands below the card of the rows while the list shows, and below the card of the field "Name" while it does not, also while the alert of a failed load stands below the bar as today.

Alternatives considered:
- Keep the bar inside the `FieldSet` and hide it from the group with ARIA. Rejected, because the issue decides that the bar lies outside the `fieldset`, and `aria-owns` tricks read differently across screen readers.
- Reorder the bar with CSS `order`. Rejected, because the order of the focus would then differ from the order on the screen.
- Wrap legend, search and rows in a `role="group"` that leaves out the bar. Not possible, because the legend and the controls stand on the page colour above the card, so any group that holds the rows also spans the card.

### Look of the bar outside a card

The bar keeps its look. It continues the card above it with the card surface, the edge on top that sets it apart and the rounded bottom, and it runs from edge to edge where the card does. The card above it loses its bottom edge and its rounded bottom while the bar follows it, so card and bar read as one card. Its bottom padding takes the gap that stood before the bar inside the card, 1.25rem below the rows and 1rem below the field "Name", so the space above the bar stays as it is. The gap of the form between its children does not stand between the card and the bar. The bar is the sticky element itself, as a child of the form, so it sticks to the bottom of the window while the list scrolls. Its sticky range is the whole form, as the range of the bar on the pages "Edit line-up" is its whole `Section`. On a short window it may therefore stand at the bottom of the window before the card of the rows scrolls into view, over the legend, the search or the choice "Show". The scroll padding that follows its height keeps every focused control above it, as "Focused checkbox above the bar" asks.

`ActionBar` stays the component that draws the bar and keeps the observer of the scroll padding. It must get a way to stand outside a `Section`, such as a `className` that the form passes, because its styles assume a padded `Section` as its parent. Used as it is outside one, it breaks the form in three ways:
- At a wide page `-mx-5` lets it overhang the card above it.
- `-mb-5` pulls the alert of a failed load and the card "Delete section" up into it.
- It draws only an edge on top, so the side and bottom edges and the rounded corners of the card go missing.

Outside the `Section` the bar therefore brings its own side and bottom edges, its rounded bottom and edge-to-edge classes of its own in `edgeToEdgeClasses`, and none of the negative margins of a bar inside a `Section`. It cannot take the classes of a `Section`, because their band of 0.5rem after a section would open a gap below the card of the field "Name". Its look on the other three pages stays unchanged.

### Tests

- The test "puts the buttons and the alert region into the bar" asserts today that the card of the rows is the parent of the bar. It changes to assert that the group "Members" holds neither the buttons nor the region with `role="alert"`, and that the bar is the next element after the group "Members".
- A new integration test puts the focus on "Save", lets a new load of `GET /api/members` fail and asserts that the same element is still `document.activeElement`. It then lets the members load again and asserts the same.
- The test for late members holds back `GET /api/sections` as well. After the members answer and before the sections are released, it first proves that the answer arrived, because the cached `GET /api/members` holds Alto's former members with `sectionId` `null`. Only then does it assert that the form says "Alto has 22 members." and not "Alto has no member." Without that anchor the test would pass before the answer, which is the gap the issue names.
- The new test for a withdrawn deletion scopes "Try again" with `within` to the section "Delete section", because the form shows a second "Try again" in place of the list.
- The two tests for stale queries seed and check `getGetProjectQueryKey(5)`, `getListLineUpQueryKey(5)`, `getGetGatheringQueryKey(7)` and `getOverviewQueryKey(7)`.
- The end-to-end tests for the sticky bar and for the band between the cards keep their claims. Where they find the card of the rows or the bar through the old tree, they find them through the new one. The band to the card "Delete section" now runs from the bottom of the bar, because the bar no longer lies inside the card of the rows.
- The end-to-end test "bar at the bottom of a section lines up with its section on a phone and on a desktop" in `client/e2e/line-up.e2e.ts` also opens the form of a section. Its helper `barBeside` compares the bar with the enclosing `section`, and with the last card of the form where the bar has none. It proves the delta of "Action bar follows its section" in `user-interface` for a bar after the card it ends.
- A new end-to-end test proves the scenarios "Bar joins the card of the rows" and "Bar joins the card of the field "Name"" at 1280 px and 320 px by comparing the boxes of card and bar.

### Architecture

No section of `docs/arc42/` changes, because the change moves a bar within one form and fixes tests, which no concept of the architecture describes. No decision is architecturally significant, because neither an operator nor a running instance notices where the bar lies in the tree, so the change drafts no record.

## Risks / Trade-offs

- [The card above the bar and the bar drift apart at a narrow width or at 200 % text] → The end-to-end tests at 320 px and 390 px with 200 % text and the band of 0.5 rem to the section "Delete section" stay green, and the builder compares the form before and after in light and dark.
- [A change of `ActionBar` changes the other pages] → Any change stays opt-in, and the existing tests of the pages "Edit line-up" and of the invitation stay green. Only `barBeside` changes, in how it finds the card of the form of a section.
