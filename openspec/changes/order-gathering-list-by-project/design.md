# Design

## Context

See proposal.md for the motivation.

- `GET /api/gatherings` in `server/src/gatherings.rs` returns `GatheringList` with `upcoming` by first day and `past` with the latest first. Each `Gathering` already carries `projectIds`. The response names no project.
- `server/src/projects.rs` reads every project with `SUMMARY`, orders them with `compare` and returns them from `GET /api/projects` as `Project` with `firstDay`, `lastDay`, `gatheringCount` and `past`. Current projects come in the order the issue asks for, then past projects with the latest last day first. `project_gatherings` reads a project's gatherings and their other projects in one `REPEATABLE READ, READ ONLY` transaction.
- `client/src/routes/_organizer/gatherings/index.tsx` draws the page head with "Create project" and "Create gathering", the notice after a deletion, `LoadFailed` and two `GatheringSection` with `GatheringList` and `PastYears`. `PastYears.tsx` draws the years as `Collapsible` with the button inside an `h3`. `pastYearsStorage.ts` keeps the open years under the fixed key `adunata.past-years`.
- `client/src/components/GatheringList.tsx` already draws "also in" from an optional `otherProjects` of each row, as the page of a project uses it.
- The members page builds the choice "Show" from `RadioGroup` with `variant="chip"`, `RadioGroupChip` and an `aria-label`.
- `ProjectForm.tsx` refreshes only the queries under `/api/projects` after a save. Deleting a project already refreshes `/api/gatherings` too.

## Goals / Non-Goals

**Goals:**
- One load builds both orders.
- The list by date keeps its behaviour and its storage key.
- Reuse the rows, the year boxes, the chips and the storage helpers that exist.

**Non-Goals:**
- No line "Part of" in the list by date. A later issue adds it.
- No "also in" outside the groups of projects.
- No order in the address of the page. Only the device remembers it.
- No list of projects of its own and no entry "Projects" in the header.
- No counts of a line-up in the head of a group.
- No change to projects, their order or span, or the page of a project.

## Decisions

### Decisions of the issue

The issue settles these points, and the change keeps each as it stands. None of them is architecturally significant, because each shapes a page of the client that no operator or running instance notices.

- The choice "Order", in German "Ordnen", with "By project", in German "Nach Projekt", and "By date", in German "Nach Datum", stands below the head of the page and the notice after a deletion. It uses the chips of the choice "Show" on the list of members as a `radiogroup` with arrow keys and one stop for Tab, and the focus stays on it after a change.
- The choice appears as soon as one project exists. Without a project the list stands by date and shows no choice.
- "By project" is the default. The device remembers the chosen order under a key of its own and opens the list in it, also on the way back through the entry "Gatherings" of the header.
- "By date" is the list of today and keeps the key `adunata.past-years`.
- "Create project" and "Create gathering" stand in the head of the page in both orders.
- "By project" has the sections "Current projects", "Without project" and "Past projects", each with an `h2` and "None yet." when empty.
- A current project is a group in the order of current projects with an `h3` head that holds the name as its only link, in the serif at 650 and 16 px, with the span or "No gatherings yet" muted next to it, and all its gatherings by first day below.
- A gathering in two projects stands under both, and its row names the other projects as "also in {names}", joined as places are joined.
- "Without project" holds the upcoming gatherings without a project and below an `h3` "Past" their past ones in years, each year button inside an `h4`, with the open years under a key of their own.
- "Past projects" holds the past projects in years by the year of their last day, each year a `Collapsible` with its button inside an `h3`, its number as "1 project" or "2 projects" and its open years under a key of its own. Each project in a year is a group with an `h4` head that is a link.
- `GET /api/gatherings` or a call next to it returns the projects of each gathering and the projects without a gathering for one load, and stays for organizers only.

### Decisions where the issue is silent

- The choice is named by `aria-label` only, as the choice "Show" on the list of members is, and has no visible label. Not significant, because it is a detail of one page.
- The `h3` "Past" under "Without project" uses the sans serif at the weight 600, like the sub-heading "Upcoming" on the page of a project, because it is a sub-heading inside a section and not the head of a group. The `user-interface` delta names it in "Typefaces" and "Type". Not significant, because it is a detail of one page.
- The address of the page holds no order. Only the device remembers it, because the issue asks for no address and a link with an order has no use yet. Not significant, because it is a detail of one page.
- Several names in "also in" stand by name ignoring case, in the order of the language the organizer reads. The page of a project takes the order of the database, which matches it for names without accents. Not significant, because it is a detail of one page.

### Decision 1: `GET /api/gatherings` carries every project

`GatheringList` gains `projects: Vec<Project>`, every project in the order of `GET /api/projects`. `server/src/projects.rs` offers that ordered list as one `pub` function taking a connection and today, and both `list_projects` and `list_gatherings` call it. `list_gatherings` reads gatherings and projects in one `REPEATABLE READ, READ ONLY` transaction like `project_gatherings`, so every id in `projectIds` names a project of the same response. The client joins rows to projects by `projectIds` and builds every group, the years and "also in" from this one response. The issue left the shape open.

Alternative: the loader of the page fetches `GET /api/projects` next to `GET /api/gatherings`. Rejected, because the issue asks for one load and two requests can disagree about a project deleted between them.

Alternative: the server returns the groups ready made. Rejected, because the list by date needs the flat lists anyway and the client already holds the order of the server.

Significance: not significant. The response gains a field that only the client reads, and no operator or running instance notices a difference.

### Decision 2: `gatherings` depends on `projects`

The module `gatherings` calls the list function of `projects`, which already depends on `gatherings`. The dependency becomes mutual, as between `access` and `members`. ADR 0007 restricts no direction.

Alternative: move the route `GET /api/gatherings` into `projects`. Rejected, because the gathering list stays the responsibility of `gatherings`.

Significance: not significant. It is the inner structure of the server, which no operator notices.

### Decision 3: the client builds the groups in one pure module

A pure module next to the route, `-components/projectGroups.ts`, turns a `GatheringList` into the sections by project:

- current projects in the order of the response, each with all its gatherings of `upcoming` and `past` sorted by first day and id
- the upcoming and the past gatherings without a project, in the order of the response
- the past projects grouped by the year of their last day, in the order of the response, which already puts the latest last day first
- for each row in a group the names of the other projects of its gathering, sorted by name ignoring case but not accents with a collator for the language of the page, so the order does not depend on the locale of the browser

A unit test without I/O covers it.

Significance: not significant. It is code structure of the client.

### Decision 4: components

- `GatheringOrder.tsx` draws the choice "Order" as `RadioGroup` with `variant="chip"` and two `RadioGroupChip`, named by `aria-label` as the choice "Show" on the list of members is. The choice has no visible label, as the members page has none. It stays mounted across both orders, so the focus stays on it after a change.
- `ByDate.tsx` holds today's two `GatheringSection` from `index.tsx`.
- `ByProject.tsx` draws the three sections, each as `GatheringSection` with its `h2` and "None yet." when empty. `GatheringSection` takes whether it is empty instead of a list of gatherings, since a section by project may hold projects. "Without project" counts as empty only without any gathering without a project. With past ones only, it draws "None yet." above "Past" itself.
- `ProjectGroup.tsx` draws the head, an `h3` or `h4` with the name as the only link and the span muted beside it in a wrapping flex line, and below it a `Section` with `GatheringList`. A group with an `h4` head stands inside the box of a year, so its rows join that box below a border instead of forming a `Section` of their own, as the prototype draws it. A nested `Section` would run edge to edge on a narrow page and be cut by the box. A project without a gathering draws its head only. The span uses `formatSpan` as the page of a project does.
- `PastYears.tsx` takes the heading level of its year buttons and the storage key. The list by date passes `h3` and `adunata.past-years`, "Without project" passes `h4` and its own key.
- The box of one year moves out of `PastYears.tsx` into `YearBox.tsx` with the year, the label of the number, the heading level, open state and content. `PastYears.tsx` and the years of "Past projects" both use it, so the two look the same.

Significance: not significant. It is code structure of the client.

### Decision 5: keys of the device storage

|Key|Holds|
|-|-|
|`adunata.gathering-order`|`"project"` or `"date"`|
|`adunata.past-years`|open years of the list by date, unchanged|
|`adunata.past-years-without-project`|open years of "Without project"|
|`adunata.past-project-years`|open years of "Past projects"|

`pastYearsStorage.ts` takes the key as a parameter. `orderStorage.ts` reads and writes the order in the same way, inside `try`, so a failing storage leaves "By project" and the latest years open. Any value other than `"date"` reads as "By project". Without a project the page ignores the stored order and stands by date, but keeps the stored value.

Significance: not significant. The storage lives in the browser of an organizer, and no operator or running instance notices it.

### Decision 6: the gathering list refreshes after a project is saved

`ProjectForm.tsx` refreshes `/api/gatherings` next to `/api/projects` after a save, as it already does after a deletion. `GatheringForm.tsx` does the same when a save is refused because a project was deleted meanwhile. Otherwise a new, renamed or deleted project shows as it was until the cache expires.

Significance: not significant. It is behaviour inside the client.

### Decision 7: the gathering list gains requirements of its own

The issue asks that "Gathering list" gain the order by project. The delta keeps "Gathering list" for the list by date, the choice of the default and the actions, and adds one requirement for each further behaviour, so each stays readable and testable on its own.

Significance: not significant. It concerns the specs only.

### Architecture documentation

- `docs/arc42/05-building-block-view.md`: the diagram gains the edge `gatherings --> projects`. The paragraph on dependencies says that `gatherings` depends on `projects`, because the gathering list names every project in its order. The row of `gatherings` names the projects it serves with the list and gains `projects` in "Depends on".
- No other section changes. The list reads no further table itself, and the storage of the device is no concept of its own.

No decision is architecturally significant, so the change drafts no record in `docs/decisions/`.

## Risks / Trade-offs

- [The response grows by every project, also past ones, with descriptions that no group reads] → A project is a short row and a description at most 2,000 characters. Ensembles have tens of projects over the years, not thousands, and the list already returns every past gathering with its description. One type `Project` keeps the order and the span in one place, so a summary type of its own is not worth it.
- [Groups repeat a gathering in two projects, so the page grows] → The issue wants it, and "also in" tells the reader why the row stands twice.
- [Narrow layout cannot be tested in jsdom] → An end-to-end test measures the reflow of the list by project at 320 px and at 390 px with text at 200 %, as `client/e2e/invitation.e2e.ts` measures other pages. Where Docker is missing, the builder judges the classes `min-w-0`, `wrap-anywhere` and `flex-wrap` from the code and the CI job `e2e` runs the test.
- [The `user-interface` delta copies "Typefaces" and "Type" from the unarchived change `add-projects`] → Archive `add-projects` before this change or in the same pull request, since this delta builds on its text of both requirements.
- [Changing `GatheringList` breaks every mock of `GET /api/gatherings`] → The tasks name each test file that mocks it.
