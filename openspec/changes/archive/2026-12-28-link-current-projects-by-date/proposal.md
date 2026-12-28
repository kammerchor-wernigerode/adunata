# Proposal

## Why

The entry "Gatherings" of the navigation also holds the projects, and no page lists them on their own. By project, the gathering list links each current project. By date, it links none, so an organizer who keeps the list by date has no way to a project from there.

## What Changes

- By date, the gathering list starts with the section "Current projects", in German "Aktuelle Projekte". It shows one row for each current project, with the name as a link and the span of the project. A project without a gathering shows "No gatherings yet", in German "Noch keine Treffen", in place of the span.
- Without a current project the list by date leaves the section out.
- The sections "Upcoming" and "Past" follow as before. The list by project, the past projects and the actions in the head of the page stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: The list by date gains the section "Current projects" above "Upcoming".

## Impact

- Client: the gathering list under `client/src/routes/_organizer/gatherings/` and one named width in `client/src/index.css`.
- Tests: the integration tests and the end-to-end tests of the gathering list.
- No change to the server, the API, the texts in `server/locales/` or the dependencies. `GET /api/gatherings` already returns every project with its span and whether it is past.
