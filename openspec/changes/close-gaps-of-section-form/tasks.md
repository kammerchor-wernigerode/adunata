## 1. Bar outside the group "Members"

- [x] 1.1 Render the bar of `SectionForm.tsx` once as a direct child of the form, after the place of the list "Members" and before the alert of a failed load, and remove the prop `bar` from `MembersField.tsx`. Verify: the integration test of 1.4 passes.
- [x] 1.2 Let the card above the bar and the bar read as one card at every width, with the bar sticky, as design.md describes, without a change of the look of `ActionBar` on the other pages. Verify: `client/e2e/sections.e2e.ts` passes, including "bar of the form of a section sticks while the list scrolls" and the band test, adjusted only in how they find card and bar, with the band measured from the bottom of the bar.
- [x] 1.3 Add an end-to-end test to `client/e2e/sections.e2e.ts` for the scenarios "Bar joins the card of the rows" and "Bar joins the card of the field "Name"" at 1280 px and 320 px. Verify: the test passes.
- [x] 1.4 Rewrite the integration test "puts the buttons and the alert region into the bar" so that it asserts that the group "Members" holds no "Save", no "Cancel" and no region with `role="alert"` of the form, and that the bar is the next element after the group "Members". Verify: the test passes and fails on the old tree.
- [x] 1.5 Add an integration test that focuses "Save" on the form of Alto, lets a new load of `GET /api/members` fail and then succeed, and asserts after each step that the same button is `document.activeElement`. Verify: the test passes and fails on the old tree.

## 2. Tests of the deletion

- [ ] 2.1 Make the test "opens the list once with the alert while the members answer late after the deletion" hold back `GET /api/sections` too, release the members first, prove in the gap that the cached `GET /api/members` holds Alto's former members with `sectionId` `null`, then assert that the form says "Alto has 22 members." and not "Alto has no member.", then release the sections and keep the existing assertions. Verify: the test passes.
- [ ] 2.2 Add an integration test that presses "Delete section" on the form of Alto with 22 members, lets `GET /api/members` fail during the withdraw period, presses "Withdraw deletion" and expects, within the section "Delete section", the button "Try again" and the disabled button "Delete section", with no request to delete. Verify: the test passes.

## 3. Tests of stale queries

- [ ] 3.1 Seed and check the queries in "marks the cached projects and gatherings as stale after a save" and "marks the cached projects and gatherings as stale after a deletion" with `getGetProjectQueryKey(5)`, `getListLineUpQueryKey(5)`, `getGetGatheringQueryKey(7)` and `getOverviewQueryKey(7)` from `@/api/generated/api` instead of literals. Verify: both tests pass and no literal `'/api/projects/` or `'/api/gatherings/` key remains in them.
