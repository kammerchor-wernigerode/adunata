## Context

See proposal.md for the motivation. Sections are the closest pattern for the project itself: `server/src/sections.rs` with `server/migrations/0008_create_sections.sql` holds a name of 1 to 100 characters that is unique in any case and answers a taken name with the code `taken` and the stored name as `conflict`. `client/src/routes/_organizer/settings/sections/-components/SectionForm.tsx` and `DeleteSection.tsx` show the form, the notice through the state of the navigation and the deletion with `client/src/hooks/useWithdrawPeriod.ts`. `RootLayout.tsx` focuses the element with `data-arrival-focus` after a change of the path. `server/src/gatherings.rs` keeps the gathering and serves the gathering list with `ListedGathering`. `client/src/components/GatheringList.tsx` draws the rows and `client/src/routes/_organizer/gatherings/-components/PastYears.tsx` the collapsed years. `server/src/invitations.rs` invites only under the lock of the gathering row that `gatherings::find_for_update` takes.

## Goals / Non-Goals

**Goals:**
- A project as a record of its own, the membership of gatherings in projects with its rules, and the form, deletion and page that issue #163 describes.
- The field "Projects" in the form of a gathering, and the way from the page of a project to a new gathering and back.
- Reuse the section and member patterns for validation, notices and deletion, and the rows of the gathering list on the page of a project.

**Non-Goals:**
- Everything the issue lists as out of scope, among them the order of the gathering list by project, the line "Part of", the line-up, asked members, mails of a project, the preview in the field "Projects", the step "Check the change", a header entry and a list page of projects.

## Decisions

### Rules the issue settled
The change keeps the decisions of the issue as they are: the data of a project, the rules of its name and description, membership, span, past and current, the next gathering, the order of current projects, who may join, that no action on a project sends a mail, that deleting a project keeps its gatherings, the header, the two actions of the gathering list and every text and state of form, deletion, page and field "Projects".

### Table `projects`
Migration `0011_create_projects.sql` creates `projects` with `id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`, `name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100)`, `description TEXT CHECK (char_length(description) <= 2000)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` and the unique index `projects_name_ignoring_case` on `lower(name)`. `created_at` orders the projects without a gathering, newest first. An empty or blank description is stored as `NULL`, as the gathering does with its description. Alternative: a column `position` as sections have. Rejected, because the order of projects comes from their gatherings.

### Table `gathering_projects`
Migration `0012_join_gatherings_to_projects.sql` creates `gathering_projects` with `gathering_id` and `project_id`, both `BIGINT NOT NULL` with a foreign key that deletes the row with its parent, the primary key on both and an index on `project_id`. Deleting a project so removes only its memberships and keeps every gathering with its invitations and responses. The module `gatherings` writes the table, because the projects of a gathering are data of the gathering and its form saves them. A second migration keeps `0011`, which the pull request already published, unchanged. Alternative: an array of project ids in `gatherings`. Rejected, because a deleted project would leave stale ids that no foreign key removes.

### Projects of a gathering in the API
`Gathering` gains `projectIds`, the ids of its projects in ascending order, and `invited`, whether any member is invited to it. `GatheringInput` gains `projectIds`. An absent list means no project, as an absent description means none. Only organizers read `Gathering`. The page behind a personal link uses `InvitedGathering`, so members see no project.

### Rules of joining
`create_gathering` and `change` of `server/src/gatherings.rs` check the named projects in the transaction that writes the gathering. They lock the rows of the named projects with `FOR SHARE`, so no project disappears before the memberships are written. Each named project that no longer exists answers `deleted` at the field `projectIds` with its id as `conflict`. `change` already holds the lock of the gathering row, which an invitation takes too, so no member is invited between the check and the write. A project that the gathering does not lie in yet is a join. A join of a cancelled gathering answers `cancelled` at `projectIds`, and a join of a gathering with an invited member answers `invited` at `projectIds`. A change of an ended gathering stays refused as a whole with `ended`, which covers its joins. Leaving a project is always allowed. The validation module gains the codes `invited` and `deleted`. Alternative: separate routes to join and leave. Rejected, because the form saves the gathering and its projects in one step and must refuse both together.

### Span, order and gatherings of a project
`Project` gains `firstDay` and `lastDay`, both null without a gathering, `gatheringCount` and `past`. One query in `server/src/projects.rs` reads them per project from `gathering_projects` and `gatherings`, with the first day of the next gathering as the smallest first day of a gathering that is neither cancelled nor ended. A pure function sorts the current projects: without a gathering first, newest first, then those with a next gathering by its first day, then those whose remaining gatherings are all cancelled by their last day, each tie by id. Past projects follow with the latest last day first. `GET /api/projects` returns this order, which answers the open question of the issue: the server sorts, so every list of projects shows the same order. `GET /api/projects/{id}/gatherings` returns `upcoming`, the gatherings that are neither cancelled nor ended by first day, and `pastAndCancelled`, the others with the latest first day first. Each entry carries the gathering, its counts and `otherProjects`, the names of its other projects by name. The rows come from a function of `gatherings` that shares the query of the gathering list. An unknown project answers 404. `projects` therefore depends on `gatherings`.

### Page of a project
The head shows `PageTitle` with the name and below it either "No gatherings yet" or the span as `formatSpan` writes it, a comma and `gatherings-count`. The section "Gatherings" reuses `GatheringList.tsx`, which moves to `client/src/components/` with `DateBlock.tsx` and `GatheringResponses.tsx` because two routes share it now, which shows "also in {name}" below the places when a row names other projects, joined as places are joined. With five or more upcoming gatherings the first three stand open and the rest stand in a `Collapsible` "More upcoming gatherings ({count})". Past and cancelled gatherings stand in a `Collapsible` "Past and cancelled ({count})". Both triggers look like a year in `PastYears.tsx` and start closed. A project whose gatherings are all past or cancelled shows no heading "Upcoming", because the issue gives it no text for an empty upcoming part and the collapsed area already names every gathering. A failed load of the gatherings shows `LoadFailed` below the head and the description.

### From the page of a project to a new gathering
"Create gathering" links to `/gatherings/new?project=<id>`. The route validates the search parameter `project` as a number. The form starts with this project ticked. "Save" opens the page of the project with the state `savedGathering`, which carries title, first day and last day, and the page shows `gathering-saved` from it. "Cancel" returns to the page of the project too, so that whoever works in a project stays in it. After a save the form invalidates the queries of the gathering list, of the projects and of the gatherings of each project it touched.

### Field "Projects"
`ProjectsField.tsx` next to `GatheringForm.tsx` reads `GET /api/projects`. It lists the current projects, the past ones the gathering lies in and the project of the search parameter `project`, which the form takes only when the first list it loads holds it. A later list does not change that choice, so the tick, "Save" and "Cancel" agree. Before a list loads, "Cancel" returns to the page of the project. A refusal with `deleted` for the project of origin drops it, so "Save" then opens the page of the gathering. A later list that no longer holds the project of origin hides its checkbox but keeps the tick, so the next save gets the refusal with `deleted` like any other deleted project. The first four and every ticked one stand open, the rest behind the `CollapsibleTrigger` "More projects ({count})". The form of a gathering with `invited` lists only the projects it lies in, followed by the sentence "Only a gathering without invited members can join a project.". The form of a cancelled gathering lists only the projects it lies in too, without the sentence, because the edit route still opens by address. A refusal with `invited` or `cancelled` removes the ticks the gathering did not have, and a refusal with `deleted` removes the tick of each named project. Each refusal shows its text in the field, whose text element takes the focus with `tabIndex={-1}`, and keeps every other value. A refusal with `invited` or `cancelled` hides the sentence about invited members, because the text of `invited` already holds it and a cancelled gathering shows no sentence. A refusal with `deleted` keeps the sentence. The text of `deleted` takes the name from the current list, or from the first list when a refetch already dropped the project, and refetches the list.

### Notices after an action
The gathering list reads `{ deleted: name }`, the page of a project reads `{ saved: name }` and `{ savedGathering }` from the state of the navigation. A hook `useArrivalNotice` keeps the value of its first render and clears it from the history entry with a navigation that replaces the entry, so that Back to the same entry shows no notice again. The path stays the same, so `RootLayout.tsx` does not move the focus a second time. The notice stands below the head as an `Alert` of the kind success with `data-arrival-focus`. `PageTitle` takes one `action`, so the two links of the gathering list go into one wrapping container passed as that action.

### Too long description in the client
The server answers a description of more than 2000 characters with `tooLong` at `description` and no count. The client builds "The description has {count} characters. At most 2,000 are allowed." from the entered value, trimmed by the Unicode property `White_Space` as Rust's `str::trim` does and counted in code points as the server counts. Alternative: a count in the error of the server. Rejected, because `FieldError` carries no count for any other field.

### Names of routes, keys and components
Client routes: `client/src/routes/_organizer/projects/new/index.tsx`, `$projectId/index.tsx` and `$projectId/edit/index.tsx`, with `-components/ProjectForm.tsx`, `DeleteProject.tsx`, `ProjectDescription.tsx`, `ProjectGatherings.tsx` and `MoreGatherings.tsx`. Catalog keys with the prefix `project-` and `projects-`. The fields reuse `section-name` and `gathering-description`, the buttons `member-save`, `member-cancel`, `member-delete-undo` and `member-delete-withdrawn`, the errors `error-field-required`, `error-field-too-long` and `error-unexpected`, and the page reuses `gatherings-create`, `gatherings-upcoming`, `gatherings-count` and `gathering-saved`.

### Current entry of the header
`OrganizerNavigation.tsx` marks "Gatherings" with `aria-current="page"` when the path starts with `/projects`, besides the active state the router already gives it under `/gatherings`. Alternative: a header entry "Projects". Rejected by the issue.

### Significance
- Tables `projects` and `gathering_projects`: not significant, because they extend the data model through migrations as sections did, and an operator notices no new behaviour of the instance.
- Module, routes and the dependency of `projects` on `gatherings`: not significant, because they follow the modular monolith of ADR 0007.
- The server sorting projects: not significant, because only organizers on pages notice the order.
- Every other decision is not significant, because only organizers on pages notice it.

No decision is significant, so the change drafts no record.

### Architecture documentation
- `docs/arc42/05-building-block-view.md`: add the module `projects` to the diagram and the table, depending on `gatherings`, `access` and `validation`, and name the projects of a gathering in the row of `gatherings`.
- `docs/arc42/08-cross-cutting-concepts.md`: add the tables `projects` and `gathering_projects` to the data model with their relations, and name the reads across modules that the change adds.
- `docs/arc42/12-glossary.md`: the entry "Project" defines a project as a collection of gatherings with a name and a description, such as the rehearsals and concerts of a Christmas oratorio, in which a gathering lies in no, one or several projects, which spans from the first day of its first gathering to the last day of its last one, and which is never a gathering.

## Risks / Trade-offs

- [A project opens only from the gathering list after saving it, by its address or later from its gatherings] → #211 adds the line "Part of" that links a gathering to its projects. The issue wants no list of projects.
- [A gathering that joined a project can still receive invitations] → The issue accepts it. #212 ends it.
- [Free text of organizers in queries and pages] → Bound parameters in every query and React escaping on every page. No description is rendered as HTML.

## Migration Plan

The migrations only add tables. After they ran, the previous binary refuses to start, because its guard in `server/src/database.rs` rejects a database with migrations it does not know. Rolling back therefore follows "Updates" in `docs/operating/installation.md`, which restores the backup taken before the update.
