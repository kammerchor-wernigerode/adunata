# Design

## Context

`client/src/routes/_organizer/members/index.tsx` keeps a module object `chipNavigation`. `changeSections` sets `chosen` before it navigates. The page subscribes `startLoad` to `onBeforeLoad` and `endLoad` to `onResolved`. `startLoad` records the load that started and whether it skips the reload: a chip load skips unless it supersedes a load of `/members` that reloads. `shouldReload` of the route reads that flag. The cleanup of the effect calls `dropChipNavigation`. `useMemberListAddress` stores the last address on the member list and replaces it only when `sameAddress` says path, chosen sections or `state.deleted` differ.

A reload through "Members" in the header keeps the match of the member list and runs its loader with cause `stay`, which calls `queryClient.invalidateQueries` for the members. The router can resolve that navigation while the request of the reload still runs, so `onResolved` may fire before the request answers.

The tests live in `client/src/routes/_organizer/members/members.integration.test.tsx`, which has the helpers `counted`, `settled`, `chooseInHeader`, `openMoreFilters`, `chip` and `pressed`. `settled` waits for an idle router and for no fetching query, so it cannot pass while a request is held.

## Goals / Non-Goals

**Goals:**
- Each guard of the chip load has a test through the page that fails without it, or it goes.
- No test of the chip load depends on how fast the runner is.

**Non-Goals:**
- A change of what an organizer sees.
- The colour of the filter controls, which #257 changes.
- A test of the cleanup in the effect.

## Decisions

Decisions of the issue, kept as they are:

1. The test of the chip chosen during the reload waits until the router is idle before the click. It holds the reload until after the chip is chosen and counts the runs of the loader. Its title says what it asserts.
2. The test of the reset counts the requests and asserts that the members load once, that the search field is empty and that the list shows every member.
3. A test reloads through the header, lets the reload settle, toggles "Alto 3" and "Bass 2" and expects 2 requests.
4. The check in `startLoad` and `sameAddress` each get a test that fails without them. A check that no case needs goes.
5. The cleanup in the effect stays without a test, because no path through the page reaches the state it clears.
6. The capability `member-roster` gains a scenario for "Reset" on an address that names a section the page does not have.
7. What an organizer sees does not change.

Decisions of this design:

8. **Idle means the router only.** The test of decision 1 waits for `router.state.status` to be `idle` after the request of the reload arrived and before the chip click. It does not use `settled`, which waits for the held request too. It releases the request after the click and only then calls `settled`. Then it asserts 2 requests for the members, the chip "Alto 3" on and the address `?sections=3`.
9. **Runs of the loader through `invalidateQueries`, share through `isFetching`.** The branch `stay` of the loader calls `queryClient.invalidateQueries` once per run, so the test counts the runs with `vi.spyOn(queryClient, 'invalidateQueries')` on the client that `renderApp` returns, counted from before the header click. The test expects one run: the reload, and none for the chip. That count alone cannot tell skip from share, because a chip load that shares the running loader joins the pending loader of the reload and runs it no second time. Before it releases the request, the test therefore also waits until the chip load resolved with the match of the member list not fetching: its `isFetching` is `false` when the chip load skips and `'loader'` when it shares. So the test fails when `supersedesReload` is constant `true`. Alternative: count `onBeforeLoad`. Rejected, because the chip load starts in both cases.
10. **Title.** The test is renamed to what it asserts, for example "skips the reload on a chip chosen after the reload of "Members" in the header resolved and before its request answered".
11. **Settled reload, then chips.** The test of decision 3 uses `counted`, `chooseInHeader('Members')`, `settled`, `openMoreFilters` and `chip`. It expects 2 requests for the members after the two chips have settled. With `endLoad` a no-op the load of the reload stays recorded, the first chip supersedes it and reloads, and the test fails.
12. **What "without them" means.** For the check in `startLoad`, without it means the line `if (superseded?.event === event) return` deleted. For `sameAddress`, without it means each of its three clauses deleted in turn, and the call replaced by the identity comparison `lastOnList !== location` it replaced. A check or a clause that keeps every test green under its mutation and has no path through the page that a test can reach goes, with the smallest edit to `index.tsx`. The commit that removes one says why no case needs it.
13. **No new helper without need.** New tests reuse the helpers above. A new helper gets a doc comment like its neighbours and no inline comment, as `dev/comments.py` checks.

None of these decisions is architecturally significant as ADR 0001 defines it, because tests and a scenario of the spec change nothing an operator or a running instance notices. No arc42 section is affected, since the change adds no concept and no building block, so the change drafts no decision record and no arc42 update.

## Risks / Trade-offs

- [The router changes when it resolves a reload in a later version] → The test of decision 1 then fails loudly at the idle wait instead of flaking, which points at the cause.
- [Removing a guard changes behaviour in a path no test reaches] → A guard goes only when its mutation keeps every test green and no path through the page reaches it, as decision 12 says.
