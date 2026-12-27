# Design

## Context

See `proposal.md` for the motivation and `specs/` for the behavior.

- `queue_cancellations` in `server/participation/application/src/events.rs` withdraws the waiting mails about the invitation of each notified member and then queues `Mail::Cancellation` with the reference to that invitation. `Letters::message` in `server/participation/adapters/src/letters.rs` builds subject, texts and calendar file from a `PlannedGathering`, which Planning still holds after the cancellation.
- `resend` in `server/participation/application/src/invitations.rs` looks up the standing, holds the gathering through `open_gathering`, holds the member, locks the invitation and sends an invitation with a new secret.
- The overview shows the newest mail per invitation and member, by the highest id in the outbox. A resent cancellation with the same reference therefore replaces the failed one in the row without further work.
- `MailNotice.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` renders notice and button of a row.
- `gathering_about_to_be_deleted_in` releases the waiting cancellation mails from their reference before it removes the mails about the invitations. It recognizes them by the time they were queued, because `Message::release` in `server/delivery/domain/src/message.rs` compares that time for equality with the time of the cancellation. A resent cancellation is queued later, so today's comparison would let the deletion remove it.

## Goals / Non-Goals

**Goals:**

- One action in the row and one endpoint that queue the existing cancellation mail again.
- The deletion of the gathering keeps a resent cancellation that waits.

**Non-Goals:**

- A page or a list for failed mails that belong to no invitation. Three failed cancellations show only in the log as `mail failed for good`: one to an asked member without an invitation, one to a member whom a mail of a project named the gathering and whose invitation is not notified, and one of a deleted gathering.
- An action on the page of a single invitation, which offers no action for a cancelled gathering today.

## Decisions

### The issue decides scope and limits

- The row of an invited member whose cancellation failed gets the action, because the overview already shows the failure there.
- Adunata builds the cancellation again and keeps no content of a failed mail, so the promise in `docs/operating/personal-data.md` stays.
- The endpoint is separate from `POST /api/invitations/{id}/resend`, because one path would otherwise have two effects that depend on the state of the gathering.
- The endpoint refuses a gathering that is not cancelled or has ended, and the button follows the same limit. A cancellation of a past gathering tells the member nothing.

### `POST /api/invitations/{id}/cancellation-mail`

The path names what the request creates. `/api/invitations/{id}/cancellation` was rejected, because it reads as if the invitation were cancelled, in parallel to `/api/gatherings/{id}/cancellation`. The answers follow `resend`: 204, 401, 404 and 422 with an error at the field `gathering`.

### A use case next to `resend_invitation`

`resend_cancellation` in `invitations.rs` takes the same locks in the same order as `resend`: gathering, member, invitation, message. The lookup of the member and the locked invitation is shared with `resend` instead of copied. It then withdraws the waiting mails about the invitation, reads the member again and queues `Mail::Cancellation` with the invitation. It stores nothing else, because neither link nor state of the invitation changes. The member is not filtered by activity, as a cancellation reaches inactive members too.

The withdrawal uses the helper `withdraw_replaced` that every newer mail about an invitation uses, so the member finds only the newest cancellation after an outage of the mail server. It can wait for a delivery to the member that is in progress. A name or address can change meanwhile, so the use case reads the member after the withdrawal.

A second call of `queue_cancellations` was rejected, because it mails every recipient of the gathering.

### Own code `notCancelled`

The domain gets one check next to `check_open` in `server/participation/domain/src/gathering.rs`. It answers `Ended` first and then the new `Closed::NotCancelled`, which the adapter maps to `ErrorCode::NotCancelled` in `server/web/src/lib.rs`. The code `cancelled` would state the opposite of the cause. The page needs no text for it, because the row shows the general error alert for every refusal, as for the resend of an invitation.

### An invitation that is not notified answers 404

The member never heard of the gathering through the invitation, so no cancellation carries the reference to it and this endpoint has none to resend. `gatherings` withholds the cancellation only from a member who is neither notified nor named. A member to whom a mail of a project named the gathering gets one without a reference, for example after being taken out and taken back. If that mail fails, the row cannot show it, which the Non-Goals name. The page never sends the request, because such a row shows no notice. The use case checks this again on the locked invitation, because an organizer can take the member back while the request waits for the lock.

### No check that the newest mail failed

The endpoint does not refuse while the newest mail waits or was sent, as `resend` does not. The button only stands in a row with a failed mail and disappears after the first success. When two organizers press it at the same time, the second mail withdraws the first one if that still waits. If the first one is already sent, the member gets two mails, which is less harmful than none. A check would add another refusal for a case the page hardly reaches.

### Release of every mail queued since the cancellation

`Message::release` compares with "queued at or after" instead of "queued at". The parameters named `queued_at` along the call, from the port `Messages` of Participation to Delivery, become `queued_since`. A cancelled gathering refuses every invitation and reminder, so each mail about its invitations that is queued after the cancellation is a resent cancellation. An earlier mail that still waits is withdrawn by the cancellation itself. The time still matters for a gathering that a release without that withdrawal cancelled, because its older mails can wait next to the cancellation.

Delivery stores the time of the insert as the time of queueing and not the start of the transaction. A resend can begin before the cancellation and get the lock of the gathering after it. With the start of its transaction, the mail would count as older than the cancellation, and the deletion of the gathering would remove it. The statement that queues the mail runs after the lock, so its time is always later than the cancellation. No column and no default changes.

Two alternatives were rejected. A resent mail without a reference would survive the deletion but would not show in the row. A resent mail with the time of the cancellation as its queue time would end its wait too early, because the wait counts from that time.

### Button in the row

`MailNotice.tsx` picks the request by the state of the gathering: `resend` while it is open, the new request while it is cancelled, not ended and the row says "mail failed". A revoked link alone gives no button at a cancelled gathering, because it needs no new mail there. Label, accessible name, focus and the reload of the overview stay as they are.

After an accepted request the page writes the new mail as waiting into the row of the loaded overview and then loads the overview again. The notice and the button go at once and stay away when that load fails or when a filter or another grouping renders the row anew. The row alone decides, so the button returns whenever a loaded overview says that the new mail has failed, also for a revoked link. A resent invitation has a new link, so its row also shows an active link. The error alert goes once the row offers no resend, because "Try again" without a button leads nowhere.

"Cancel gathering" does the same for every notified row, because the cancellation withdraws or replaces the mail that the row shows. A row whose invitation mail had failed would otherwise offer to resend a cancellation that is already waiting. This also holds when the server refuses because the gathering was cancelled meanwhile. A gathering that has ended meanwhile sent no mail, so its rows stay. A load of the overview that is still running stops before the page writes the rows, because its answer can be older.

Two alternatives were rejected. A mark in the component of the row is lost once the row is rendered anew. Loading the overview before the gathering after a cancellation does not help when that load fails. The prototype draws no other layout for this row, and the change adds no text.

### Documentation and records

`docs/arc42/08-cross-cutting-concepts.md` changes in three sections:

- "Personal links": resending a cancellation creates no secret and leaves the link as it is.
- "Mail delivery": a sender builds a failed mail again from its own data, because the content is gone, and a release covers the messages queued since a time that the sender names. A resent cancellation withdraws waiting mails like the first one.
- "Concurrency": a resent cancellation takes the locks of a withdrawal for its one recipient.

No decision needs a record. Links, the outbox and locks are subjects of these sections, and no existing record changes. ADR 0013 already says that a failed mail loses its content and that organizers resend instead of repairing it.

## Risks / Trade-offs

- [The request waits for a delivery to the member that is in progress, up to its limit of two minutes.] → Accepted, as for every action that withdraws a mail.
- [The mail fails again, for example because the address is wrong.] → The row shows "mail failed" again after the overview loads anew, and an organizer can correct the address first and resend then.
- [An older release compares the time of queueing for equality with the cancellation. After a return to it, the deletion of a gathering removes a cancellation that this release queued and that still waits.] → Accepted, because Adunata has no stable release yet and the case needs a return and a deletion while the mail waits.
- [A change of the address that ends between the read of the member and the insert of the mail is missed.] → Not part of this change. It holds for every mail, and issue #477 covers it.
