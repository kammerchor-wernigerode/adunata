# Design

## Context

See proposal.md for the problem. The form in `client/src/routes/_organizer/settings/sections/-components/SectionForm.tsx` is a flex column with a gap of 1rem. Inside a `fieldset` with `display: contents` it holds the card "Name", the list `MembersField`, the detached `ActionBar` and, after a failed load, `LoadFailed`. The card of the rows sits inside the `FieldSet` of `MembersField`, and the bar is a sibling of that `FieldSet`, as "Bar of the form of a section outside the group "Members"" asks. So the bar cannot move into the card or next to it in the DOM.

Today the card "Name" squares off with `rounded-b-none border-b-0 pb-4` while the list does not show, the card of the rows with `rounded-b-none border-b-0 pb-5!`, and the detached bar pulls itself up by the gap with `-mt-4`. The bar already has a square top, a top edge of 1 px, side and bottom edges and `rounded-b-xl`, and below the breakpoint it takes `detachedActionBar` from `edgeToEdgeClasses` in `client/src/hooks/usePageWidth.ts`. `detached` has one caller, the section form.

## Goals / Non-Goals

**Goals:**
- The edges of a card that a detached bar ends are stated in one place.
- The bar closes the join without knowing the gap of its parent.
- The browser tests check every edge of the join and find the bar through a stable hook.

**Non-Goals:**
- No change to what an organizer sees, at any width or text size.
- No change to the bar inside a `Section` of `ChoiceStep` and both pages "Edit line-up", apart from the new `data-slot` that every `ActionBar` carries.
- No change to `client/e2e/line-up.e2e.ts`.

## Decisions

### A variant of `Section` carries the join

The issue leaves open whether a prop, a `className` or a variant of `Section` carries the join. `Section` gets a boolean prop `endedByBar`. With it the card drops its bottom edge and its rounded bottom corners. The bar's half of the join already lives in `ActionBar` with `detached`, so the two props together are the join, and each component states its own edges once. The doc comment of `Section` names the prop and the doc comment of `ActionBar` names the detached bar, each pointing to the other.

Alternatives:
- A shared `className` constant, exported from `ActionBar.tsx` and passed by both cards. It still asks each caller to remember the classes, only by name, and it splits the look of a `Section` across two files.
- A CSS selector in `Section` that squares a card followed by a bar. The card of the rows is not a sibling of the bar, so the selector would have to reach through the `FieldSet` and would break on the next change of the markup.

The join classes do not depend on the page width, because a section below the breakpoint has no rounded corners anyway. They stay in `Section.tsx` and not in `edgeToEdgeClasses`, and neither file names a container variant, so "One breakpoint per page width" of the user interface stays true.

### Bottom padding stays with each card

The card "Name" ends with `pb-4` and the card of the rows with `pb-5!`, so they differ by 0.25rem on a wide page. A variant that set one padding would move the content of one card. `endedByBar` sets edges only, and each card keeps the bottom padding it has today. The criterion that the two files hold no `rounded-b-none` and no `border-b-0` does not cover padding.

### The form sets no gap before the bar

`ActionBar` loses `-mt-4`. `SectionForm` groups the card "Name" and `MembersField` in a flex column with the gap of 1rem, and that group and the bar stand in a column without a gap. The bar then follows the group, not the `FieldSet` of `MembersField` itself, and still lies outside the group "Members". The integration test that checks the bar after the group "Members" follows the new markup. `LoadFailed` keeps its gap of 1rem after the bar, and the form keeps `data-slot="sections"` on the same element, so the band of 0.5rem and the gap of 1rem before the section "Delete section" stay as they are. The doc comment of `ActionBar` says that a detached bar stands right after the card it ends, that its parent puts no gap before it, and that it brings the side and bottom edges of a card. It drops the sentence about the gap of 1rem it cancels, and its sentence about running from edge to edge names the card it ends for a detached bar.

Alternative: a margin on the bar computed from a CSS variable of the gap. It keeps the knowledge of the gap in the bar, only under another name.

### One value for the list

`SectionForm` derives `showsMembers` from `sections` and `listed`. The card "Name" gets `endedByBar={!showsMembers}` and `MembersField` renders when `showsMembers` holds. Today `listed` is empty whenever `sections` is missing, so the value gives the same result as both expressions.

### Tests find the bar through `data-slot="action-bar"`

`ActionBar` carries `data-slot="action-bar"` on its outer element. Every query of `client/e2e/sections.e2e.ts` that finds the bar, including the walk from "Save" over two `parentElement`, uses `[data-slot=action-bar]`. A `data-slot` matches the convention of `Section` and the shadcn components, and it does not depend on a label that translation could change.

### Short window at 1280 by 480 px with text at 200 %

The bar sticks only on a page of at least 14rem, which at 200 % is 448 px. At 1280 px with text at 200 % the bar sticks and takes a large share of a window 480 px high, and the layout has no sticky header. On load the bar cannot rise above the top of its parent, so it covers the card "Name" and reaches below the window until the page scrolls. The test focuses each field the scenario names and checks that its bottom stands at or above the top of the bar. If the test fails on the refactored layout, the builder fixes the cause in `ActionBar` or the form without changing what an organizer sees at the other sizes the specs name, and does not weaken the test.

### Architectural significance

None of these decisions is architecturally significant, because an operator or a running instance notices none of them. The change drafts no decision record and changes no arc42 section, because the architecture documentation holds no concept of cards and bars.

## Risks / Trade-offs

- [A window shorter than the form and the bar together] → On load the sticky bar stops at the top of its parent. With `-mt-4` it could rise 1rem above the form, so in such a window it now starts 1rem lower, level with the top of the card "Name". It still reaches below the window until the page scrolls, as before. Every size the specs name looks the same.

- [`Section` and `ActionBar` serve every page] → Only the section form sets `endedByBar` or `detached`, and the existing browser tests of the line-ups and the invite flow keep passing.
- [Grouping the cards in a new element could change the band before the section "Delete section"] → The test "form of a section with a long name and 22 members scrolls only vertically" already checks the band of 0.5rem and 1rem and must keep passing unchanged.
