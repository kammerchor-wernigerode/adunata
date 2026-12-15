# Proposal

## Why

An organizer who created a gathering by mistake cannot remove it. The only way out is a cancellation, which keeps the gathering in the list for good with the label "Cancelled", in German "Abgesagt", and tells the members something that was never true.

## What Changes

- The route of a gathering gains `DELETE /api/gatherings/{id}`. It needs an organizer session and deletes every gathering, whether open, cancelled or ended. The database removes its invitations, responses, place in projects, stored declines of asked members, records of project mails, old links and the mail about its invitations in the outbox through the foreign keys it already has.
- Deleting a gathering that is neither cancelled nor ended queues the cancellation mail for every member a cancellation would reach, with the same texts and the same calendar file. That mail belongs to the member and to no invitation, so it stays in the outbox and goes out after the gathering is gone. A cancelled or ended gathering sends no mail.
- The deletion takes the lock of the gathering, so it cannot interleave with a cancellation, an invitation, a change or a save of a line-up.
- The overview of a gathering gains a section "Delete gathering", in German "Treffen löschen", in every state of the gathering. It follows the withdraw period of ten seconds with its pause and asks in no dialog. Its sentence of consequence and its warning name the members who get the cancellation mail and say that responses are lost.
- After the deletion the gathering list opens with the success alert that names the title. The catalog entry of that alert, today `project-deleted`, becomes `gatherings-deleted`, because the deletion of a project and of a gathering share it.
- The cancellation of a gathering stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: adds the deletion of a gathering, its mail, its section on the overview and its alert on the gathering list. "Cancel gatherings" says that a cancelled gathering stays visible until an organizer deletes it. Its other text and scenarios are those of the unarchived change `add-project-line-up`, which already modifies the same requirement, so archiving the two changes in either order keeps its recipients. This change adds nothing to them.

## Impact

- Server: `server/src/gatherings.rs` gains the `DELETE` handler and a function that deletes under the lock. `server/src/invitations.rs` gains a public function that queues the cancellation mail of a gathering about to be deleted, sharing the mail with `cancel_gathering`. No migration, because every foreign key to `gatherings` and `invitations` already deletes in cascade.
- API: the OpenAPI document and the client code that Orval generates gain `deleteGathering`.
- Client: a new component `DeleteGathering.tsx` under `client/src/routes/_organizer/gatherings/$gatheringId/-components/`, the overview page in `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` and the gathering list in `client/src/routes/_organizer/gatherings/index.tsx`.
- Catalogs: new entries in `server/locales/en.ftl` and `server/locales/de.ftl`, and the rename of `project-deleted`.
- Documentation: the building block view, the runtime view, the retention concept and the glossary in `docs/arc42/`.
