# Proposal

## Why

The page of a gathering loads every member and every invitation only to learn whether somebody is left to invite. It also works out from the rows of the overview who gets a reminder and who gets a notification, although the server decides both when it sends the mails. So the page asks for more than it needs, and two places hold the same rules.

## What Changes

- The overview of a gathering says how many active members are left to invite.
- Each row of the overview says whether its member gets the reminder and whether the member gets the notification of the gathering, as the line-up of a project already does.
- The page of a gathering takes both from the overview. It requests neither the members nor the invitations any more, also for a gathering in a project.
- The section "Invitations" or "At this gathering" now needs the overview, as the responses do. When the overview fails, both show their failure, and a retry in one loads it for both. An overview that fails to load again still gives one warning at the same place as before.
- Actions, texts, counts and states stay as they are once the data are there.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: new requirements for the number of members left to invite, the recipients in the rows of the overview, the requests of the page of a gathering and the page right after a send of invitations, after a mail that is sent again or after a change on another page.
- `gatherings`: the requirements about the areas of the page of a gathering and their failures no longer treat the invitations as data of their own. The requirement about the time after a deletion no longer names the members, which the page does not load. It gets a new name, because a scenario of a modified requirement cannot be renamed.
- `user-interface`: the requirements for a failed area and for the warning about the last state say what holds for data that two areas need. Their examples no longer treat the invitations of a gathering as data of their own. The scenario "Requests start together" of "One step for a fast page" no longer names a request for the invitations. A new scenario of that requirement says how the page to invite opens on a slow connection.

## Impact

- `GET /api/gatherings/{id}/overview` gains `leftToInvite` and, in each row, `remindable` and `notifiable`. No field changes or goes. `GET /api/gatherings/{id}/overview.csv` stays as it is.
- Server: the crates of the context Participation, mainly `server/participation/application/src/lists.rs`, `server/participation/application/src/invitations.rs`, `server/participation/domain/src/` and `server/participation/adapters/src/overview.rs`.
- Client: the route `client/src/routes/_organizer/gatherings/$gatheringId/`, the forms of a gathering and of a member, the generated API and the test data that hold an overview.
- `docs/arc42/08-cross-cutting-concepts.md`.
- No change to the schema of the database, the dependencies or the texts.
