## Why

A mail of a project attaches one calendar event per gathering it names, so an asked member holds a calendar entry without an invitation at the gathering. When an organizer cancels or deletes such a gathering, only members with a notified invitation get the cancellation mail, and the asked member keeps a confirmed entry for a gathering that does not take place. A cancellation mail that still waits in the outbox is also lost when its gathering is deleted.

## What Changes

- A cancellation queues the cancellation mail also for every member to whom a mail of a project named the gathering and who has no notified invitation there, with the same texts and the calendar file of the cancelled event.
- The deletion of a gathering that is neither cancelled nor ended reaches the same members.
- A member gets exactly one cancellation mail per gathering, also when mails of two projects named it and also when the member has a notified invitation there. A member who is taken out at the gathering gets none. An inactive member gets it.
- A cancellation mail that waits in the outbox stays there when its gathering is deleted, and goes out. A waiting invitation or reminder mail of a deleted gathering still goes. **BREAKING** for the scenario "Waiting cancellation mail of a cancelled gathering goes", whose outcome this change reverses, so the mail stays and is delivered.
- The sentence of consequence of "Delete gathering" counts every member who gets the mail, asked members included. The count comes from the server in the overview of the gathering.
- The question before a cancellation names everyone who has a mail about the gathering also when asked members get the mail, as for a gathering that left its project.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: who gets the cancellation mail on a cancellation and on the deletion of an open gathering, which waiting mail a deletion keeps, and what the sentence of consequence of a deletion counts.
- `responses`: the question before a cancellation names everyone who has a mail about the gathering also when asked members get the mail.

## Impact

- `server/src/invitations.rs`: the recipients of the cancellation mail and a count of them, `cancel_gathering` and `cancel_before_deletion`.
- `server/src/project_links.rs`: a read of the members to whom a mail of any project named a gathering.
- `server/src/mail.rs` and `server/src/gatherings.rs`: the deletion keeps the waiting cancellation mails of its invitations.
- `server/src/responses.rs`: the overview of a gathering carries the count of members who get the mail on a deletion, as the new field `cancellationMails` of `GET /api/gatherings/{id}/overview`.
- `client/openapi.json`, `client/src/api/generated/`, `DeleteGathering.tsx` and `InvitationActions.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/`.
- `docs/arc42/06-runtime-view.md` and `docs/arc42/12-glossary.md`.
- No migration and no new dependency.
