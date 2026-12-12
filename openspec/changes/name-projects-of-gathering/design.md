## Context

See proposal.md for the motivation. Every page and mail that this change touches already reads one `Gathering` from `server/src/gatherings.rs`. The constant `COLUMNS` selects it, with `project_ids` from `gathering_projects` in ascending order. The overview at `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` and the gathering list read `Gathering` through `GET /api/gatherings/{id}` and `GET /api/gatherings`. The response page reads `InvitedGathering`, which `server/src/responses.rs` builds from a `Gathering` and which names no project. The invitation, the resent invitation and the reminder come from `invitation_mail`, and the cancellation comes from `cancellation_mail` in `server/src/invitations.rs`. All of them open with `text_head` and `html_head`, and each mail is built from the `Gathering` of the transaction that stores it in the outbox. `client/src/components/GatheringList.tsx` draws the rows of the gathering list and of the page of a project. On that page each row also carries `otherProjects` from `ProjectGathering` and shows `project-also-in` with `joinPlaces`. The page of a project already sorts those names with `ORDER BY lower(projects.name)` in `server/src/projects.rs`.

The change `add-projects` is merged but not archived, so the capability `projects` and "also in" live only in its delta specs. The change `add-mail-preheader` is in the code, and this change leaves the preheaders as they are. The change `order-gathering-list-by-project` is merged but not archived. It adds the choice between the list by project and the list by date, and its delta of "Rows of the gathering list" names no project in the list by date. This change's delta builds on that text and replaces that one sentence with the line "Part of", so it is archived after `order-gathering-list-by-project`.

## Goals / Non-Goals

**Goals:**
- One source of the names and their order for pages and mails, so that every place shows the same line.
- No project data behind a personal link beyond the names.

**Non-Goals:**
- Everything the issue lists as out of scope: "also in" in the groups of the gathering list, a preheader, who receives a reminder or a cancellation, the link to a project, mails of a project and the page behind an old link.
- A change to `otherProjects` of the page of a project, to `projectIds` or to the field "Projects" of the form.

## Decisions

### Decisions the issue and intake settled
The change keeps the decisions of the issue as they are. These are the text "Part of {names}", in German "Teil von {names}", joined as places are joined, one catalog key for pages and mails, no line without a project, and names that wrap and are never cut. It also keeps the position directly below the day strip on the overview and the response page, links of weight 500 on the overview only, and the line below the places in the list by date. A row under a project never shows "Part of". The line stays in every state of the response page and on a cancelled or ended overview. The mails gain the line and nothing else, as `mail::muted` in HTML and as a line of its own below the full date in plain text. A mail names the projects as they were when it was stored. Intake settled the open question of the order, so several names stand in alphabetical order by name.

### Names come from `Gathering` on the server
`COLUMNS` in `server/src/gatherings.rs` also selects the id and name of each project of the gathering, ordered by `lower(projects.name)` as "also in" is ordered. Two arrays in the same order work well, such as `project_link_ids` and `project_names`, which `Gathering::from_row` zips. `Gathering` gains the required field `projects`, a list of `GatheringProject { id, name }` in that order. `projectIds` keeps its ascending order for the form. Names are unique ignoring case, so `lower(name)` is a total order. The overview, the list, the response page and the mails therefore all read the same list in the same order. Every query that uses `COLUMNS` gets the names, including `find_for_update` and the queries that build mails, so a mail takes the names of the transaction that stores it. The module `gatherings` already reads the table `projects` when it checks joins, so the Rust module graph does not change. Alternative: the client joins `projectIds` with `GET /api/projects`. Rejected, because the mails need the names on the server anyway, the client would sort a second time, and the list and the overview would need a second request.

### Names only behind a personal link
`InvitedGathering` gains the required field `projectNames`, the names from `Gathering.projects` in the same order, with no id and no description. A personal link so never leads to a project, and the response page can show no link to one. Alternative: reuse `GatheringProject` with the id. Rejected, because the issue grants members the names and nothing else.

### One catalog key
`server/locales/en.ftl` gains `gathering-part-of = Part of { $names }` and `server/locales/de.ftl` gains `gathering-part-of = Teil von { $names }`, next to the other `gathering-` keys. The server fills `$names` with `localization::joined_places` and the client fills it with `joinPlaces`, so the names join as places do. No existing key changes.

### Line in the mails
`text_head` writes the line on its own line after the full date when the gathering has projects, so the empty line and the greeting follow it. `html_head` appends `mail::muted(&line, "4px 0 0")` after the full date. `mail::muted` escapes the text, sets 14 px and no font family, so the line takes the sans serif of the frame. Without a project both functions return what they return today. The calendar file, subjects and preheaders do not read the projects.

### Line on the overview
A component `PartOfProjects.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` renders the line as a `p` with `text-sm text-muted-foreground wrap-anywhere`, directly after `DayStrip` and before the notes for cancelled and ended. It splits `translate('gathering-part-of', { names: marker })` at a marker, as `client/src/routes/invitation/index.tsx` already does with `invitation-invalid-contact`. Between the two parts it renders `Intl.ListFormat(locale, { type: 'conjunction' }).formatToParts(names)`. Each part of the type `element` becomes a TanStack `Link` to `/projects/$projectId` in `font-medium`, styled as every link on a page under "Links". Each part of the type `literal` stays text. `formatToParts` uses the same `Intl.ListFormat` as `joinPlaces`, so the words between the names equal those of the list and the response page. Alternative: a second catalog key for the text before the names. Rejected, because the issue asks for one key.

### Line in the rows of the list
`GatheringList.tsx` shows `translate('gathering-part-of', { names: joinPlaces(names, locale) })` below the places, in a `p` with the classes of "also in", namely `text-sm wrap-anywhere text-muted-foreground`, when the row carries no `otherProjects` and `gathering.projects` is not empty. A row with `otherProjects` stands under a project, on the page of a project or in the group of a project of the gathering list by project, where `projectSections` in `client/src/routes/_organizer/gatherings/-components/projectGroups.ts` sets it, and keeps showing "also in" only. The list by date and the section "Without project" pass rows without `otherProjects`, and the rows of "Without project" have no projects. The type `Row` already marks that difference, so no new prop is needed. Alternative: a prop `underProject`. Rejected, because `otherProjects` is present exactly on the rows that stand under a project.

### Line on the response page
`client/src/routes/invitation/index.tsx` shows the line as a `p` with `mt-2 text-sm text-muted-foreground wrap-anywhere` after the day strip and before the description, in the first section that every state with a day strip shares. It holds no link.

### Wrapping
Every line uses `wrap-anywhere`, as "also in" and the titles of the rows do, so a name of 100 characters without spaces wraps inside its column. The redesign draft hyphenates the line instead. Rejected, because the issue asks that a name never be cut, and the rows already wrap anywhere.

### Fresh names after a rename
The save of a project in `client/src/routes/_organizer/projects/-components/ProjectForm.tsx` invalidates every query under `/api/projects` and, since the change `order-gathering-list-by-project`, every query under `/api/gatherings`. This change relies on that, which covers the gathering list and every single gathering, so a renamed project shows its new name on the next load even within the `staleTime` of 10 seconds. The deletion already invalidates `/api/gatherings`. The response page always reads fresh data from the server.

### Significance
- Names of projects in `Gathering` and `InvitedGathering`: not significant, because the API serves only Adunata's own client, and an operator notices no new behaviour of the instance.
- The line in the mails: not significant, because it changes the text of mails and not how or when Adunata stores or sends them.
- Every other decision is not significant, because only organizers and members on pages notice it.

No decision is significant, so the change drafts no record in `docs/decisions/`.

### Architecture documentation
No section of `docs/arc42/` changes. Section 5 already says that `gatherings` keeps the projects a gathering lies in, and the dependencies of the modules stay as they are. Section 8 says nothing about the content of the head of a mail or of the response page.

## Risks / Trade-offs

- [Each read of a gathering runs two more subqueries] → They read the primary key of `gathering_projects` and of `projects`, and a gathering lies in few projects.
- [A required field breaks every fixture of `Gathering` in Rust and TypeScript] → The tasks update the fixtures together with the field, and the checks of the generated client catch a stale document.
- [`add-mail-preheader` and this change both touch the mails] → This change touches only the head of the body, which the preheader does not read.
