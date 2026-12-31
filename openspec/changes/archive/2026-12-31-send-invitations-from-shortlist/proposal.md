# Proposal

## Why

Organizers prepare the invitations to a project as a shortlist, but they cannot invite the members on it from there. They have to open "Invite members", in German "Mitglieder einladen", and tick the same members once more.

## What Changes

- The box of the section "Shortlisted" gets the button "Send invitations ({count})", in German "Einladungen senden ({count})". It counts only members who get a mail.
- The dialog "Send invitations?", in German "Einladungen senden?", stands before each send and names the recipients.
- A send mails at most the members that the dialog named, and of those only the ones who are still shortlisted. They become asked and leave the shortlist.
- A shortlisted member whom organizers took off every gathering of the project carries "taken off every gathering", in German "von allen Treffen genommen", because no mail goes to that member.
- After a failed send the dialog stays open with the error, and the page reads its data again. So an organizer sees whether a send whose answer was lost took effect.

"Invite members", "Invite again" and the texts of the mail stay as they are.

## Capabilities

### New Capabilities

None. The send belongs to the shortlist of a project.

### Modified Capabilities

- `projects`: the route that sends invitations from the shortlist, a new value in the read of the shortlist, the button, the dialog and the mark of a member in the section "Shortlisted".

## Impact

- Server: the use cases and the routes of the shortlist in `server/participation/`, the tests in `server/src/shortlists.rs` and both catalogs in `server/locales/`.
- API: `POST /api/projects/{id}/shortlist/invitations` and the key `takenOffEverywhere` in `GET /api/projects/{id}/shortlist`.
- Client: `client/src/routes/_organizer/projects/` and the generated API client.
- Documentation: `docs/arc42/`.
- No migration, no setting and no new dependency.
- Archive: two requirements that this change modifies come from the change `keep-project-shortlist`, so that one is archived first.
