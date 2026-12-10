## Context

See proposal.md for the motivation. Sections are the closest pattern: `server/src/sections.rs` with `server/migrations/0008_create_sections.sql` holds a name of 1 to 100 characters that is unique in any case and answers a taken name with the code `taken` and the stored name as `conflict`. `client/src/routes/_organizer/settings/sections/-components/SectionForm.tsx` and `DeleteSection.tsx` show the form, the notice through the state of the navigation and the deletion with `client/src/hooks/useWithdrawPeriod.ts`. `RootLayout.tsx` focuses the element with `data-arrival-focus` after a change of the route.

## Goals / Non-Goals

**Goals:**
- A project as a record of its own with the rules, form, deletion and page that the scope of this slice names.
- Reuse the section and member patterns for validation, notices and deletion.

**Non-Goals:**
- Any relation between a project and a gathering, a list of projects, span, order or past projects. A follow-up issue adds them.

## Decisions

### Rules the issue settled
The issue and its intake settle these and the change keeps them as they are: a project has a name and an optional description and no other data, the name follows the rules of a section name, the description has at most 2000 characters, only organizers reach projects, no action on a project sends a mail, there is no header entry and no list of projects, "Gatherings" is current under `/projects`, the gathering list gets "Create project" as `outline` before "Create gathering", and every text and state of form, deletion and page is the one the issue quotes. The deletion shows no sentence of consequence in this slice, because no project has a gathering yet.

### Table `projects`
Migration `0011_create_projects.sql` creates `projects` with `id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`, `name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100)`, `description TEXT CHECK (char_length(description) <= 2000)`, `created_at TIMESTAMPTZ NOT NULL DEFAULT now()` and the unique index `projects_name_ignoring_case` on `lower(name)`. `created_at` stays because the follow-up orders projects without a gathering by the newest first. An empty or blank description is stored as `NULL`, as the gathering does with its description. Alternative: a column `position` as sections have. Rejected, because the order of projects comes from their gatherings.

### Module `projects` and its routes
A new module `server/src/projects.rs` holds the routes `GET /api/projects/{id}`, `POST /api/projects`, `PUT /api/projects/{id}` and `DELETE /api/projects/{id}`, each behind the extractor `Organizer`. It reuses `crate::validation` and the retry on a vanished conflict of `sections.rs`. An unknown id answers 404. There is no `GET /api/projects`, because no page of this slice lists projects. The follow-up adds it together with the order, which also answers the open question who sorts. Alternative: put projects into `gatherings.rs`. Rejected, because a module is one domain concern.

### Too long description in the client
The server answers a description of more than 2000 characters with `tooLong` at `description` and no count. The client builds "The description has {count} characters. At most 2,000 are allowed." from the length of the entered value. Alternative: a count in the error of the server. Rejected, because `FieldError` carries no count for any other field.

### Names of routes, keys and components
Client routes: `client/src/routes/_organizer/projects/new/index.tsx`, `$projectId/index.tsx` and `$projectId/edit/index.tsx`, with `-components/ProjectForm.tsx`, `-components/DeleteProject.tsx` and `-components/ProjectDescription.tsx`. Catalog keys with the prefix `project-` and `projects-`, such as `projects-create`, `project-create-title`, `project-edit-title`, `project-saved`, `project-deleted`, `project-delete`, `project-delete-pending`, `project-no-gatherings`, `project-edit`, `project-full-description`, `error-project-taken` and `error-project-description-too-long`. The fields reuse `section-name` and `gathering-description`, the buttons `member-save`, `member-cancel`, `member-delete-undo` and `member-delete-withdrawn`, the errors `error-field-required`, `error-field-too-long` and `error-unexpected`.

### Current entry of the header
`OrganizerNavigation.tsx` marks "Gatherings" as current when the path starts with `/gatherings` or `/projects`, through the active state that TanStack Router offers for a `Link`, for example `activeProps` with `aria-current` driven by a match on the location. Alternative: a header entry "Projects". Rejected by the issue.

### Notice after deletion
The gathering list reads `{ deleted: name }` from the state of the navigation, as the list of sections does, and shows it as an `Alert` of the kind success with `data-arrival-focus` below `PageTitle`. `PageTitle` takes one `action`, so the two links go into one wrapping container passed as that action.

### Significance
- Table `projects`: not significant, because it extends the data model through a migration as sections did, and an operator notices no new behaviour of the instance.
- Module and routes: not significant, because they follow the modular monolith of ADR 0007.
- Every other decision is not significant, because only organizers on pages notice it.

No decision is significant, so the change drafts no record.

### Architecture documentation
- `docs/arc42/05-building-block-view.md`: add the module `projects` to the diagram and the table, depending on `access` and `validation`.
- `docs/arc42/08-cross-cutting-concepts.md`: add the table `projects` to the data model, without a relation yet.
- `docs/arc42/12-glossary.md`: the entry "Project" describes a project as a collection of gatherings with a name and a description, such as the rehearsals and concerts of a Christmas oratorio, and says that a project is never a gathering. It leaves out membership and span until gatherings can join.

## Risks / Trade-offs

- [A project opens only right after saving it or by its address] → The follow-up issue adds the link from gatherings. Intake accepted the gap.
- [Free text of organizers in queries and pages] → Bound parameters in every query and React escaping on every page. No description is rendered as HTML.

## Migration Plan

The migration only adds a table. Rolling back the binary leaves the table unused.
