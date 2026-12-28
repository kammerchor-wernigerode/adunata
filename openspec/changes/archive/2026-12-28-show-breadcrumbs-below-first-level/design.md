## Context

`client/src/app/PageFrame.tsx` draws the frame of the organizer area. `PageBody.tsx` holds the container `page`, the main area and the footer, and the main area carries the padding above the heading. `destinations.ts` lists the three destinations. `RootLayout.tsx` focuses the main heading after a change of the page.

The router has no pending component. A first load therefore paints no frame until the page has loaded, and a change of the page keeps the old page on screen until the next one has loaded. `state.location` names the opened page at once, and the destinations of the sidebar already follow it. `RouteError` appears for a loader that fails and also for a page that throws while it renders, as `dataOf` does after a later request fails. In the second case every match of the router still counts as successful.

The changes `give-organizer-area-one-frame` and `move-navigation-into-sidebar` are merged and not archived. This change modifies two requirements of the second one, "Steady frame between pages" and "Landmarks and order of the focus". It has to be archived after both. Until then `openspec validate` notes that archiving would not find them.

## Goals / Non-Goals

**Goals:**

- One component renders the breadcrumbs, and no page passes anything up to the frame.
- A route that is added without steps is noticed by a test.

**Non-Goals:**

- The skip link (#599), two groups side by side (#600) and the content of the page for an unknown address (#602).
- A new state of the main area while a page loads. The old page stays on screen as today.
- A second navigation beside the forms of the settings.

## Decisions

### Decisions of the issue

The steps of each page, the row on every page, the limit of 34rem, the height of the link, wrapping, the state while a page loads or fails, the landmark, the component of shadcn and the widths to check are as the issue and the specs of this change state them.

### A route states its steps in `staticData`

Each of the 22 routes below the first level states its whole trail as a list in `staticData` of its `createFileRoute`. `client/src/app/` declares the type of that entry and the steps that several routes share, which are the three destinations, one gathering, one project and the list of sections. The destinations take text and route from `destinations.ts`. A step names its route and either a text of the catalog or a query together with a function that reads the name from its answer. A name may also need a text around it, as "Invitation of {name}" does. `staticData` is what TanStack Router offers for facts about a route, and it stays outside the split code of a page.

|Step|Query|
|-|-|
|One gathering|`getGetGatheringQueryOptions`|
|One project|`getGetProjectQueryOptions`|
|One invitation|`getOverviewQueryOptions`, the row with the id of the invitation|
|One member in a project|`getGetLineUpEntryQueryOptions`|
|One member|`getListMembersQueryOptions`|
|One section|`getListSectionsQueryOptions`|

The layout route `/gatherings/$gatheringId` gets no steps, because the router also matches it for an unknown address below a gathering.

Rejected: building the trail from the nested matches. The page of a gathering is an index route beside its form and not above it, and `/projects` has no page at all. Also rejected: a table of all routes in `client/src/app/`. A new page would then need an edit far from its route. Also rejected: a context that each page fills. The trail would be missing exactly while a page loads or fails.

### The frame reads names from the cache and never asks for them

The breadcrumbs observe the queries of the steps with `enabled: false`. They show a name as soon as the loader of the page has it and follow a rename. They send no request, so they cannot ask for a gathering that was just deleted or repeat a request that failed.

A name counts as known only when the cached answer has status 200. The reader must not use `dataOf`, because `dataOf` throws for any other status and would take down the frame around the error page.

### The trail belongs to the opened address

The breadcrumbs take the route from the path of `state.location`, for example through `getMatchedRoutes` of the router, as the destinations of the sidebar do. An address with a rest that no route matches has no trail. While another page is still on screen, that is while the last shown match belongs to another path, the step of the opened page itself is missing and the others are links. A change of the search or a reload on the same path does not count, so the step "Check" of an invitation leaves the trail alone.

The old page is still visible meanwhile. The breadcrumbs then agree with the current destination in the sidebar and with the address, and the way up is there at once.

Rejected: the trail of the page still on screen. The state that the issue describes for a page that loads would never appear.

### The error page tells the frame

The step of the page itself is also missing while `RouteError` shows. The state of the matches does not tell this for a page that throws while it renders. The content of `RouteError` therefore reports to the frame while it is mounted, through the context that already tells it the kind of the frame. The content stands inside a frame in both cases, also when `RouteError` draws the frame itself after a failed check of the session. The report takes effect before the browser paints.

The own step is left out even when its text is fixed, as "Edit" is. The issue asks that all steps are links then, and a link from a page to itself leads nowhere.

A page that shows its heading and only a notice for one part, as the forms of the settings do, counts as shown and keeps all steps.

### One list for both widths

The page holds one ordered list. Below 34rem a query on the container `page` hides every step but the last link and shows the arrow. Hidden steps have `display: none`, so a screen reader and Tab skip them too. The value comes from `--container-reading`, which already holds 34rem.

Rejected: `useWidthInRem`. No other part depends on this width, and a container query needs no script.

### Row and place

The row stands in `PageBody` inside the container `page` and before `main`, only for the frame of the organizer area. It has the width and the margins of the frame. It replaces the padding above the heading, so the main heading starts at the lower edge of the row. The room of 1rem above the row in the wide form stays. On a page without breadcrumbs the row is an empty element without a role, because an empty navigation would mislead a screen reader. The narrow frame keeps its padding and has no row.

### Component of shadcn

The command line tool adds `breadcrumb`. The file keeps only the parts in use and drops the ellipsis. Three things differ from the generated code. The name of the landmark comes from the catalog. The last step is plain text without `role="link"`, `aria-disabled` and `aria-current`, because it is no link. The links keep the look of every other link. The separator stays hidden from screen readers as generated. The icons `ChevronRightIcon` and `ArrowLeftIcon` come from the icon library in use.

### Texts

|Key|English|German|
|-|-|-|
|`breadcrumbs-label`|Parent pages|Übergeordnete Seiten|
|`breadcrumbs-edit`|Edit|Bearbeiten|
|`breadcrumbs-line-up`|Line-up|Mitwirkende|

All other fixed steps use the texts that exist, namely those of the destinations, `gathering-new-title`, `project-create-title`, `invite-title`, `invitation-page-title`, `member-new-title`, the titles of the tables of settings, `sections-title` and `section-new-title`.

### Documentation

No decision needs a record. The place of the breadcrumbs in the client belongs to section 5 and the rule for every page to section 8, and none changes an existing record.

|Section|Change|
|-|-|
|5, white box client|`app` also holds the breadcrumbs. A route states their steps.|
|8, rules of the client|A new row says that each route below the first level states its place in the fixed order of the pages and that the frame reads the names from the answers the page has loaded, with the reason.|
|12|"Breadcrumbs" is new.|

## Risks / Trade-offs

- [While the next page loads, the breadcrumbs already belong to it and the old page is still visible] → The current destination in the sidebar behaves the same way today.
- [Long breadcrumbs wrap and move the heading down] → Decided in the issue, because a name is never cut.
- [An observer without requests still counts as an observer of its query] → It is disabled, so `invalidateQueries` does not load the query for it. The test of a deleted gathering covers it.
- [Existing tests look for a link "Gatherings" or for the title of a gathering in the whole page and now find two] → One task narrows them to the landmark they mean.
- [Screen readers, real devices, Firefox and Safari stay unchecked] → The pull request names them as open.
