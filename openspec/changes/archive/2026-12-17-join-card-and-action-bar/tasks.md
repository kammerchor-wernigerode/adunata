# Tasks

## 1. Join in one place

- [x] 1.1 Add the boolean prop `endedByBar` to `Section` in `client/src/components/Section.tsx`, which drops the bottom edge and the rounded bottom corners, and name it in its doc comment. Verify that `pnpm run lint` and `pnpm run build` in `client/` pass.
- [x] 1.2 Remove `-mt-4` from the detached bar in `client/src/components/ActionBar.tsx`, add `data-slot="action-bar"` to its outer element and rewrite its doc comment for the detached bar as design.md describes. Verify that `ActionBar.tsx` holds no negative top margin.
- [x] 1.3 In `SectionForm.tsx` derive `showsMembers`, pass `endedByBar={!showsMembers}` to the card "Name" with `pb-4` kept, render `MembersField` when `showsMembers` holds and group the card "Name" and `MembersField` in a column with a gap of 1rem, after which the bar follows without a gap. Verify with `rg -n 'rounded-b-none|border-b-0' client/src/routes/_organizer/settings/sections/-components/` that `SectionForm.tsx` holds neither.
- [x] 1.4 In `MembersField.tsx` replace `rounded-b-none border-b-0` on the card of the rows by `endedByBar` and keep `pb-5!`. Verify with the same search that `MembersField.tsx` holds neither class.
- [x] 1.5 In `sections.integration.test.tsx` let the test "puts the buttons and the alert region into the bar after the group "Members"" expect the bar right after the group that holds `MembersField`. Verify that `pnpm run test:integration sections` in `client/` passes.

## 2. Browser tests of the join

- [x] 2.1 In `client/e2e/sections.e2e.ts` find the bar through `[data-slot=action-bar]` in every test, including the walk from "Save" over two `parentElement` to the edge of the bar. Verify that `rg -n 'role="alert"|parentElement!\.parentElement' client/e2e/sections.e2e.ts` prints nothing.
- [x] 2.2 Extend `barJoin` and the test of the join so that, at 1280 px and at 320 px and for the card of the rows and the card "Name", it also asserts a bottom left radius of 0 px of the card, a top edge and a bottom edge of 1 px of the bar, and a bottom left radius of the bar equal to the top left radius of the card at 1280 px and 0 px at 320 px. Verify that `pnpm run e2e sections` in `client/` passes.
- [x] 2.3 Add a browser test for the scenario "Fields clear of the bar in a short window" at 1280 by 480 px with text at 200 % and 22 members. It checks after load that the bar sticks over the form, then focuses the field "Name", the search, each option of "Show" and the checkbox of the first and the last row, and asserts for each that its bottom stands at or above the top of the bar and that the page scrolls only vertically. Verify that `pnpm run e2e sections` in `client/` passes.

## 3. Integration tests of the sections

- [x] 3.1 In `client/src/routes/_organizer/settings/sections/sections.integration.test.tsx` let the test "opens the list once with the alert while the members answer late after the deletion" build its expected ids from `membersOf(2, 22)` and assert that each of them has no section in the cache, without the id range `2000` to `3000` and without `Array(22).fill(null)`. Verify that `pnpm run test:integration sections` in `client/` passes.
- [x] 3.2 In the test "disables the deletion when it is withdrawn while the members fail to load" assert `expect(deutsch('error-retry')).toBe('Erneut versuchen')`. Verify that `pnpm run test:integration sections` in `client/` passes.
