## Why

Many ensembles work in projects, such as the rehearsals and concerts of a Christmas oratorio, but Adunata knows only single gatherings. An organizer cannot say which gatherings belong together or describe what they lead to, and nothing on any page names the work they serve. This change builds issue #163 as a whole.

## What Changes

- A project with a name and an optional description, stored in a new table. The name follows the rules of a section name. The description has at most 2000 characters.
- A gathering lies in no, one or several projects. Only a gathering that is neither cancelled nor ended and has no invited member joins a project. A gathering leaves a project at any time its form is open. Deleting a project keeps its gatherings with every invitation and response.
- A project spans from the first day of its first gathering to the last day of its last one. It is past once that last day has passed, otherwise current. Current projects have one order, which the server applies.
- Routes of the API to list projects, to read one project with its gatherings and to create, change and delete a project, for organizers only. None of them sends a mail. The routes of a gathering read and write the projects it lies in.
- The form of a project at `/projects/new` and `/projects/<id>/edit`, with deletion behind a withdraw period of ten seconds and a sentence of consequence that counts the gatherings.
- The page of a project at `/projects/<id>` with its name, span and number of gatherings, "Edit project", its description and the section "Gatherings" with upcoming, past and cancelled gatherings and "Create gathering".
- The field "Projects" as the first part of the form of a gathering. A gathering created from the page of a project starts with that project ticked and returns to it after "Save".
- The gathering list gains the action "Create project" and the notice after a deletion.
- The header marks "Gatherings" on every page under `/projects`.
- The glossary defines a project as a collection of gatherings.

## Capabilities

### New Capabilities
- `projects`: the data of a project, its span, its order, its form, its deletion and its page.

### Modified Capabilities
- `gatherings`: "Gathering data" gains the projects of a gathering, the form of a gathering gains the field "Projects", "Page actions of gatherings" gains "Create project" and the gathering list shows the notice after a project was deleted.
- `user-interface`: "Navigation in the header" marks "Gatherings" on every page under `/projects`. "Typefaces" and "Type" set the sub-heading "Upcoming" on the page of a project in the sans-serif typeface at the weight 600, as the issue asks.

## Impact

- Server: the migrations `server/migrations/0011_create_projects.sql` and `server/migrations/0012_join_gatherings_to_projects.sql`, a new module `server/src/projects.rs` merged in `server/src/api.rs`, changes to `server/src/gatherings.rs` and `server/src/validation.rs`, and the generated client API.
- Client: new routes under `client/src/routes/_organizer/projects/`, changes to `client/src/routes/_organizer/gatherings/` and `client/src/components/OrganizerNavigation.tsx`, and new keys in `server/locales/en.ftl` and `server/locales/de.ftl`.
- Documentation: `docs/arc42/12-glossary.md`, `docs/arc42/05-building-block-view.md` and `docs/arc42/08-cross-cutting-concepts.md`.
