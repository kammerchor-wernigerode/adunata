## Context

`client/src/routes/_organizer/members/index.tsx` writes a chip change with `navigate({ replace: true, state: (previous) => ({ ...previous, sectionChip: true }) })`. Its `shouldReload` returns `cause === 'stay' && !location.state.sectionChip`, and on the cause `stay` its loader calls `invalidateQueries` for the member list and then `prefetchQuery` for members and sections. `sectionChip` is typed in `HistoryState` in `client/src/router.ts`.

In the installed `@tanstack/router-core` (`router.ts`, `commitLocation`) a navigation to the same href with a deep-equal user state commits nothing to the history and only calls `router.load()`. Any other navigation without `replace` pushes an entry. "Members", in German "Mitglieder", in `client/src/components/OrganizerNavigation.tsx` is a plain `Link` to `/members` with an empty state. After a chip on and off the entry `/members` holds `{ sectionChip: true }`, so the click pushes a second entry `/members`.

`useArrivalNotice` in `client/src/hooks/useArrivalNotice.ts` clears its keys with `router.history.replace`. The history notifies its subscribers on every `replace`, and `Transitioner` of `@tanstack/react-router` subscribes `router.load`. A load caused that way has the cause `stay`, the same href and no mark, exactly like a click on "Members" on an unfiltered list, which also ends in `router.load()`. The clearing would therefore start a reload after every chip.

The page reads its address through `memberListAddress`. That is `state.location` while its pathname is `/members` and `state.resolvedLocation` otherwise. `resolvedLocation` lags behind a navigation until `beforeLoad` of `client/src/routes/_organizer/route.tsx` has checked the session. A chip written while that check is pending is not yet in `resolvedLocation`, so a click on another page in the header at that moment may show the list without the chip.

In `router.ts` of the router a load gets the cause `stay` only when the committed matches already hold the same route at the same index, that is when the page of the route is shown while the load starts. Returning from another page by "Back" or a link gives the cause `enter`, even when the router still caches the match, so such a return never runs the branch of the loader for `stay`. The generated `listMembers` resolves for every HTTP status and only throws when the request itself fails. The query client of production keeps the default retries of TanStack Query, while `renderApp` in `client/src/testing/app.tsx` turns them off. A failed request that throws leaves the query invalid, so the `prefetchQuery` after `invalidateQueries` fetches it again.

## Goals / Non-Goals

**Goals:**
- One press of "Back" leaves the member list after a chip on and off and a click on "Members".
- Keep the reload rule: a chip loads nothing, "Members" and Back or Forward within the list load the members again.
- Close the dropped chip and the second request where a test reproduces them.
- Make the tests that count requests wait until no query fetches any more.

**Non-Goals:**
- "Members" on `/members?sections=3` still pushes a new entry `/members`, because the address changes and the spec of `keep-member-list-while-leaving` requires that address.
- An entry that carries other state, such as `deleted` after a deletion, still differs from the empty state of the header link. The issue asks only about the chip.
- `useArrivalNotice` and the other pages that read the history state.
- The look of the filter controls, which #257 changes.

## Decisions

Every point under Decisions in issue #286 is a decision of this change and the builder follows it as written: a chip on and off and then "Members" adds no second entry and one "Back" leaves the list. A chip still loads nothing and "Members" still reloads. A chip chosen right before leaving is still chosen on return. A failed reload sends one request. The tests that count requests wait until no query fetches. One new test checks the reload and the length of the history after a chip on and off and "Members", and another goes back and forward to an entry without a chip mark. Where the issue names two ways for the mark, the decision below picks one. None of the decisions is architecturally significant, because each stays inside one page of the client and neither an operator nor the server notices it.

1. **A chip is told apart without the history.** The chip navigation keeps the current state unchanged with `state: true` and writes no mark. `index.tsx` holds a chip mark in a module variable, bound to the order of loads rather than to an href. `changeSections` sets it to chosen before it navigates. The page subscribes to the router event `onBeforeLoad`, which the router emits at the start of every load. The first start after a chip turns the mark to loading, any later start clears it. `shouldReload` returns `cause === 'stay'` unless the mark is loading, so only the chip's own load skips the reload. A load that supersedes the chip, such as a click on "Members" that lands on the same href during the session check, starts later and reloads. A preload has another cause and never reads the mark. `sectionChip` leaves `HistoryState` in `client/src/router.ts`. After a chip on and off the entry holds the same user state as the header link, so the click is the same location, commits nothing and only reloads. Alternative: clear `sectionChip` once the navigation has loaded, as `useArrivalNotice` does. Rejected, because the clearing `replace` starts a load with the cause `stay` that cannot be told from a click on "Members" and so sends a request after every chip. Alternative: a mark that holds the href of the chip and that `shouldReload` compares with `location.href`. Rejected, because a click on "Members" that supersedes the chip on the same href finds the mark and loads nothing. Alternative: compare the target href with the shown address. Rejected, because turning off the last chip and choosing "Members" both lead to `/members`.
2. **Dropped chip.** The builder first writes the test of the scenario "Chip during the session check, then Gatherings" in `member-roster`. If it fails, the page remembers the last pending address of `/members` it read, the way `pagedSections` remembers the chosen chips, and reads that one while another page loads instead of `resolvedLocation`. The decision 1 of `keep-member-list-while-leaving` rejected remembering the address in React state only because the router held both addresses, which this gap disproves. If the test passes, the code stays as it is and the test stays as a guard.
3. **Second request.** The builder first writes the test of the scenario "Reload without an answer". Since `renderApp` turns off the retries, one load sends exactly one request there, so the test expects exactly one more `GET /api/members`. If it fails, the loader on the cause `stay` loads the members only through `invalidateQueries`, which refetches the active list, and prefetches only the sections. A preload or an entry keeps `prefetchQuery` for both. If the test passes, the code stays as it is and the test stays as a guard.
4. **Report of the unproven gaps.** For the dropped chip and for the second request the builder states under `## Summary` of `build.md` whether a test reproduced it and what changed, because the factory takes the body of the pull request from that section.
5. **Waiting tests.** "loads nothing on a chip", "loads the members again on \"Members\" in the header" and "drops the chips and loads the members again on \"Members\" in the header" wait with `waitFor` until the router is idle and `queryClient.isFetching()` is 0 before they compare a count. `renderApp` already returns the `queryClient`.
6. **New tests.** They reuse `counted`, `chooseInHeader`, `openMoreFilters`, `chip` and `createMemoryHistory` of `members.integration.test.tsx` and read the length of the history from `router.history.length`.

### Architecture documentation

No section of `docs/arc42/` changes. The building block `members` keeps its responsibility, and the change adds no concept, interface or quality goal. No decision record is drafted.

## Risks / Trade-offs

- [A chip navigation that a click in the header supersedes during the session check never reaches `shouldReload`, and a mark that outlived it would skip the reload of that click] → the start of the superseding load clears the mark, as decision 1 says. A test turns the last chip off during the session check, chooses "Members" and expects one more request.
- [The reload rule depends on when the installed router calls `shouldReload`] → the tests prove that a chip sends no request and that "Members" and Back or Forward send one, so an update of the router that changes it fails them.
- [Archiving] → the delta only adds requirements, so it does not depend on the order in which `filter-members-by-section`, `keep-member-list-while-leaving` and this change are archived.
