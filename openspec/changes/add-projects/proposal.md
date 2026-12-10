## Why

Many ensembles work in projects, such as the rehearsals and concerts of a Christmas oratorio, but Adunata knows only single gatherings. This change is the first slice of issue #163. It lets an organizer create, describe, change and delete a project, so that later slices can let gatherings join it.

## What Changes

- A project with a name and an optional description, stored in a new table. The name follows the rules of a section name. The description has at most 2000 characters.
- Routes of the API to read one project and to create, change and delete a project, for organizers only. None of them sends a mail.
- The form of a project at `/projects/new` and `/projects/<id>/edit`, with deletion behind a withdraw period of ten seconds.
- The page of a project at `/projects/<id>` with its name, the line "No gatherings yet", "Edit project" and its description.
- The gathering list gains the action "Create project" and the notice after a deletion.
- The header marks "Gatherings" on every page under `/projects`.
- The glossary defines a project as a collection of gatherings with a name and a description.

Left out for a follow-up issue: joining and leaving a project, the field "Projects" in the form of a gathering, the section "Gatherings" on the page of a project, span, number of gatherings, past and current projects and their order, and the sentence of consequence when deleting.

## Capabilities

### New Capabilities
- `projects`: the data of a project, its form, its deletion and its page.

### Modified Capabilities
- `gatherings`: "Page actions of gatherings" gains "Create project" and the gathering list shows the notice after a project was deleted.
- `user-interface`: "Navigation in the header" marks "Gatherings" on every page under `/projects`.

## Impact

- Server: a new migration `server/migrations/0011_create_projects.sql`, a new module `server/src/projects.rs` merged in `server/src/api.rs`, and the generated client API.
- Client: new routes under `client/src/routes/_organizer/projects/`, changes to `client/src/routes/_organizer/gatherings/index.tsx` and `client/src/components/OrganizerNavigation.tsx`, and new keys in `server/locales/en.ftl` and `server/locales/de.ftl`.
- Documentation: `docs/arc42/12-glossary.md`, `docs/arc42/05-building-block-view.md` and `docs/arc42/08-cross-cutting-concepts.md`.
