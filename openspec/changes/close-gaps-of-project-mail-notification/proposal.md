## Why

A mail of a project counts as the notification at each gathering it names. The reviews of that rule left gaps. The alert after saving a line-up calls a member "not notified yet" whom a mail of a project already notified, and after a send the line-up of a second project that shares a gathering shows an outdated state. Smaller gaps sit in tests, API texts, doc comments and the width of one alert.

## What Changes

- The count in the answer of `POST /api/projects/{id}/line-up` counts only the added members who gained an invitation and are not notified at one gathering or more. The alert "Line-up saved. 2 joined and are not notified yet." follows, and with a count of 0 it reads "Line-up saved.". No text of the catalog changes.
- After a send, the invite page of a project invalidates every query under `/api/projects` and `/api/gatherings`, as the save of a line-up does, with the default refetch of active queries. The line-up of another project that shares a gathering then shows the current state.
- The 201 description of saving a line-up becomes two sentences that name who is notified, and `client/openapi.json` follows.
- The error region of removing a member from the line-up on the page of one member keeps the reading width, like the status region beside it.
- Tests prove that activating a member through `PUT /api/members/{id}` and through the command that grants the organizer role queues no mail, and the second also proves the notification at a named gathering. A test asserts the status of an invite it relies on.
- The doc comment of the lookup of named gatherings names its precondition, and a loop variable that shadows a parameter gets its own name.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the alert after saving the line-up counts only members not notified at one gathering or more, sending the invitation to a project refreshes every cached line-up and gathering, and the error of a failed removal from the line-up keeps the reading width.

## Impact

- Server: `server/src/projects.rs` (`LineUpSaved`, `save_line_up`, `join_line_up`, 201 description), `server/src/invitations.rs` (`place_line_ups`), `server/src/project_links.rs` (`named_at`, tests), a test of `members::grant_organizer`.
- API: the meaning of `LineUpSaved.count` and the description in `client/openapi.json` and the generated client. The shape of the answer stays.
- Client: `client/src/routes/_organizer/projects/$projectId/invite/index.tsx`, `client/src/routes/_organizer/projects/$projectId/members/$memberId/-components/RemoveFromLineUp.tsx` and their integration tests.
- Documentation: `docs/arc42/06-runtime-view.md`, sections "Placing a line-up and notifying it" and "Taking members out".
- No migration, no change to mail delivery, no new dependency.
