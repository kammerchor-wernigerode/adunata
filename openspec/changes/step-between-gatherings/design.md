# Design

## Context

See proposal.md for the motivation. The page is `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx`. Its head is a column of place, `PageTitle` with "Edit gathering" and the day strip. Its loader starts all requests through `loadPage`, which waits for the secondary ones for at most 1 second after the press.

`GET /api/gatherings` returns `upcoming` with the earliest first and `past` with the latest first. The split follows the last day, so joining the two lists does not give the order by start: a long gathering that still runs can start before one that has ended. `byFirstDay` in `gatherings/-components/projectGroups.ts` already compares by start and then by id, as the server does.

## Goals / Non-Goals

**Goals:**

- Find the neighbours in the client from the list that the API returns.
- Keep the row in the same place on every gathering, so that repeated steps need no search.

**Non-Goals:**

- Stepping within a project, keyboard shortcuts and links on the pages below a gathering.
- A change of the API.

## Decisions

### Answers of the author

The issue and its comments decide these points:

- The links run through all gatherings, no matter whether the organizer came from a project or from the list.
- They include cancelled gatherings and cross between upcoming and past ones.
- A link without a target is disabled and not hidden.
- Each control is a link with an arrow and the title of its target, shortened with an ellipsis if needed.

### Neighbours from the list in the client

A pure function beside the page takes the list and the id. It joins `upcoming` and `past`, sorts them with the exported `byFirstDay` and returns the gathering before and after the id. An id that the list does not hold has no neighbours. The function must treat this case on its own, because an index of -1 would otherwise make the first gathering the next one.

An endpoint for the neighbours was rejected. The list is already there for organizers who come from it, and a second place would have to repeat the order.

### A row above the place

The row is the first element of the head, inside its column, with two equal columns. The next link sits at the right end of its column. The height of the head differs between gatherings, so a row below it would move with each step. A place beside "Edit gathering" was rejected, because the links are no page action, that button is missing on finished gatherings and a phone has no room there. Above the heading, "Edit gathering" also stays the first control after it.

The row takes the place that "Steady frame between pages" of `user-interface` gives the place line today. That requirement changes with it, so the row stands where other pages have their main heading.

The text of a disabled link wraps instead, because no full title stands behind it and a cut label says nothing. Two lines of 0.875rem fit into the height of the row. With text at 200 % on a phone the text needs more lines, so the row grows there and shrinks again when a late list brings the titles. A readable text counts more than the steady height in that case.

The title is cut in an element of its own beside the arrow, and both the column and that element may shrink. The breadcrumbs show the pattern for a link with `ArrowLeftIcon` and a height of 2.75rem.

### Disabled link through the router

`Link` of TanStack Router with `disabled` renders a link without an address and with `aria-disabled`, as "Cancel" on the line-up page does. It takes no focus and loads nothing ahead. The muted look follows `lockedLink`, without the border and fill that belong to a button. The label is "Previous gathering" or "Next gathering", because no title exists.

### Disabled while the list is missing or has failed

The list joins the secondary requests of the loader, and the page waits for it within the first second. So the links are normally complete when the page appears. After that second they are disabled until the list arrives.

A skeleton was rejected. It would need the announcement and the shortest time of an area for one line, and the height stays the same without it. A failure notice was rejected too, because the breadcrumb "Gatherings" leads to the list, which reports the failure and offers the retry. `availableData` reads the query without throwing, so a failed list never replaces the page by its error notice.

The same holds when a list that is there fails to load again. The page does not count it among the data that decide about the warning about the last state, so the links keep their targets without a warning. "Failures without a message" of `user-interface` lists the data that fail this way, and the list of gatherings joins them.

The change `handle-each-error-class` adds that requirement, so it must be archived before this one.

`GatheringSkeleton` gets a row of the same height, so that the place and the title do not move when the gathering arrives.

### Existing refresh is enough

The forms and the actions that create, change, cancel or delete a gathering already invalidate the list. The page adds no refresh of its own. Cancelling and taking a member back start this load without waiting for it, because the page now observes the list and a slow answer would otherwise keep a finished action running. After a step the focus goes to the main heading, as after every change of the page.

The list of gatherings waits for its data when it opens, so a load that runs at that moment would hold it back. After a deletion the client therefore takes the gathering out of the loaded list, opens the page with it and loads the list again afterwards. A loader that never waits for a loaded list was rejected, because the list would then open with outdated entries after every other change.

The list also holds the span of each project and whether it is past. The client works both out again from the remaining gatherings for the projects of the deleted one, and it sorts the past projects by their last day, because the list groups them by year. The order of the current projects stays until the list has loaded again, because it depends on days of creation that the API does not return.

The page of the deleted gathering still shows until the list has opened. Its links read the list from before the deletion, so they do not turn into disabled links for that moment.

"No failure after deleting a gathering" assumed that the list always loads before it opens. It now tells a list that the client holds from one that never had an answer.

A cancellation that finds the gathering deleted opens no list. The question stays open and says so, as `handle-each-error-class` decides for every action.

### Architecture documentation

- Section 8, cross-cutting concepts, says that all secondary data belong to an area with its own failure. It gains the exception for data that only give a link its target. The link is disabled until they are there, and no failure shows.
- No other section changes. The page keeps its place in the building blocks.
- No decision needs a record, because section 8 holds the only one that concerns the architecture.

## Risks / Trade-offs

- [One overview now follows another directly in the history, so Back could show the notice about invited members on the wrong page] → `InvitationActions` reads it with `useArrivalNotice`, as it reads its other notices, which clears it from the history entry.
- [After a failed or slow reload the links keep the targets of the last list] → Accepted, because section 8 counts such data as loaded and nearly every old target still exists. A target that was deleted opens the page for a missing record, which leads to the list.
- [A failed list looks like a gathering without neighbours] → Accepted, because the links are a shortcut and the list stays one press away.
- [Sighted people cannot read a cut title in full] → Accepted, because the author asked for the ellipsis and the target shows the whole title.
- [Existing tests render the page without an answer for the list, or count its links] → They get an answer for the list where they need one.
