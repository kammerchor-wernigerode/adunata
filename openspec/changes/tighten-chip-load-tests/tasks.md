# Tasks

## 1. Tests of the chip load

- [x] 1.1 Rewrite the test "loads the members once on a chip chosen while the reload of "Members" in the header is under way" as decisions 1, 8, 9 and 10 of design.md say: wait for the request of the reload and then for `router.state.status` `idle`, click "Alto 3", wait until the chip load resolved with the match of the member list not fetching, release the request, call `settled`, and assert 2 requests for the members, 1 run of the loader since the header click, the chip "Alto 3" on and the search `{ sections: '3' }`. Rename it to what it asserts. Verify that it passes, and that it fails with `supersedesReload` in `startLoad` replaced by `true`.
- [x] 1.2 Extend the test "resets a chip of the address that names no chip on the page" with `counted`: after the reset it asserts 1 request for the members, an empty search field, every member of `sectioned` in the list, the address `/members` and the unchanged length of the history. Verify that it passes. This covers the scenario "Reset with a section the page does not have" of the delta spec.
- [x] 1.3 Add a test that opens `/members` with `counted`, chooses "Members" in the header, calls `settled`, toggles "Alto 3" and "Bass 2", calls `settled` again and expects 2 requests for the members. Verify that it passes, and that it fails with the subscription of `endLoad` to `onResolved` replaced by a no-op.

## 2. Guards

- [x] 2.1 Delete `if (superseded?.event === event) return` in `startLoad` and run the tests of the member list. If one fails, restore the line and keep that test. If none fails, find a path through the page that reaches the same event twice and add a test that fails without the line. If no such path exists, leave the line deleted and say in the commit message why no case needs it. Verify with `cd client && pnpm vitest run src/routes/_organizer/members/members.integration.test.tsx` with and without the line.
- [x] 2.2 Do the same for `sameAddress` in `useMemberListAddress`: delete each of its three clauses in turn and replace the call by `lastOnList !== location`. Each clause and the comparison as a whole either has a test through the page that fails without it, or goes with the smallest edit. Verify as in 2.1.
- [x] 2.3 Leave the cleanup `dropChipNavigation` in the effect without a test, and verify that the organizer sees no change: the tests of the member list that exist before this change pass unchanged apart from 1.1 and 1.2.
