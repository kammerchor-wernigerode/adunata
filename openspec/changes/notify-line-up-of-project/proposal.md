# Proposal

## Why

An organizer who plans a project first and fills its line-up without a mail has no way to send these members one first mail about the whole project. "Notify members" on the page of a gathering sends one mail per gathering, and "Remind line-up" reminds members of an invitation that they never got.

## What Changes

- The section "Line-up" on the page of a project offers "Notify line-up ({count})", in German "Mitwirkende benachrichtigen ({count})". After a question that names the project, each active member of the line-up who was not notified of any gathering of the project gets one invitation to the whole project.
- The mail names every gathering of the project that is neither cancelled nor ended and where the member stands. It holds a new link to the project and the calendar file, and it makes the member notified at each of these gatherings. It asks nobody whether they take part, because its recipients already do.
- "Remind line-up" goes only to members who were notified of a gathering of the project before.
- "Resend" on the page of one member, and the new link after a change of the mail address, send the invitation in place of the reminder to a member who was never notified.
- "Notify 4 members" on the page of a gathering becomes "Notify line-up (4)", and its dialog and its notice use the same words for the people. What it sends and to whom stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the notification of a project with its recipients, route, mail, button, dialog and notice, the narrower reminder, "Resend" and the new link after a change of the mail address.
- `responses`: label, dialog and notice of the action on the overview of a gathering.
- `invitations`: name of the action that notifies the members at a gathering.
- `user-interface`: scenarios that quote the old label and the old title.

## Impact

- API: new route `POST /api/projects/{id}/notifications` and the new field `notifiable` in both reads of the line-up. `POST /api/projects/{id}/reminders` reaches fewer members. `client/openapi.json` and the generated client follow.
- Server: domain, application and adapters of `server/participation/`.
- Client: the page of a project, the page of one member in a project and the overview of a gathering.
- Texts in `server/locales/en.ftl` and `server/locales/de.ftl`.
- `docs/arc42/`, sections 5, 8 and 12.
- No change to the database schema and no new dependency.
