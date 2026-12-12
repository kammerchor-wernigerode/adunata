## Why

An ensemble that knows its people plans a project with a fixed group of members, but a project in Adunata has only gatherings. Each gathering of a project has to be filled by hand, nobody sees who takes part in the project as a whole, and an invitation and its mail are one step, so an organizer cannot put members at a gathering and send the mail later. This change builds issue #212.

## What Changes

- A project gets a line-up of members, "Line-up", in German "Mitwirkende". Organizers add active members by hand on the new page "Edit line-up" at `/projects/<id>/line-up`. Nobody receives a mail for it.
- A member of the line-up stands at every gathering of the project that is neither past nor cancelled. A gathering that joins a project gets an invitation for every active member of the line-up at once. A member who joins the line-up gets an invitation at every such gathering. A member who becomes active again gets the invitations missed while inactive.
- An invitation records whether a mail about its gathering went out. An invitation that the line-up creates is "not notified yet", without a mail and without a personal link. "Notify members" on the overview sends the invitation mail to every active member who is not notified yet.
- **BREAKING** for organizers: `POST /api/gatherings/{id}/invitations` refuses a gathering that lies in a project. Its overview shows "At this gathering" with "Add member" instead of the action to invite.
- The reminder of a gathering goes only to notified members, and in a project only to active ones. The cancellation of a gathering goes only to notified members.
- The page of a project gains the section "Line-up". The notice after saving a gathering from the page of a project names the members of the line-up who stand at it. Deleting a project deletes its line-up and says so.
- A migration marks every existing invitation as notified and builds the line-up of each project from the invitations of its gatherings.
- The glossary gains "Line-up", and its entry "Invitation" no longer says that every invitation has a link.

## Capabilities

### New Capabilities

None. The capability `projects` comes with the unarchived change `add-projects`, and this change adds to it.

### Modified Capabilities

- `projects`: the line-up with its rules, the section "Line-up" on the page of a project, the page "Edit line-up", the sentence of "Deleting a project" and the notice of "Create a gathering from a project".
- `invitations`: the state "not notified yet", "Notify members", the refusal of the plain invitation to a gathering in a project, "Remind pending members" and "Personal link".
- `gatherings`: "Cancel gatherings" reaches only notified members, and "Joining and leaving projects" draws the line-up and drops the plain invitation.
- `responses`: the button, dialog and notice of "Notify members", the line below a row that is not notified, the section "At this gathering" with "Add member", the gathering in a project without members, the question before a cancellation, the page of one invitation, "Remind action on the overview", "Notice in a row of the overview" and "Gathering without invitations".
- `user-interface`: "Type" lets the names in the rows of "Edit line-up" stand at the weight 400, as the issue asks.

## Impact

- Server: the migration `server/migrations/0013_give_projects_a_line_up.sql`, changes to `server/src/projects.rs`, `server/src/invitations.rs`, `server/src/gatherings.rs`, `server/src/responses.rs`, `server/src/members.rs` and `server/src/validation.rs`, new routes for the line-up and for "Notify members", new fields in `Gathering`, `Invitation` and `OverviewRow`, and the regenerated `client/openapi.json`.
- Client: the route `client/src/routes/_organizer/projects/$projectId/line-up/`, the section "Line-up" on the page of a project, changes to the overview and the page of one invitation under `client/src/routes/_organizer/gatherings/$gatheringId/`, `DeleteProject.tsx`, `client/src/router.ts`, and the move of the bar of the invite page to `client/src/components/`.
- Catalogs: new keys in `server/locales/en.ftl` and `server/locales/de.ftl`.
- Documentation: `docs/arc42/05-building-block-view.md`, `docs/arc42/06-runtime-view.md`, `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/12-glossary.md`.
- Mail: fewer reminders and cancellations, because members who are not notified receive none.
