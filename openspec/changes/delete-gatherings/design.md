# Design

## Context

See proposal.md for the motivation. The facts the approach rests on:

- `server/src/gatherings.rs` registers list, create, read, change and the join check. `/api/gatherings/{id}` already carries `GET` and `PUT` there.
- Every foreign key to `gatherings` (`invitations`, `gathering_projects`, `asked_declines`, `project_mail_gatherings`, `project_link_old_links`) and to `invitations` (`responses`, `mail_outbox.invitation_id`) has `ON DELETE CASCADE`. A `DELETE FROM gatherings` takes all of it along. No migration is needed.
- `cancel_gathering` in `server/src/invitations.rs` calls `gatherings::cancel`, which locks the row, sets `cancelled_at` and raises `version`. It then reads the recipients with `notified AND taken_out IS NULL`, builds the calendar file with `calendar_file` and queues `cancellation_mail` per member. `cancellation_mail` sets `invitation_id`, so its row in the outbox would go with the invitation.
- `calendar::file` takes `STATUS` from `gathering.cancelled` and `SEQUENCE` from `revision.version`.
- Writers lock in the order projects, gatherings, invitations (`lock_for_join`, the writers of a line-up, `open_gathering` through `gatherings::find_for_update`). A response takes `FOR SHARE` on its invitation and no lock of the gathering. The deletion of a member locks the member row and then deletes its invitations.
- On the client, `DeleteProject.tsx` shows the pattern of a deletion with `useWithdrawPeriod`, `WithdrawButtons`, a sentence of consequence, a warning in `role="status"` and an error in `role="alert"`. The gathering list reads `useArrivalNotice('deleted')` and shows `project-deleted`.
- The overview rows of `useOverview` hold every invitation not taken out, with `notified` equal to `invitations.notified` and `status` of `pending`, `accepted`, `tentative` or `declined`.
- The prototype of the redesign draws no deletion of a gathering. Layout and texts follow the deletion of a project on the same pages, as the issue settles.

## Goals / Non-Goals

**Goals:**
- One transaction that locks the gathering, queues the mails of an open gathering and deletes it.
- The cancellation mail and the cancellation route stay byte for byte as they are.

**Non-Goals:**
- Restoring a deleted gathering (#129).
- A mail to asked members without a notified invitation (#268).
- Any change to the cancellation, its question or its mail.
- A dialog, an alert colour or a page action for the deletion.

## Decisions

### Decisions of the issue and of intake

Kept as they stand: every gathering can be deleted, in every state. The control sits on the overview. The deletion removes everything that refers to the gathering and nothing restores it. An open gathering sends the cancellation mail to everyone a cancellation would reach, with the same texts and calendar file. A cancelled or ended gathering sends no mail. A member at the gathering only through a line-up without a mail gets none. The mail belongs to the member and to no invitation. Personal links of a deleted gathering open the page of an invalid link. The deletion follows the withdraw period of ten seconds with no dialog and no alert colour. The texts name the number of mails and the loss of responses as the issue lists them. The gathering list opens afterwards with a success alert that names the title, the title in the state of the navigation. The deletion takes the lock of `gatherings::find_for_update`. The route is `DELETE` on the route of the gathering. The section of the control renders in every state and does not depend on the section with "Cancel gathering". After the deletion the gathering list opens always, also for a gathering opened from a project.

### Cancel inside the deletion for the calendar file

For an open gathering the deletion calls `gatherings::cancel` in its transaction before it builds the calendar file. That sets `cancelled` and raises `version`, so `calendar_file` yields `STATUS:CANCELLED` and the raised `SEQUENCE` exactly as a cancellation does, and `cancellation_mail` sees a cancelled gathering. `cancel` returns `None` for a gathering that is cancelled already or has ended, which are exactly the cases without mail. The row is deleted right after, so the cancellation itself never shows.

Alternative: build a cancelled copy of the gathering and its revision in memory. It duplicates what `cancel` already guarantees and can drift from it.

### Order inside the transaction

1. `gatherings::find_for_update`. `None` answers 404.
2. Unless the gathering is cancelled or has ended: `gatherings::cancel`, read the recipients, build the calendar file and queue one mail per recipient.
3. `DELETE FROM gatherings WHERE id = $1`.
4. Commit and answer 204.

The mails go into the outbox before the `DELETE`. Inserting a mail takes a key-share lock on the member through the foreign key. If the `DELETE` came first, it would hold the invitations, and a concurrent deletion of a member that holds its member row and waits for one of those invitations would deadlock with the insert. Queued first, the deletion of a member either finishes before the cascade reaches its invitation or waits for the whole deletion of the gathering. This matches how `cancel_gathering` treats a member deleted meanwhile: the insert fails its foreign key and the request answers 500, as a cancellation does today.

### Lock order

The deletion locks only the gathering, then the cascade locks its invitations and their rows. That follows the order projects, gatherings, invitations of every other writer. It needs no lock of a project, because deleting a row of `gathering_projects` locks no project. A writer that waited for the gathering finds it gone: `find_for_update` and `find` return `None`, so `open_gathering`, `change` and the other users of the lock answer 404. The writers of a line-up select the gatherings of a project with `FOR UPDATE` and skip a deleted one. A response that waited on its invitation stores nothing.

### Where the code lives

The handler `delete_gathering` and the function that deletes under the lock live in `server/src/gatherings.rs`, next to `get_gathering` and `change_gathering`, and the route joins `routes!(get_gathering, change_gathering, delete_gathering)`. Recipients, mail and calendar stay private to `invitations`, which owns the mail about a gathering. `invitations` gains one `pub` function, `cancel_before_deletion(connection, id, today, instance) -> Result<(), sqlx::Error>`. It calls `gatherings::cancel` and returns at once when that yields `None`. Otherwise it hands the cancelled gathering to the private `queue_cancellation_mails`, which reads the recipients, builds the calendar file and queues one mail per recipient. `cancel_gathering` calls the same function, so both share one query and one mail. A private enum `Belonging` tells it whether a mail belongs to its invitation, as with `Belonging::Invitation` for a cancellation, or to the member alone, as with `Belonging::Member` for a deletion. `cancellation_mail` takes the invitation id as `Option<i64>`, and `cancel_gathering` passes `Some(invitation_id)` as before, so the cancellation stays unchanged. The two modules depend on each other already, so the dependency graph keeps its shape. No visibility widens beyond `pub`.

Alternative: put the handler in `invitations.rs` beside `cancel`. Two routers would then share one path for different methods, and the deletion of a gathering would sit in the module of invitations.

### Counts on the client

`DeleteGathering` gets the gathering and reads the rows of `useOverview` itself, from the query that `InvitationActions` already loads. The section renders once the rows are known. The number of mails is the count of rows with `notified` when the gathering is neither cancelled nor ended, and 0 otherwise. A response exists when a row has a `status` other than `pending`. Stored declines of asked members are no response here, because they belong to no invitation and the overview does not show them. The counts come from the same rows as the overview, as the redesign asks of every count of the page. A count that changes between rendering and deleting is accepted, the server decides the recipients under the lock.

### Texts

New catalog entries in `server/locales/en.ftl` and `server/locales/de.ftl`:

|Key|English|German|
|-|-|-|
|`gathering-delete`|Delete gathering|Treffen löschen|
|`gathering-delete-mails`|one: One member gets the cancellation mail. other: { $count } members get the cancellation mail.|one: Ein Mitglied bekommt die Mail zur Absage. other: { $count } Mitglieder bekommen die Mail zur Absage.|
|`gathering-delete-responses`|All responses are lost.|Alle Rückmeldungen gehen verloren.|
|`gathering-delete-pending`|{ $title } will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.|{ $title } wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.|
|`gathering-delete-paused`|{ $title } is not deleted while the time stands still. Press the button again to withdraw it. The list of gatherings opens afterwards.|{ $title } wird nicht gelöscht, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.|

The sentence of consequence is `gathering-delete-mails` followed by `gathering-delete-responses` when mails go, `gathering-delete-responses` alone when no mail goes and a response exists, and nothing otherwise. The warning is `gathering-delete-pending` or `gathering-delete-paused` followed by the same sentence. Withdrawing and its button reuse `member-delete-withdrawn` and `member-delete-undo`, as `DeleteProject` does. The sentence "All responses are lost." also stands when mails go and nobody answered yet, because the issue asks both texts to say it whenever mails go.

### Alert on the gathering list

The deletion navigates to `/gatherings` with the state `deleted` holding the title, the state the gathering list already reads for a deleted project. Both alerts read "<name> was deleted.", in German "<name> ist gelöscht.". The catalog entry `project-deleted` becomes `gatherings-deleted`, named after the list that shows it like `members-deleted` and `sections-deleted`, and serves both deletions. Before navigating, the client removes the queries of the deleted gathering and invalidates the gathering list and the queries of projects, as `onCancelled` does.

Alternative: a second state key and a second entry with the same text. It adds a branch to the list for no difference a person sees.

### Base of the modified requirement

The MODIFIED requirement "Cancel gatherings" starts from the text in the unarchived change `add-project-line-up`, not from `openspec/specs/gatherings/spec.md`. That change already says that only notified members get the cancellation, also inactive ones, and adds two scenarios for it. The code of main sends the mail to exactly them. Starting from the main spec would revert those rules if this change were archived second. This change adds only that a cancelled gathering stays visible until an organizer deletes it.

### Architectural significance

None of these decisions is architecturally significant. The deletion adds a route and a control inside the existing modules and data model, and neither an operator nor the running instance notices anything new. No decision record is drafted.

### arc42

- `docs/arc42/05-building-block-view.md`: the interface of `invitations` names the function that queues the cancellation mail of a gathering being deleted.
- `docs/arc42/08-cross-cutting-concepts.md`: the retention concept names the deletion of a gathering among the paths that delete personal data, and that its foreign keys delete the rows of other modules, an exception to the rule that each module deletes its own rows.
- `docs/arc42/12-glossary.md`: the entry "Cancellation" says that a cancelled gathering stays visible until an organizer deletes it.
- `docs/arc42/06-runtime-view.md`: a short section "Deleting a gathering" with a sequence diagram and table: lock the gathering, cancel and queue the mails for an open one, delete, and why the mails go in before the `DELETE`.

## Risks / Trade-offs

- [The deletion cannot be undone] → The withdraw period of ten seconds with its pause, and texts that name the mails and the loss of responses.
- [A cancelled gathering deleted before its cancellation mail is sent drops that mail through the cascade, and no other goes out] → Accepted as the issue decides, because a cancelled gathering sends no mail on deletion. A scenario pins it, so nobody changes the cancellation mail for it.
- [The sent mail of the invitations leaves the outbox with the gathering] → Accepted. The outbox keeps sent mail only as the record of the newest mail of an invitation, which no longer exists.
- [A member deleted at the same moment lets the deletion answer 500] → The same as a cancellation today. The organizer tries again.
- [The count on the page can differ from the mails the server queues when someone notifies or answers meanwhile] → The server decides under the lock. The texts describe the state the page shows.
