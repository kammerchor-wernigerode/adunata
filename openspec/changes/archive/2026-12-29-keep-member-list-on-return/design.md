# Design

## Context

- `client/src/routes/_organizer/members/index.tsx` holds search, filter and page in `useState`. The chips come from the search parameter `sections`. The page returns to 1 when `chosenKey`, the sorted chips, changes.
- `MemberForm.tsx` navigates to plain `/members` on "Cancel" and in `done`, which "Save" and the deletion share. `$memberId/index.tsx` goes there too when the member does not exist, once in `loader` and once with `<Navigate>`.
- The breadcrumb "Members" of both forms comes from `destinationSteps.members` in `client/src/app/steps.ts`, and `client/src/app/Breadcrumbs.tsx` renders it as a link without search parameters. "Members" in the header is a link in `client/src/app/OrganizerNavigation.tsx`, which sidebar and dialog share.
- The [state of the client](../../../../docs/arc42/08-cross-cutting-concepts.md#state-of-the-client) puts state that outlives a page into Zustand, keeps search terms out of address and local storage and ends personal data in memory with the session.

## Goals / Non-Goals

**Goals:**

- One place in memory holds the state of the list, and each way back reads it.
- The rules for loads, chips and history of the member list stay as they are, with their tests.

**Non-Goals:**

- The state of other lists and the scroll position.
- Showing a member who no longer matches the search or the filters after a save.

## Decisions

### Settled by the issue

- "Cancel", "Save", the deletion and Back in the browser keep all four parts, on the form of a new member too where they exist.
- The link "Members" in the breadcrumbs keeps the state like "Cancel". The author answered this in a comment.
- "Members" in the header opens the unfiltered list.
- A page behind the end shows the last page that exists.
- The search term goes neither into the address nor into permanent storage. A store of Zustand in memory holds the state, and the chips also stay in the address.
- A form opened by its address returns to the unfiltered list.

### Store in the domain module `roster`

A new `client/src/roster/memberListStore.ts` holds search, filter, page and chips, without the middleware `persist`. The list reads and writes it in place of its three `useState`. The file cannot lie next to the route with the prefix `-`, because the header, the breadcrumbs and the router use it, and `structure/imports` refuses that import. The module offers the action that resets the store and the search parameters of the way back, `{ sections }` with chips and `{}` without.

The session storage would also survive a reload. It was rejected, because the issue decides for memory.

### Address decides about the chips

The list keeps reading its chips from the address. The store holds chips in two values, each written like the parameter `sections`, because their two uses need them at different times.

- `sections` is for the ways back, which put it into their address. Once members and sections are loaded, the list writes the chips that are on. Until then, and when a load fails, it writes the parameter of the address as it is. "Add member" works after a failed load too, and its way back must neither lose the chips nor bring earlier ones back.
- `sectionsOfPage` says which chips the kept page belongs to. The list compares it with the address and shows page 1 when the chips differ. It writes the chips that are on, and only once members and sections are loaded, so a failed load does not lose the page.

The comparison takes both values as the set of chips that the page offers now. So another order, a value that names no chip and a chip "No section" that disappears with the last such member all keep the page. A return with the same chips keeps the page, and Back to an entry with other chips shows page 1.

The loaded list keeps the chips that are on and not the parameter of the address. Otherwise a chip "No section" that disappeared would switch itself on again when the organizer returns after adding a member without a section. Without data the chips are unknown, so a way back after a failed load can carry a value that names no chip. The list ignores it, as it does in any address. The address of an older entry in the history stays as it is, so Back to it follows its chips.

A redirect from `/members` to the kept chips was rejected. It would turn chips on in an entry of the history that had none.

### Every way back carries the chips

"Cancel", `done`, both ways for a member who does not exist and the breadcrumb link use the same search parameters from the store. The breadcrumb link subscribes to the store, because the row of the breadcrumbs stays mounted between pages. Its text and its page stay the same, so "Steps stay with the page" in `user-interface` holds. The issue does not name the member who does not exist. That way joins the others, because the list would otherwise keep the search and lose the chips.

### The click in the header resets the store

The link "Members" in `OrganizerNavigation.tsx` resets the store in `onClick`. It ignores a click with Ctrl, Cmd, Shift or Alt, which the router leaves to the browser too, so a new tab does not clear the list of this one.

A mark in the state of the history entry was rejected. Back to an entry with the mark would clear the list again, although the organizer comes from a form.

### The state ends outside the members

`createAppRouter` in `client/src/router.ts` subscribes to `onResolved` and resets the store when `currentDestination` of the shown path is not `/members`. The event fires once the other page is rendered, so the member list does not change while that page loads. One listener covers another destination, a link such as the one from the list of sections and the end of the session. Sign-out and an expired session both open `/sign-in`, so the client needs no detection of its own.

The own member entry in the account menu opens a form of a member. From the member list it counts as such a form, and from another destination it returns to the unfiltered list.

### Limit of the page once the list is loaded

The list shows the smaller of the kept page and the number of pages, and turning starts from the shown page. Once members and sections are loaded, it writes the shown page into the store. Otherwise a list that grows again, for example by a new member, would jump to a page that the organizer had not left. Without data it writes nothing, because the number of pages is 1 then and the page would be lost.

### Architecture documentation and records

No section of arc42 changes. [Section 8](../../../../docs/arc42/08-cross-cutting-concepts.md#state-of-the-client) already names the place for this state and its end, and [section 5](../../../../docs/arc42/05-building-block-view.md#white-box-client) already describes `roster` as the place for code that several parts of the client share. No decision needs a record, because section 8 and ADR 0039 hold the subject and this change only applies them.

## Risks / Trade-offs

- [The listener in the router resets the store while the list is still visible] → It listens to `onResolved` and not to an event before the load. The tests of "Member list while another page loads" cover it with a search and a page.
- [A reset in the header while the address still holds the old chips writes those chips back] → The effect writes them back with page 1, and the new address removes them right after. Search and filter stay empty.
- [A store outlives a test] → `reloadStores` in `client/src/testing/stores.ts` resets the new store as well.
