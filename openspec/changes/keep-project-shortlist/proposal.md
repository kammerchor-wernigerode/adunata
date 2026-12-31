# Proposal

## Why

Organizers put the members of a project together over some time and as a team, and no mail may go out before the list is good enough. Adunata cannot keep such a list. The choice on the page "Invite members" is lost without a send, and "Set line-up" makes members take part whom nobody has asked.

## What Changes

- A project gets a stored shortlist that every organizer reads and changes. A member on it has the new state "Shortlisted", in German "Vorgemerkt", before "Asked" and "Line-up". The shortlist sends no mail and places nobody at a gathering.
- A member who becomes asked or joins the line-up leaves the shortlist, so a member has one state per project.
- The page of a project gets the section "Shortlisted" before "Line-up", with "Shortlist members", in German "Mitglieder vormerken", as the only primary button of the page. "Create gathering" and "Invite members" become outline buttons.
- A new page "Shortlist members" adds members to the shortlist and takes them out. A save sends only the changed ticks, so the saves of two organizers both hold.
- The shortlist goes with its project, its members and the retention period of the line-up. The sentence before the deletion of a project names it, and the export of a member's data names the projects that shortlist the member.

"Invite members" of a project and of a gathering and "Invite again" keep what they do. Sending invitations from the shortlist is not part of this change.

## Capabilities

### New Capabilities

None. The shortlist is a state of a member in a project and belongs to `projects`.

### Modified Capabilities

- `projects`: the shortlist with its routes, its section on the page of a project and the page "Shortlist members", the variants of the buttons on the page of a project, the deletion of a project and the expiry of its line-up.
- `member-data-export`: an entry in `projects` says whether the project shortlists the member.
- `instance-settings`: the question before a shorter retention period names the shortlists.
- `service-operation`: the number `line_ups_and_links` counts expired rows of a shortlist too.
- `user-interface`: the breadcrumbs of the new page and the order of the focus on the page of a project.

## Impact

- Server: the context Participation in `server/participation/`, a migration in `server/migrations/`, the export and the tests in `server/src/`, both catalogs in `server/locales/`.
- API: `GET` and `POST /api/projects/{id}/shortlist`, and the new key `shortlisted` in the export.
- Client: `client/src/routes/_organizer/projects/`, the shared selection in `client/src/participation/invite/` and the generated API client.
- Operators: releases before this one no longer start on the migrated database.
- Documentation: `docs/arc42/`, `docs/operating/personal-data.md` and `docs/operating/configuration.md`.
- No new dependency.
