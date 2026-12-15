# Proposal

## Why

An organizer who plans a project with eight gatherings has to ask each member for each gathering on its own, so a member receives eight mails with eight links. Ensembles ask their members once for a whole project. A member can already answer a project on one page through a link to the project, but no organizer can send that link, nothing chooses whom to ask for a project and no mail names the gatherings of a project.

## What Changes

- The section "Line-up" of the page of a project gets "Invite members" as its first action, a primary button that opens the selection at `/projects/<id>/invite`. Without a gathering of the project that takes responses it is disabled with its reason "Create an upcoming gathering first.".
- The selection at `/projects/<id>/invite` works like the selection of members of a gathering, with its steps "Choice" and "Check", the preselection, the search and the check before sending. A member of the line-up carries "in the line-up" and an asked member carries "asked", both without a check box. The step "Check" names the gatherings the mail names.
- `POST /api/projects/{id}/invitations` asks the chosen members in one transaction. It makes each of them asked with a new link to the project, records which gatherings the mail named and queues one mail per member. It refuses with status 422 when no gathering of the project takes responses and skips members who are inactive, asked or in the line-up.
- `GET /api/projects/{id}/asked` lists the asked members of a project for the selection.
- The mail of a project: subject, hidden preheader, the name of the project as heading, the request, the button with the link to the project, one row per gathering that has neither ended nor been cancelled, and one calendar file with one event per named gathering.
- A mail of the project counts as the notification for each gathering it named. A member whom a line-up places carries "not notified yet" only at gatherings that no mail of a project to this member named, or that were cancelled or ended since.
- The outbox records the project of a mail of a project, so the mail state of a member in a project can be read from its newest mail.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: adds the action "Invite members", the selection for a project, the route that asks members, the mail of a project with its calendar file and the record of the gatherings a mail named. Modifies the section "Line-up", the asked members, joining the line-up by answering, the line-up at the gatherings and the gathering that draws from the line-up.
- `gatherings`: a gathering that joins a project stands its members there notified where a mail of a project named it to them.
- `invitations`: a mail of a project that named a gathering makes an invitation there notified, also one that a line-up creates later while the gathering is neither cancelled nor ended.

## Impact

- Server: a migration with the table `project_mail_gatherings` and the column `mail_outbox.project_id`, `project_links.rs` with the new routes and the mail, `calendar.rs` with a calendar file of several gatherings, `projects::join_line_up`, `invitations.rs`, `mail.rs`, `responses::expire`, `api.rs`, `validation.rs` and both catalogs.
- Client: the components of the selection move from the route of a gathering to `client/src/components/invite/`, a new route `client/src/routes/_organizer/projects/$projectId/invite/` and the section "Line-up" of the page of a project.
- API: two new operations and the error code `noOpenGathering`.
- Documentation: `docs/arc42/` sections 05, 06, 08 and 12 and the retention in `docs/operating/configuration.md`.
