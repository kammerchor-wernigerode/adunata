# Proposal

## Why

Members of the line-up of a project often leave several gatherings unanswered. Today an organizer reminds them only gathering by gathering, so a member with four open gatherings gets four reminders with four links. A member added to the line-up by hand has no link to the project at all, and an organizer cannot send one member a fresh link to the project when the old one got lost.

## What Changes

- New reminder of a project. It goes to each active member of the line-up who stands at one or more gatherings of the project that take responses and have no response from the member. The reminder includes members who were never notified there and members whose link to the project is revoked or missing. Asked and inactive members get nothing.
- Each reminder carries a new link to the project. The new secret replaces the old one in the transaction that queues the mail, so a revoked link works again. The mail names only the open gatherings of the member, carries a calendar file of them and marks them notified for the member.
- New mail "reminder of a project" in English and German. It has the build of the mail of a project with its own subject, preheader, line below the name and request, and the reply sentence of the reminder of a gathering.
- The section "Line-up" on the page of a project gets the action "Remind line-up ({count})" with a confirmation dialog that names the members and a success notice that takes the focus.
- The section "Link to the project" on the page of one member of the line-up gets the button "Resend", which sends the reminder of the project to this member alone.
- New route `POST /api/projects/{id}/reminders`. The reads of the line-up and of one member in a project tell whether a member would receive the reminder, so button, dialog, notice and mail follow one rule on the server.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: adds the reminder of a project with its recipients, route, link, mail and notified state, the action "Remind line-up" with its dialog and notice, and "Resend" in the section "Link to the project". Changes the order of the actions of the section "Line-up" and the buttons of the section "Link to the project".

## Impact

- Server: `server/src/project_links.rs` (rule, route, mail kind), `server/src/projects.rs` (`LineUpMember` and `LineUpEntry` gain a field), `server/locales/en.ftl` and `server/locales/de.ftl`.
- Client: `client/openapi.json` and `client/src/api/generated/`, `ProjectLineUp.tsx`, the page of a project, `ProjectLinkSection.tsx` and a new dialog component in `client/src/routes/_organizer/projects/-components/`.
- Documentation: the glossary of arc42 and the building block `project_links`.
- No new dependency and no migration.
