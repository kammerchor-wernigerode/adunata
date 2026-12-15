## Context

`client/src/routes/_organizer/members/index.tsx` reads the chosen chips with `useRouterState` from `state.location.search` and the name of a deleted member from `state.location.state.deleted`. During a navigation `state.location` is already the address of the target, while the member list stays mounted until the target's loader finishes. The target's search holds no `sections`, so the chips drop, the page returns to 1 through the `pagedSections` check and the effect announces the count of all members. The alert disappears the same way.

The page read `Route.useSearch()` before. That follows the committed match, which lags behind a navigation until `beforeLoad` of `client/src/routes/_organizer/route.tsx` has checked the session. A second chip clicked in that time dropped the first, so the page moved to `state.location`. The router keeps the shown address in `state.resolvedLocation`, which lags the same way as the committed match and which `client/src/components/RootLayout.tsx` already reads.

The route sets `shouldReload: false`. In the installed `@tanstack/router-core` (`load-client.ts`, `createLoaderTask`) a successful match reloads when `shouldReload` is true, or when it is undefined, the match is stale and the navigation goes to the same href, enters the route or changes the match id. With `shouldReload: false` nothing reloads, so "Members" in the header on the open member list runs no loader, and `useListMembers` only fetches on mount or after its `staleTime` of 10 s from `client/src/lib/queryClient.ts`. The loader uses `prefetchQuery`, which sends no request while the cached list is fresh.

The test "adds up two chips chosen while the session reloads" in `members.integration.test.tsx` calls `answer?.()` only after its assertions, so a failing assertion leaves the held session request open and the run waits for its timeout.

## Goals / Non-Goals

**Goals:**
- Keep chips, page, count, status region and alert of the member list while another page loads.
- Keep both behaviours of the section filter that read the pending address: chips that add up during the session check and the disclosure that opens with a later address.
- Load the members again when "Members" in the header is chosen on the open member list.
- Release the held request of the repaired test also on failure.

**Non-Goals:**
- The width measured before the first paint (#256), the colour of the filter controls (#257) and the numbers of members per section (#235).
- Pages that read an alert or a choice from the history state of `state.location`, such as `settings/sections/index.tsx`, `useArrivalNotice` and `InvitationActions.tsx`. The issue does not ask about them.
- Search, "Show" or the page in the address.

## Decisions

Every point under Decisions in issue #261 is a decision of this change and the builder follows it as written: the member list keeps its chips, its page and its announced count until another page is shown, and leaving it changes nothing an organizer sees or hears on it. A test opens another page from a filtered member list with a slow loader and checks chips, page and status region while it loads. Choosing "Members" in the header on the open member list loads the members again and a test proves it. The test named in the issue releases its held request also when an assertion fails. `member-roster` gains a scenario for the disclosure that opens with a later address and one for two chips chosen while the session reloads. None of the decisions below is architecturally significant, because each stays inside one page of the client and neither an operator nor the server notices it.

1. **Which address the page reads.** The page reads the pending address `state.location` while its pathname is still `/members`, and the shown address `state.resolvedLocation` otherwise. A chip change and Back or Forward within the member list stay on `/members`, so they keep working from the pending address. Leaving for another path keeps the shown address, so chips, page, count and alert stay. On the first load `resolvedLocation` may be missing, and then the pathname of `location` is `/members` anyway. The same selection serves `sections` and `deleted`. A small helper in `index.tsx` holds it. Alternative: `state.resolvedLocation` alone. Rejected, because it lags until the session check answers and breaks chips that add up. Alternative: remember the last value in React state. Rejected, because the router already holds both addresses.
2. **Reload from the navigation.** `shouldReload: false` gives way to a function that reloads when the navigation stays on the member list (`cause` `stay`) and the target address was not written by a chip. A chip change marks its address with `sectionChip` in the history state, typed in `client/src/router.ts`, and the link "Members" in the header carries no such mark. The href alone cannot tell them apart, because turning off the last chip of `/members?sections=3` and choosing "Members" there both lead to `/members`. A function `shouldReload` also replaces the router's own reload of the same href, so it covers "Members" on an unfiltered list too. The loader calls `queryClient.invalidateQueries` for the member list before its prefetch when it runs with the cause `stay`, so the 10 s of `staleTime` do not swallow the request. A preload has the cause `preload` and invalidates nothing. Back or Forward to an entry of the member list without the mark loads the members again, which costs one request and changes nothing shown. Alternative: compare the target href with the shown address. Rejected, because of the last chip above. Alternative: drop `shouldReload` and rely on the router's defaults. Rejected, because a chip change replaces the address and would rerun the loader, and the prefetch of fresh data sends no request.
3. **Repaired test.** The test releases the held session request in a `try`/`finally` around its assertions, or with `onTestFinished`, so a failed assertion ends the test at once.
4. **Other pages with a filter in the address.** The invite page, the page for a new gathering and the line-up page read their search with `Route.useSearch()`, which follows the committed match and keeps its value while another page loads. The builder checks each with a slow loader of a target page and fixes and tests only a page that shows the effect. Intake found none that reads `state.location.search`.
5. **Spec deltas.** The requirements "Disclosure of the section filter" and "Section filter in the address" live in the merged but not archived change `filter-members-by-section`. This change modifies them with their full text and every scenario from that change and adds one scenario each.

### Architecture documentation

No section of `docs/arc42/` changes. The building block `members` keeps its responsibility, and the change adds no concept, interface or quality goal. No decision record is drafted.

## Risks / Trade-offs

- [Archiving both changes applies two MODIFIED blocks of the same requirements] → archive `filter-members-by-section` first, then this change, whose blocks hold the full text of both.
- [The reload rule depends on what the installed router passes to `shouldReload`] → tests prove that "Members" sends a request and a chip sends none, so an update of the router that changes it fails the tests.
- [A slow loader in jsdom is hard to hold] → hold the response of `GET /api/gatherings` with a promise as the repaired test holds the session, and release it in `finally`.
