# Design

## Context

`client/src/routes/_organizer/members/index.tsx` keeps a module object `chipNavigation`. `changeSections` sets `chosen` before it navigates. The page subscribes `startLoad` to `onBeforeLoad` and `endLoad` to `onResolved`. `startLoad` records the load that started and whether it skips the reload: a chip load skips unless it supersedes a load of `/members` that reloads. `shouldReload` of the route reads that flag. The cleanup of the effect calls `dropChipNavigation`. `useMemberListAddress` stores the last location on the member list and replaces it whenever the router hands it a new location object, as decisions 12 and 16 say.

A reload through "Members" in the header keeps the match of the member list and runs its loader with cause `stay`, which calls `queryClient.invalidateQueries` for the members. The router can resolve that navigation while the request of the reload still runs, so `onResolved` may fire before the request answers.

The tests live in `client/src/routes/_organizer/members/members.integration.test.tsx`, which has the helpers `counted`, `settled`, `chooseInHeader`, `openMoreFilters`, `chip` and `pressed`. `settled` waits for an idle router and for no fetching query, so it cannot pass while a request is held.

## Goals / Non-Goals

**Goals:**
- Each guard of the chip load has a test through the page that fails without it, or it goes.
- No test of the chip load depends on how fast the runner is.

**Non-Goals:**
- A change of what an organizer sees.
- The colour of the filter controls, which #257 changes.
- A test of `dropChipNavigation` in the cleanup of the effect.

## Decisions

Decisions 1 to 4, 6 and 7 are the decisions of the issue as it states them. The issue's decision 5 kept the whole cleanup of the effect without a test. Decision 5 below keeps only `dropChipNavigation` without a test. Without the check of a repeated event, `startLoad` depends on its unsubscription in the cleanup, so that unsubscription gets a test.

Decisions of the issue:

1. The test of the chip chosen during the reload waits until the router is idle before the click. It holds the reload until after the chip is chosen and counts the runs of the loader. Its title says what it asserts.
2. The test of the reset counts the requests and asserts that the members load once, that the search field is empty and that the list shows every member.
3. A test reloads through the header, lets the reload settle, toggles "Alto 3" and "Bass 2" and expects 2 requests.
4. The check in `startLoad` and `sameAddress` each get a test that fails without them. A check that no case needs goes.
5. The call of `dropChipNavigation` in the cleanup of the effect stays without a test, because no path through the page reaches the state it clears. The unsubscription of `startLoad` in the same cleanup gets a test, as decision 14 says.
6. The capability `member-roster` gains a scenario for "Reset" on an address that names a section the page does not have.
7. What an organizer sees does not change.

Decisions of this design:

8. **Idle means the router only.** The test of decision 1 waits for `router.state.status` to be `idle` after the request of the reload arrived and before the chip click. It does not use `settled`, which waits for the held request too. It releases the request after the click and only then calls `settled`. Then it asserts 2 requests for the members, the chip "Alto 3" on and the search parameter `sections` of the address reading `3`.
9. **Runs of the loader through `invalidateQueries`, share through `isFetching`.** The branch `stay` of the loader calls `queryClient.invalidateQueries` with the query key of the members once per run. The test spies with `vi.spyOn(queryClient, 'invalidateQueries')` on the client that `renderApp` returns, from before the header click, and counts only the calls with the query key of the members. It expects one such call: the reload, and none for the chip. That count alone cannot tell skip from share, because a chip load that shares the running loader joins the pending loader of the reload and runs it no second time. Before it releases the request, the test therefore also waits until the chip load resolved with the match of the member list not fetching: its `isFetching` is `false` when the chip load skips and `'loader'` when it shares. So the test fails when `supersedesReload` is constant `true`. Alternative: count `onBeforeLoad`. Rejected, because the chip load starts in both cases.
10. **Title.** The test is renamed to what it asserts, for example "skips the reload on a chip chosen after the reload of "Members" in the header resolved and before its request answered".
11. **Settled reload, then chips.** The test of decision 3 uses `counted`, `chooseInHeader('Members')`, `settled`, `openMoreFilters` and `chip`. It expects 2 requests for the members after the two chips have settled. With `endLoad` a no-op the load of the reload stays recorded, the first chip supersedes it and reloads, and the test fails.
12. **What "without them" means.** For the check in `startLoad`, without it means the line `if (superseded?.event === event) return` deleted. For `sameAddress`, without it means each of its three clauses deleted in turn, and the call replaced by the identity comparison `lastOnList !== location` it replaced. A check or a clause that keeps every test green under its mutation and has no path through the page that a test can reach goes, with the smallest edit to `index.tsx`. The commit that removes one says why no case needs it.
13. **No new helper without need.** New tests reuse the helpers above. A new helper gets a doc comment like its neighbours and no inline comment, as `dev/comments.py` checks.
14. **One listener per load.** Without the check of a repeated event, `startLoad` relies on hearing each load once. The router builds a new event per load and calls each subscription once, and the page subscribes once per mount and unsubscribes in the cleanup. If `startLoad` heard a chip load twice, the second call would record it as reloading, and the chip would send a request. A test leaves the member list for "Gatherings", comes back, chooses a chip and expects no further request, so it fails when the cleanup no longer unsubscribes `startLoad`. That path stands in for the second mount of `StrictMode` in development, which the tests do not render.
15. **Only a load of the member list is superseded.** A test chooses a chip while the gatherings load after "Gatherings" in the header. It expects no further request, the chip "Alto 3" on, the member list unchanged and no list of gatherings, as the scenario "Chip while another page loads" says. It fails without the clause `superseded.event.toLocation.pathname === '/members'` of `startLoad`.
16. **A render more per load.** `useMemberListAddress` stores the location by identity. The router builds a new location on every load, also on a reload of the same address, so the page renders once more per load before it commits. The output does not change, and no test can tell the two comparisons apart. This extra render is the accepted price for dropping `sameAddress`, as decision 12 asks.

None of these decisions is architecturally significant as ADR 0001 defines it, because tests and a scenario of the spec change nothing an operator or a running instance notices. No arc42 section is affected, since the change adds no concept and no building block, so the change drafts no decision record and no arc42 update.

## Risks / Trade-offs

- [The router changes when it resolves a reload in a later version] → The test of decision 1 then fails loudly at the idle wait instead of flaking, which points at the cause.
- [A later edit subscribes `startLoad` twice for one page] → The test of decision 14 fails, because the chip then sends a request.
- [Removing a guard changes behaviour in a path no test reaches] → A guard goes only when its mutation keeps every test green and no path through the page reaches it, as decision 12 says.
