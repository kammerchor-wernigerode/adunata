# Proposal

## Why

An organizer who invited members to a project cannot see who was asked and has not answered. Nobody can ask those members again, revoke the link of one of them or stop asking a member who said in person that they will not come. Taking a member out of the line-up keeps the link to the project, so the old link works again once the member is added again.

## What Changes

- The page of a project gets the section "Asked" after "Line-up", a `Collapsible` with the asked members, their declines, a failed mail and the button "Invite again".
- "Invite again" opens the selection with every active asked member ticked and the view "Selected". In the selection an asked member now has a check box and carries "asked", ticked "invited again". A shortcut never ticks one. The step "Check the invitation" names how many of the chosen members are asked already.
- `POST /api/projects/{id}/invitations` accepts asked members. An asked member gets the new mail "Invite again" with a new link, a member who was not asked gets the first mail, and one send can hold both. A send without `memberIds` still skips asked members.
- The mail "Invite again" with its subject, preheader and request, built like the first mail of the project with the same named gatherings and calendar file.
- The page of one member in a project also serves an asked member. It gets the section "Link to the project" with the state of the link and of the newest mail of the project, "Invite again" for an asked member and "Revoke link". For an asked member the section "Line-up" offers "Add to the line-up" and "Stop asking" with a withdraw period, and the section "Gatherings" shows only the declines with their comments.
- `POST /api/projects/{id}/members/{memberId}/revocation` makes the link of one member invalid. `DELETE /api/projects/{id}/asked/{memberId}` stops asking a member and deletes the stored declines. Neither sends a mail.
- Taking a member out of the line-up, on the page of the member or through "Edit line-up", makes the link to the project invalid in the same transaction. Adding the member again does not make the old link work. The sentence of consequence of "Remove from the line-up" says so while the member has an active link.
- `GET /api/projects/{id}/asked` answers names, activity, the count of declines and the state of the newest mail of the project per asked member. `GET /api/projects/{id}/line-up/{memberId}` also answers for an asked member, with the state of the link and the declines.
- An asked member receives no reminder. The requirement makes the rule explicit and a test guards it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: adds the section "Asked", "Invite again" in the selection and for one member, the mail "Invite again", "Revoke link", "Stop asking", "Add to the line-up" on the page of a member, the section "Link to the project" and the rule that an asked member receives no reminder. Modifies the asked members, the selection for a project, its step "Check", the route that invites, taking a member out of the line-up, the page of one member, its access, its section "Line-up" and the closed gatherings of a taken out member.

## Impact

- Server: `project_links.rs` with the new routes, the mail "Invite again", the widened list of asked members and the function that invalidates links, `projects.rs` for taking out and for the entry of one member, both catalogs. No migration.
- Client: the section "Asked" in `client/src/routes/_organizer/projects/-components/`, the selection in `client/src/components/invite/` and `client/src/routes/_organizer/projects/$projectId/invite/`, the page of one member in `client/src/routes/_organizer/projects/$projectId/members/$memberId/`, and the generated API client.
- API: two new operations and two widened answers.
- Documentation: `docs/arc42/` sections 05, 06, 08 and 12.
