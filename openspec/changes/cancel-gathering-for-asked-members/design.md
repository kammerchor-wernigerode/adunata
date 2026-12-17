# Design

## Context

`queue_cancellation_mails` in `server/src/invitations.rs` reads the invitations of a gathering that are notified and not taken out and queues one cancellation mail per invitation. `cancel_gathering` lets each mail belong to its invitation (`Belonging::Invitation`). `cancel_before_deletion`, which `delete` in `server/src/gatherings.rs` calls before it deletes the row, lets each mail belong to the member alone (`Belonging::Member`). The foreign key `mail_outbox.invitation_id` cascades, so the deletion drops every mail that belongs to an invitation of the gathering, a waiting cancellation mail included.

`project_mail_gatherings` records which gathering a mail of a project named to which member. The module `project_links` owns it and offers `named_at`, which counts a record only while the gathering still lies in its project. The deletion of a gathering deletes the records by cascade. `delete_named_ended_before` deletes the records of ended gatherings.

The overview of a gathering (`GET /api/gatherings/{id}/overview`, `build_overview` in `server/src/responses.rs`) holds one row per invitation that is not taken out. Each row carries the state of the newest mail with its `invitation_id`, which is how a row of a cancelled gathering shows "mail failed" when its cancellation mail failed. `DeleteGathering.tsx` counts the rows with `notified` for its sentence of consequence.

## Goals / Non-Goals

**Goals:**
- One set of recipients for the cancellation, the deletion and the count, so the sentence and the mails cannot diverge.
- No change to what the overview, the gathering list and the page of a project show for a cancelled gathering.

**Non-Goals:**
- A mail about a changed gathering to asked members, new texts of the cancellation mail and a cancellation mail to a member whose invitation mail never went out, as the issue says.
- A kind column in the outbox or a migration.

## Decisions

### Recipients of the cancellation mail

The issue decides who gets the mail. The recipients are the members with an invitation at the gathering that is notified and not taken out, together with the members to whom a mail of any project named the gathering and whose invitation there, if any, is not taken out. Each member appears once. A member taken out for any reason gets no mail, also one taken out by leaving a line-up whose calendar may still hold the event, because the issue keeps the rule of the cancellation today. Inactive members stay in.

A record counts as it stands at the cancellation or deletion, also when the gathering has left that project since, so the read does not join `gathering_projects` as `named_at` does. The intake decided this, because the member still has the calendar entry.

`project_links` gets a new `pub` function that returns the members a mail of any project named a gathering to, for the module rule of `AGENTS.md`. `invitations` gets one function that returns the recipients as pairs of member and optional invitation id. `queue_cancellation_mails` and the count both call it.

### What the mail belongs to

The mail to a member without a notified invitation belongs to the member alone, with an empty `invitation_id` and an empty `project_id`. The intake decided this. A mail with a `project_id` would replace the state of the member's project mail on the page of the project, would vanish with the project and could name only one of two projects. An invitation that is not notified must not carry it either, because its row would then show the state of a mail it never got.

A notified invitation keeps its cancellation mail on a cancellation as today, so its row on the overview of the cancelled gathering still shows "mail failed" when that mail fails. The deletion of an open gathering keeps queuing every mail for the member alone. `Belonging` stays and decides only for members with a notified invitation.

### Waiting cancellation mails survive a deletion

Before the deletion removes the row of the gathering, it sets `invitation_id` to null on every mail of the gathering's invitations that still waits and was queued at the time of the cancellation, so the cascade leaves them. The cancellation sets `cancelled_at` with `now()` in the transaction that queues its mails, and `mail_outbox.created_at` defaults to `now()`, so the cancellation mails have `created_at = cancelled_at`, and the deletion matches that time exactly. A cancelled gathering takes no invitation, resend or reminder afterwards. Invitation mails and reminders queued before the cancellation still go with the cascade, also one from a transaction that began after the cancelling one but locked the gathering first, because its `created_at` differs from `cancelled_at`. Before the detach, the deletion locks the invitations of the gathering in the order of their ids. A deletion of a member locks its invitation before the mails of that invitation, so both deletions take the rows in the same order and never wait on each other in a circle. The `mail` module owns the statement, as it owns `drop_waiting`.

Alternatives were a column for the kind of mail, which needs a migration and touches every writer of the outbox, and letting every cancellation mail belong to the member alone, which would change the row of a cancelled gathering on the overview. The match on `cancelled_at` needs neither and also covers mails that wait at the upgrade.

### Count in the overview

`Overview` gets the integer field `cancellationMails`. It holds the number of recipients of a deletion and 0 for a gathering that is cancelled or ended. `Overview` has no `rename_all`, so the field needs a serde rename to the camelCase name. `DeleteGathering.tsx` reads that field instead of counting the rows and keeps reading the rows for the responses. The intake chose the server, because the rows hold only invitations. The overview is the smallest home, because the section already loads it.

### Interface texts

`line-up-cancel-confirm` and the texts of the cancellation mail stay. `gathering-delete-mails` already counts members, so no catalog changes. The question before a cancellation names "everyone who has a mail about it" also when the overview counts more cancellation mails than rows, which means that a mail of a project named the gathering to a member without a notified invitation there. This reaches a gathering that left its project while every row is notified, where the question would otherwise name only invited members.

### Architectural significance

No decision here is architecturally significant. An operator notices no new setting, service or schema, and a running instance changes only whom it mails, which the capability `gatherings` states. The change drafts no record.

### arc42

- `docs/arc42/06-runtime-view.md`, section "Deleting a gathering": the diagram and the step "Cancel" name the members a mail of a project named the gathering, and the step "Delete" says that a waiting cancellation mail stays while a waiting invitation or reminder goes.
- `docs/arc42/12-glossary.md`, entry "Cancellation": it informs every notified member and every member a mail of a project named the gathering to.

## Risks / Trade-offs

- [A sent mail cannot be taken back, and the change widens who gets one.] → Scenarios for each rule of the recipients, a test per scenario and one query for mails and count.
- [Detaching by `created_at` relies on the cancellation and its mails sharing one transaction time.] → A test that cancels, deletes and finds the waiting cancellation mail and no waiting invitation mail of the same invitation.
- [A member taken out by leaving a line-up keeps a calendar entry without a cancellation mail.] → The issue decides this, and the delta spec says it.

## Migration Plan

None. Waiting cancellation mails from before the upgrade follow the same rule, because they share the `created_at` of their cancellation.
