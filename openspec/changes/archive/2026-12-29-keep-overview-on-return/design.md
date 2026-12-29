# Design

## Context

- `client/src/routes/_organizer/gatherings/$gatheringId/-components/Overview.tsx` holds the criteria (search, status, sections, beds, cars), the state of "More filters", "Sort by" and "Group by" in four `useState`. They end when the page unmounts. The component has no `key`, so they also survive a direct step from one gathering to another in the history.
- The member list keeps its state in `client/src/roster/memberListStore.ts`, a store of Zustand in memory. `client/src/router.ts` resets it on `onResolved` once a page outside the members is shown.
- The pages that lead away lie below `/gatherings/$gatheringId/`, except the line-up of a project. `AddMember.tsx` opens that one as `/projects/$projectId/line-up?gathering=<id>`, and the page returns to the gathering in this search parameter. No other link sets the parameter.
- The [state of the client](../../../../docs/arc42/08-cross-cutting-concepts.md#state-of-the-client) puts state that outlives a page into Zustand, keeps search terms out of address and local storage and ends personal data in memory with the session.

## Goals / Non-Goals

**Goals:**

- One place in memory holds the state of the overview, and every way back finds it there without a change to the pages that lead back.

**Non-Goals:**

- The folds on the page of a project, the scroll position and the fold of the staffing block, which the device already remembers.
- Showing a member who no longer matches the filters after a change.
- The state of the overviews of several gatherings at once.

## Decisions

### Settled by the issue

- The search, all filters, "Sort by" and "Group by" stay on a return from one of the named pages, on every way back.
- The state belongs to one gathering. Opening the gathering anew and a reload start with the defaults, with the default grouping by section.
- The search term goes neither into the address nor into permanent storage.
- The solution of the member list is reused.

### "More filters" is kept too

The issue leaves this open. An organizer who opened the disclosure to switch chips finds it as it was, which matches "the list as the organizer left it". It costs one more field in the store.

### Store in the domain module `participation`

A new `client/src/participation/overviewStore.ts` holds the id of the gathering, the criteria, the state of "More filters", the sorting and the grouping, without the middleware `persist`. The router uses it, and `structure/imports` refuses an import from a folder with the prefix `-`, so it cannot lie next to the overview. The overview belongs to the context Participation.

The types of these fields, such as `Criteria`, `Sort` and `Grouping`, move from `rows.ts` into the store file, because a domain module may not import from a route. The functions of `rows.ts` stay where they are.

### The store names its gathering

The overview reads the kept state only when the id in the store is its own, and otherwise the defaults. A change to the overview of another gathering starts from the defaults and replaces what the store held. The reset in the router alone is not enough, because `onResolved` fires after the new page is rendered, so the overview of the next gathering would show the state of the last one for a moment.

A map with one state per gathering was rejected. The state ends on every page outside the gathering, so there is never a second one to keep.

### The router ends the state

The listener on `onResolved` in `client/src/router.ts` that resets the member list also resets the overview, unless the shown page belongs to the gathering in the store. A page belongs to the gathering whose id is its path parameter `gatheringId`. The line-up of a project belongs to the gathering in its search parameter `gathering`. The rule names the route of that page, because the router also keeps parameters in `search` that a route does not know, so any page could carry `gathering` in its address. The last entry of `router.state.matches` holds the route and both parameters. This one rule covers the gathering list, the page of a project, another gathering, the other destinations and the end of the session, because sign-out and an expired session both open `/sign-in`.

The page of a project is not a page of the gathering, although the overview links to it. The issue names it as a place from which the gathering opens anew. So Back from that page shows the defaults as well.

The ways back need no change. They already open `/gatherings/$gatheringId`, and the address carries nothing of the state, unlike the chips of the member list. The links in the header need none either, because "Gatherings" opens the gathering list, which ends the state.

### A chip that disappeared stays off

`withAvailableSections` drops a chosen section that the overview no longer offers, but only from what it shows. With a state that lives longer, the chip would switch itself on again when it is offered again. The overview therefore writes the available sections back into the store once its data is loaded, as the member list does. Without data it writes nothing. While no section exists, the overview offers no chip of the group "Sections", so "No section" drops out as well.

### Architecture documentation and records

No section of arc42 changes. [Section 8](../../../../docs/arc42/08-cross-cutting-concepts.md#state-of-the-client) already names the place for this state and its end, and [section 5](../../../../docs/arc42/05-building-block-view.md#white-box-client) already describes `participation` as the place for code that several parts of the client share. No decision needs a record, because section 8 and ADR 0039 hold the subject and this change only applies them.

## Risks / Trade-offs

- [`showMissingBeds` and `filterFromStaffing` move the focus right after a state change inside `flushSync`] → A change to the store renders synchronously there too. The existing tests of the missing bed and of the staffing block cover the focus.
- [A store outlives a test] → `reloadStores` in `client/src/testing/stores.ts` resets the new store as well.
