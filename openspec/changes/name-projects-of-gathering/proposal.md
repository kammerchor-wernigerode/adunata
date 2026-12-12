## Why

A gathering that lies in a project does not say so anywhere. An organizer on the overview of a rehearsal cannot see which concert it prepares or reach the project from there, a row of the gathering list by date hides its project, and a member who opens a personal link or reads an invitation, a reminder or a cancellation cannot tell which project the gathering serves. Two gatherings with the same title, such as "Generalprobe", then look alike.

## What Changes

- A gathering in one or more projects shows the line "Part of {names}", in German "Teil von {names}", with the names of its projects in alphabetical order, joined as places are joined. A gathering without a project shows no line.
- The overview of a gathering shows the line directly below the day strip, with each name as a link to the page of its project. It also shows it on a cancelled and on an ended gathering.
- A row of the gathering list by date shows the line below the places, without a link. A row under a project, such as on the page of a project, keeps "also in" and never shows "Part of".
- The response page shows the line below the day strip, without a link, in every state that shows the day strip. It shows no description of a project and no way to a project.
- The invitation, both when an organizer invites and when an organizer resends it, the reminder and the cancellation gain the line in the head of both parts and nothing else. A mail names the projects as they are named when Adunata stores it in the outbox.
- `Gathering` in the API gains `projects`, the id and name of each project by name. `InvitedGathering` in the response of `GET /api/invitation` gains `projectNames`, the names only.
- One new catalog key `gathering-part-of` carries the text for pages and mails. No existing key changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: "Page about one gathering" gains the line below the day strip for the response page, the overview and the mails.
- `gatherings`: "Rows of the gathering list" gains the line in the list by date, and "Cancellation mail content" gains the line in its head.
- `invitations`: "HTML part of the invitation mail", "Plain text part of the invitation mail" and "Reminder mail" gain the line in their head.

## Impact

- Server: `server/src/gatherings.rs` reads the names of the projects with every gathering. `server/src/responses.rs` passes the names into `InvitedGathering`. `text_head` and `html_head` in `server/src/invitations.rs` add the line. `server/locales/en.ftl` and `server/locales/de.ftl` gain `gathering-part-of`.
- API: `Gathering` gains the required field `projects`, `InvitedGathering` gains the required field `projectNames`. `client/openapi.json` and `client/src/api/generated/` are regenerated.
- Client: the overview at `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx`, the rows in `client/src/components/GatheringList.tsx`, the response page at `client/src/routes/invitation/index.tsx`, and the save of a project in `client/src/routes/_organizer/projects/-components/ProjectForm.tsx`, which refetches the gatherings after a rename.
- No migration, no new dependency, no change to subjects, preheaders or calendar files.
