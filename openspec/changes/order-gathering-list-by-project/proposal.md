# Proposal

## Why

An organizer who plans in projects thinks of the gatherings of one project as one series. The gathering list orders every gathering by date, so the rehearsals and the concert of one project stand between the gatherings of other projects, and a project over New Year stands in two years. The gathering list is also the only way to a project, since projects have no list and no entry in the header, yet it names no project.

## What Changes

- The gathering list gains the choice "Order", in German "Ordnen", with "By project", in German "Nach Projekt", and "By date", in German "Nach Datum". It appears as soon as one project exists. "By project" is the default, and the device remembers the choice.
- "By project" shows three sections. "Current projects" holds one group per current project in the order of current projects, each with its name as a link to the page of the project. "Without project" holds the gatherings without a project, upcoming first and past ones in collapsible years. "Past projects" holds the past projects in collapsible years by the year of their last day.
- "By date" stays the list of today with "Upcoming" and "Past" in years.
- A row in a group names the other projects of its gathering as "also in {names}".
- The device remembers the open years of "Without project" and of "Past projects" under keys of their own, apart from the years of "By date".
- `GET /api/gatherings` returns every project with its span, past state and order next to the gatherings, read from the same snapshot, so the client builds the groups from one load.
- Saving a project refreshes the gathering list, so a new or renamed project shows at once.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: "Gathering list" gains the order by project as default, the three sections, the choice "Order", the projects in the response and what the device remembers. "Rows of the gathering list" gains "also in".
- `user-interface`: "Typefaces" and "Type" name the sub-heading "Past" under "Without project" next to "Upcoming" on the page of a project.

## Impact

- Server: `server/src/gatherings.rs` adds `projects` to `GatheringList` and reads it with the gatherings in one read-only transaction. `server/src/projects.rs` offers the ordered list of projects as a function both routes use. `client/openapi.json` and `client/src/api/generated/` are regenerated.
- Client: `client/src/routes/_organizer/gatherings/index.tsx` and its `-components/` gain the choice, the order by project and the storage of the device. `client/src/routes/_organizer/projects/-components/ProjectForm.tsx` refreshes the gathering list after a save, and `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx` refreshes it after a save refused for a deleted project. The mocks of `GET /api/gatherings` in the integration tests gain `projects`.
- Catalogs: `server/locales/en.ftl` and `server/locales/de.ftl` gain the texts of the choice, the sections and the number of projects.
- Documentation: `docs/arc42/05-building-block-view.md` gains the dependency of `gatherings` on `projects`.
- No migration, no mail and no change to sign-in.
